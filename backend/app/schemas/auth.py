"""Pydantic schemas for authentication and user accounts."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field


class UserPreferences(BaseModel):
    """User-configurable research workspace preferences."""

    default_geographic_location: str = Field(default="United States", max_length=120)
    default_persona_count: int = Field(default=4, ge=1, le=12)
    show_ai_disclaimers: bool = True


class UserPublic(BaseModel):
    """Safe user profile returned by API endpoints (never exposes password hash)."""

    id: str
    email: EmailStr
    full_name: str
    role: str
    organization: str
    preferences: UserPreferences
    is_active: bool
    created_at: datetime
    updated_at: datetime


class UserRegisterRequest(BaseModel):
    """Payload for registering a new researcher account."""

    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=100)
    role: str = Field(default="Product Researcher", min_length=2, max_length=80)
    organization: str = Field(default="", max_length=120)


class UserLoginRequest(BaseModel):
    """Payload for logging in with email and password."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class TokenResponse(BaseModel):
    """JWT token response paired with the authenticated user profile."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserPublic


class UserUpdateRequest(BaseModel):
    """Partial update payload for user profile and preferences."""

    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    role: str | None = Field(default=None, min_length=2, max_length=80)
    organization: str | None = Field(default=None, max_length=120)
    preferences: dict[str, Any] | None = None


class PasswordChangeRequest(BaseModel):
    """Payload for rotating the authenticated user's password."""

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
