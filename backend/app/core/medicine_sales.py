"""Medicine-wise and patient-wise sales figures, worked out from invoice lines.

One place for the line maths used by the pharmacy report, the financial report, billing
analytics and the dashboard, so the same sale gives the same quantity, discount, GST,
cost and profit everywhere.

How an invoice adds up (true for every invoice the app writes):

    net_payable = sum(line "total") + tax - adjustment

- A line's ``total`` is after its own discount.
- ``tax`` is GST added on top of the bill (billing screen, e.g. 5%).
- ``adjustment`` is any invoice-level discount or rounding not already in the lines
  (older counter sales kept their discount only on the invoice).

The adjustment and the tax are split across the invoice's lines in proportion to the
line totals, to the paisa, so the figures of all lines add up to ``net_payable``.

Per medicine line (all money in integer paise):
- ``units``: tablets / bottles actually taken from stock (from the batches deducted).
- ``gross`` = net + discount; ``discount`` = line discount + its share of the adjustment.
- ``net``: the sale value after all discounts, before add-on tax. On counter sales
  (prices GST-inclusive) it still contains the included GST.
- ``gst``: GST recorded on the line (counter sales, included in MRP) or else the line's
  share of the invoice's add-on tax.
- ``amount`` = net + add-on tax share = what the patient was billed for the line.
- ``taxable`` = net sales excluding GST = ``amount - gst``.
- ``cost``: units x the deducted batch's purchase price per pack / pack size, as recorded
  on the sale line at the time of sale, minus the GST included in it (supplier prices are
  GST-inclusive; the rate is the one recorded on the sale). ``None`` when no cost was recorded (never
  estimated from today's prices or an assumed margin).
- ``profit`` = taxable - cost (GST is not profit). ``None`` when the cost is unknown.

Batch detail: a line that took stock from several batches is split by batch (by the
amount charged per batch, else by units), so batch rows add up to the line exactly.
A batch's MRP is the one recorded on the sale; for older sales it is the batch's printed
MRP from ``medicine_batches`` (fixed per batch), when that batch still exists.

Money is handled in integer paise with round-half-up, like ``pharmacy_pricing``.
"""
from __future__ import annotations

from typing import Any, Dict, Iterable, List, Optional

from app.core.pharmacy_pricing import (
    allocate_paise,
    included_gst_paise,
    line_amount_paise,
    per_pack_paise,
    to_paise,
)

# Kept for older imports (pharmacy.py splits a bill discount over its lines with it).
_allocate = allocate_paise

# Invoices with these statuses are not sales (business rule: excluded from revenue).
NON_SALE_STATUSES = {"cancelled", "canceled", "refunded", "draft", "void"}
MEDICINE_CATEGORIES = ("med", "pharm")
CONSULT_WORDS = ("consult", "doctor", "opd")


def is_sale_invoice(invoice) -> bool:
    return (getattr(invoice, "payment_status", "") or "").strip().lower() not in NON_SALE_STATUSES


def is_pharmacy_invoice(invoice) -> bool:
    return (
        (getattr(invoice, "invoice_type", "") or "") in ("Pharmacy", "Medicines")
        or (getattr(invoice, "id", "") or "").startswith("DSP-")
    )


def is_consultation_line(item: dict) -> bool:
    cat = (item.get("category") or "").strip().lower()
    desc = (item.get("description") or item.get("name") or "").strip().lower()
    return any(k in cat for k in CONSULT_WORDS) or any(
        k in desc for k in ("consult", "doctor", "opd fee", "consultation fee")
    )


def is_medicine_line(item: dict, invoice=None) -> bool:
    """Decided by the line itself: a service or lab test billed on a pharmacy invoice is
    not a medicine."""
    if not isinstance(item, dict) or is_consultation_line(item):
        return False
    if item.get("medicine_id") or item.get("medicineId"):
        return True
    if item.get("service_id") or item.get("lab_test_id"):
        return False
    cat = (item.get("category") or "").strip().lower()
    if cat:
        return any(k in cat for k in MEDICINE_CATEGORIES)
    # A line that says nothing about itself (no category or id) on a pharmacy invoice.
    return bool(invoice is not None and is_pharmacy_invoice(invoice))


def _int(value, default=0) -> int:
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return default


def _pack_of(*candidates) -> int:
    for c in candidates:
        p = _int(c, 0)
        if p > 0:
            return p
    return 1


def _positive_paise(value) -> Optional[int]:
    """Paise for a recorded price, or None when it is missing or not above zero."""
    if value in (None, ""):
        return None
    try:
        p = to_paise(value)
    except Exception:
        return None
    return p if p > 0 else None


