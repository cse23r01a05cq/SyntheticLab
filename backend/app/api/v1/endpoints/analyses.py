"""AI & NLP Research Analysis API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.analysis import ResearchAnalysisListResponse, ResearchAnalysisResponse
from app.services.analysis_service import (
    delete_analysis,
    get_analysis_detail,
    list_analyses,
    run_project_analysis,
)

router = APIRouter()


@router.post(
    "/projects/{project_id}/analyses",
    response_model=ResearchAnalysisResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run AI & NLP research analysis over stored project responses",
)
async def run_analysis_endpoint(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchAnalysisResponse:
    """Analyze stored interview, simulation, and concept test data for a project."""
    db = get_database()
    return await run_project_analysis(db, project_id, current_user["id"])


@router.get(
    "/projects/{project_id}/analyses",
    response_model=ResearchAnalysisListResponse,
    summary="List research analyses for a project",
)
async def list_project_analyses_endpoint(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchAnalysisListResponse:
    """List saved research analyses belonging to a project."""
    db = get_database()
    return await list_analyses(db, current_user["id"], project_id=project_id)


@router.get(
    "/analyses",
    response_model=ResearchAnalysisListResponse,
    summary="List all research analyses for the authenticated user",
)
async def list_all_analyses_endpoint(
    project_id: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchAnalysisListResponse:
    """List analyses owned by the user across projects."""
    db = get_database()
    return await list_analyses(db, current_user["id"], project_id=project_id)


@router.get(
    "/analyses/{analysis_id}",
    response_model=ResearchAnalysisResponse,
    summary="Get research analysis details",
)
async def get_analysis_endpoint(
    analysis_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchAnalysisResponse:
    """Fetch a single saved research analysis."""
    db = get_database()
    return await get_analysis_detail(db, analysis_id, current_user["id"])


@router.delete(
    "/analyses/{analysis_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a research analysis",
)
async def delete_analysis_endpoint(
    analysis_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete an owned research analysis."""
    db = get_database()
    await delete_analysis(db, analysis_id, current_user["id"])
