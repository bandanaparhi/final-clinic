"""Pharmacy sale pricing, shared by the dispense endpoint and its quote.

The browser runs the same rules in `frontend/services/pharmacyPricing.js`, so the totals
on the sale screen equal what the server records. All money is handled in integer paise
with round-half-up, which both languages compute exactly; change both files together.

Rules
- Stock is counted in units (tablets, ml bottles...). A batch's selling price is per pack
  (strip); `pack_size` units make a pack. Medicines with pack_size 1 are sold per unit.
- The default pack price is the batch selling price (else MRP), capped at MRP; a price typed
  at the counter may be lower but never above MRP.
- A sale quantity is entered as whole packs plus loose units:
      units = packs * pack_size + loose_units
  and stored as units. `split_units` turns units back into (packs, loose units).
- A line sells `units` from one batch at `pack_price` per pack:
      amount = round(units * pack_price / pack_size)
  which equals packs * pack_price + round(loose * pack_price / pack_size) exactly, so the
  pack part and the loose part shown on screen always add up to the line amount.
- Prices are MRP-based and GST-inclusive. GST is reported as the part already included:
      taxable = round(amount * 100 / (100 + rate)),  gst = amount - taxable
- A flat bill discount (0..subtotal) lowers the payable amount; the included GST scales
  with it: gst_total = round(sum(line gst) * net / subtotal).
"""
from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable, List, Optional


