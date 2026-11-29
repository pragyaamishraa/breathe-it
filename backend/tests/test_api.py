import asyncio

import httpx
import pytest

from app.core.cache import AsyncTTLCache
from app.core.errors import AppError
from tests.conftest import HOURS, air_payload

AT = {"lat": 26.85, "lon": 80.92}


def test_location_search_is_cached(client, upstream):
    first = client.get("/api/v1/locations/search", params={"q": " Lucknow "})
    client.get("/api/v1/locations/search", params={"q": "lucknow"})
    assert first.json()["results"][0] == {
        "name": "Lucknow",
        "region": "Uttar Pradesh",
        "country": "India",
        "latitude": 26.85,
        "longitude": 80.92,
        "timezone": "Asia/Kolkata",
    }
    assert len(upstream.calls) == 1


def test_location_search_empty(client, upstream):
    upstream.geocoding = {}
    assert client.get("/api/v1/locations/search?q=zzzz").json()["results"] == []


@pytest.mark.parametrize("query", ["", "?q=a", "?q=%20%20%20", "?q=" + "x" * 81])
def test_location_search_validation(client, upstream, query):
    response = client.get(f"/api/v1/locations/search{query}")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"
    assert not upstream.calls


def test_current(client):
    body = client.get("/api/v1/air/current", params=AT).json()
    assert body["kind"] == "modelled"
    assert body["valid_at"] == "2026-01-10T12:00:00+05:30"
    assert "not a monitoring-station reading" in body["meta"]["disclaimer"]
    assert body["indian_aqi"]["standard"] == "IN_CPCB_ESTIMATE"
    assert body["indian_aqi"]["value"] == 149
    assert body["indian_aqi"]["dominant_pollutant"] == "pm2_5"
    assert body["us_aqi"]["value"] == 160
    co = next(p for p in body["pollutants"] if p["id"] == "co")
    assert (co["unit"], co["average"]) == ("mg/m³", 1.5)
    assert "nh3" not in [p["id"] for p in body["pollutants"]]


def test_missing_data_does_not_fall_back_to_us_aqi(client, upstream):
    upstream.air = air_payload(pm2_5=None, pm10=None)
    body = client.get("/api/v1/air/current", params=AT).json()
    assert body["indian_aqi"]["value"] is None
    assert body["indian_aqi"]["status"] == "insufficient_data"
    assert body["indian_aqi"]["reason"]
    assert body["us_aqi"]["value"] == 160
    pm = body["pollutants"][0]
    assert pm["concentration"] is None and pm["sub_index"] is None


def test_missing_us_aqi_does_not_borrow_indian(client, upstream):
    upstream.air = air_payload(us_aqi=None)
    body = client.get("/api/v1/air/current", params=AT).json()
    assert body["us_aqi"]["value"] is None and body["indian_aqi"]["value"] == 149


def test_unknown_unit_is_treated_as_missing(client, upstream):
    upstream.air["hourly_units"]["carbon_monoxide"] = "ppm"
    body = client.get("/api/v1/air/current", params=AT).json()
    assert next(p for p in body["pollutants"] if p["id"] == "co")["concentration"] is None


def test_forecast(client):
    body = client.get("/api/v1/air/forecast", params={**AT, "days": 2}).json()
    assert body["hourly"][0]["kind"] == "modelled"
    assert {h["kind"] for h in body["hourly"][1:]} == {"forecast"}
    assert len(body["hourly"]) == 36  # 12:00 today to end of tomorrow
    assert [d["date"] for d in body["daily"]] == ["2026-01-10", "2026-01-11"]
    assert body["trend"]["direction"] == "steady"


def test_forecast_skips_empty_tail(client, upstream):
    tail = [75.0] * 48 + [None] * (HOURS - 48)
    upstream.air = air_payload(
        **{
            k: tail
            for k in (
                "pm2_5",
                "pm10",
                "nitrogen_dioxide",
                "sulphur_dioxide",
                "ozone",
                "carbon_monoxide",
                "us_aqi",
            )
        }
    )
    body = client.get("/api/v1/air/forecast", params=AT).json()
    assert len(body["hourly"]) == 12
    assert body["trend"]["direction"] == "unknown"


def test_current_and_forecast_share_one_upstream_call(client, upstream):
    client.get("/api/v1/air/current", params=AT)
    client.get("/api/v1/air/forecast", params={"lat": 26.851, "lon": 80.919})
    assert len(upstream.calls) == 1


