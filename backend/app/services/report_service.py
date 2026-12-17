"""Service layer for generating and persisting 13-section Research Reports."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.report import (
    REPORT_SIMULATION_DISCLAIMER,
    ReportCreateRequest,
    ReportPersonaSummary,
    ReportResponseItem,
    ReportSegmentRow,
    ReportSnapshot,
    ResearchReportListResponse,
    ResearchReportResponse,
)
from app.services.analysis_service import collect_project_research_corpus, run_project_analysis
from app.services.project_service import ensure_project_ownership


def _to_report_response(doc: dict[str, Any]) -> ResearchReportResponse:
    return ResearchReportResponse(
        id=doc["id"],
        project_id=doc["project_id"],
        user_id=doc["user_id"],
        title=doc["title"],
        analysis_id=doc.get("analysis_id"),
        report_snapshot=ReportSnapshot(**doc["report_snapshot"]),
        is_simulated=doc.get("is_simulated", True),
        disclaimer=doc.get("disclaimer", REPORT_SIMULATION_DISCLAIMER),
        created_at=doc["created_at"],
    )


async def ensure_report_ownership(
    db: AsyncDatabase[dict[str, Any]],
    report_id: str,
    user_id: str,
) -> dict[str, Any]:
    """Verify report exists and belongs to the authenticated user."""
    oid = parse_object_id(report_id, field_name="report_id")
    doc = await db["research_reports"].find_one({"_id": oid})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Research report not found",
        )
    if doc.get("user_id") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this research report",
        )
    return serialize_doc(doc)


async def generate_report(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    payload: ReportCreateRequest,
) -> ResearchReportResponse:
    """Assemble and persist a 13-section research report from actual project data."""
    project = await ensure_project_ownership(db, project_id, user_id)
    personas, records, source_counts = await collect_project_research_corpus(
        db, project_id, user_id
    )

    # Reuse latest analysis if available, or run fresh analysis if responses exist
    latest_analysis_doc = await db["research_analyses"].find_one(
        {"project_id": project_id, "user_id": user_id},
        sort=[("created_at", DESCENDING)],
    )
    analysis_id: str | None = None
    if latest_analysis_doc:
        analysis_data = serialize_doc(latest_analysis_doc)
        analysis_id = analysis_data["id"]
    elif source_counts.total_texts_analyzed > 0:
        fresh_analysis = await run_project_analysis(db, project_id, user_id)
        analysis_data = fresh_analysis.model_dump()
        analysis_id = fresh_analysis.id
    else:
        analysis_data = None

    # Gather interview questions & paired responses
    questions_seen: list[str] = list(project.get("research_questions", []))
    response_items: list[ReportResponseItem] = []

    interviews = [
        serialize_doc(i)
        async for i in db["interviews"].find({"project_id": project_id, "user_id": user_id})
    ]
    for iv in interviews:
        msgs = [
            serialize_doc(m)
            async for m in db["interview_messages"]
            .find({"interview_id": iv["id"], "user_id": user_id})
            .sort("created_at", ASCENDING)
        ]
        last_q = "Interview prompt"
        for msg in msgs:
            if msg["role"] == "researcher":
                last_q = msg["content"]
                if last_q not in questions_seen:
                    questions_seen.append(last_q)
            else:
                response_items.append(
                    ReportResponseItem(
                        source="1-on-1 Interview",
                        persona_name=iv.get("persona_name", "Persona"),
                        segment_label=iv.get("persona_segment", "General"),
                        question=last_q,
                        answer=msg["content"],
                        sentiment=msg.get("sentiment_label") or "neutral",
                    )
                )

    async for sim in db["simulation_sessions"].find(
        {"project_id": project_id, "user_id": user_id}
    ):
        q_text = sim.get("question", "")
        if q_text and q_text not in questions_seen:
            questions_seen.append(q_text)
        for resp in sim.get("responses", []):
            if resp.get("status") != "completed":
                continue
            response_items.append(
                ReportResponseItem(
                    source="Multi-Agent Panel",
                    persona_name=resp.get("persona_name", "Persona"),
                    segment_label=resp.get("segment_label", "General"),
                    question=q_text,
                    answer=resp.get("answer", ""),
                    sentiment=resp.get("sentiment_label", "neutral"),
                )
            )

    async for ct in db["concept_tests"].find({"project_id": project_id, "user_id": user_id}):
        ct_q = f"Concept Test: {ct.get('concept_title', '')} — {ct.get('target_feature', '')}"
        if ct_q not in questions_seen:
            questions_seen.append(ct_q)
        for ev in ct.get("evaluations", []):
            if ev.get("status") != "completed":
                continue
            response_items.append(
                ReportResponseItem(
                    source="Concept Test",
                    persona_name=ev.get("persona_name", "Persona"),
                    segment_label=ev.get("segment_label", "General"),
                    question=ct_q,
                    answer=ev.get("summary_feedback", ""),
                    sentiment=f"Appeal {ev.get('overall_appeal', 0)}/10",
                )
            )

    persona_summaries = [
        ReportPersonaSummary(
            name=p["name"],
            age=int(p["age"]),
            segment_label=p["segment_label"],
            occupation=p["occupation"],
            technology_familiarity=p["technology_familiarity"],
            goals=p.get("goals_motivations", []),
            pain_points=p.get("frustrations_pain_points", []),
        )
        for p in personas
    ]

    if analysis_data:
        sentiment_dict = analysis_data["sentiment_breakdown"]
        common_pains = [
            f"{i['label']} ({i['mentions']} mentions)"
            for i in analysis_data.get("common_pain_points", [])
        ]
        feature_prefs = [
            f"{i['label']} ({i['mentions']} mentions)"
            for i in analysis_data.get("requested_features", [])
        ]
        segment_rows = [
            ReportSegmentRow(**row)
            for row in analysis_data.get("segment_differences", [])
        ]
        improvements = analysis_data.get("improvement_opportunities", [])
        key_findings = [
            analysis_data.get("executive_summary", ""),
            f"Evaluated {len(personas)} synthetic persona(s) and {source_counts.total_texts_analyzed} stored response(s).",
            *(improvements[:2]),
        ]
    else:
        sentiment_dict = {
            "positive_count": 0,
            "neutral_count": 0,
            "negative_count": 0,
            "positive_pct": 0.0,
            "neutral_pct": 0.0,
            "negative_pct": 0.0,
            "average_score": 0.0,
        }
        common_pains = []
        feature_prefs = []
        segment_rows = []
        improvements = [
            "Conduct simulated interviews, multi-agent panels, or concept tests to generate actionable improvement suggestions."
        ]
        key_findings = [
            f"Project '{project['project_name']}' currently includes {len(personas)} synthetic persona(s) with 0 simulated responses recorded yet."
        ]

    snapshot = ReportSnapshot(
        project_overview={
            "Project Name": project["project_name"],
            "Product Name": project["product_name"],
            "Category": project["product_category"],
            "Description": project["product_description"],
            "Status": project.get("status", "active"),
        },
        research_objective=project["research_objective"],
        target_audience={
            "Audience Segment": project["target_audience"],
            "Age Range": project["age_range"],
            "Geographic Location": project["geographic_location"],
            "Target Synthetic Personas": str(project["target_persona_count"]),
        },
        persona_descriptions=persona_summaries,
        interview_questions=questions_seen,
        persona_responses=response_items,
        sentiment_analysis=sentiment_dict,
        common_pain_points=common_pains,
        feature_preferences=feature_prefs,
        audience_segment_comparison=segment_rows,
        product_improvement_suggestions=improvements,
        key_findings=[k for k in key_findings if k],
        limitations_of_synthetic_research=[
            "All personas and transcripts are AI-simulated approximations and do not reflect real human lived experience.",
            "Simulated likelihood-to-try or pricing feedback does not predict actual market demand or conversion rates.",
            "Findings may reflect LLM training biases and should be treated solely as directional hypotheses.",
            "Always validate critical product, pricing, and UX decisions with real human user interviews and usability tests.",
        ],
    )

    now = datetime.now(timezone.utc)
    title = (payload.title or "").strip() or f"{project['product_name']} — Synthetic Research Report"
    doc = {
        "project_id": project_id,
        "user_id": user_id,
        "title": title,
        "analysis_id": analysis_id,
        "report_snapshot": snapshot.model_dump(),
        "is_simulated": True,
        "disclaimer": REPORT_SIMULATION_DISCLAIMER,
        "created_at": now,
    }
    result = await db["research_reports"].insert_one(doc)
    doc["_id"] = result.inserted_id
    return _to_report_response(serialize_doc(doc))


async def list_reports(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
) -> ResearchReportListResponse:
    """List saved research reports owned by the authenticated user."""
    if project_id:
        await ensure_project_ownership(db, project_id, user_id)

    query: dict[str, Any] = {"user_id": user_id}
    if project_id:
        query["project_id"] = project_id

    total = await db["research_reports"].count_documents(query)
    cursor = db["research_reports"].find(query).sort("created_at", DESCENDING)
    items = [_to_report_response(serialize_doc(doc)) async for doc in cursor]
    return ResearchReportListResponse(items=items, total=total)


async def get_report_detail(
    db: AsyncDatabase[dict[str, Any]],
    report_id: str,
    user_id: str,
) -> ResearchReportResponse:
    """Fetch a single research report after ownership verification."""
    doc = await ensure_report_ownership(db, report_id, user_id)
    return _to_report_response(doc)


async def delete_report(
    db: AsyncDatabase[dict[str, Any]],
    report_id: str,
    user_id: str,
) -> None:
    """Delete an owned research report."""
    await ensure_report_ownership(db, report_id, user_id)
    oid = parse_object_id(report_id, field_name="report_id")
    await db["research_reports"].delete_one({"_id": oid, "user_id": user_id})
