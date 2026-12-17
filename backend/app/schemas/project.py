"""Pydantic schemas for Research Projects."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


ProjectStatus = Literal["draft", "active", "completed", "archived"]


class ProjectCreateRequest(BaseModel):
    """Payload to create a new synthetic user research project."""

    project_name: str = Field(..., min_length=3, max_length=140)
    product_name: str = Field(..., min_length=2, max_length=120)
    product_description: str = Field(..., min_length=10, max_length=2000)
    product_category: str = Field(..., min_length=2, max_length=80)
    target_audience: str = Field(..., min_length=3, max_length=500)
    age_range: str = Field(..., min_length=2, max_length=40)
    geographic_location: str = Field(..., min_length=2, max_length=120)
    research_objective: str = Field(..., min_length=5, max_length=1500)
    research_questions: list[str] = Field(default_factory=list, max_length=20)
    target_persona_count: int = Field(default=4, ge=1, le=12)

    @field_validator("research_questions")
    @classmethod
    def clean_questions(cls, questions: list[str]) -> list[str]:
        """Strip whitespace and drop empty research questions."""
        return [q.strip() for q in questions if q and q.strip()]


class ProjectUpdateRequest(BaseModel):
    """Partial update payload for an existing research project."""

    project_name: str | None = Field(default=None, min_length=3, max_length=140)
    product_name: str | None = Field(default=None, min_length=2, max_length=120)
    product_description: str | None = Field(default=None, min_length=10, max_length=2000)
    product_category: str | None = Field(default=None, min_length=2, max_length=80)
    target_audience: str | None = Field(default=None, min_length=3, max_length=500)
    age_range: str | None = Field(default=None, min_length=2, max_length=40)
    geographic_location: str | None = Field(default=None, min_length=2, max_length=120)
    research_objective: str | None = Field(default=None, min_length=5, max_length=1500)
    research_questions: list[str] | None = Field(default=None, max_length=20)
    target_persona_count: int | None = Field(default=None, ge=1, le=12)
    status: ProjectStatus | None = None

    @field_validator("research_questions")
    @classmethod
    def clean_questions(cls, questions: list[str] | None) -> list[str] | None:
        if questions is None:
            return None
        return [q.strip() for q in questions if q and q.strip()]


class ProjectCounts(BaseModel):
    """Live MongoDB counts of research artifacts linked to a project."""

    personas: int = 0
    interviews: int = 0
    simulations: int = 0
    concept_tests: int = 0
    analyses: int = 0
    reports: int = 0


class ProjectResponse(BaseModel):
    """Full research project representation."""

    id: str
    user_id: str
    project_name: str
    product_name: str
    product_description: str
    product_category: str
    target_audience: str
    age_range: str
    geographic_location: str
    research_objective: str
    research_questions: list[str]
    target_persona_count: int
    status: ProjectStatus
    counts: ProjectCounts = Field(default_factory=ProjectCounts)
    created_at: datetime
    updated_at: datetime


class ProjectListResponse(BaseModel):
    """Paginated list of research projects."""

    items: list[ProjectResponse]
    total: int
    page: int
    page_size: int
