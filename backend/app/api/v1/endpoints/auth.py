"""Authentication endpoints: register, login, current user, logout."""

import logging
from typing import Any

from fastapi import APIRouter, Depends, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.auth import TokenResponse, UserLoginRequest, UserPublic, UserRegisterRequest
from app.services.user_service import authenticate_user, register_user, _to_public_user

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new researcher account",
)
async def register(payload: UserRegisterRequest) -> TokenResponse:
    """Create a user account, hash password with bcrypt, and issue a JWT token."""
    db = get_database()
    result = await register_user(db, payload)
    logger.info("Registered new researcher account: %s", result.user.email)
    return result


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate and issue JWT access token",
)
async def login(payload: UserLoginRequest) -> TokenResponse:
    """Validate email/password credentials and return JWT access token."""
    db = get_database()
    result = await authenticate_user(db, payload)
    logger.info("Researcher logged in: %s", result.user.email)
    return result


@router.get("/me", response_model=UserPublic, summary="Get authenticated researcher profile")
async def read_auth_me(current_user: dict[str, Any] = Depends(get_current_user)) -> UserPublic:
    """Return the authenticated user's profile."""
    return _to_public_user(current_user)


@router.post("/logout", summary="Acknowledge client logout")
async def logout(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, str]:
    """Stateless JWT logout endpoint for client audit consistency."""
    logger.info("Researcher logged out: %s", current_user["email"])
    return {"message": "Successfully logged out"}
