"""Pydantic schemas for Multi-Agent Research Simulation sessions."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.services.ai.sentiment import SentimentLabel


class SimulationCreateRequest(BaseModel):
    """Payload to run a multi-persona simulation question."""

    question: str = Field(..., min_length=5, max_length=2000)
    persona_ids: list[str] = Field(..., min_length=1, max_length=12)


class PersonaSimulationAnswer(BaseModel):
    """Individual synthetic persona response inside a multi-agent panel."""

    persona_id: str
    persona_name: str
    segment_label: str
    technology_familiarity: str
    answer: str
    key_points: list[str] = Field(default_factory=list)
    sentiment_label: SentimentLabel
    sentiment_score: float
    status: Literal["completed", "failed"] = "completed"
    error_detail: str | None = None
    is_simulated: bool = True
    generation_mode: str = "demo"
    model_used: str = "synthetic-demo-simulator"


class SimulationAggregatedAnalysis(BaseModel):
    """Cross-persona synthesis derived from the panel's actual generated answers."""

    common_preferences: list[str] = Field(default_factory=list)
    different_opinions: list[str] = Field(default_factory=list)
    frequent_problems: list[str] = Field(default_factory=list)
    positive_reactions: list[str] = Field(default_factory=list)
    negative_reactions: list[str] = Field(default_factory=list)
    feature_requests: list[str] = Field(default_factory=list)
    potential_objections: list[str] = Field(default_factory=list)


class SimulationSessionResponse(BaseModel):
    """Persisted multi-agent simulation session."""

    id: str
    project_id: str
    user_id: str
    question: str
    persona_ids: list[str]
    responses: list[PersonaSimulationAnswer]
    aggregated_analysis: SimulationAggregatedAnalysis
    is_simulated: bool = True
    disclaimer: str
    created_at: datetime


class SimulationListResponse(BaseModel):
    """List of multi-agent simulation sessions."""

    items: list[SimulationSessionResponse]
    total: int
