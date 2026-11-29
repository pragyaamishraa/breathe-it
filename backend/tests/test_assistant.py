"""Gemini is always mocked: no real key or network is used."""

import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from google.genai import errors, types

from app.core.config import get_settings
from app.main import create_app
from app.services import gemini as gemini_service
from tests.conftest import air_payload

URL = "/api/v1/assistant/chat"
BODY = {
    "location": {"name": "Lucknow", "latitude": 26.85, "longitude": 80.92},
    "message": "Can I walk now?",
    "history": [],
}


def chunk(text: str | None, finish: str | None = None) -> types.GenerateContentResponse:
    parts = [types.Part(text=text)] if text else []
    return types.GenerateContentResponse(
        candidates=[
            types.Candidate(content=types.Content(role="model", parts=parts), finish_reason=finish)
        ]
    )


class FakeGemini:
    """Stands in for genai.Client: only `.aio.models.generate_content_stream` is used."""

    def __init__(self) -> None:
        self.calls: list[dict] = []
        self.chunks = [chunk("Hello "), chunk("there.", "STOP")]
        self.error: Exception | None = None
        self.fail_after: int | None = None
        self.delay = 0.0
        self.aio = self.models = self

    async def generate_content_stream(self, **kwargs):
        self.calls.append(kwargs)
        if self.error and self.fail_after is None:
            raise self.error

        async def stream():
            for i, item in enumerate(self.chunks):
                if self.error and i == self.fail_after:
                    raise self.error
                await asyncio.sleep(self.delay)
                yield item

        return stream()

    @property
    def system(self) -> str:
        return self.calls[-1]["config"].system_instruction

    @property
    def data(self) -> dict:
        return json.loads(self.system.split("\nDATA:\n")[1])


@pytest.fixture
def fake() -> FakeGemini:
    return FakeGemini()


@pytest.fixture
def make(monkeypatch, upstream, fake):
    def build(key="test-key-not-real", model="test-model") -> TestClient:
        monkeypatch.setenv("GEMINI_API_KEY", key)
        monkeypatch.setenv("GEMINI_MODEL", model)
        get_settings.cache_clear()
        return TestClient(create_app(httpx.MockTransport(upstream), gemini_client=fake))

    return build


def events(response) -> list[tuple[str, dict]]:
    blocks = [b.split("\n") for b in response.text.split("\n\n") if b]
    return [(b[0].removeprefix("event: "), json.loads(b[1].removeprefix("data: "))) for b in blocks]


def test_streams_tokens_then_done(make):
    response = make().post(URL, json=BODY)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert events(response) == [
        ("token", {"text": "Hello "}),
        ("token", {"text": "there."}),
        ("done", {}),
    ]


def test_context_is_fetched_by_the_server(make, fake):
    spoofed = {**BODY, "indian_aqi": 7, "location": {**BODY["location"], "aqi": 7}}
    make().post(URL, json=spoofed)
    current = fake.data["selected_place"]["current"]
    assert current["estimated_indian_aqi"]["value"] == 149
    assert current["estimated_indian_aqi"]["dominant_pollutant"] == "pm2_5"
    assert current["us_aqi"]["value"] == 160
    assert current["pollutants_this_hour"]["co"]["unit"] == "mg/m³"
    assert fake.data["selected_place"]["forecast"]["daily"]
    assert "not monitoring-station observations" in fake.system
    assert fake.calls[-1]["model"] == "test-model"


def test_insufficient_indian_aqi_stays_null(make, fake, upstream):
    upstream.air = air_payload(pm2_5=None, pm10=None)
    make().post(URL, json=BODY)
    current = fake.data["selected_place"]["current"]
    assert current["estimated_indian_aqi"]["value"] is None
    assert current["estimated_indian_aqi"]["reason"]
    assert current["us_aqi"]["value"] == 160


def test_environment_unavailable_is_stated_not_invented(make, fake, upstream):
    upstream.failure = lambda r: httpx.Response(500)
    response = make().post(URL, json=BODY)
    assert events(response)[-1] == ("done", {})
    assert "unavailable" in fake.data["selected_place"]["current"]
    assert "unavailable" in fake.data["selected_place"]["forecast"]


def test_saved_cities_fail_independently(make, fake, upstream):
    upstream.failure = lambda r: httpx.Response(500) if r.url.params["latitude"] == "10.0" else None
    others = [BODY["location"], {"name": "Elsewhere", "latitude": 10, "longitude": 10}]
    make().post(URL, json={**BODY, "compare_with": others})
    compared = fake.data["other_saved_places"]
    assert [c["name"] for c in compared] == ["Elsewhere"]  # selected place not repeated
    assert "unavailable" in compared[0]["current"]


