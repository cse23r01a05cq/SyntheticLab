"""Persistence and orchestration service for Product Concept Tests."""

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from pymongo import DESCENDING
from pymongo.asynchronous.database import AsyncDatabase

from app.models.serializers import parse_object_id, serialize_doc
from app.schemas.concept_test import (
    CONCEPT_TEST_DISCLAIMER,
    ConceptSummaryMetrics,
    ConceptTestCreateRequest,
    ConceptTestListResponse,
    ConceptTestResponse,
    PersonaConceptEvaluation,
    SegmentComparisonRow,
)
from app.services.ai.concept_tester import ConceptTesterService
from app.services.persona_service import ensure_persona_ownership
from app.services.project_service import ensure_project_ownership


def _to_concept_test_response(doc: dict[str, Any]) -> ConceptTestResponse:
    return ConceptTestResponse(
        id=doc["id"],
        project_id=doc["project_id"],
        user_id=doc["user_id"],
        concept_title=doc["concept_title"],
        target_feature=doc["target_feature"],
        concept_description=doc["concept_description"],
        persona_ids=doc.get("persona_ids", []),
        evaluations=[PersonaConceptEvaluation(**e) for e in doc.get("evaluations", [])],
        segment_comparison=[SegmentComparisonRow(**s) for s in doc.get("segment_comparison", [])],
        summary_metrics=ConceptSummaryMetrics(**doc["summary_metrics"]),
        is_simulated=doc.get("is_simulated", True),
        disclaimer=doc.get("disclaimer", CONCEPT_TEST_DISCLAIMER),
        created_at=doc["created_at"],
    )


async def ensure_concept_test_ownership(
    db: AsyncDatabase[dict[str, Any]],
    concept_test_id: str,
    user_id: str,
) -> dict[str, Any]:
    """Verify concept test exists and belongs to the authenticated user."""
    oid = parse_object_id(concept_test_id, field_name="concept_test_id")
    doc = await db["concept_tests"].find_one({"_id": oid})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Concept test not found",
        )
    if doc.get("user_id") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this concept test",
        )
    return serialize_doc(doc)


async def create_concept_test(
    db: AsyncDatabase[dict[str, Any]],
    project_id: str,
    user_id: str,
    payload: ConceptTestCreateRequest,
    tester: ConceptTesterService | None = None,
) -> ConceptTestResponse:
    """Evaluate a product concept across selected project personas and store results."""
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

    engine = tester or ConceptTesterService()
    evaluations, segment_rows, summary = await engine.evaluate_concept(
        project=project,
        personas=personas,
        concept_title=payload.concept_title.strip(),
        target_feature=payload.target_feature.strip(),
        concept_description=payload.concept_description.strip(),
    )

    now = datetime.now(timezone.utc)
    doc = {
        "project_id": project_id,
        "user_id": user_id,
        "concept_title": payload.concept_title.strip(),
        "target_feature": payload.target_feature.strip(),
        "concept_description": payload.concept_description.strip(),
        "persona_ids": unique_ids,
        "evaluations": [e.model_dump() for e in evaluations],
        "segment_comparison": [s.model_dump() for s in segment_rows],
        "summary_metrics": summary.model_dump(),
        "is_simulated": True,
        "disclaimer": CONCEPT_TEST_DISCLAIMER,
        "created_at": now,
    }
    result = await db["concept_tests"].insert_one(doc)
    doc["_id"] = result.inserted_id
    return _to_concept_test_response(serialize_doc(doc))


async def list_concept_tests(
    db: AsyncDatabase[dict[str, Any]],
    user_id: str,
    project_id: str | None = None,
) -> ConceptTestListResponse:
    """List concept tests owned by the researcher."""
    if project_id:
        await ensure_project_ownership(db, project_id, user_id)

    query: dict[str, Any] = {"user_id": user_id}
    if project_id:
        query["project_id"] = project_id

    total = await db["concept_tests"].count_documents(query)
    cursor = db["concept_tests"].find(query).sort("created_at", DESCENDING)
    items = [_to_concept_test_response(serialize_doc(doc)) async for doc in cursor]
    return ConceptTestListResponse(items=items, total=total)


async def get_concept_test_detail(
    db: AsyncDatabase[dict[str, Any]],
    concept_test_id: str,
    user_id: str,
) -> ConceptTestResponse:
    """Fetch a single concept test with evaluations and segment comparisons."""
    doc = await ensure_concept_test_ownership(db, concept_test_id, user_id)
    return _to_concept_test_response(doc)


async def delete_concept_test(
    db: AsyncDatabase[dict[str, Any]],
    concept_test_id: str,
    user_id: str,
) -> None:
    """Delete an owned concept test."""
    await ensure_concept_test_ownership(db, concept_test_id, user_id)
    oid = parse_object_id(concept_test_id, field_name="concept_test_id")
    await db["concept_tests"].delete_one({"_id": oid, "user_id": user_id})