@pytest.mark.parametrize("params", [{"lat": 91, "lon": 0}, {"lat": "nan", "lon": 0}, {"lat": 0}])
def test_bad_coordinates(client, params):
    assert client.get("/api/v1/air/current", params=params).status_code == 422


def _timeout(request):
    raise httpx.ReadTimeout("slow", request=request)


@pytest.mark.parametrize(
    ("failure", "status", "code", "calls"),
    [
        (_timeout, 504, "upstream_timeout", 2),
        (lambda r: httpx.Response(500), 502, "upstream_unavailable", 2),
        (lambda r: httpx.Response(400), 502, "upstream_unavailable", 1),
        (lambda r: httpx.Response(200, text="<html>"), 502, "upstream_invalid", 1),
        (lambda r: httpx.Response(200, json={"hourly": {}}), 502, "upstream_invalid", 1),
    ],
)
def test_upstream_failures(client, upstream, failure, status, code, calls):
    upstream.failure = failure
    response = client.get("/api/v1/air/current", params=AT)
    assert (response.status_code, response.json()["error"]["code"]) == (status, code)
    assert len(upstream.calls) == calls


def test_retry_recovers(client, upstream):
    upstream.failure = lambda r: httpx.Response(503) if len(upstream.calls) == 1 else None
    assert client.get("/api/v1/air/current", params=AT).status_code == 200


def test_rate_limited_response_preserves_retry_after(client, upstream):
    upstream.failure = lambda r: httpx.Response(429, headers={"Retry-After": "120"})
    response = client.get("/api/v1/air/current", params=AT)
    assert (response.status_code, response.json()["error"]["code"]) == (
        503,
        "upstream_rate_limited",
    )
    assert response.headers["retry-after"] == "120"
    assert client.get("/api/v1/air/current", params=AT).headers["retry-after"] == "120"
    assert len(upstream.calls) == 1


def test_compare_partial_failure(client, upstream):
    upstream.failure = lambda r: httpx.Response(500) if r.url.params["latitude"] == "10.0" else None
    cities = [
        {"name": "A", "latitude": 26.85, "longitude": 80.92},
        {"name": "B", "latitude": 10, "longitude": 10},
    ]
    results = client.post("/api/v1/compare", json={"locations": cities}).json()["results"]
    assert results[0]["data"]["indian_aqi"]["value"] == 149 and results[0]["error"] is None
    assert results[1]["data"] is None and results[1]["error"]["code"] == "upstream_unavailable"


@pytest.mark.parametrize("count", [1, 5])
def test_compare_size_limits(client, count):
    cities = [{"name": "A", "latitude": 0, "longitude": 0}] * count
    assert client.post("/api/v1/compare", json={"locations": cities}).status_code == 422


def test_rate_limit(client):
    for _ in range(60):
        assert client.get("/api/v1/locations/search?q=lucknow").status_code == 200
    blocked = client.get("/api/v1/locations/search?q=lucknow")
    assert blocked.status_code == 429 and blocked.headers["retry-after"] == "60"
    assert client.get("/health").status_code == 200


def test_cache_merges_inflight_and_serves_stale():
    async def scenario():
        now = [0.0]
        calls = []
        cache = AsyncTTLCache(ttl=10, max_stale=100, clock=lambda: now[0])

        async def load():
            calls.append(1)
            await asyncio.sleep(0.01)
            return "fresh"

        async def fail():
            raise AppError("upstream_unavailable", "down", 502)

        await asyncio.gather(*(cache.get("k", load) for _ in range(5)))
        assert len(calls) == 1
        now[0] = 50
        stale = await cache.get("k", fail)
        assert (stale.value, stale.stale) == ("fresh", True)
        now[0] = 500
        with pytest.raises(AppError):
            await cache.get("k", fail)

    asyncio.run(scenario())


def test_cache_honours_retry_after_and_serves_stale_during_cooldown():
    async def scenario():
        now = [0.0]
        calls = []
        cache = AsyncTTLCache(ttl=10, max_stale=100, failure_ttl=5, clock=lambda: now[0])

        async def load():
            calls.append(1)
            return "fresh"

        async def rate_limited():
            calls.append(1)
            raise AppError("upstream_rate_limited", "busy", 503, {"Retry-After": "30"})

        assert (await cache.get("k", load)).value == "fresh"
        now[0] = 11
        assert (await cache.get("k", rate_limited)).stale is True
        assert (await cache.get("k", rate_limited)).stale is True
        assert len(calls) == 2
        now[0] = 41
        assert (await cache.get("k", rate_limited)).stale is True
        assert len(calls) == 3

    asyncio.run(scenario())