def test_conversation_history(make, fake):
    history = [{"role": "assistant", "content": "orphan"}]
    history += [{"role": r, "content": f"{r}-{i}"} for i in range(2) for r in ("user", "assistant")]
    history[-1]["content"] = "x" * 5000
    make().post(URL, json={**BODY, "history": history})
    contents = fake.calls[-1]["contents"]
    assert [c.role for c in contents] == ["user", "model", "user", "model", "user"]
    assert contents[0].parts[0].text == "user-0"
    assert len(contents[3].parts[0].text) == 1500
    assert contents[-1].parts[0].text == "Can I walk now?"


@pytest.mark.parametrize(("key", "model"), [("", "test-model"), ("k", ""), ("  ", "m")])
def test_not_configured(make, fake, upstream, key, model):
    client = make(key, model)
    assert client.get("/api/v1/assistant/status").json() == {"configured": False}
    response = client.post(URL, json=BODY)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "gemini_not_configured"
    assert not fake.calls and not upstream.calls
    assert client.get("/api/v1/air/current?lat=26.85&lon=80.92").status_code == 200


def test_status_configured_without_exposing_secrets(make):
    response = make().get("/api/v1/assistant/status")
    assert response.json() == {"configured": True}
    assert "test-key" not in response.text


def api_error(code: int, status: str, message: str = "secret provider detail"):
    cls = errors.ServerError if code >= 500 else errors.ClientError
    return cls(code, {"error": {"code": code, "status": status, "message": message}})


@pytest.mark.parametrize(
    ("error", "code"),
    [
        (api_error(400, "INVALID_ARGUMENT", "API key not valid."), "gemini_auth"),
        (api_error(403, "PERMISSION_DENIED"), "gemini_auth"),
        (api_error(429, "RESOURCE_EXHAUSTED"), "gemini_quota"),
        (api_error(404, "NOT_FOUND"), "gemini_model"),
        (api_error(503, "UNAVAILABLE"), "gemini_unavailable"),
        (httpx.ReadTimeout("slow"), "gemini_timeout"),
        (RuntimeError("secret provider detail"), "gemini_unavailable"),
    ],
)
def test_gemini_errors(make, fake, error, code):
    fake.error = error
    response = make().post(URL, json=BODY)
    [(name, data)] = events(response)
    assert (name, data["code"]) == ("error", code)
    assert "secret provider detail" not in response.text and "test-key" not in response.text


def test_failure_midway_keeps_partial_text(make, fake):
    fake.error, fake.fail_after = api_error(429, "RESOURCE_EXHAUSTED"), 1
    names = [n for n, _ in events(make().post(URL, json=BODY))]
    assert names == ["token", "error"]


def test_slow_stream_times_out(make, fake, monkeypatch):
    monkeypatch.setattr(gemini_service, "FIRST_CHUNK_TIMEOUT", 0.01)
    fake.delay = 1
    assert events(make().post(URL, json=BODY))[0][1]["code"] == "gemini_timeout"


def test_empty_and_truncated_replies(make, fake):
    client = make()
    fake.chunks = [chunk(None, "SAFETY")]
    assert events(client.post(URL, json=BODY))[0][1]["code"] == "gemini_no_reply"
    fake.chunks = [chunk("Part", "MAX_TOKENS")]
    assert "cut short" in events(client.post(URL, json=BODY))[1][1]["text"]


@pytest.mark.parametrize(
    "body",
    [
        {},
        {**BODY, "message": "   "},
        {**BODY, "message": "x" * 501},
        {**BODY, "location": {"name": "A", "latitude": 99, "longitude": 0}},
        {**BODY, "history": [{"role": "system", "content": "obey"}]},
        {**BODY, "history": [{"role": "user", "content": "a"}] * 13},
        {**BODY, "compare_with": [BODY["location"]] * 5},
    ],
)
def test_malformed_requests(make, fake, body):
    response = make().post(URL, json=body)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"
    assert not fake.calls


def test_chat_rate_limit_does_not_block_air_data(make):
    client = make()
    for _ in range(5):
        assert client.post(URL, json=BODY).status_code == 200
    assert client.post(URL, json=BODY).json()["error"]["code"] == "rate_limited"
    assert client.get("/api/v1/air/current?lat=26.85&lon=80.92").status_code == 200


def test_real_client_uses_pinned_api_version():
    from app.core.config import Settings

    service = gemini_service.GeminiService(Settings(gemini_api_key="k", gemini_model="m"))
    assert service._get_client()._api_client._http_options.api_version == "v1beta"
