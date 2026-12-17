"""Pydantic schemas for AI & NLP Research Analysis."""

from datetime import datetime

from pydantic import BaseModel, Field


class AnalysisSourceCounts(BaseModel):
    """Exact counts of stored research records analyzed."""

    personas: int = 0
    interview_responses: int = 0
    simulation_responses: int = 0
    concept_evaluations: int = 0
    total_texts_analyzed: int = 0


class SentimentBreakdown(BaseModel):
    """Real sentiment distribution calculated from analyzed responses."""

    positive_count: int = 0
    neutral_count: int = 0
    negative_count: int = 0
    positive_pct: float = 0.0
    neutral_pct: float = 0.0
    negative_pct: float = 0.0
    average_score: float = 0.0


class RankedInsightItem(BaseModel):
    """Recurring pain point, feature request, or theme with frequency count."""

    label: str
    mentions: int = 1
    evidence_segments: list[str] = Field(default_factory=list)


class SemanticCluster(BaseModel):
    """Group of semantically similar responses clustered via TF-IDF cosine similarity."""

    cluster_title: str
    keywords: list[str] = Field(default_factory=list)
    response_count: int = 0
    sample_quotes: list[str] = Field(default_factory=list)


class SegmentDifference(BaseModel):
    """Observed behavioral or sentiment contrast for an audience segment."""

    segment_label: str
    response_count: int
    dominant_sentiment: str
    key_takeaway: str


class StructuredAnalysisOutput(BaseModel):
    """Validated structured insights produced by the analysis engine."""

    common_pain_points: list[RankedInsightItem] = Field(default_factory=list)
    requested_features: list[RankedInsightItem] = Field(default_factory=list)
    user_expectations: list[str] = Field(default_factory=list)
    recurring_themes: list[RankedInsightItem] = Field(default_factory=list)
    segment_differences: list[SegmentDifference] = Field(default_factory=list)
    improvement_opportunities: list[str] = Field(default_factory=list)
    semantic_clusters: list[SemanticCluster] = Field(default_factory=list)
    executive_summary: str


class ResearchAnalysisResponse(StructuredAnalysisOutput):
    """Persisted AI research analysis record."""

    id: str
    project_id: str
    user_id: str
    source_counts: AnalysisSourceCounts
    sentiment_breakdown: SentimentBreakdown
    is_simulated: bool = True
    generation_mode: str
    disclaimer: str
    created_at: datetime


class ResearchAnalysisListResponse(BaseModel):
    """List of research analyses."""

    items: list[ResearchAnalysisResponse]
    total: int
