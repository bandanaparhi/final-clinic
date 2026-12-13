"""Potential profit of the medicine stock on hand, batch by batch.

Potential profit is what the clinic would earn if every sellable unit in stock were sold
at MRP. It is an estimate about unsold stock and is never mixed into actual sales, revenue
or earnings (those come from invoice lines, see ``medicine_sales.py``).

GST basis
- MRP is GST-inclusive (the customer pays it; see ``pharmacy_pricing``).
- A batch's purchase price is GST-inclusive too: supplier prices include GST (confirmed
  by the clinic, December 2026).
- Both sides are compared without GST, at the batch's rate: GST is not profit.

Per batch (prices are per pack, stock is counted in units, ``pack_size`` units per pack):
    mrp_ex_gst per pack       = MRP - GST included in MRP
    cost_ex_gst per pack      = purchase price - GST included in it
    profit per pack           = mrp_ex_gst - cost_ex_gst
    profit per unit           = profit per pack / pack size
    potential profit          = profit per unit x units in stock
To keep it exact the stock-level figures are rounded once, in integer paise:
    mrp_value     = round(units x MRP / pack)
    gst_in_mrp    = GST included in mrp_value
    purchase_value= round(units x purchase price / pack)
    gst_in_purchase = GST included in purchase_value
    profit        = (mrp_value - gst_in_mrp) - (purchase_value - gst_in_purchase)

Which stock counts
- Units are ``batch_quantity``, the stock that dispensing can sell. Free (bonus) units are
  reported separately; dispensing does not sell them today.
- Expired batches (expiry before today, IST) can't be sold: their value is reported
  separately and left out of the sellable totals and the potential profit.
- A batch with no purchase price (0) has unknown cost. It is flagged and left out of the
  purchase value, the profit and the margin; never assumed.
- A batch with no MRP (and no selling price) can't be valued and is flagged.
- MRP falls back to the selling price only when MRP is 0, as the sale ceiling does.
- The GST rate is the batch's rate, exactly as a sale records it.
- Negative margins (purchase price above MRP) are kept as negative numbers.

``margin_percent`` = potential profit / MRP value without GST x 100 (margin on the sale
value, the same basis as the profit).
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, Iterable, List, Optional

from app.core.pharmacy_pricing import (
    gst_rate_percent,
    included_gst_paise,
    line_amount_paise,
    to_paise,
    to_rupees,
)

IST = timezone(timedelta(hours=5, minutes=30))

# Batch status values
SELLABLE = "sellable"
EXPIRED = "expired"
MISSING_COST = "missing_cost"
MISSING_MRP = "missing_mrp"
EMPTY = "empty"


def today_ist() -> date:
    return datetime.now(IST).date()


def _pack_size(batch, medicine) -> int:
    for value in (getattr(batch, "pack_size", None), getattr(medicine, "pack_size", None)):
        try:
            p = int(value or 0)
        except (TypeError, ValueError):
            p = 0
        if p > 0:
            return p
    return 1


def _mrp_paise(batch) -> int:
    mrp = to_paise(getattr(batch, "mrp", None) or 0)
    return mrp if mrp > 0 else to_paise(getattr(batch, "selling_price", None) or 0)


def _percent(numerator: int, denominator: int) -> Optional[float]:
    if denominator <= 0:
        return None
    return round(numerator * 100.0 / denominator, 2)


def batch_potential(batch, medicine=None, today: Optional[date] = None) -> Dict[str, Any]:
    """Potential profit figures of one batch, in paise (``*_p``) plus its status and flags."""
    today = today or today_ist()
    units = max(0, int(getattr(batch, "batch_quantity", 0) or 0))
    free_units = max(0, int(getattr(batch, "free_quantity", 0) or 0))
    pack = _pack_size(batch, medicine)
    purchase_pack = to_paise(getattr(batch, "purchase_price", None) or 0)
    mrp_pack = _mrp_paise(batch)
    rate = gst_rate_percent(batch)
    expiry = getattr(batch, "expiry_date", None)
    expired = bool(expiry and expiry < today)

    flags: List[str] = []
    med_pack = int(getattr(medicine, "pack_size", 0) or 0) if medicine is not None else 0
    if med_pack and med_pack != pack:
        flags.append("pack_size_differs")
    if purchase_pack <= 0:
        flags.append("missing_cost")
    if mrp_pack <= 0:
        flags.append("missing_mrp")
    sell_pack = to_paise(getattr(batch, "selling_price", None) or 0)
    if sell_pack > 0 and to_paise(getattr(batch, "mrp", None) or 0) > 0 and sell_pack > mrp_pack:
        flags.append("selling_above_mrp")

    # Per pack (display): MRP and purchase price, both without their GST.
    mrp_ex_pack = mrp_pack - included_gst_paise(mrp_pack, rate)
    cost_ex_pack = purchase_pack - included_gst_paise(purchase_pack, rate)
    profit_pack = (mrp_ex_pack - cost_ex_pack) if (purchase_pack > 0 and mrp_pack > 0) else None

    # Stock level, rounded once.
    mrp_value = line_amount_paise(units, pack, mrp_pack) if mrp_pack > 0 else 0
    gst_in_mrp = included_gst_paise(mrp_value, rate)
    mrp_ex_value = mrp_value - gst_in_mrp
    purchase_value = line_amount_paise(units, pack, purchase_pack) if purchase_pack > 0 else None
    gst_in_purchase = included_gst_paise(purchase_value or 0, rate)
    profit = (
        mrp_ex_value - (purchase_value - gst_in_purchase)
        if (purchase_value is not None and mrp_pack > 0) else None
    )

    if units <= 0:
        status = EMPTY
    elif expired:
        status = EXPIRED
    elif mrp_pack <= 0:
        status = MISSING_MRP
    elif purchase_pack <= 0:
        status = MISSING_COST
    else:
        status = SELLABLE

    return {
        "status": status,
        "expired": expired,
        "flags": flags,
        "units": units,
        "free_units": free_units,
        "pack_size": pack,
        "gst_percent": rate,
        "purchase_pack_p": purchase_pack,
        "mrp_pack_p": mrp_pack,
        "mrp_ex_gst_pack_p": mrp_ex_pack,
        "profit_pack_p": profit_pack,
        "mrp_value_p": mrp_value,
        "gst_in_mrp_p": gst_in_mrp,
        "mrp_value_ex_gst_p": mrp_ex_value,
        "purchase_value_p": purchase_value,
        "gst_in_purchase_p": gst_in_purchase,
        "profit_p": profit,
    }


def batch_potential_out(bp: Dict[str, Any]) -> Dict[str, Any]:
    """A batch's figures in rupees, for the API."""
    profit_pack = bp["profit_pack_p"]
    profit = bp["profit_p"]
    return {
        "status": bp["status"],
        "expired": bp["expired"],
        "flags": bp["flags"],
        "units": bp["units"],
        "free_units": bp["free_units"],
        "pack_size": bp["pack_size"],
        "gst_percent": bp["gst_percent"],
        "mrp_ex_gst_per_pack": to_rupees(bp["mrp_ex_gst_pack_p"]),
        "profit_per_pack": to_rupees(profit_pack) if profit_pack is not None else None,
        "profit_per_unit": round(profit_pack / bp["pack_size"] / 100.0, 4) if profit_pack is not None else None,
        "mrp_value": to_rupees(bp["mrp_value_p"]),
        "gst_in_mrp": to_rupees(bp["gst_in_mrp_p"]),
        "mrp_value_ex_gst": to_rupees(bp["mrp_value_ex_gst_p"]),
        "purchase_value": to_rupees(bp["purchase_value_p"]) if bp["purchase_value_p"] is not None else None,
        "gst_in_purchase": to_rupees(bp["gst_in_purchase_p"]),
        "potential_profit": to_rupees(profit) if profit is not None else None,
        "margin_percent": _percent(profit, bp["mrp_value_ex_gst_p"]) if profit is not None else None,
    }


