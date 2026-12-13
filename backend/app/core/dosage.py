"""Prescribed-dose validation. The browser copy is `frontend/services/dosage.js`; change both.

The dose is stored exactly as typed ("0.5 tablet", "1/2 tablet", "2.5 ml") and is never
converted to a number, so it prints as entered. It is the prescribed dose only: pharmacy
quantities and stock are separate and are never derived from it.

- Empty, or words only ("Ointment", "Apply locally"): accepted.
- Anything with a number must be: amount[-amount] [unit] [free text], with amounts above
  zero and a unit from DOSE_UNITS.
"""
import re
from typing import Iterable, Optional

DOSE_UNITS = frozenset("""
tablet tablets tab tabs capsule capsules cap caps ml millilitre millilitres milliliter milliliters l
g gm gms gram grams mg mcg µg microgram micrograms iu unit units u drop drops gtt puff puffs spray sprays
sachet sachets tsp teaspoon teaspoons tbsp tablespoon tablespoons amp amps ampoule ampoules vial vials
injection injections inj application applications patch patches suppository suppositories pessary pessaries
scoop scoops lozenge lozenges respule respules nebule nebules fingertip fingertips cm %
""".split())

_FRACTION_GLYPHS = "½¼¾⅓⅔⅛"
# "1 1/2", "1/2", "1½", "½", "2.5", ".5", "2"
_AMOUNT = rf"(?:\d+\s+\d+/\d+|\d+/\d+|\d*\s?[{_FRACTION_GLYPHS}]|\d+(?:\.\d+)?|\.\d+)"
_DOSE = re.compile(rf"^({_AMOUNT})(?:\s*(?:-|–|to\b)\s*({_AMOUNT}))?\s*(.*)$", re.IGNORECASE)
_HAS_AMOUNT = re.compile(rf"[0-9{_FRACTION_GLYPHS}]")
_UNIT = re.compile(r"^(%|[A-Za-zµ]+)")


def _is_positive(amount: str) -> bool:
    if any(g in amount for g in _FRACTION_GLYPHS):
        return True
    if "/" in amount:
        numerator, denominator = amount.split()[-1].split("/")
        whole = amount.split()[0] if len(amount.split()) > 1 else "0"
        return int(denominator) > 0 and (int(numerator) > 0 or int(whole) > 0)
    return float(amount) > 0


def dosage_error(value) -> Optional[str]:
    """Why `value` is not an acceptable dose, or None when it is."""
    text = "" if value is None else str(value).strip()
    if not text:
        return None
    if text[0] in "-−":
        return "a dose cannot be negative"
    if not _HAS_AMOUNT.search(text):
        return None
    match = _DOSE.match(text)
    if not match:
        return "start with the amount, e.g. 0.5 tablet or 5 ml"
    first, second, rest = match.groups()
    if not _is_positive(first) or (second and not _is_positive(second)):
        return "the amount must be more than zero"
    if rest:
        unit = _UNIT.match(rest)
        if not unit:
            return "that amount is not a valid number"
        if unit.group(1).lower() not in DOSE_UNITS:
            return f"'{unit.group(1)}' is not a supported dosage unit"
    return None


def prescription_dosage_error(prescriptions: Optional[Iterable], stored: Optional[Iterable] = None) -> Optional[str]:
    """First dosage problem in a prescription list. Doses already saved on the record pass,
    so an old entry can't block an unrelated edit."""
    kept = {str(p.get("dosage")) for p in (stored or []) if isinstance(p, dict)}
    for item in prescriptions or []:
        if not isinstance(item, dict) or str(item.get("dosage")) in kept:
            continue
        error = dosage_error(item.get("dosage"))
        if error:
            return f"Dosage '{item.get('dosage')}' for {item.get('medicine_name') or 'a medicine'}: {error}."
    return None