def _line_units(item: dict, deducted: List[dict], pack: int) -> int:
    if deducted:
        return sum(max(0, _int(d.get("quantity"))) for d in deducted)
    for key in ("units", "units_to_deduct"):
        if item.get(key) not in (None, "", 0):
            return max(0, _int(item.get(key)))
    qty = float(item.get("quantity") or 0)
    unit_type = (item.get("unit_type") or item.get("billedUnit") or "").strip().lower()
    if unit_type == "strip" and pack > 1:
        return max(0, int(round(qty * pack)))
    return max(0, int(round(qty)))


def _recorded_cost(rec: dict, units: int, pack: int, rate=0) -> Optional[int]:
    """Purchase cost recorded on a sale (``cost`` in rupees, or ``unit_cost`` per pack),
    without the GST included in it. ``rate`` is the line's GST %, used when the record
    has none of its own."""
    cost = _positive_paise(rec.get("cost"))
    if cost is None:
        unit_cost = _positive_paise(rec.get("unit_cost"))
        if unit_cost is None or units <= 0:
            return None
        cost = line_amount_paise(units, pack, unit_cost)
    if rec.get("gst_percent") is not None:
        rate = rec.get("gst_percent")
    return cost - included_gst_paise(cost, rate or 0)


def _batch_mrp(rec: dict, batches_by_id: Dict[str, Any]) -> Optional[int]:
    mrp = _positive_paise(rec.get("mrp"))
    if mrp is None and rec.get("batch_id") and batches_by_id:
        mrp = _positive_paise(getattr(batches_by_id.get(rec.get("batch_id")), "mrp", None))
    return mrp


def _line_total_paise(item: dict) -> int:
    return to_paise(item.get("total") if item.get("total") is not None else item.get("total_price") or 0)


def adjustment_shares(invoice) -> List[int]:
    """Each line's share (paise) of the invoice-level discount or rounding, so a line's
    total minus its share adds up, with the add-on tax, to ``net_payable``. One entry per
    dict line of ``invoice.items``."""
    items = [it for it in (getattr(invoice, "items", None) or []) if isinstance(it, dict)]
    totals = [_line_total_paise(it) for it in items]
    net_payable = getattr(invoice, "net_payable", None)
    if net_payable is None or not any(totals):
        return [0] * len(items)
    tax = to_paise(getattr(invoice, "tax", 0) or 0)
    return allocate_paise(sum(totals) + tax - to_paise(net_payable), totals)


