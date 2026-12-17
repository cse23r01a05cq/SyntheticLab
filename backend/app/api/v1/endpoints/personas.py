"""Synthetic persona generation and management API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.persona import (
    PersonaGenerateRequest,
    PersonaListResponse,
    PersonaResponse,
    PersonaUpdateRequest,
)
from app.services.persona_service import (
    delete_persona,
    generate_personas_for_project,
    get_persona_detail,
    list_project_personas,
    list_user_personas,
    regenerate_persona,
    update_persona,
)

router = APIRouter()


@router.post(
    "/projects/{project_id}/personas/generate",
    response_model=PersonaListResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate diverse synthetic personas for a project",
)
async def generate_personas_endpoint(
    project_id: str,
    payload: PersonaGenerateRequest = PersonaGenerateRequest(),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> PersonaListResponse:
    """Generate and persist AI-simulated personas tailored to the research project."""
    db = get_database()
    return await generate_personas_for_project(db, project_id, current_user["id"], payload)


@router.get(
    "/projects/{project_id}/personas",
    response_model=PersonaListResponse,
    summary="List personas for a specific research project",
)
async def list_project_personas_endpoint(
    project_id: str,
    search: str | None = Query(default=None),
    segment: str | None = Query(default=None),
    tech_familiarity: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> PersonaListResponse:
    """Retrieve all synthetic personas for an owned research project."""
    db = get_database()
    return await list_project_personas(
        db=db,
        project_id=project_id,
        user_id=current_user["id"],
        search=search,
        segment=segment,
        tech_familiarity=tech_familiarity,
    )


@router.get(
    "/personas",
    response_model=PersonaListResponse,
    summary="List all synthetic personas across user projects",
)
async def list_all_personas_endpoint(
    project_id: str | None = Query(default=None),
    search: str | None = Query(default=None),
    segment: str | None = Query(default=None),
    tech_familiarity: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> PersonaListResponse:
    """List personas owned by the researcher, optionally filtered by project."""
    db = get_database()
    return await list_user_personas(
        db=db,
        user_id=current_user["id"],
        project_id=project_id,
        search=search,
        segment=segment,
        tech_familiarity=tech_familiarity,
    )


@router.get(
    "/personas/{persona_id}",
    response_model=PersonaResponse,
    summary="Get synthetic persona profile details",
)
async def get_persona_endpoint(
    persona_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> PersonaResponse:
    """Retrieve full profile details for an owned persona."""
    db = get_database()
    return await get_persona_detail(db, persona_id, current_user["id"])


@router.patch(
    "/personas/{persona_id}",
    response_model=PersonaResponse,
    summary="Edit a synthetic persona profile",
)
async def patch_persona_endpoint(
    persona_id: str,
    payload: PersonaUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> PersonaResponse:
    """Update editable fields of a synthetic persona."""
    db = get_database()
    return await update_persona(db, persona_id, current_user["id"], payload)


@router.post(
    "/personas/{persona_id}/regenerate",
    response_model=PersonaResponse,
    summary="Regenerate a synthetic persona profile",
)
async def regenerate_persona_endpoint(
    persona_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> PersonaResponse:
    """Regenerate a distinct synthetic persona replacing this persona's profile."""
    db = get_database()
    return await regenerate_persona(db, persona_id, current_user["id"])


@router.delete(
    "/personas/{persona_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a synthetic persona",
)
async def delete_persona_endpoint(
    persona_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete an owned synthetic persona."""
    db = get_database()
    await delete_persona(db, persona_id, current_user["id"])
