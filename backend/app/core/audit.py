"""Field-level edit history, stored in the existing `audit_logs` table.

An edit is one `audit_logs` row:
    action      e.g. "APPOINTMENT_EDIT", "CONSULTATION_EDIT"
    resource    e.g. "appointments", "consultations"
    resource_id the record's own ID (unchanged by the edit)
    user_id / username / created_at   who edited it, and when
    details     {"reason": "...", "changes": [{"field", "previous", "new"}, ...], ...}

No schema change is needed: `details` is a JSON column.
"""
import json
import uuid
from datetime import datetime
from typing import Any, Dict, Iterable, List, Optional

from sqlalchemy.orm import Session

from app.models.auth import AuditLog, User


def _normalized(value: Any) -> Any:
    """Compare JSON-ish values by content (dict key order and None vs '' don't count as edits)."""
    if value is None or value == "":
        return None
    if isinstance(value, (dict, list)):
        return json.dumps(value, sort_keys=True, default=str)
    return value


def field_changes(before: Dict[str, Any], after: Dict[str, Any], fields: Iterable[str]) -> List[Dict[str, Any]]:
    """[{field, previous, new}] for each field whose value actually changed."""
    changes = []
    for field in fields:
        old, new = before.get(field), after.get(field)
        if _normalized(old) != _normalized(new):
            changes.append({"field": field, "previous": old, "new": new})
    return changes


def record_edit(
    db: Session,
    user: User,
    action: str,
    resource: str,
    resource_id: str,
    changes: List[Dict[str, Any]],
    reason: Optional[str],
    extra: Optional[Dict[str, Any]] = None,
) -> None:
    """Add the audit row to the current transaction (it commits with the edit itself)."""
    db.add(AuditLog(
        id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{uuid.uuid4().hex[:6]}",
        user_id=user.id,
        username=user.username,
        action=action,
        resource=resource,
        resource_id=resource_id,
        details={
            "reason": reason,
            "changes": json.loads(json.dumps(changes, default=str)),
            "edited_by_name": user.full_name or user.username,
            "edited_by_role": user.role,
            **(extra or {}),
        },
        created_at=datetime.utcnow(),
    ))


def edit_history(db: Session, resource: str, resource_id: str, actions: Iterable[str]) -> List[Dict[str, Any]]:
    """Edit entries for one record, newest first."""
    rows = (
        db.query(AuditLog)
        .filter(
            AuditLog.resource == resource,
            AuditLog.resource_id == resource_id,
            AuditLog.action.in_(list(actions)),
        )
        .order_by(AuditLog.created_at.desc())
        .limit(200)
        .all()
    )
    history = []
    for row in rows:
        details = row.details or {}
        history.append({
            "id": row.id,
            "action": row.action,
            "edited_at": row.created_at,
            "user_id": row.user_id,
            "username": row.username,
            "edited_by_name": details.get("edited_by_name") or row.username,
            "edited_by_role": details.get("edited_by_role"),
            "reason": details.get("reason"),
            "changes": details.get("changes") or [],
        })
    return history
