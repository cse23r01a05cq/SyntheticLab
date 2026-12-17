"""Research project CRUD service with strict ownership isolation."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo import DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.project import (
    ProjectCounts,
    ProjectCreateRequest,
    ProjectListResponse,
    ProjectResponse,
    ProjectUpdateRequest,
)


async def _get_project_counts(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
) -> ProjectCounts:
    """Compute live document counts for a project across related collections."""
    base_filter = {"project_id": project_id, "user_id": user_id}
    personas = await db["personas"].count_documents(base_filter)
    interviews = await db["interviews"].count_documents(base_filter)
    simulations = await db["simulation_sessions"].count_documents(base_filter)
    concept_tests = await db["concept_tests"].count_documents(base_filter)
    analyses = await db["research_analyses"].count_documents(base_filter)
    reports = await db["research_reports"].count_documents(base_filter)
    return ProjectCounts(
        personas=personas,
        interviews=interviews,
        simulations=simulations,
        concept_tests=concept_tests,
        analyses=analyses,
        reports=reports,
    )


def _to_project_response(
    doc: dict[str, Any],
    counts: ProjectCounts | None = None,
) -> ProjectResponse:
    return ProjectResponse(
        id=doc["id"],
        user_id=doc["user_id"],
        project_name=doc["project_name"],
        product_name=doc["product_name"],
        product_description=doc["product_description"],
        product_category=doc["product_category"],
        target_audience=doc["target_audience"],
        age_range=doc["age_range"],
        geographic_location=doc["geographic_location"],
        research_objective=doc["research_objective"],
        research_questions=doc.get("research_questions", []),
        target_persona_count=doc.get("target_persona_count", 4),
        status=doc.get("status", "active"),
        counts=counts or ProjectCounts(),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


async def ensure_project_ownership(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
) -> dict[str, Any]:
    """Verify that the project exists and belongs to the authenticated user."""
    project_oid = parse_object_id(project_id, field_name="project_id")
    doc = await db["research_projects"].find_one({"_id": project_oid})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Research project not found",
        )
    if doc.get("user_id") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this research project",
        )
    return serialize_doc(doc)


async def create_project(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    payload: ProjectCreateRequest,
) -> ProjectResponse:
    """Create and persist a new research project."""
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": user_id,
        "project_name": payload.project_name.strip(),
        "product_name": payload.product_name.strip(),
        "product_description": payload.product_description.strip(),
        "product_category": payload.product_category.strip(),
        "target_audience": payload.target_audience.strip(),
        "age_range": payload.age_range.strip(),
        "geographic_location": payload.geographic_location.strip(),
        "research_objective": payload.research_objective.strip(),
        "research_questions": payload.research_questions,
        "target_persona_count": payload.target_persona_count,
        "status": "active",
        "created_at": now,
        "updated_at": now,
    }
    result = await db["research_projects"].insert_one(doc)
    doc["_id"] = result.inserted_id
    return _to_project_response(serialize_doc(doc), ProjectCounts())


async def list_projects(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    page: int = 1,
    page_size: int = 12,
    search: str | None = None,
    category: str | None = None,
    status_filter: str | None = None,
) -> ProjectListResponse:
    """List paginated research projects owned by the authenticated user."""
    query: dict[str, Any] = {"user_id": user_id}
    if category and category.strip():
        query["product_category"] = {"$regex": f"^{category.strip()}$", "$options": "i"}
    if status_filter and status_filter.strip():
        query["status"] = status_filter.strip()
    if search and search.strip():
        term = search.strip()
        query["$or"] = [
            {"project_name": {"$regex": term, "$options": "i"}},
            {"product_name": {"$regex": term, "$options": "i"}},
            {"target_audience": {"$regex": term, "$options": "i"}},
        ]

    total = await db["research_projects"].count_documents(query)
    skip = (page - 1) * page_size
    cursor = (
        db["research_projects"]
        .find(query)
        .sort("created_at", DESCENDING)
        .skip(skip)
        .limit(page_size)
    )
    docs = [serialize_doc(doc) async for doc in cursor]

    items: list[ProjectResponse] = []
    for doc in docs:
        counts = await _get_project_counts(db, doc["id"], user_id)
        items.append(_to_project_response(doc, counts))

    return ProjectListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


async def get_project_detail(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
) -> ProjectResponse:
    """Fetch a single project with live artifact counts after ownership check."""
    doc = await ensure_project_ownership(db, project_id, user_id)
    counts = await _get_project_counts(db, doc["id"], user_id)
    return _to_project_response(doc, counts)


async def update_project(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    payload: ProjectUpdateRequest,
) -> ProjectResponse:
    """Update editable fields of a user's research project."""
    await ensure_project_ownership(db, project_id, user_id)

    raw_updates = payload.model_dump(exclude_unset=True)
    updates: dict[str, Any] = {}
    for key, value in raw_updates.items():
        if isinstance(value, str):
            updates[key] = value.strip()
        else:
            updates[key] = value

    if updates:
        updates["updated_at"] = datetime.now(timezone.utc)
        project_oid = parse_object_id(project_id, field_name="project_id")
        updated_doc = await db["research_projects"].find_one_and_update(
            {"_id": project_oid, "user_id": user_id},
            {"$set": updates},
            return_document=True,
        )
        if not updated_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Research project not found",
            )
        serialized = serialize_doc(updated_doc)
    else:
        serialized = await ensure_project_ownership(db, project_id, user_id)

    counts = await _get_project_counts(db, serialized["id"], user_id)
    return _to_project_response(serialized, counts)


async def delete_project(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
) -> None:
    """Delete a research project and all dependent research artifacts."""
    await ensure_project_ownership(db, project_id, user_id)
    project_oid = parse_object_id(project_id, field_name="project_id")

    dependent_filter = {"project_id": project_id, "user_id": user_id}
    await db["personas"].delete_many(dependent_filter)
    await db["interviews"].delete_many(dependent_filter)
    await db["interview_messages"].delete_many(dependent_filter)
    await db["simulation_sessions"].delete_many(dependent_filter)
    await db["concept_tests"].delete_many(dependent_filter)
    await db["research_analyses"].delete_many(dependent_filter)
    await db["research_reports"].delete_many(dependent_filter)
    await db["research_projects"].delete_one({"_id": project_oid, "user_id": user_id})
