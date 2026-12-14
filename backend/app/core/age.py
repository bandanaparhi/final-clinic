"""Patient age for infants and young children, given in months.

`age` / `patient_age` stays the completed years. `age_months` / `patient_age_months` is set
only when the age was given in months, and then years = months // 12.
"""
from typing import Optional

MAX_AGE_MONTHS = 59


def years_from_months(months: int) -> int:
    return months // 12


def months_still_apply(years: Optional[int], months: Optional[int]) -> bool:
    """True when a plain age in years doesn't contradict the recorded months. A form that
    knows nothing about months sends the same years back (or nothing)."""
    return months is not None and (years is None or years == years_from_months(months))
