"""Product Concept & Feature Testing API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.concept_test import (
    ConceptTestCreateRequest,
    ConceptTestListResponse,
    ConceptTestResponse,
)
from app.services.concept_test_service import (
    create_concept_test,
    delete_concept_test,
    get_concept_test_detail,
    list_concept_tests,
)

router = APIRouter()


@router.post(
    "/projects/{project_id}/concept-tests",
    response_model=ConceptTestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Evaluate a product concept or feature across synthetic personas",
)
async def create_concept_test_endpoint(
    project_id: str,
    payload: ConceptTestCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ConceptTestResponse:
    """Generate structured evaluations and segment comparisons for a concept."""
    db = get_database()
    return await create_concept_test(db, project_id, current_user["id"], payload)


@router.get(
    "/projects/{project_id}/concept-tests",
    response_model=ConceptTestListResponse,
    summary="List concept tests for a research project",
)
async def list_project_concept_tests_endpoint(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ConceptTestListResponse:
    """List concept tests belonging to a specific project."""
    db = get_database()
    return await list_concept_tests(db, current_user["id"], project_id=project_id)


@router.get(
    "/concept-tests",
    response_model=ConceptTestListResponse,
    summary="List all concept tests for the authenticated researcher",
)
async def list_all_concept_tests_endpoint(
    project_id: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ConceptTestListResponse:
    """List concept tests owned by the user."""
    db = get_database()
    return await list_concept_tests(db, current_user["id"], project_id=project_id)


@router.get(
    "/concept-tests/{concept_test_id}",
    response_model=ConceptTestResponse,
    summary="Get concept test details",
)
async def get_concept_test_endpoint(
    concept_test_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ConceptTestResponse:
    """Retrieve a single concept test with persona scores and segment comparisons."""
    db = get_database()
    return await get_concept_test_detail(db, concept_test_id, current_user["id"])


@router.delete(
    "/concept-tests/{concept_test_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a concept test",
)
async def delete_concept_test_endpoint(
    concept_test_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete an owned concept test."""
    db = get_database()
    await delete_concept_test(db, concept_test_id, current_user["id"])
