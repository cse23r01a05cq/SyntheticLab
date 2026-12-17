"""Service layer for Multi-Agent Research Simulation sessions."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo import DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.simulation import (
    PersonaSimulationAnswer,
    SimulationAggregatedAnalysis,
    SimulationCreateRequest,
    SimulationListResponse,
    SimulationSessionResponse,
)
from app.services.ai.llm_provider import AI_SIMULATION_DISCLAIMER
from app.services.ai.multi_agent_simulator import MultiAgentSimulatorService
from app.services.persona_service import ensure_persona_ownership
from app.services.project_service import ensure_project_ownership


def _to_simulation_response(doc: dict[str, Any]) -> SimulationSessionResponse:
    return SimulationSessionResponse(
        id=doc["id"],
        project_id=doc["project_id"],
        user_id=doc["user_id"],
        question=doc["question"],
        persona_ids=doc.get("persona_ids", []),
        responses=[PersonaSimulationAnswer(**r) for r in doc.get("responses", [])],
        aggregated_analysis=SimulationAggregatedAnalysis(
            **(doc.get("aggregated_analysis") or {})
        ),
        is_simulated=doc.get("is_simulated", True),
        disclaimer=doc.get("disclaimer", AI_SIMULATION_DISCLAIMER),
        created_at=doc["created_at"],
    )


async def ensure_simulation_ownership(
    db: AsyncDatabase[dict[str, Any]],
    simulation_id: str,
    user_id: str,
) -> dict[str, Any]:
    """Verify simulation session exists and belongs to the authenticated user."""
    oid = parse_object_id(simulation_id, field_name="simulation_id")
    doc = await db["simulation_sessions"].find_one({"_id": oid})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Simulation session not found",
        )
    if doc.get("user_id") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this simulation session",
        )
    return serialize_doc(doc)


async def create_simulation_session(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    payload: SimulationCreateRequest,
    simulator: MultiAgentSimulatorService | None = None,
) -> SimulationSessionResponse:
    """Validate selected personas, run parallel simulation, and persist results."""
    project = await ensure_project_ownership(db, project_id, user_id)

    unique_ids = list(dict.fromkeys(payload.persona_ids))
    personas: list[dict[str, Any]] = []
    for pid in unique_ids:
        persona = await ensure_persona_ownership(db, pid, user_id)
        if persona["project_id"] != project_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Persona {pid} does not belong to project {project_id}",
            )
        personas.append(persona)

    engine = simulator or MultiAgentSimulatorService()
    responses, aggregated = await engine.run_simulation(
        project=project,
        personas=personas,
        question=payload.question.strip(),
    )

    now = datetime.now(timezone.utc)
    doc = {
        "project_id": project_id,
        "user_id": user_id,
        "question": payload.question.strip(),
        "persona_ids": unique_ids,
        "responses": [r.model_dump() for r in responses],
        "aggregated_analysis": aggregated.model_dump(),
        "is_simulated": True,
        "disclaimer": AI_SIMULATION_DISCLAIMER,
        "created_at": now,
    }
    result = await db["simulation_sessions"].insert_one(doc)
    doc["_id"] = result.inserted_id
    return _to_simulation_response(serialize_doc(doc))


async def list_simulations(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
) -> SimulationListResponse:
    """List multi-agent simulation sessions owned by the researcher."""
    if project_id:
        await ensure_project_ownership(db, project_id, user_id)

    query: dict[str, Any] = {"user_id": user_id}
    if project_id:
        query["project_id"] = project_id

    total = await db["simulation_sessions"].count_documents(query)
    cursor = db["simulation_sessions"].find(query).sort("created_at", DESCENDING)
    items = [_to_simulation_response(serialize_doc(doc)) async for doc in cursor]
    return SimulationListResponse(items=items, total=total)


async def get_simulation_detail(
    db: AsyncDatabase[dict[str, Any]],
    simulation_id: str,
    user_id: str,
) -> SimulationSessionResponse:
    """Retrieve a single multi-agent simulation session."""
    doc = await ensure_simulation_ownership(db, simulation_id, user_id)
    return _to_simulation_response(doc)


async def delete_simulation(
    db: AsyncDatabase[dict[str, Any]],
    simulation_id: str,
    user_id: str,
) -> None:
    """Delete an owned multi-agent simulation session."""
    await ensure_simulation_ownership(db, simulation_id, user_id)
    oid = parse_object_id(simulation_id, field_name="simulation_id")
    await db["simulation_sessions"].delete_one({"_id": oid, "user_id": user_id})
