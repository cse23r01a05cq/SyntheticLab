"""Real-data Analytics API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.analytics import AnalyticsOverviewResponse
from app.services.analytics_service import compute_analytics_overview

router = APIRouter()


@router.get(
    "/analytics/overview",
    response_model=AnalyticsOverviewResponse,
    summary="Get real-data analytics across user research projects",
)
async def get_analytics_overview_endpoint(
    project_id: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> AnalyticsOverviewResponse:
    """Compute dashboard KPIs and chart series from stored MongoDB research data."""
    db = get_database()
    return await compute_analytics_overview(db, current_user["id"], project_id=project_id)


@router.get(
    "/projects/{project_id}/analytics",
    response_model=AnalyticsOverviewResponse,
    summary="Get real-data analytics scoped to a single research project",
)
async def get_project_analytics_endpoint(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> AnalyticsOverviewResponse:
    """Compute dashboard KPIs and charts for a specific research project."""
    db = get_database()
    return await compute_analytics_overview(db, current_user["id"], project_id=project_id)
