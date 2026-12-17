"""Persona persistence, filtering, editing, regeneration, and deletion service."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo import ASCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.persona import (
    GeneratedPersonaData,
    PersonaGenerateRequest,
    PersonaListResponse,
    PersonaResponse,
    PersonaUpdateRequest,
)
from app.services.ai.llm_provider import AI_SIMULATION_DISCLAIMER, LLMServiceError
from app.services.ai.persona_generator import PersonaGeneratorService
from app.services.project_service import ensure_project_ownership


def _to_persona_response(doc: dict[str, Any]) -> PersonaResponse:
    return PersonaResponse(
        id=doc["id"],
        project_id=doc["project_id"],
        user_id=doc["user_id"],
        name=doc["name"],
        age=doc["age"],
        occupation=doc["occupation"],
        location=doc["location"],
        education=doc["education"],
        income_range=doc["income_range"],
        lifestyle=doc["lifestyle"],
        technology_familiarity=doc["technology_familiarity"],
        shopping_behavior=doc["shopping_behavior"],
        goals_motivations=doc["goals_motivations"],
        frustrations_pain_points=doc["frustrations_pain_points"],
        product_preferences=doc["product_preferences"],
        decision_making_behavior=doc["decision_making_behavior"],
        personality_traits=doc["personality_traits"],
        communication_style=doc["communication_style"],
        product_expectations=doc["product_expectations"],
        segment_label=doc["segment_label"],
        is_simulated=doc.get("is_simulated", True),
        generation_mode=doc.get("generation_mode", "demo"),
        model_used=doc.get("model_used", "synthetic-demo-simulator"),
        disclaimer=doc.get("disclaimer", AI_SIMULATION_DISCLAIMER),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


async def ensure_persona_ownership(
    db: AsyncDatabase[dict[str, Any]],
    persona_id: str,
    user_id: str,
) -> dict[str, Any]:
    """Verify a persona exists and belongs to the authenticated user."""
    persona_oid = parse_object_id(persona_id, field_name="persona_id")
    doc = await db["personas"].find_one({"_id": persona_oid})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Synthetic persona not found",
        )
    if doc.get("user_id") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this persona",
        )
    return serialize_doc(doc)


def _persona_document(
    data: GeneratedPersonaData,
    project_id: str,
    user_id: str,
    is_simulated: bool,
    generation_mode: str,
    model_used: str,
) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    return {
        "project_id": project_id,
        "user_id": user_id,
        **data.model_dump(),
        "is_simulated": is_simulated,
        "generation_mode": generation_mode,
        "model_used": model_used,
        "disclaimer": AI_SIMULATION_DISCLAIMER,
        "created_at": now,
        "updated_at": now,
    }


async def generate_personas_for_project(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    payload: PersonaGenerateRequest,
    generator: PersonaGeneratorService | None = None,
) -> PersonaListResponse:
    """Generate and persist synthetic personas for an owned research project."""
    project = await ensure_project_ownership(db, project_id, user_id)
    count = payload.count or int(project.get("target_persona_count", 4))

    existing_names: set[str] = set()
    if payload.replace_existing:
        await db["personas"].delete_many({"project_id": project_id, "user_id": user_id})
    else:
        cursor = db["personas"].find(
            {"project_id": project_id, "user_id": user_id},
            {"name": 1},
        )
        existing_names = {doc["name"] async for doc in cursor if doc.get("name")}

    service = generator or PersonaGeneratorService()
    try:
        generated, is_simulated, generation_mode, model_used = await service.generate_personas(
            project=project,
            count=count,
            focus_segments=payload.focus_segments,
            existing_names=existing_names,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    docs = [
        _persona_document(item, project_id, user_id, is_simulated, generation_mode, model_used)
        for item in generated
    ]
    if docs:
        result = await db["personas"].insert_many(docs)
        for doc, oid in zip(docs, result.inserted_ids):
            doc["_id"] = oid

    responses = [_to_persona_response(serialize_doc(doc)) for doc in docs]
    return PersonaListResponse(items=responses, total=len(responses))


async def list_project_personas(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    search: str | None = None,
    segment: str | None = None,
    tech_familiarity: str | None = None,
) -> PersonaListResponse:
    """List synthetic personas belonging to a project with optional filters."""
    await ensure_project_ownership(db, project_id, user_id)
    return await _query_personas(
        db=db,
        user_id=user_id,
        project_id=project_id,
        search=search,
        segment=segment,
        tech_familiarity=tech_familiarity,
    )


async def list_user_personas(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
    search: str | None = None,
    segment: str | None = None,
    tech_familiarity: str | None = None,
) -> PersonaListResponse:
    """List all synthetic personas across a user's projects (or filtered by project_id)."""
    if project_id:
        await ensure_project_ownership(db, project_id, user_id)
    return await _query_personas(
        db=db,
        user_id=user_id,
        project_id=project_id,
        search=search,
        segment=segment,
        tech_familiarity=tech_familiarity,
    )


