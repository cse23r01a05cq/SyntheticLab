"""MongoDB ObjectId parsing and document serialization helpers."""

from datetime import datetime
from typing import Any

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException, status


def parse_object_id(value: str, field_name: str = "id") -> ObjectId:
    """Convert a hex string into a BSON ObjectId or raise HTTP 400."""
    try:
        return ObjectId(value)
    except (InvalidId, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name} format",
        ) from exc


def serialize_value(value: Any) -> Any:
    """Recursively convert BSON types into JSON-safe primitives."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, datetime):
        return value
    if isinstance(value, list):
        return [serialize_value(item) for item in value]
    if isinstance(value, dict):
        return {k: serialize_value(v) for k, v in value.items()}
    return value


def serialize_doc(doc: dict[str, Any]) -> dict[str, Any]:
    """Serialize a MongoDB document by mapping `_id` to `id`."""
    serialized = {k: serialize_value(v) for k, v in doc.items() if k != "_id"}
    if "_id" in doc:
        serialized["id"] = str(doc["_id"])
    return serialized
