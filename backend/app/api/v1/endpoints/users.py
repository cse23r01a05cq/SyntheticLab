"""Authenticated user profile and settings endpoints."""

from typing import Any

from fastapi import APIRouter, Depends

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.auth import PasswordChangeRequest, UserPublic, UserUpdateRequest
from app.services.user_service import _to_public_user, change_user_password, update_user_profile

router = APIRouter()


@router.get("/me", response_model=UserPublic, summary="Get current user settings")
async def get_my_profile(current_user: dict[str, Any] = Depends(get_current_user)) -> UserPublic:
    """Return current authenticated user profile and preferences."""
    return _to_public_user(current_user)


@router.patch("/me", response_model=UserPublic, summary="Update current user profile & preferences")
async def patch_my_profile(
    payload: UserUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> UserPublic:
    """Update editable fields for the authenticated user."""
    db = get_database()
    return await update_user_profile(db, current_user, payload)


@router.post("/me/change-password", summary="Change authenticated user password")
async def post_change_password(
    payload: PasswordChangeRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, str]:
    """Verify current password and update to a new password."""
    db = get_database()
    await change_user_password(db, current_user, payload)
    return {"message": "Password updated successfully"}
