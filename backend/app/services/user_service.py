"""User account registration, authentication, and profile management service."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.core.config import get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.auth import (
    PasswordChangeRequest,
    TokenResponse,
    UserLoginRequest,
    UserPreferences,
    UserPublic,
    UserRegisterRequest,
    UserUpdateRequest,
)


def _to_public_user(user_doc: dict[str, Any]) -> UserPublic:
    prefs = user_doc.get("preferences") or {}
    return UserPublic(
        id=user_doc["id"],
        email=user_doc["email"],
        full_name=user_doc["full_name"],
        role=user_doc.get("role", "Product Researcher"),
        organization=user_doc.get("organization", ""),
        preferences=UserPreferences(**prefs),
        is_active=user_doc.get("is_active", True),
        created_at=user_doc["created_at"],
        updated_at=user_doc["updated_at"],
    )


def _build_token_response(user_doc: dict[str, Any]) -> TokenResponse:
    settings = get_settings()
    token = create_access_token(
        subject=user_doc["id"],
        extra_claims={"email": user_doc["email"]},
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=_to_public_user(user_doc),
    )


async def register_user(
    db: AsyncDatabase[dict[str, Any]],
    payload: UserRegisterRequest,
) -> TokenResponse:
    """Create a new researcher account and issue an initial JWT."""
    normalized_email = payload.email.strip().lower()
    existing = await db["users"].find_one({"email": normalized_email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    now = datetime.now(timezone.utc)
    doc = {
        "email": normalized_email,
        "full_name": payload.full_name.strip(),
        "role": payload.role.strip() or "Product Researcher",
        "organization": payload.organization.strip(),
        "hashed_password": hash_password(payload.password),
        "preferences": UserPreferences().model_dump(),
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }

    try:
        result = await db["users"].insert_one(doc)
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from exc

    doc["_id"] = result.inserted_id
    return _build_token_response(serialize_doc(doc))


async def authenticate_user(
    db: AsyncDatabase[dict[str, Any]],
    payload: UserLoginRequest,
) -> TokenResponse:
    """Verify credentials and return a signed JWT."""
    normalized_email = payload.email.strip().lower()
    user_doc = await db["users"].find_one({"email": normalized_email})

    if not user_doc or not verify_password(payload.password, user_doc.get("hashed_password", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    if not user_doc.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled",
        )

    return _build_token_response(serialize_doc(user_doc))


async def update_user_profile(
    db: AsyncDatabase[dict[str, Any]],
    current_user: dict[str, Any],
    payload: UserUpdateRequest,
) -> UserPublic:
    """Update editable fields and preferences for the authenticated user."""
    updates: dict[str, Any] = {}
    if payload.full_name is not None:
        updates["full_name"] = payload.full_name.strip()
    if payload.role is not None:
        updates["role"] = payload.role.strip()
    if payload.organization is not None:
        updates["organization"] = payload.organization.strip()
    if payload.preferences is not None:
        merged = dict(current_user.get("preferences") or UserPreferences().model_dump())
        merged.update(payload.preferences)
        updates["preferences"] = UserPreferences(**merged).model_dump()

    if not updates:
        return _to_public_user(current_user)

    updates["updated_at"] = datetime.now(timezone.utc)
    user_oid = parse_object_id(current_user["id"], field_name="user_id")
    updated = await db["users"].find_one_and_update(
        {"_id": user_oid},
        {"$set": updates},
        return_document=True,
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    return _to_public_user(serialize_doc(updated))


async def change_user_password(
    db: AsyncDatabase[dict[str, Any]],
    current_user: dict[str, Any],
    payload: PasswordChangeRequest,
) -> None:
    """Verify current password and update to a newly hashed password."""
    if not verify_password(payload.current_password, current_user.get("hashed_password", "")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from current password",
        )

    user_oid = parse_object_id(current_user["id"], field_name="user_id")
    await db["users"].update_one(
        {"_id": user_oid},
        {
            "$set": {
                "hashed_password": hash_password(payload.new_password),
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
