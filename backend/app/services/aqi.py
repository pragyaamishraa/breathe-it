"""Pure AQI maths. No I/O."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

from app.standards import cpcb


@dataclass(frozen=True)
class SubIndex:
    pollutant: str
    average: float | None
    valid_hours: int
    value: int | None
    extrapolated: bool = False


@dataclass(frozen=True)
class AqiResult:
    value: int | None
    category: str | None
    dominant: str | None
    reason: str | None
    sub_indices: dict[str, SubIndex]


def round_half_up(value: float, decimals: int = 0) -> float:
    step = Decimal(1).scaleb(-decimals)
    return float(Decimal(str(value)).quantize(step, rounding=ROUND_HALF_UP))


def category_for(value: int) -> str:
    for (_, high), name in zip(cpcb.INDEX_BANDS, cpcb.CATEGORIES, strict=True):
        if value <= high:
            return name
    return cpcb.CATEGORIES[-1]


def index_for(pollutant: str, concentration: float) -> tuple[int, bool]:
    """Sub-index for an averaged concentration, and whether it was extrapolated.

    The report gives no upper concentration for Severe. Our convention: continue the
    Very Poor slope from the Severe threshold and cap at 500.
    """
    rule = cpcb.RULES[pollutant]
    c = round_half_up(max(concentration, 0.0), rule.decimals)
    for (low, high), (index_low, index_high) in zip(rule.bands, cpcb.INDEX_BANDS, strict=False):
        if c <= high:
            index = index_low + (index_high - index_low) * (c - low) / (high - low)
            return int(round_half_up(max(index, index_low))), False
    low, high = rule.bands[-1]
    index = 400 + 100 * (c - high) / (high - low)
    return int(round_half_up(min(max(index, 401), 500))), True


def sub_index(pollutant: str, series: Sequence[float | None], end: int) -> SubIndex:
    """Sub-index from the hourly window ending at position `end` (inclusive)."""
    rule = cpcb.RULES[pollutant]
    window = series[max(0, end - rule.averaging_hours + 1) : end + 1]
    valid = [v for v in window if v is not None]
    if len(valid) < rule.required_hours:
        return SubIndex(pollutant, None, len(valid), None)
    average = sum(valid) / len(valid)
    value, extrapolated = index_for(pollutant, average)
    return SubIndex(
        pollutant, round_half_up(average, rule.decimals), len(valid), value, extrapolated
    )


def overall(sub_indices: Mapping[str, SubIndex]) -> AqiResult:
    subs = dict(sub_indices)
    usable = {name: s.value for name, s in subs.items() if s.value is not None}
    reasons = []
    if len(usable) < cpcb.MIN_POLLUTANTS:
        reasons.append(
            f"only {len(usable)} pollutant(s) have enough hourly data; "
            f"at least {cpcb.MIN_POLLUTANTS} are needed"
        )
    if not any(p in usable for p in cpcb.PARTICULATES):
        reasons.append("neither PM2.5 nor PM10 has enough hourly data")
    if reasons:
        return AqiResult(None, None, None, f"Not enough data: {' and '.join(reasons)}.", subs)
    dominant = max(usable, key=usable.__getitem__)
    value = usable[dominant]
    return AqiResult(value, category_for(value), dominant, None, subs)


def estimate(series: Mapping[str, Sequence[float | None]], end: int) -> AqiResult:
    """`series` holds contiguous hourly values; CO must already be in mg/m3."""
    return overall(
        {p: sub_index(p, values, end) for p, values in series.items() if p in cpcb.RULES}
    )