class _Totals:
    """Running totals over batches, in paise."""

    def __init__(self) -> None:
        self.sellable_batches = 0
        self.sellable_units = 0
        self.purchase_value = 0
        self.gst_in_purchase = 0
        self.mrp_value = 0
        self.gst_in_mrp = 0
        self.mrp_value_ex_gst = 0
        self.profit = 0
        self.negative_batches = 0
        self.negative_profit = 0
        self.expired_batches = 0
        self.expired_units = 0
        self.expired_purchase_value = 0
        self.expired_mrp_value = 0
        self.expired_uncosted_batches = 0
        self.uncosted_batches = 0
        self.uncosted_units = 0
        self.uncosted_mrp_value = 0
        self.no_mrp_batches = 0
        self.no_mrp_units = 0
        self.free_units = 0
        self.pack_size_differs = 0

    def add(self, bp: Dict[str, Any]) -> None:
        self.free_units += bp["free_units"]
        status = bp["status"]
        if status == EMPTY:
            return
        if "pack_size_differs" in bp["flags"]:
            self.pack_size_differs += 1
        if status == SELLABLE:
            self.sellable_batches += 1
            self.sellable_units += bp["units"]
            self.purchase_value += bp["purchase_value_p"]
            self.gst_in_purchase += bp["gst_in_purchase_p"]
            self.mrp_value += bp["mrp_value_p"]
            self.gst_in_mrp += bp["gst_in_mrp_p"]
            self.mrp_value_ex_gst += bp["mrp_value_ex_gst_p"]
            self.profit += bp["profit_p"]
            if bp["profit_p"] < 0:
                self.negative_batches += 1
                self.negative_profit += bp["profit_p"]
        elif status == EXPIRED:
            self.expired_batches += 1
            self.expired_units += bp["units"]
            self.expired_mrp_value += bp["mrp_value_p"]
            if bp["purchase_value_p"] is None:
                self.expired_uncosted_batches += 1
            else:
                self.expired_purchase_value += bp["purchase_value_p"]
        elif status == MISSING_COST:
            self.uncosted_batches += 1
            self.uncosted_units += bp["units"]
            self.uncosted_mrp_value += bp["mrp_value_p"]
        elif status == MISSING_MRP:
            self.no_mrp_batches += 1
            self.no_mrp_units += bp["units"]

    def merge(self, other: "_Totals") -> None:
        for key, value in vars(other).items():
            setattr(self, key, getattr(self, key) + value)

    def out(self) -> Dict[str, Any]:
        has_sellable = self.sellable_batches > 0
        return {
            "sellable_batches": self.sellable_batches,
            "sellable_units": self.sellable_units,
            "purchase_value": to_rupees(self.purchase_value),
            "gst_in_purchase": to_rupees(self.gst_in_purchase),
            "mrp_value": to_rupees(self.mrp_value),
            "gst_in_mrp": to_rupees(self.gst_in_mrp),
            "mrp_value_ex_gst": to_rupees(self.mrp_value_ex_gst),
            "potential_profit": to_rupees(self.profit) if has_sellable else None,
            "margin_percent": _percent(self.profit, self.mrp_value_ex_gst) if has_sellable else None,
            "negative_margin_batches": self.negative_batches,
            "negative_margin_loss": to_rupees(self.negative_profit),
            "expired": {
                "batches": self.expired_batches,
                "units": self.expired_units,
                "purchase_value": to_rupees(self.expired_purchase_value),
                "mrp_value": to_rupees(self.expired_mrp_value),
                "batches_without_cost": self.expired_uncosted_batches,
            },
            "missing_cost": {
                "batches": self.uncosted_batches,
                "units": self.uncosted_units,
                "mrp_value": to_rupees(self.uncosted_mrp_value),
            },
            "missing_mrp": {"batches": self.no_mrp_batches, "units": self.no_mrp_units},
            "free_units": self.free_units,
            "pack_size_differs_batches": self.pack_size_differs,
        }