def analyse_invoice(
    invoice, medicines_by_id: Dict[str, Any], batches_by_id: Optional[Dict[str, Any]] = None
) -> List[Dict[str, Any]]:
    """Medicine lines of one invoice with units, money (paise) and batch split."""
    items = [it for it in (getattr(invoice, "items", None) or []) if isinstance(it, dict)]
    if not items:
        return []
    batches_by_id = batches_by_id or {}

    totals = [_line_total_paise(it) for it in items]
    tax = to_paise(getattr(invoice, "tax", 0) or 0)
    adj_parts = adjustment_shares(invoice)
    nets = [t - a for t, a in zip(totals, adj_parts)]
    # The bill's GST % is not charged on lines whose price already includes GST (medicines
    # billed since that rule, and counter sales). Older medicine lines carry no mark and
    # keep their share, so stored invoices read as they were billed.
    taxed = [0 if it.get("gst_included") else n for it, n in zip(items, nets)]
    tax_parts = allocate_paise(tax, taxed if any(taxed) else nets)

    lines = []
    for idx, it in enumerate(items):
        if not is_medicine_line(it, invoice):
            continue
        med_id = it.get("medicine_id") or it.get("medicineId")
        med = medicines_by_id.get(med_id) if med_id else None
        deducted = [d for d in (it.get("deducted_batches") or []) if isinstance(d, dict)]
        item_pack = _pack_of(it.get("pack_size"), getattr(med, "pack_size", None))
        units = _line_units(it, deducted, item_pack)

        net = nets[idx]
        discount = to_paise(it.get("discount") or 0) + adj_parts[idx]
        gst_included = it.get("gst_amount") is not None
        if gst_included:
            gst = to_paise(it.get("gst_amount"))
            if adj_parts[idx] and totals[idx]:
                gst = (2 * gst * net + totals[idx]) // (2 * totals[idx])
        else:
            gst = tax_parts[idx]
        amount = net + tax_parts[idx]
        taxable = net - gst if gst_included else net

        # Batch split: cost frozen at the time of sale; money split by batch amount (or units).
        if deducted:
            sources = [{
                "batch_id": d.get("batch_id"),
                "batch_number": d.get("batch_number") or it.get("batch_number") or it.get("batch_no"),
                "units": max(0, _int(d.get("quantity"))),
                "pack_size": _pack_of(d.get("pack_size"), item_pack),
                "rec": d,
            } for d in deducted]
            weights = [to_paise(d["amount"]) if d.get("amount") is not None else max(0, _int(d.get("quantity"))) for d in deducted]
        else:
            # No batch detail: only a cost recorded on the line itself counts (never today's price).
            sources = [{
                "batch_id": it.get("batch_id"),
                "batch_number": it.get("batch_number") or it.get("batch_no"),
                "units": units,
                "pack_size": item_pack,
                "rec": it,
            }]
            weights = [1]

        splits = {key: allocate_paise(value, weights) for key, value in (("net", net), ("discount", discount), ("gst", gst), ("tax", tax_parts[idx]))}
        batches = []
        cost: Optional[int] = 0
        for j, src in enumerate(sources):
            b_cost = _recorded_cost(src["rec"], src["units"], src["pack_size"], it.get("gst_percent"))
            if b_cost is None:
                cost = None
            elif cost is not None:
                cost += b_cost
            b_net, b_disc, b_gst = splits["net"][j], splits["discount"][j], splits["gst"][j]
            batches.append({
                "batch_id": src["batch_id"],
                "batch_number": src["batch_number"],
                "units": src["units"],
                "pack_size": src["pack_size"],
                "gross": b_net + b_disc,
                "discount": b_disc,
                "net": b_net,
                "gst": b_gst,
                # Same identities as the line: amount = net + add-on tax, gross - discount = net.
                "amount": b_net + splits["tax"][j],
                "taxable": b_net - b_gst if gst_included else b_net,
                "cost": b_cost,
                "purchase_pack_price": _positive_paise(src["rec"].get("unit_cost")),
                "mrp": _batch_mrp(src["rec"], batches_by_id),
            })

        name = (getattr(med, "name", None) or it.get("description") or it.get("name") or "Medicine").strip()
        lines.append({
            "index": idx,
            "medicine_id": med_id,
            "name": name,
            "description": it.get("description") or name,
            "units": units,
            "pack_size": item_pack,
            "gross": net + discount,
            "discount": discount,
            "net": net,
            "gst": gst,
            "gst_included": gst_included,
            "amount": amount,
            "taxable": taxable,
            "cost": cost,
            "profit": (taxable - cost) if cost is not None else None,
            "batches": batches,
        })
    return lines


def _r(paise: Optional[int]) -> Optional[float]:
    return None if paise is None else round(paise / 100.0, 2)


def _pct(part: int, whole: int) -> Optional[float]:
    return round(part * 100.0 / whole, 1) if whole > 0 else None


def _range(values: set) -> Optional[Dict[str, float]]:
    vals = sorted(v for v in values if v is not None)
    return {"min": _r(vals[0]), "max": _r(vals[-1])} if vals else None


MONEY_KEYS = ("gross", "discount", "net", "gst", "amount", "taxable")


def _new_money() -> Dict[str, Any]:
    return {**{k: 0 for k in MONEY_KEYS}, "units": 0, "cost": 0, "taxable_known": 0, "units_known": 0,
            "taxable_unknown": 0, "lines_without_cost": 0}


def _add_line(acc: Dict[str, Any], ln: Dict[str, Any]) -> None:
    for k in MONEY_KEYS:
        acc[k] += ln[k]
    acc["units"] += ln["units"]
    if ln["cost"] is None:
        acc["lines_without_cost"] += 1
        acc["taxable_unknown"] += ln["taxable"]
    else:
        acc["cost"] += ln["cost"]
        acc["taxable_known"] += ln["taxable"]
        acc["units_known"] += ln["units"]


def _profit_fields(acc: Dict[str, Any]) -> Dict[str, Any]:
    """Profit over the lines whose cost is known; how much is not covered is reported."""
    has_known = acc["taxable_known"] != 0 or acc["units_known"] > 0
    profit = acc["taxable_known"] - acc["cost"] if has_known else None
    return {
        "cost": _r(acc["cost"]),
        "profit": _r(profit),
        "margin_percent": _pct(profit, acc["taxable_known"]) if profit is not None else None,
        "lines_without_cost": acc["lines_without_cost"],
        "net_sales_without_cost": _r(acc["taxable_unknown"]),
        "profit_complete": acc["lines_without_cost"] == 0,
    }


