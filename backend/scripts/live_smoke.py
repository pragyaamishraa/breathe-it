"""Live smoke test against the real Open-Meteo APIs (no mocks).

Run from backend/:  python -m scripts.live_smoke
Exit code 0 = all checks passed, 1 = a check failed, 2 = Open-Meteo unreachable.
"""

import sys
from datetime import UTC, datetime
from itertools import pairwise

import httpx
from fastapi.testclient import TestClient

from app.main import create_app
from app.services.openmeteo import AIR_URL, POLLUTANT_FIELDS
from app.standards import cpcb

failures: list[str] = []


def check(ok: bool, label: str) -> None:
    print(f"  [{'PASS' if ok else 'FAIL'}] {label}")
    if not ok:
        failures.append(label)


def get(client: TestClient, path: str, **params) -> dict:
    response = client.get(path, params=params)
    body = response.json()
    if response.status_code != 200:
        code = body["error"]["code"]
        print(f"\n{path} -> HTTP {response.status_code}: {code}")
        if code.startswith("upstream_") and code != "upstream_invalid":
            print("LIVE VERIFICATION NOT DONE: Open-Meteo could not be reached.")
            sys.exit(2)
        print("FAILED: the app rejected the request or the provider's reply.")
        sys.exit(1)
    return body


def inspect_raw(lat: float, lon: float) -> None:
    print("\nRaw provider reply")
    raw = (
        httpx.get(
            AIR_URL,
            params={
                "latitude": lat,
                "longitude": lon,
                "hourly": ",".join([*POLLUTANT_FIELDS.values(), "us_aqi"]),
                "past_days": 1,
                "forecast_days": 5,
                "timezone": "auto",
                "timeformat": "unixtime",
            },
            timeout=15,
        )
        .raise_for_status()
        .json()
    )
    hours = len(raw["hourly"]["time"])
    print(f"  timezone={raw['timezone']} offset={raw['utc_offset_seconds']}s hours={hours}")
    for name, series in raw["hourly"].items():
        if name != "time":
            missing = sum(v is None for v in series)
            print(
                f"  {name:18} unit={raw['hourly_units'].get(name)!r:10} missing={missing}/{hours}"
            )
    for name, field in POLLUTANT_FIELDS.items():
        unit = raw["hourly_units"].get(field)
        if any(v is not None for v in raw["hourly"].get(field, [])):
            check(unit in ("µg/m³", "μg/m³"), f"{name} unit is micrograms per cubic metre")


def check_aqi(body: dict) -> None:
    aqi = body["indian_aqi"]
    usable = [p["id"] for p in body["pollutants"] if p["sub_index"] is not None]
    enough = len(usable) >= cpcb.MIN_POLLUTANTS and any(p in usable for p in cpcb.PARTICULATES)
    for p in body["pollutants"]:
        short = p["valid_hours"] < p["required_hours"]
        check((p["sub_index"] is None) == short, f"{p['id']} sub-index matches its hour count")
    if enough:
        check(aqi["status"] == "ok" and aqi["value"] is not None, "Indian AQI present")
    else:
        check(
            aqi["status"] == "insufficient_data" and aqi["value"] is None and bool(aqi["reason"]),
            "Indian AQI is insufficient_data, with a reason",
        )


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    with TestClient(create_app()) as client:
        print("Geocoding: Lucknow")
        found = get(client, "/api/v1/locations/search", q="Lucknow")["results"]
        city = next((r for r in found if r["country"] == "India"), None)
        check(city is not None, "Lucknow, India found")
        if city is None:
            sys.exit(1)
        print(f"  {city}")
        check(city["timezone"] == "Asia/Kolkata", "timezone is Asia/Kolkata")
        at = {"lat": city["latitude"], "lon": city["longitude"]}

        print("\nCurrent")
        now = get(client, "/api/v1/air/current", **at)
        print(f"  valid_at={now['valid_at']}\n  meta={now['meta']}")
        print(f"  indian_aqi={now['indian_aqi']}\n  us_aqi={now['us_aqi']}")
        for p in now["pollutants"]:
            print(f"  {p}")
        age = datetime.now(UTC) - datetime.fromisoformat(now["valid_at"])
        check(0 <= age.total_seconds() < 3600, "valid_at is within the past hour")
        check(now["kind"] == "modelled" and not now["meta"]["stale"], "modelled and fresh")
        check_aqi(now)

        print("\nForecast")
        forecast = get(client, "/api/v1/air/forecast", **at, days=5)
        hourly = forecast["hourly"]
        times = [datetime.fromisoformat(h["time"]) for h in hourly]
        print(f"  {len(hourly)} hours, {hourly[0]['time']} to {hourly[-1]['time']}")
        print(f"  trend={forecast['trend']}")
        for day in forecast["daily"]:
            print(f"  {day}")
        for key in ("indian_aqi", "us_aqi"):
            print(f"  hours without {key}: {sum(h[key] is None for h in hourly)}")
        check(len(hourly) > 24, "more than 24 forecast hours")
        check(all(a < b for a, b in pairwise(times)), "timestamps increase")
        check(all(h["kind"] == "forecast" for h in hourly[1:]), "future hours labelled forecast")

        inspect_raw(round(at["lat"], 2), round(at["lon"], 2))

    print(f"\n{len(failures)} check(s) failed." if failures else "\nAll live checks passed.")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
