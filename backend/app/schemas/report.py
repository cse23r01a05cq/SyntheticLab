"""Pydantic schemas for 13-section Research Reports."""

from datetime import datetime

from pydantic import BaseModel, Field


REPORT_SIMULATION_DISCLAIMER = (
    "IMPORTANT LIMITATION & DISCLAIMER: All personas, interview responses, concept scores, "
    "and findings in this report are AI-simulated approximations generated for exploratory "
    "product research. They do not represent real human customer feedback, statistical market "
    "demand, or verified willingness to pay, and MUST be validated with real human users."
)


class ReportCreateRequest(BaseModel):
    """Payload to generate and snapshot a comprehensive research report."""

    title: str | None = Field(default=None, max_length=180)


class ReportPersonaSummary(BaseModel):
    name: str
    age: int
    segment_label: str
    occupation: str
    technology_familiarity: str
    goals: list[str]
    pain_points: list[str]


class ReportResponseItem(BaseModel):
    source: str
    persona_name: str
    segment_label: str
    question: str
    answer: str
    sentiment: str


class ReportSegmentRow(BaseModel):
    segment_label: str
    response_count: int
    dominant_sentiment: str
    key_takeaway: str


class ReportSnapshot(BaseModel):
    """Structured 13-section research report payload."""

    # 1. Research project overview
    project_overview: dict[str, str]
    # 2. Research objective
    research_objective: str
    # 3. Target audience
    target_audience: dict[str, str]
    # 4. Synthetic persona descriptions
    persona_descriptions: list[ReportPersonaSummary]
    # 5. Interview questions
    interview_questions: list[str]
    # 6. Persona responses
    persona_responses: list[ReportResponseItem]
    # 7. Sentiment analysis
    sentiment_analysis: dict[str, float | int]
    # 8. Common pain points
    common_pain_points: list[str]
    # 9. Feature preferences
    feature_preferences: list[str]
    # 10. Audience segment comparison
    audience_segment_comparison: list[ReportSegmentRow]
    # 11. Product improvement suggestions
    product_improvement_suggestions: list[str]
    # 12. Key findings
    key_findings: list[str]
    # 13. Limitations of synthetic research
    limitations_of_synthetic_research: list[str]


class ResearchReportResponse(BaseModel):
    """Persisted research report record."""

    id: str
    project_id: str
    user_id: str
    title: str
    analysis_id: str | None = None
    report_snapshot: ReportSnapshot
    is_simulated: bool = True
    disclaimer: str
    created_at: datetime


class ResearchReportListResponse(BaseModel):
    """List of saved research reports."""

    items: list[ResearchReportResponse]
    total: int
