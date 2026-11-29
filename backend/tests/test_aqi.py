import pytest

from app.services import aqi
from app.standards import cpcb


@pytest.mark.parametrize(
    ("pollutant", "uppers"),
    [
        ("pm2_5", (30, 60, 90, 120, 250)),
        ("pm10", (50, 100, 250, 350, 430)),
        ("no2", (40, 80, 180, 280, 400)),
        ("so2", (40, 80, 380, 800, 1600)),
        ("nh3", (200, 400, 800, 1200, 1800)),
        ("o3", (50, 100, 168, 208, 748)),
        ("co", (1.0, 2.0, 10, 17, 34)),
    ],
)
def test_upper_breakpoints_map_to_band_tops(pollutant, uppers):
    for concentration, expected in zip(uppers, (50, 100, 200, 300, 400), strict=True):
        assert aqi.index_for(pollutant, concentration) == (expected, False)


@pytest.mark.parametrize(
    ("pollutant", "concentration", "expected"),
    [
        ("pm2_5", 0, 0),
        ("pm2_5", 31, 51),
        ("pm2_5", 75, 149),  # 101 + 99 * (75 - 61) / 29
        ("pm2_5", 30.4, 50),
        ("pm2_5", 30.5, 51),
        ("co", 1.1, 51),
        ("co", 1.5, 73),  # 51 + 49 * 0.4 / 0.9 = 72.8
    ],
)
def test_interpolation(pollutant, concentration, expected):
    assert aqi.index_for(pollutant, concentration)[0] == expected


def test_index_never_decreases_with_concentration():
    for pollutant, rule in cpcb.RULES.items():
        step = rule.bands[-1][1] * 1.5 / 3000
        values = [aqi.index_for(pollutant, i * step)[0] for i in range(3001)]
        assert values == sorted(values), pollutant


def test_severe_is_extrapolated_and_capped():
    assert aqi.index_for("pm2_5", 251) == (401, True)
    assert aqi.index_for("pm2_5", 5000) == (500, True)


@pytest.mark.parametrize(
    ("value", "name"), [(50, "Good"), (51, "Satisfactory"), (201, "Poor"), (401, "Severe")]
)
def test_categories(value, name):
    assert aqi.category_for(value) == name


@pytest.mark.parametrize(("pollutant", "required"), [("pm2_5", 16), ("o3", 6)])
def test_hourly_sufficiency(pollutant, required):
    window = cpcb.RULES[pollutant].averaging_hours

    def run(valid):
        series = [None] * (window - valid) + [20.0] * valid
        return aqi.sub_index(pollutant, series, window - 1)

    assert run(required - 1).value is None
    assert run(required).value is not None


def test_only_the_averaging_window_is_used():
    series = [1000.0] * 24 + [30.0] * 24
    assert aqi.sub_index("pm2_5", series, 47).average == 30


def test_missing_values_are_not_zero():
    series = [None] * 8 + [60.0] * 16
    result = aqi.sub_index("pm2_5", series, 23)
    assert (result.average, result.valid_hours) == (60, 16)


def _series(*pollutants):
    return {p: [20.0] * 24 for p in pollutants}


def test_needs_three_pollutants():
    result = aqi.estimate(_series("pm2_5", "no2"), 23)
    assert result.value is None and "at least 3" in result.reason


def test_needs_particulates():
    result = aqi.estimate(_series("no2", "so2", "o3"), 23)
    assert result.value is None and "PM2.5" in result.reason


def test_highest_sub_index_wins():
    series = _series("pm2_5", "no2", "so2")
    series["pm2_5"] = [100.0] * 24
    result = aqi.estimate(series, 23)
    assert result.dominant == "pm2_5"
    assert result.value == result.sub_indices["pm2_5"].value
