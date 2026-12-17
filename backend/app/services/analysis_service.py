"""Service layer for computing and persisting AI & NLP Research Analyses."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo import DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.analysis import (
    AnalysisSourceCounts,
    RankedInsightItem,
    ResearchAnalysisListResponse,
    ResearchAnalysisResponse,
    SemanticCluster,
    SegmentDifference,
    SentimentBreakdown,
)
from app.services.ai.llm_provider import AI_SIMULATION_DISCLAIMER
from app.services.ai.research_analyzer import ResearchAnalyzerService
from app.services.ai.sentiment import analyze_sentiment
from app.services.project_service import ensure_project_ownership


def _to_analysis_response(doc: dict[str, Any]) -> ResearchAnalysisResponse:
    return ResearchAnalysisResponse(
        id=doc["id"],
        project_id=doc["project_id"],
        user_id=doc["user_id"],
        source_counts=AnalysisSourceCounts(**doc["source_counts"]),
        sentiment_breakdown=SentimentBreakdown(**doc["sentiment_breakdown"]),
        common_pain_points=[RankedInsightItem(**i) for i in doc.get("common_pain_points", [])],
        requested_features=[RankedInsightItem(**i) for i in doc.get("requested_features", [])],
        user_expectations=doc.get("user_expectations", []),
        recurring_themes=[RankedInsightItem(**i) for i in doc.get("recurring_themes", [])],
        segment_differences=[SegmentDifference(**s) for s in doc.get("segment_differences", [])],
        improvement_opportunities=doc.get("improvement_opportunities", []),
        semantic_clusters=[SemanticCluster(**c) for c in doc.get("semantic_clusters", [])],
        executive_summary=doc["executive_summary"],
        is_simulated=doc.get("is_simulated", True),
        generation_mode=doc.get("generation_mode", "demo"),
        disclaimer=doc.get("disclaimer", AI_SIMULATION_DISCLAIMER),
        created_at=doc["created_at"],
    )


async def ensure_analysis_ownership(
    db: AsyncDatabase[dict[str, Any]],
    analysis_id: str,
    user_id: str,
) -> dict[str, Any]:
    """Verify analysis record exists and belongs to the authenticated user."""
    oid = parse_object_id(analysis_id, field_name="analysis_id")
    doc = await db["research_analyses"].find_one({"_id": oid})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Research analysis not found",
        )
    if doc.get("user_id") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this research analysis",
        )
    return serialize_doc(doc)


async def collect_project_research_corpus(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], AnalysisSourceCounts]:
    """Gather all stored persona responses across interviews, simulations, and concept tests."""
    personas = [
        serialize_doc(p)
        async for p in db["personas"].find({"project_id": project_id, "user_id": user_id})
    ]
    persona_map = {p["id"]: p for p in personas}

    interviews = [
        serialize_doc(i)
        async for i in db["interviews"].find({"project_id": project_id, "user_id": user_id})
    ]
    interview_map = {i["id"]: i for i in interviews}

    records: list[dict[str, Any]] = []

    # 1. Interview persona messages
    msg_cursor = db["interview_messages"].find(
        {"project_id": project_id, "user_id": user_id, "role": "persona"}
    )
    interview_msg_count = 0
    async for raw_msg in msg_cursor:
        msg = serialize_doc(raw_msg)
        interview = interview_map.get(msg.get("interview_id"), {})
        persona = persona_map.get(interview.get("persona_id", ""), {})
        records.append(
            {
                "text": msg["content"],
                "segment": interview.get("persona_segment") or persona.get("segment_label") or "General",
                "persona_name": interview.get("persona_name") or persona.get("name") or "Persona",
                "sentiment_label": msg.get("sentiment_label"),
                "sentiment_score": msg.get("sentiment_score"),
                "concerns": [],
                "improvements": [],
            }
        )
        interview_msg_count += 1

    # 2. Multi-agent simulation responses
    sim_count = 0
    async for raw_sim in db["simulation_sessions"].find(
        {"project_id": project_id, "user_id": user_id}
    ):
        for resp in raw_sim.get("responses", []):
            if resp.get("status") != "completed":
                continue
            records.append(
                {
                    "text": resp["answer"],
                    "segment": resp.get("segment_label") or "General",
                    "persona_name": resp.get("persona_name") or "Persona",
                    "sentiment_label": resp.get("sentiment_label"),
                    "sentiment_score": resp.get("sentiment_score"),
                    "concerns": [],
                    "improvements": [],
                }
            )
            sim_count += 1

    # 3. Concept test evaluations
    concept_count = 0
    async for raw_ct in db["concept_tests"].find(
        {"project_id": project_id, "user_id": user_id}
    ):
        for ev in raw_ct.get("evaluations", []):
            if ev.get("status") != "completed":
                continue
            sent_label, sent_score = analyze_sentiment(ev["summary_feedback"])
            records.append(
                {
                    "text": ev["summary_feedback"],
                    "segment": ev.get("segment_label") or "General",
                    "persona_name": ev.get("persona_name") or "Persona",
                    "sentiment_label": sent_label,
                    "sentiment_score": sent_score,
                    "concerns": ev.get("concerns", []),
                    "improvements": ev.get("suggested_improvements", []),
                }
            )
            concept_count += 1

    counts = AnalysisSourceCounts(
        personas=len(personas),
        interview_responses=interview_msg_count,
        simulation_responses=sim_count,
        concept_evaluations=concept_count,
        total_texts_analyzed=len(records),
    )
    return personas, records, counts


async def run_project_analysis(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    analyzer: ResearchAnalyzerService | None = None,
) -> ResearchAnalysisResponse:
    """Run AI & NLP analysis strictly over stored research responses for a project."""
    project = await ensure_project_ownership(db, project_id, user_id)
    personas, records, source_counts = await collect_project_research_corpus(
        db, project_id, user_id
    )

    if source_counts.total_texts_analyzed == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "No interview, simulation, or concept test responses exist yet for this project. "
                "Run at least one interview, multi-agent simulation, or concept test before analyzing."
            ),
        )

    engine = analyzer or ResearchAnalyzerService()
    sentiment, structured, generation_mode = await engine.analyze(
        project=project,
        personas=personas,
        records=records,
        source_counts=source_counts,
    )

    now = datetime.now(timezone.utc)
    doc = {
        "project_id": project_id,
        "user_id": user_id,
        "source_counts": source_counts.model_dump(),
        "sentiment_breakdown": sentiment.model_dump(),
        **structured.model_dump(),
        "is_simulated": True,
        "generation_mode": generation_mode,
        "disclaimer": AI_SIMULATION_DISCLAIMER,
        "created_at": now,
    }
    result = await db["research_analyses"].insert_one(doc)
    doc["_id"] = result.inserted_id
    return _to_analysis_response(serialize_doc(doc))


async def list_analyses(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
) -> ResearchAnalysisListResponse:
    """List saved research analyses owned by the authenticated user."""
    if project_id:
        await ensure_project_ownership(db, project_id, user_id)

    query: dict[str, Any] = {"user_id": user_id}
    if project_id:
        query["project_id"] = project_id

    total = await db["research_analyses"].count_documents(query)
    cursor = db["research_analyses"].find(query).sort("created_at", DESCENDING)
    items = [_to_analysis_response(serialize_doc(doc)) async for doc in cursor]
    return ResearchAnalysisListResponse(items=items, total=total)


async def get_analysis_detail(
    db: AsyncDatabase[dict[str, Any]],
    analysis_id: str,
    user_id: str,
) -> ResearchAnalysisResponse:
    """Fetch a single research analysis after ownership check."""
    doc = await ensure_analysis_ownership(db, analysis_id, user_id)
    return _to_analysis_response(doc)


async def delete_analysis(
    db: AsyncDatabase[dict[str, Any]],
    analysis_id: str,
    user_id: str,
) -> None:
    """Delete an owned research analysis."""
    await ensure_analysis_ownership(db, analysis_id, user_id)
    oid = parse_object_id(analysis_id, field_name="analysis_id")
    await db["research_analyses"].delete_one({"_id": oid, "user_id": user_id})
