"""Pydantic schemas for Real-Data Research Analytics."""

from pydantic import BaseModel, Field


class AnalyticsKPIs(BaseModel):
    """Top-level counts calculated strictly from MongoDB documents."""

    total_projects: int = 0
    total_personas: int = 0
    total_interviews: int = 0
    total_simulations: int = 0
    total_concept_tests: int = 0
    total_analyzed_responses: int = 0


class SentimentChartItem(BaseModel):
    name: str
    count: int


class FrequencyChartItem(BaseModel):
    label: str
    count: int


class PersonaComparisonItem(BaseModel):
    segment_label: str
    persona_count: int
    avg_age: float
    avg_concept_appeal: float | None = None


class ActivityTimelineItem(BaseModel):
    date: str
    interviews: int = 0
    simulations: int = 0
    concept_tests: int = 0
    total_events: int = 0


class AnalyticsOverviewResponse(BaseModel):
    """Complete analytics payload derived strictly from persisted user data."""

    project_id: str | None = None
    has_data: bool = False
    kpis: AnalyticsKPIs = Field(default_factory=AnalyticsKPIs)
    sentiment_distribution: list[SentimentChartItem] = Field(default_factory=list)
    common_pain_points: list[FrequencyChartItem] = Field(default_factory=list)
    popular_feature_requests: list[FrequencyChartItem] = Field(default_factory=list)
    persona_comparison: list[PersonaComparisonItem] = Field(default_factory=list)
    research_activity: list[ActivityTimelineItem] = Field(default_factory=list)
    disclaimer: str
