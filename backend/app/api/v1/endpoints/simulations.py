"""Multi-Agent Research Simulation API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.simulation import (
    SimulationCreateRequest,
    SimulationListResponse,
    SimulationSessionResponse,
)
from app.services.simulation_service import (
    create_simulation_session,
    delete_simulation,
    get_simulation_detail,
    list_simulations,
)

router = APIRouter()


@router.post(
    "/projects/{project_id}/simulations",
    response_model=SimulationSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run an asynchronous multi-persona simulation panel",
)
async def create_simulation_endpoint(
    project_id: str,
    payload: SimulationCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> SimulationSessionResponse:
    """Broadcast a research question to multiple personas and aggregate responses."""
    db = get_database()
    return await create_simulation_session(db, project_id, current_user["id"], payload)


@router.get(
    "/projects/{project_id}/simulations",
    response_model=SimulationListResponse,
    summary="List simulation sessions for a research project",
)
async def list_project_simulations_endpoint(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> SimulationListResponse:
    """List multi-agent simulations belonging to a project."""
    db = get_database()
    return await list_simulations(db, current_user["id"], project_id=project_id)


@router.get(
    "/simulations",
    response_model=SimulationListResponse,
    summary="List all simulation sessions for the authenticated researcher",
)
async def list_all_simulations_endpoint(
    project_id: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> SimulationListResponse:
    """List multi-agent simulations owned by the user."""
    db = get_database()
    return await list_simulations(db, current_user["id"], project_id=project_id)


@router.get(
    "/simulations/{simulation_id}",
    response_model=SimulationSessionResponse,
    summary="Get details of a multi-agent simulation session",
)
async def get_simulation_endpoint(
    simulation_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> SimulationSessionResponse:
    """Fetch a single simulation session with responses and aggregated analysis."""
    db = get_database()
    return await get_simulation_detail(db, simulation_id, current_user["id"])


@router.delete(
    "/simulations/{simulation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a multi-agent simulation session",
)
async def delete_simulation_endpoint(
    simulation_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete an owned simulation session."""
    db = get_database()
    await delete_simulation(db, simulation_id, current_user["id"])
