"""Research project CRUD API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.project import (
    ProjectCreateRequest,
    ProjectListResponse,
    ProjectResponse,
    ProjectUpdateRequest,
)
from app.services.project_service import (
    create_project,
    delete_project,
    get_project_detail,
    list_projects,
    update_project,
)

router = APIRouter()


@router.post(
    "",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new research project",
)
async def create_research_project(
    payload: ProjectCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ProjectResponse:
    """Create a research project scoped to the authenticated user."""
    db = get_database()
    return await create_project(db, current_user["id"], payload)


@router.get("", response_model=ProjectListResponse, summary="List user research projects")
async def list_research_projects(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ProjectListResponse:
    """Return paginated research projects owned by the authenticated researcher."""
    db = get_database()
    return await list_projects(
        db=db,
        user_id=current_user["id"],
        page=page,
        page_size=page_size,
        search=search,
        category=category,
        status_filter=status_filter,
    )


@router.get("/{project_id}", response_model=ProjectResponse, summary="Get research project details")
async def get_research_project(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ProjectResponse:
    """Fetch a single research project if owned by the authenticated user."""
    db = get_database()
    return await get_project_detail(db, project_id, current_user["id"])


@router.patch("/{project_id}", response_model=ProjectResponse, summary="Update a research project")
async def patch_research_project(
    project_id: str,
    payload: ProjectUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ProjectResponse:
    """Update fields on an existing research project owned by the user."""
    db = get_database()
    return await update_project(db, project_id, current_user["id"], payload)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a research project",
)
async def delete_research_project(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete a research project and its child research records."""
    db = get_database()
    await delete_project(db, project_id, current_user["id"])
