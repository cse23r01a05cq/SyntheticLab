"""Pydantic schemas for AI-generated synthetic personas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


TechFamiliarity = Literal["Low", "Moderate", "High", "Power User"]


class GeneratedPersonaData(BaseModel):
    """Strict structured schema validated on every AI-generated persona."""

    name: str = Field(..., min_length=2, max_length=80)
    age: int = Field(..., ge=16, le=90)
    occupation: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=120)
    education: str = Field(..., min_length=2, max_length=120)
    income_range: str = Field(..., min_length=2, max_length=80)
    lifestyle: str = Field(..., min_length=5, max_length=500)
    technology_familiarity: TechFamiliarity
    shopping_behavior: str = Field(..., min_length=5, max_length=500)
    goals_motivations: list[str] = Field(..., min_length=2, max_length=8)
    frustrations_pain_points: list[str] = Field(..., min_length=2, max_length=8)
    product_preferences: list[str] = Field(..., min_length=2, max_length=8)
    decision_making_behavior: str = Field(..., min_length=5, max_length=500)
    personality_traits: list[str] = Field(..., min_length=2, max_length=8)
    communication_style: str = Field(..., min_length=3, max_length=250)
    product_expectations: list[str] = Field(..., min_length=2, max_length=8)
    segment_label: str = Field(..., min_length=2, max_length=80)

    @field_validator(
        "goals_motivations",
        "frustrations_pain_points",
        "product_preferences",
        "personality_traits",
        "product_expectations",
    )
    @classmethod
    def clean_list_items(cls, items: list[str]) -> list[str]:
        cleaned = [item.strip() for item in items if item and item.strip()]
        if len(cleaned) < 2:
            raise ValueError("Must include at least two non-empty items")
        return cleaned


class PersonaGenerateRequest(BaseModel):
    """Request parameters for generating synthetic personas for a project."""

    count: int | None = Field(default=None, ge=1, le=12)
    focus_segments: list[str] = Field(default_factory=list, max_length=6)
    replace_existing: bool = False


class PersonaUpdateRequest(BaseModel):
    """Partial update payload for editing a synthetic persona profile."""

    name: str | None = Field(default=None, min_length=2, max_length=80)
    age: int | None = Field(default=None, ge=16, le=90)
    occupation: str | None = Field(default=None, min_length=2, max_length=120)
    location: str | None = Field(default=None, min_length=2, max_length=120)
    education: str | None = Field(default=None, min_length=2, max_length=120)
    income_range: str | None = Field(default=None, min_length=2, max_length=80)
    lifestyle: str | None = Field(default=None, min_length=5, max_length=500)
    technology_familiarity: TechFamiliarity | None = None
    shopping_behavior: str | None = Field(default=None, min_length=5, max_length=500)
    goals_motivations: list[str] | None = Field(default=None, min_length=1, max_length=8)
    frustrations_pain_points: list[str] | None = Field(default=None, min_length=1, max_length=8)
    product_preferences: list[str] | None = Field(default=None, min_length=1, max_length=8)
    decision_making_behavior: str | None = Field(default=None, min_length=5, max_length=500)
    personality_traits: list[str] | None = Field(default=None, min_length=1, max_length=8)
    communication_style: str | None = Field(default=None, min_length=3, max_length=250)
    product_expectations: list[str] | None = Field(default=None, min_length=1, max_length=8)
    segment_label: str | None = Field(default=None, min_length=2, max_length=80)


class PersonaResponse(GeneratedPersonaData):
    """Persisted synthetic persona returned by the API."""

    id: str
    project_id: str
    user_id: str
    is_simulated: bool = True
    generation_mode: str
    model_used: str
    disclaimer: str
    created_at: datetime
    updated_at: datetime


class PersonaListResponse(BaseModel):
    """List of personas with total count."""

    items: list[PersonaResponse]
    total: int