async def _query_personas(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
    search: str | None = None,
    segment: str | None = None,
    tech_familiarity: str | None = None,
) -> PersonaListResponse:
    query: dict[str, Any] = {"user_id": user_id}
    if project_id:
        query["project_id"] = project_id
    if segment and segment.strip():
        query["segment_label"] = {"$regex": segment.strip(), "$options": "i"}
    if tech_familiarity and tech_familiarity.strip():
        query["technology_familiarity"] = tech_familiarity.strip()
    if search and search.strip():
        term = search.strip()
        query["$or"] = [
            {"name": {"$regex": term, "$options": "i"}},
            {"occupation": {"$regex": term, "$options": "i"}},
            {"segment_label": {"$regex": term, "$options": "i"}},
            {"location": {"$regex": term, "$options": "i"}},
        ]

    total = await db["personas"].count_documents(query)
    cursor = db["personas"].find(query).sort("created_at", ASCENDING)
    items = [_to_persona_response(serialize_doc(doc)) async for doc in cursor]
    return PersonaListResponse(items=items, total=total)


async def get_persona_detail(
    db: AsyncDatabase[dict[str, Any]],
    persona_id: str,
    user_id: str,
) -> PersonaResponse:
    """Retrieve a single persona after ownership validation."""
    doc = await ensure_persona_ownership(db, persona_id, user_id)
    return _to_persona_response(doc)


async def update_persona(
    db: AsyncDatabase[dict[str, Any]],
    persona_id: str,
    user_id: str,
    payload: PersonaUpdateRequest,
) -> PersonaResponse:
    """Edit fields on an existing synthetic persona."""
    existing = await ensure_persona_ownership(db, persona_id, user_id)
    raw_updates = payload.model_dump(exclude_unset=True)
    updates: dict[str, Any] = {}
    for key, value in raw_updates.items():
        if isinstance(value, str):
            updates[key] = value.strip()
        elif isinstance(value, list):
            updates[key] = [str(v).strip() for v in value if str(v).strip()]
        else:
            updates[key] = value

    if not updates:
        return _to_persona_response(existing)

    updates["updated_at"] = datetime.now(timezone.utc)
    persona_oid = parse_object_id(persona_id, field_name="persona_id")
    updated_doc = await db["personas"].find_one_and_update(
        {"_id": persona_oid, "user_id": user_id},
        {"$set": updates},
        return_document=True,
    )
    if not updated_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Persona not found")
    return _to_persona_response(serialize_doc(updated_doc))


async def regenerate_persona(
    db: AsyncDatabase[dict[str, Any]],
    persona_id: str,
    user_id: str,
    generator: PersonaGeneratorService | None = None,
) -> PersonaResponse:
    """Regenerate a fresh synthetic persona profile in place of an existing one."""
    existing = await ensure_persona_ownership(db, persona_id, user_id)
    project = await ensure_project_ownership(db, existing["project_id"], user_id)

    cursor = db["personas"].find(
        {"project_id": project["id"], "user_id": user_id},
        {"name": 1},
    )
    existing_names = {doc["name"] async for doc in cursor if doc.get("name")}

    service = generator or PersonaGeneratorService()
    try:
        generated, is_simulated, generation_mode, model_used = await service.generate_personas(
            project=project,
            count=1,
            focus_segments=[existing.get("segment_label", "")],
            existing_names=existing_names,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    new_data = generated[0]
    updates = {
        **new_data.model_dump(),
        "is_simulated": is_simulated,
        "generation_mode": generation_mode,
        "model_used": model_used,
        "disclaimer": AI_SIMULATION_DISCLAIMER,
        "updated_at": datetime.now(timezone.utc),
    }

    persona_oid = parse_object_id(persona_id, field_name="persona_id")
    updated_doc = await db["personas"].find_one_and_update(
        {"_id": persona_oid, "user_id": user_id},
        {"$set": updates},
        return_document=True,
    )
    if not updated_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Persona not found")
    return _to_persona_response(serialize_doc(updated_doc))


async def delete_persona(
    db: AsyncDatabase[dict[str, Any]],
    persona_id: str,
    user_id: str,
) -> None:
    """Delete a synthetic persona and its dependent interview sessions."""
    await ensure_persona_ownership(db, persona_id, user_id)
    persona_oid = parse_object_id(persona_id, field_name="persona_id")
    await db["interviews"].delete_many({"persona_id": persona_id, "user_id": user_id})
    await db["personas"].delete_one({"_id": persona_oid, "user_id": user_id})
