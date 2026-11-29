"""Indian National AQI breakpoints (CPCB, 2014).

Source: CPCB "National Air Quality Index" report, Table 3.11, copy hosted by NIUA:
https://smartnet.niua.org/sites/default/files/resources/Air%20Quality%20Index.pdf
Cross-checked with https://ies.gov.in/arthapedia/concept/national-air-quality-index

Concentrations are ug/m3, except CO which is mg/m3. Pb is omitted: no data source.
"""

from dataclasses import dataclass

STANDARD_ID = "IN_CPCB_ESTIMATE"
STANDARD_LABEL = "Estimated Indian AQI (CPCB method, modelled data)"

CATEGORIES = ("Good", "Satisfactory", "Moderately Polluted", "Poor", "Very Poor", "Severe")
INDEX_BANDS = ((0, 50), (51, 100), (101, 200), (201, 300), (301, 400), (401, 500))


@dataclass(frozen=True)
class PollutantRule:
    averaging_hours: int
    required_hours: int
    decimals: int
    unit: str
    # (low, high) for the first five categories. Severe is anything above the last high.
    bands: tuple[tuple[float, float], ...]


def _daily(bands: tuple[tuple[float, float], ...]) -> PollutantRule:
    # 16 of 24 hours is the CPCB minimum for a sub-index.
    return PollutantRule(24, 16, 0, "µg/m³", bands)


# Requiring 6 of 8 hours is this project's own rule for 8-hour pollutants.
RULES: dict[str, PollutantRule] = {
    "pm2_5": _daily(((0, 30), (31, 60), (61, 90), (91, 120), (121, 250))),
    "pm10": _daily(((0, 50), (51, 100), (101, 250), (251, 350), (351, 430))),
    "no2": _daily(((0, 40), (41, 80), (81, 180), (181, 280), (281, 400))),
    "so2": _daily(((0, 40), (41, 80), (81, 380), (381, 800), (801, 1600))),
    "nh3": _daily(((0, 200), (201, 400), (401, 800), (801, 1200), (1200, 1800))),
    "o3": PollutantRule(8, 6, 0, "µg/m³", ((0, 50), (51, 100), (101, 168), (169, 208), (209, 748))),
    "co": PollutantRule(8, 6, 1, "mg/m³", ((0, 1.0), (1.1, 2.0), (2.1, 10), (10, 17), (17, 34))),
}

MIN_POLLUTANTS = 3
PARTICULATES = ("pm2_5", "pm10")