def medicine_and_patient_summaries(
    invoices: Iterable,
    medicines_by_id: Dict[str, Any],
    only_medicine_ids: Optional[set] = None,
    batches_by_id: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Medicine-wise sales and patient-wise purchases over the given invoices.

    Cancelled, refunded and draft invoices are skipped. ``only_medicine_ids`` limits the
    figures to those medicines (e.g. a category filter). ``batches_by_id`` supplies the
    printed MRP of batches for sales that did not record it.
    """
    meds: Dict[str, Dict[str, Any]] = {}
    patients: Dict[str, Dict[str, Any]] = {}
    totals = _new_money()

    for inv in invoices:
        if not is_sale_invoice(inv):
            continue
        lines = analyse_invoice(inv, medicines_by_id, batches_by_id)
        if only_medicine_ids is not None:
            lines = [ln for ln in lines if ln["medicine_id"] in only_medicine_ids]
        if not lines:
            continue

        for ln in lines:
            key = ln["medicine_id"] or f"name:{ln['name'].lower()}"
            m = meds.setdefault(key, {
                **_new_money(), "medicine_id": ln["medicine_id"], "name": ln["name"], "pack_size": ln["pack_size"],
                "invoices": set(), "batches": {},
            })
            _add_line(m, ln)
            _add_line(totals, ln)
            m["invoices"].add(inv.id)
            for b in ln["batches"]:
                bkey = b["batch_id"] or b["batch_number"] or "—"
                mb = m["batches"].setdefault(bkey, {
                    **_new_money(), "batch_id": b["batch_id"], "batch_number": b["batch_number"] or "—",
                    "pack_size": b["pack_size"], "purchase_prices": set(), "mrps": set(),
                })
                _add_line(mb, b)
                if b["purchase_pack_price"] is not None:
                    mb["purchase_prices"].add(b["purchase_pack_price"])
                if b["mrp"] is not None:
                    mb["mrps"].add(b["mrp"])

        # Patient-wise: by patient ID only (walk-in counter sales share the WALK-IN id).
        pid = (getattr(inv, "patient_id", None) or "").strip() or "UNKNOWN"
        p = patients.setdefault(pid, {
            **_new_money(),
            "patient_id": pid,
            "patient_name": "Walk-in customers" if pid.upper() == "WALK-IN" else (inv.patient_name or "—"),
            "patient_phone": getattr(inv, "patient_phone", None) or "",
            "invoices": [], "bill_amount": 0, "paid": 0, "due": 0,
        })
        inv_acc = _new_money()
        for ln in lines:
            _add_line(p, ln)
            _add_line(inv_acc, ln)
        bill = to_paise(inv.net_payable or 0)
        paid = to_paise(inv.amount_paid or 0)
        due = to_paise(inv.balance_due or 0)
        p["bill_amount"] += bill
        p["paid"] += paid
        p["due"] += due
        p["invoices"].append({
            "invoice_id": inv.id,
            "date": inv.date or (inv.created_at.strftime("%Y-%m-%d") if getattr(inv, "created_at", None) else None),
            "patient_name": inv.patient_name,
            "status": inv.payment_status,
            "medicine_gross": _r(inv_acc["gross"]),
            "medicine_discount": _r(inv_acc["discount"]),
            "medicine_gst": _r(inv_acc["gst"]),
            "medicine_amount": _r(inv_acc["amount"]),
            "medicine_net_sales": _r(inv_acc["taxable"]),
            **{f"medicine_{k}": v for k, v in _profit_fields(inv_acc).items() if k in ("cost", "profit", "margin_percent")},
            "bill_amount": _r(bill),
            "paid": _r(paid),
            "due": _r(due),
            "items": [
                {"medicine_id": ln["medicine_id"], "name": ln["name"], "units": ln["units"],
                 "batch_numbers": [b["batch_number"] for b in ln["batches"] if b["batch_number"]],
                 "discount": _r(ln["discount"]), "gst": _r(ln["gst"]), "amount": _r(ln["amount"]),
                 "net_sales": _r(ln["taxable"]), "cost": _r(ln["cost"]), "profit": _r(ln["profit"]),
                 "margin_percent": _pct(ln["profit"], ln["taxable"]) if ln["profit"] is not None else None}
                for ln in lines
            ],
        })

    medicine_rows = []
    for m in meds.values():
        pack = m["pack_size"]
        batches = []
        purchase_all, mrp_all = set(), set()
        for b in m["batches"].values():
            purchase_all |= b["purchase_prices"]
            mrp_all |= b["mrps"]
            b_pack = b["pack_size"]
            batches.append({
                "batch_id": b["batch_id"],
                "batch_number": b["batch_number"],
                "pack_size": b_pack,
                "units": b["units"],
                "purchase_price": _range(b["purchase_prices"]),
                "mrp": _range(b["mrps"]),
                # Price actually charged per pack before the bill discount, and per unit.
                "avg_pack_price": _r(per_pack_paise(b["gross"], b["units"], b_pack)),
                "avg_unit_price": _r(per_pack_paise(b["gross"], b["units"], 1)),
                "avg_unit_cost": _r(per_pack_paise(b["cost"], b["units_known"], 1)) if b["units_known"] else None,
                "gross_sales": _r(b["gross"]),
                "discount": _r(b["discount"]),
                "gst": _r(b["gst"]),
                "billed_amount": _r(b["amount"]),
                "net_sales": _r(b["taxable"]),
                **_profit_fields(b),
            })
        batches.sort(key=lambda x: -x["billed_amount"])
        medicine_rows.append({
            "medicine_id": m["medicine_id"],
            "name": m["name"],
            "pack_size": pack,
            "units_sold": m["units"],
            "invoice_count": len(m["invoices"]),
            "batch_numbers": [b["batch_number"] for b in batches],
            "purchase_price": _range(purchase_all),
            "mrp": _range(mrp_all),
            "avg_pack_price": _r(per_pack_paise(m["gross"], m["units"], pack)),
            "avg_unit_price": _r(per_pack_paise(m["gross"], m["units"], 1)),
            "avg_pack_cost": _r(per_pack_paise(m["cost"], m["units_known"], pack)) if m["units_known"] else None,
            "gross_sales": _r(m["gross"]),
            "discount": _r(m["discount"]),
            "gst": _r(m["gst"]),
            "billed_amount": _r(m["amount"]),
            "net_sales": _r(m["taxable"]),
            **_profit_fields(m),
            "batches": batches,
        })
    medicine_rows.sort(key=lambda x: -x["billed_amount"])

    patient_rows = []
    for p in patients.values():
        p["invoices"].sort(key=lambda x: (x["date"] or "", x["invoice_id"]), reverse=True)
        pf = _profit_fields(p)
        patient_rows.append({
            "patient_id": p["patient_id"],
            "patient_name": p["patient_name"],
            "patient_phone": p["patient_phone"],
            "invoice_count": len(p["invoices"]),
            "medicine_units": p["units"],
            "medicine_gross": _r(p["gross"]),
            "medicine_discount": _r(p["discount"]),
            "medicine_gst": _r(p["gst"]),
            "medicine_amount": _r(p["amount"]),
            "medicine_net_sales": _r(p["taxable"]),
            "medicine_net_sales_with_cost": _r(p["taxable_known"]),
            "medicine_cost": pf["cost"],
            "medicine_profit": pf["profit"],
            "margin_percent": pf["margin_percent"],
            "lines_without_cost": pf["lines_without_cost"],
            "bill_amount": _r(p["bill_amount"]),
            "paid": _r(p["paid"]),
            "due": _r(p["due"]),
            "last_purchase": p["invoices"][0]["date"] if p["invoices"] else None,
            "invoices": p["invoices"],
        })
    patient_rows.sort(key=lambda x: (-x["due"], -x["medicine_amount"]))

    return {
        "medicine_sales": medicine_rows,
        "patient_purchases": patient_rows,
        "totals": {
            "units_sold": totals["units"],
            "gross_sales": _r(totals["gross"]),
            "discount": _r(totals["discount"]),
            "gst": _r(totals["gst"]),
            "billed_amount": _r(totals["amount"]),
            "net_sales": _r(totals["taxable"]),
            **_profit_fields(totals),
            "bill_amount": _r(sum(p["bill_amount"] for p in patients.values())),
            "paid": _r(sum(p["paid"] for p in patients.values())),
            "due": _r(sum(p["due"] for p in patients.values())),
        },
    }


def medicine_totals(invoices: Iterable, medicines_by_id: Dict[str, Any]) -> Dict[str, Any]:
    """Medicine revenue, cost and profit (paise) over sale invoices, for analytics cards.

    ``revenue`` is the medicine sale value after discounts (``net``, as billed before
    add-on tax), ``profit`` = net sales ex-GST - cost over the lines with a recorded cost.
    """
    acc = _new_money()
    for inv in invoices:
        if is_sale_invoice(inv):
            for ln in analyse_invoice(inv, medicines_by_id):
                _add_line(acc, ln)
    profit = acc["taxable_known"] - acc["cost"]
    return {
        "revenue": acc["net"],
        "net_sales": acc["taxable"],
        "cost": acc["cost"],
        "profit": profit,
        "margin_percent": _pct(profit, acc["taxable_known"]) or 0.0,
        "lines_without_cost": acc["lines_without_cost"],
        "units": acc["units"],
    }