def medicine_potential(medicine, today: Optional[date] = None) -> Dict[str, Any]:
    """Batch figures (paise, keyed by batch id) and the medicine's totals (rupees)."""
    today = today or today_ist()
    totals = _Totals()
    batches: Dict[str, Dict[str, Any]] = {}
    for b in getattr(medicine, "batches", None) or []:
        bp = batch_potential(b, medicine, today)
        batches[getattr(b, "id", None)] = bp
        totals.add(bp)
    summary = totals.out()
    summary["has_batches"] = bool(batches)
    return {"batches": batches, "totals": totals, "summary": summary}


def inventory_summary(medicines: Iterable[Any], today: Optional[date] = None) -> Dict[str, Any]:
    """Totals for the whole stock, plus how many medicines carry each flag."""
    today = today or today_ist()
    totals = _Totals()
    medicines_count = 0
    uncosted_medicines = 0
    negative_medicines = 0
    no_batch_medicines = 0
    for med in medicines:
        medicines_count += 1
        mp = medicine_potential(med, today)
        totals.merge(mp["totals"])
        if not mp["summary"]["has_batches"]:
            no_batch_medicines += 1
        if mp["totals"].uncosted_batches:
            uncosted_medicines += 1
        if mp["totals"].profit < 0 and mp["totals"].sellable_batches:
            negative_medicines += 1
    out = totals.out()
    out.update({
        "as_of": today.isoformat(),
        "medicines": medicines_count,
        "medicines_missing_cost": uncosted_medicines,
        "medicines_negative_margin": negative_medicines,
        "medicines_without_batches": no_batch_medicines,
        "basis": "MRP and purchase price include GST, profit compares both without it; expired and uncosted stock excluded",
    })
    return out
