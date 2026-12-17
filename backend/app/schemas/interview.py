"""Pydantic schemas for individual AI persona interviews."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.persona import PersonaResponse
from app.services.ai.sentiment import SentimentLabel


class InterviewCreateRequest(BaseModel):
    """Payload to start a new 1-on-1 interview session with a synthetic persona."""

    persona_id: str = Field(..., min_length=1)
    title: str | None = Field(default=None, max_length=160)


class InterviewMessageCreateRequest(BaseModel):
    """Question sent by the researcher to the persona."""

    question: str = Field(..., min_length=2, max_length=2000)


class InterviewMessageResponse(BaseModel):
    """Persisted interview turn message."""

    id: str
    interview_id: str
    project_id: str
    role: Literal["researcher", "persona"]
    content: str
    sentiment_label: SentimentLabel | None = None
    sentiment_score: float | None = None
    is_simulated: bool = False
    generation_mode: str | None = None
    model_used: str | None = None
    created_at: datetime


class InterviewSummaryResponse(BaseModel):
    """Summary metadata for an interview session."""

    id: str
    project_id: str
    user_id: str
    persona_id: str
    persona_name: str
    persona_segment: str
    title: str
    status: Literal["active", "completed"]
    message_count: int
    suggested_questions: list[str]
    is_simulated: bool = True
    disclaimer: str
    last_message_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class InterviewDetailResponse(InterviewSummaryResponse):
    """Full interview session including message history and persona dossier."""

    persona: PersonaResponse
    messages: list[InterviewMessageResponse]


class InterviewTurnResponse(BaseModel):
    """Response returned after asking a question in an interview."""

    interview: InterviewSummaryResponse
    researcher_message: InterviewMessageResponse
    persona_message: InterviewMessageResponse


class InterviewListResponse(BaseModel):
    """List of interview sessions."""

    items: list[InterviewSummaryResponse]
    total: int
