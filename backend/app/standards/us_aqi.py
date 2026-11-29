"""US AQI categories. The values themselves come from Open-Meteo, not from us."""

STANDARD_ID = "US_AQI"
STANDARD_LABEL = "US AQI (calculated by Open-Meteo, modelled data)"

_BANDS = (
    (50, "Good"),
    (100, "Moderate"),
    (150, "Unhealthy for Sensitive Groups"),
    (200, "Unhealthy"),
    (300, "Very Unhealthy"),
)


def category(value: int) -> str:
    return next((name for high, name in _BANDS if value <= high), "Hazardous")
