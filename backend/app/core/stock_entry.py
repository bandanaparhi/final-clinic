"""Rules shared by every way stock is typed in: new medicine, new batch and stock-in.

- Stock is counted in units; all prices are per pack of ``pack_size`` units.
- A purchase bill is optional. With a bill number the entry is a "Purchase Bill" entry,
  without one a "Manual Entry". Neither creates a supplier payment or purchase invoice.
- Nothing is invented: a missing purchase price stays 0 (reports flag it as missing),
  and prices are never copied from another batch.
- Each saved entry writes one ``audit_logs`` row. When the form sends ``client_txn_id``
  that row's primary key is derived from it, so a repeated submit can't add stock twice,
  even across server restarts.
"""
import hashlib
import json
import uuid
from datetime import date, datetime
from typing import Any, Dict, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import set_committed_value

from app.core.inventory_valuation import today_ist
from app.core.pharmacy_pricing import to_paise, units_from_parts
from app.models.auth import AuditLog, User
from app.models.pharmacy import Medicine, MedicineBatch

MANUAL = "Manual Entry"
PURCHASE_BILL = "Purchase Bill"


def bad(detail: str, code: int = 400) -> HTTPException:
    return HTTPException(status_code=code, detail=detail)


def clean(value: Optional[str]) -> str:
    return " ".join(str(value or "").split())


def entry_source(invoice_no: Optional[str]) -> str:
    return PURCHASE_BILL if clean(invoice_no) else MANUAL


def movement_type(source: str) -> str:
    # Starts with "Stock In": the reports screen colours movements by that text.
    return f"Stock In ({source})"


def user_name(user: User) -> str:
    return user.full_name or user.username


def new_batch_id(medicine_id: str) -> str:
    return f"BAT-{medicine_id}-{uuid.uuid4().hex[:8]}"


def medicine_key(name: Optional[str], strength: Optional[str], dosage_form: Optional[str]) -> tuple:
    """Two entries with the same key are the same medicine ("Dolo 650mg" = "dolo" + "650 mg")."""
    def squash(text):
        return "".join(ch for ch in str(text or "").casefold() if ch.isalnum())

    base, power = squash(name), squash(strength)
    if power and power not in base:
        base += power
    form = str(dosage_form or "").casefold().replace("/", " ").split()
    return base, (form[0].rstrip("s") if form else "")


def entry_units(pack_quantity, unit_quantity, units, pack_size: int) -> int:
    """Units received, from packs + loose units or a plain unit count (0 when neither)."""
    plain = int(units or 0)
    if pack_quantity is None and unit_quantity is None:
        return plain
    if not pack_quantity and not unit_quantity:
        total = 0
    else:
        total = units_from_parts(pack_quantity, unit_quantity, pack_size)
        if total is None:
            raise bad("Enter whole numbers of packs and loose units.")
    if plain and plain != total:
        raise bad(f"Quantity {plain} doesn't match the packs and loose units entered ({total} units).")
    return total


def parse_date(value, label: str) -> Optional[date]:
    if value is None or value == "":
        return None
    if isinstance(value, date):
        return value
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError:
        raise bad(f"{label} must be a date (YYYY-MM-DD).")


def check_dates(expiry: Optional[date], manufactured: Optional[date]) -> None:
    today = today_ist()
    if expiry and expiry < today:
        raise bad(f"Expiry date {expiry} has passed; expired stock can't be added.")
    if manufactured and manufactured > today:
        raise bad("Manufacturing date can't be in the future.")
    if manufactured and expiry and manufactured >= expiry:
        raise bad("Expiry date must be after the manufacturing date.")


def check_prices(mrp, selling) -> tuple:
    """(MRP, selling price) per pack. Either one stands in for the other when omitted."""
    mrp, selling = float(mrp or 0), float(selling or 0)
    if mrp <= 0 and selling <= 0:
        raise bad("Enter the MRP per pack.")
    mrp = mrp or selling
    selling = selling or mrp
    if to_paise(selling) > to_paise(mrp):
        raise bad(f"Selling price ₹{selling:.2f} can't be above the MRP ₹{mrp:.2f}.")
    return mrp, selling


def gst_split(rate, cgst=0, sgst=0, igst=0) -> Dict[str, float]:
    """The GST columns of a batch. Explicit CGST/SGST/IGST win; else the rate is halved."""
    cgst, sgst, igst = float(cgst or 0), float(sgst or 0), float(igst or 0)
    if cgst or sgst or igst:
        total = igst or (cgst + sgst)
    else:
        total = float(rate or 0)
        cgst = round(total / 2, 2)
        sgst = round(total - cgst, 2)
    if total < 0 or total > 100:
        raise bad("GST must be between 0 and 100%.")
    return {"gst_rate": total, "cgst_percent": cgst, "sgst_percent": sgst, "igst_percent": igst}


def load_for_entry(db: Session, medicine_id: str) -> Medicine:
    """The medicine with its batches, batch rows locked so a sale can't overwrite the addition."""
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise bad(f"Medicine '{medicine_id}' not found", 404)
    if med.status == "Archived":
        raise bad(f"'{med.name}' is archived. Restore it before adding stock.")
    batches = (
        db.query(MedicineBatch)
        .filter(MedicineBatch.medicine_id == medicine_id)
        .order_by(MedicineBatch.expiry_date.asc())
        .with_for_update()
        .all()
    )
    set_committed_value(med, "batches", batches)
    return med


def find_batch(med: Medicine, batch_number: str) -> Optional[MedicineBatch]:
    wanted = clean(batch_number).casefold()
    return next((b for b in med.batches or [] if clean(b.batch_number).casefold() == wanted), None)


def check_pack_size(med: Medicine, pack_size) -> int:
    """Sales are priced per pack of the medicine's size, so every batch must use it."""
    pack = max(1, int(med.pack_size or 1))
    if pack_size and int(pack_size) != pack:
        raise bad(
            f"'{med.name}' is stocked in packs of {pack}. A pack of {pack_size} needs its own medicine entry."
        )
    return pack


def _txn_key(txn_id: str) -> str:
    return f"aud_txn_{txn_id}"


def fingerprint(kind: str, payload, target: str = "") -> str:
    data = payload.model_dump(mode="json", exclude={"client_txn_id"}, exclude_unset=True)
    raw = json.dumps([kind, target, data], sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()


def replay(db: Session, txn_id: Optional[str], print_: str) -> Optional[Dict[str, Any]]:
    """The saved entry's details if this submission was already recorded, else None."""
    if not txn_id:
        return None
    row = db.query(AuditLog).filter(AuditLog.id == _txn_key(txn_id)).first()
    if not row:
        return None
    details = {**(row.details or {}), "medicine_id": row.resource_id}
    if details.get("fingerprint") != print_:
        raise bad("This form was already saved. Close it and open it again to add more stock.", 409)
    return details


def log_entry(db: Session, user: User, med: Medicine, txn_id: Optional[str], print_: str, details: Dict[str, Any]) -> None:
    """The audit row of one entry; it commits with the stock change itself."""
    db.add(AuditLog(
        id=_txn_key(txn_id) if txn_id else f"aud_{uuid.uuid4().hex}",
        user_id=user.id,
        username=user_name(user),
        action="STOCK_ENTRY",
        resource="pharmacy",
        resource_id=med.id,
        details={
            "action_performed": details.get("source", MANUAL),
            "medicine_name": med.name,
            "entered_by_role": user.role,
            "fingerprint": print_,
            **json.loads(json.dumps(details, default=str)),
        },
        created_at=datetime.utcnow(),
    ))