def to_paise(rupees) -> int:
    """Rupees (float/str/Decimal) -> integer paise, rounded half-up."""
    if rupees is None:
        return 0
    return int((Decimal(str(rupees)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def to_rupees(paise: int) -> float:
    return round(paise / 100.0, 2)


def _div_half_up(numerator: int, denominator: int) -> int:
    """round(numerator / denominator) half-up, for non-negative integers."""
    return (2 * numerator + denominator) // (2 * denominator)


def line_amount_paise(units: int, pack_size: int, pack_price_paise: int) -> int:
    pack = max(1, int(pack_size or 1))
    return _div_half_up(int(units) * int(pack_price_paise), pack)


def percent_of_paise(amount_paise: int, percent) -> int:
    """`percent` (to 2 decimals) of an amount, rounded half-up. Mirrors percentOfPaise in JS."""
    basis_points = to_paise(percent)
    return _div_half_up(int(amount_paise) * basis_points, 10000)


def batch_price_ceiling_paise(batch) -> int:
    """Highest pack price a batch may be sold at: its MRP (or the selling price if no MRP is set)."""
    mrp = to_paise(getattr(batch, "mrp", None) or 0)
    return mrp if mrp > 0 else to_paise(getattr(batch, "selling_price", None) or 0)


def batch_list_price_paise(batch) -> int:
    """A batch's default pack price: its selling price (else MRP), never above the MRP."""
    selling = to_paise(getattr(batch, "selling_price", None) or 0)
    price = selling if selling > 0 else to_paise(getattr(batch, "mrp", None) or 0)
    return min(price, batch_price_ceiling_paise(batch))


def gst_rate_percent(batch) -> float:
    """A batch's total GST %: gst_rate if set, else IGST, else CGST + SGST."""
    rate = float(getattr(batch, "gst_rate", None) or 0)
    if rate > 0:
        return rate
    igst = float(getattr(batch, "igst_percent", None) or 0)
    if igst > 0:
        return igst
    return float(getattr(batch, "cgst_percent", None) or 0) + float(getattr(batch, "sgst_percent", None) or 0)


def included_gst_paise(amount_paise: int, rate_percent: float) -> int:
    rate_bp = int((Decimal(str(rate_percent or 0)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    if rate_bp <= 0 or amount_paise <= 0:
        return 0
    taxable = _div_half_up(amount_paise * 10000, 10000 + rate_bp)
    return amount_paise - taxable


def bill_totals(line_amounts: Iterable[int], line_gst: Iterable[int], discount_paise: int) -> dict:
    """Subtotal, discount, net payable and included GST for a bill (all paise)."""
    subtotal = sum(line_amounts)
    gst_sum = sum(line_gst)
    discount = max(0, min(int(discount_paise or 0), subtotal))
    net = subtotal - discount
    gst_total = _div_half_up(gst_sum * net, subtotal) if subtotal > 0 else 0
    return {"subtotal": subtotal, "discount": discount, "net": net, "gst": gst_total}


def allocate_paise(total: int, weights: List[int]) -> List[int]:
    """Split ``total`` paise (may be negative) over ``weights``; the parts add up exactly.

    Largest-remainder method, so a bill discount spread over lines (or a line spread over
    batches) never gains or loses a paisa. Zero/negative weights get nothing unless every
    weight is zero, in which case the split is even.
    """
    n = len(weights)
    if n == 0 or total == 0:
        return [0] * n
    positive = [max(0, int(w)) for w in weights]
    base = sum(positive)
    if base <= 0:
        positive, base = [1] * n, n
    sign = -1 if total < 0 else 1
    amount = abs(int(total))
    raw = [amount * w for w in positive]
    parts = [r // base for r in raw]
    leftover = amount - sum(parts)
    order = sorted(range(n), key=lambda i: (raw[i] % base, positive[i], -i), reverse=True)
    for i in order[:leftover]:
        parts[i] += 1
    return [sign * p for p in parts]


def per_pack_paise(amount_paise: int, units: int, pack_size: int) -> Optional[int]:
    """Average price per pack for ``amount`` over ``units``: round(amount * pack / units)."""
    if not units:
        return None
    pack = max(1, int(pack_size or 1))
    sign = -1 if amount_paise < 0 else 1
    return sign * _div_half_up(abs(int(amount_paise)) * pack, int(units))


def units_from_parts(pack_quantity, unit_quantity, pack_size: int) -> Optional[int]:
    """Total stock units for `pack_quantity` whole packs plus `unit_quantity` loose units.

    None when either part is negative or not a whole number, or the total is not positive.
    """
    pack = max(1, int(pack_size or 1))
    try:
        packs = Decimal(str(pack_quantity or 0))
        loose = Decimal(str(unit_quantity or 0))
    except Exception:
        return None
    if packs < 0 or loose < 0 or packs != packs.to_integral_value() or loose != loose.to_integral_value():
        return None
    units = int(packs) * pack + int(loose)
    return units if units > 0 else None


def split_units(units: int, pack_size: int) -> tuple:
    """(whole packs, loose units) for a number of stock units."""
    pack = max(1, int(pack_size or 1))
    units = max(0, int(units or 0))
    if pack == 1:
        return 0, units
    return units // pack, units % pack


def unit_price_paise(pack_price_paise: int, pack_size: int) -> int:
    """Price of one loose unit (display only; amounts always use line_amount_paise)."""
    return line_amount_paise(1, pack_size, pack_price_paise)


def billed_line_paise(item: dict, quantity: float, unit_price: float) -> int:
    """A billing-screen line's amount before discount (frontend/services/billingMath.js linePaise).

    A loose-unit medicine line is priced from the pack price it carries (`stripPrice`), rounded
    once, while its unit price is still that pack price divided by the pack size. Any other
    line is quantity x unit price.
    """
    pack = int(float(item.get("pack_size") or 1))
    strip = to_paise(item.get("stripPrice") or 0)
    if (
        item.get("unit_type") == "unit" and pack > 1 and strip > 0
        and quantity > 0 and float(quantity).is_integer()
        and to_paise(unit_price) == unit_price_paise(strip, pack)
    ):
        return line_amount_paise(int(quantity), pack, strip)
    return to_paise(quantity * unit_price)


def is_medicine_price_line(item: dict) -> bool:
    """A billing line priced from a medicine, so GST is already inside its price (MRP).
    Mirrors isMedicineLine in frontend/services/billingMath.js."""
    category = str(item.get("category") or "").strip().lower()
    return category in ("medicines", "pharmacy") or bool(item.get("medicine_id") or item.get("medicineId"))


def add_on_gst_base_paise(nets: List[int], taxed: List[bool], unlisted_discount: int = 0) -> int:
    """What a bill's GST % applies to: the taxed lines, after their discounts.

    `nets` are line amounts after line discounts; `unlisted_discount` is any bill discount
    not already in the lines, shared over all lines before the taxed ones are added up.
    """
    shares = allocate_paise(unlisted_discount, nets)
    return max(0, sum(net - share for net, share, on in zip(nets, shares, taxed) if on))


def pack_unit_nouns(dosage_form: Optional[str], pack_size: int) -> tuple:
    """(pack noun, unit noun) for labels, e.g. ("strip", "tablet") or ("pack", "unit")."""
    form = (dosage_form or "").strip().lower()
    unit = "tablet" if "tablet" in form else "capsule" if "capsule" in form else "unit"
    pack = "strip" if unit in ("tablet", "capsule") else "pack"
    return pack, unit


def _plural(n: int, noun: str) -> str:
    return f"{n} {noun}{'' if n == 1 else 's'}"


def quantity_label(units: int, pack_size: int, dosage_form: Optional[str] = None) -> str:
    """'2 strips + 5 tablets (25 tablets)', '3 strips (30 tablets)', '7 units'."""
    pack = max(1, int(pack_size or 1))
    pack_noun, unit_noun = pack_unit_nouns(dosage_form, pack)
    if pack == 1:
        return _plural(int(units), unit_noun)
    packs, loose = split_units(units, pack)
    parts = []
    if packs:
        parts.append(_plural(packs, pack_noun))
    if loose or not packs:
        parts.append(_plural(loose, unit_noun))
    label = " + ".join(parts)
    return f"{label} ({_plural(int(units), unit_noun)})" if packs else label


def units_for_quantity(quantity: float, unit_type: Optional[str], pack_size: int) -> Optional[int]:
    """Stock units for a sale quantity, or None if it isn't a whole number of units.

    unit_type "strip" sells packs (half strips are fine when they are whole tablets);
    anything else sells loose units.
    """
    pack = max(1, int(pack_size or 1))
    qty = Decimal(str(quantity))
    units = qty * pack if (unit_type == "strip" and pack > 1) else qty
    if units <= 0 or units != units.to_integral_value():
        return None
    return int(units)
