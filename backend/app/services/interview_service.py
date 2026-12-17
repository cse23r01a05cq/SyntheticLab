"""Service layer for stateful 1-on-1 synthetic persona interviews."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo import ASCENDING, DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.interview import (
    InterviewCreateRequest,
    InterviewDetailResponse,
    InterviewListResponse,
    InterviewMessageResponse,
    InterviewSummaryResponse,
    InterviewTurnResponse,
)
from app.services.ai.llm_provider import AI_SIMULATION_DISCLAIMER, LLMServiceError
from app.services.ai.persona_responder import PersonaResponderService
from app.services.ai.sentiment import analyze_sentiment
from app.services.persona_service import _to_persona_response, ensure_persona_ownership
from app.services.project_service import ensure_project_ownership


def _build_suggested_questions(project: dict[str, Any]) -> list[str]:
    product = project.get("product_name", "this product")
    category = project.get("product_category", "category").lower()
    defaults = [
        f"What problems do you currently face with existing {category} applications?",
        f"What would make you try {product}?",
        f"What features would you expect from {product}?",
        f"What is your biggest concern or hesitation about using {product}?",
        f"Would you pay for {product}, and what pricing model feels fair to you?",
    ]
    combined: list[str] = []
    for q in [*project.get("research_questions", []), *defaults]:
        cleaned = q.strip()
        if cleaned and cleaned not in combined:
            combined.append(cleaned)
    return combined[:8]


def _to_message_response(doc: dict[str, Any]) -> InterviewMessageResponse:
    return InterviewMessageResponse(
        id=doc["id"],
        interview_id=doc["interview_id"],
        project_id=doc["project_id"],
        role=doc["role"],
        content=doc["content"],
        sentiment_label=doc.get("sentiment_label"),
        sentiment_score=doc.get("sentiment_score"),
        is_simulated=doc.get("is_simulated", False),
        generation_mode=doc.get("generation_mode"),
        model_used=doc.get("model_used"),
        created_at=doc["created_at"],
    )


def _to_interview_summary(
    doc: dict[str, Any],
    suggested_questions: list[str] | None = None,
) -> InterviewSummaryResponse:
    return InterviewSummaryResponse(
        id=doc["id"],
        project_id=doc["project_id"],
        user_id=doc["user_id"],
        persona_id=doc["persona_id"],
        persona_name=doc.get("persona_name", "Synthetic Persona"),
        persona_segment=doc.get("persona_segment", "General"),
        title=doc["title"],
        status=doc.get("status", "active"),
        message_count=doc.get("message_count", 0),
        suggested_questions=suggested_questions or doc.get("suggested_questions", []),
        is_simulated=True,
        disclaimer=doc.get("disclaimer", AI_SIMULATION_DISCLAIMER),
        last_message_at=doc.get("last_message_at"),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


async def ensure_interview_ownership(
    db: AsyncDatabase[dict[str, Any]],
    interview_id: str,
    user_id: str,
) -> dict[str, Any]:
    """Verify the interview exists and belongs to the authenticated user."""
    oid = parse_object_id(interview_id, field_name="interview_id")
    doc = await db["interviews"].find_one({"_id": oid})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview session not found",
        )
    if doc.get("user_id") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this interview",
        )
    return serialize_doc(doc)


async def create_interview(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    payload: InterviewCreateRequest,
) -> InterviewDetailResponse:
    """Create a new interview session for an owned project and persona."""
    project = await ensure_project_ownership(db, project_id, user_id)
    persona = await ensure_persona_ownership(db, payload.persona_id, user_id)

    if persona["project_id"] != project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected persona does not belong to this research project",
        )

    now = datetime.now(timezone.utc)
    suggested = _build_suggested_questions(project)
    title = (payload.title or "").strip() or f"Interview with {persona['name']} ({persona['segment_label']})"

    doc = {
        "project_id": project_id,
        "user_id": user_id,
        "persona_id": persona["id"],
        "persona_name": persona["name"],
        "persona_segment": persona["segment_label"],
        "title": title,
        "status": "active",
        "message_count": 0,
        "suggested_questions": suggested,
        "is_simulated": True,
        "disclaimer": AI_SIMULATION_DISCLAIMER,
        "last_message_at": None,
        "created_at": now,
        "updated_at": now,
    }
    result = await db["interviews"].insert_one(doc)
    doc["_id"] = result.inserted_id
    serialized = serialize_doc(doc)

    return InterviewDetailResponse(
        **_to_interview_summary(serialized, suggested).model_dump(),
        persona=_to_persona_response(persona),
        messages=[],
    )


async def list_interviews(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
    persona_id: str | None = None,
) -> InterviewListResponse:
    """List interview sessions owned by the researcher."""
    if project_id:
        await ensure_project_ownership(db, project_id, user_id)

    query: dict[str, Any] = {"user_id": user_id}
    if project_id:
        query["project_id"] = project_id
    if persona_id:
        query["persona_id"] = persona_id

    total = await db["interviews"].count_documents(query)
    cursor = db["interviews"].find(query).sort("updated_at", DESCENDING)
    items = [_to_interview_summary(serialize_doc(doc)) async for doc in cursor]
    return InterviewListResponse(items=items, total=total)


async def get_interview_detail(
    db: AsyncDatabase[dict[str, Any]],
    interview_id: str,
    user_id: str,
) -> InterviewDetailResponse:
    """Fetch an interview session along with persona profile and full message history."""
    interview = await ensure_interview_ownership(db, interview_id, user_id)
    project = await ensure_project_ownership(db, interview["project_id"], user_id)
    persona = await ensure_persona_ownership(db, interview["persona_id"], user_id)

    msg_cursor = (
        db["interview_messages"]
        .find({"interview_id": interview_id, "user_id": user_id})
        .sort("created_at", ASCENDING)
    )
    messages = [_to_message_response(serialize_doc(m)) async for m in msg_cursor]
    suggested = interview.get("suggested_questions") or _build_suggested_questions(project)

    return InterviewDetailResponse(
        **_to_interview_summary(interview, suggested).model_dump(),
        persona=_to_persona_response(persona),
        messages=messages,
    )


async def send_interview_question(
    db: AsyncDatabase[dict[str, Any]],
    interview_id: str,
    user_id: str,
    question: str,
    responder: PersonaResponderService | None = None,
) -> InterviewTurnResponse:
    """Append researcher question, generate contextual persona reply, and persist both."""
    interview = await ensure_interview_ownership(db, interview_id, user_id)
    project = await ensure_project_ownership(db, interview["project_id"], user_id)
    persona = await ensure_persona_ownership(db, interview["persona_id"], user_id)

    # Load existing message history for behavioral continuity
    history_cursor = (
        db["interview_messages"]
        .find({"interview_id": interview_id, "user_id": user_id})
        .sort("created_at", ASCENDING)
    )
    history = [serialize_doc(m) async for m in history_cursor]

    service = responder or PersonaResponderService()
    try:
        reply_text, is_simulated, generation_mode, model_used = await service.generate_reply(
            project=project,
            persona=persona,
            question=question.strip(),
            history=history,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    q_time = datetime.now(timezone.utc)
    researcher_doc = {
        "interview_id": interview_id,
        "project_id": project["id"],
        "user_id": user_id,
        "role": "researcher",
        "content": question.strip(),
        "sentiment_label": None,
        "sentiment_score": None,
        "is_simulated": False,
        "generation_mode": None,
        "model_used": None,
        "created_at": q_time,
    }
    res_q = await db["interview_messages"].insert_one(researcher_doc)
    researcher_doc["_id"] = res_q.inserted_id

    sentiment_label, sentiment_score = analyze_sentiment(reply_text)
    a_time = datetime.now(timezone.utc)
    persona_doc = {
        "interview_id": interview_id,
        "project_id": project["id"],
        "user_id": user_id,
        "role": "persona",
        "content": reply_text,
        "sentiment_label": sentiment_label,
        "sentiment_score": sentiment_score,
        "is_simulated": is_simulated,
        "generation_mode": generation_mode,
        "model_used": model_used,
        "created_at": a_time,
    }
    res_a = await db["interview_messages"].insert_one(persona_doc)
    persona_doc["_id"] = res_a.inserted_id

    interview_oid = parse_object_id(interview_id, field_name="interview_id")
    updated_interview = await db["interviews"].find_one_and_update(
        {"_id": interview_oid, "user_id": user_id},
        {
            "$inc": {"message_count": 2},
            "$set": {"last_message_at": a_time, "updated_at": a_time},
        },
        return_document=True,
    )
    if not updated_interview:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interview not found")

    return InterviewTurnResponse(
        interview=_to_interview_summary(serialize_doc(updated_interview)),
        researcher_message=_to_message_response(serialize_doc(researcher_doc)),
        persona_message=_to_message_response(serialize_doc(persona_doc)),
    )


async def delete_interview(
    db: AsyncDatabase[dict[str, Any]],
    interview_id: str,
    user_id: str,
) -> None:
    """Delete an interview session and all its persisted messages."""
    await ensure_interview_ownership(db, interview_id, user_id)
    oid = parse_object_id(interview_id, field_name="interview_id")
    await db["interview_messages"].delete_many({"interview_id": interview_id, "user_id": user_id})
    await db["interviews"].delete_one({"_id": oid, "user_id": user_id})
