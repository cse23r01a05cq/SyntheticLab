"""AI Persona Interview API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.interview import (
    InterviewCreateRequest,
    InterviewDetailResponse,
    InterviewListResponse,
    InterviewMessageCreateRequest,
    InterviewTurnResponse,
)
from app.services.interview_service import (
    create_interview,
    delete_interview,
    get_interview_detail,
    list_interviews,
    send_interview_question,
)

router = APIRouter()


@router.post(
    "/projects/{project_id}/interviews",
    response_model=InterviewDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Start a 1-on-1 interview with a synthetic persona",
)
async def create_interview_endpoint(
    project_id: str,
    payload: InterviewCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewDetailResponse:
    """Create a persistent interview session for a project persona."""
    db = get_database()
    return await create_interview(db, project_id, current_user["id"], payload)


@router.get(
    "/projects/{project_id}/interviews",
    response_model=InterviewListResponse,
    summary="List interview sessions for a project",
)
async def list_project_interviews_endpoint(
    project_id: str,
    persona_id: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewListResponse:
    """List interviews belonging to a specific research project."""
    db = get_database()
    return await list_interviews(db, current_user["id"], project_id=project_id, persona_id=persona_id)


@router.get(
    "/interviews",
    response_model=InterviewListResponse,
    summary="List all interview sessions for the authenticated researcher",
)
async def list_user_interviews_endpoint(
    project_id: str | None = Query(default=None),
    persona_id: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewListResponse:
    """List interviews owned by the user across projects."""
    db = get_database()
    return await list_interviews(db, current_user["id"], project_id=project_id, persona_id=persona_id)


@router.get(
    "/interviews/{interview_id}",
    response_model=InterviewDetailResponse,
    summary="Get full interview transcript and persona profile",
)
async def get_interview_endpoint(
    interview_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewDetailResponse:
    """Retrieve full conversation history for an owned interview session."""
    db = get_database()
    return await get_interview_detail(db, interview_id, current_user["id"])


@router.post(
    "/interviews/{interview_id}/messages",
    response_model=InterviewTurnResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Ask a question in an AI persona interview",
)
async def send_interview_question_endpoint(
    interview_id: str,
    payload: InterviewMessageCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewTurnResponse:
    """Send a researcher question and generate a contextual persona reply."""
    db = get_database()
    return await send_interview_question(db, interview_id, current_user["id"], payload.question)


@router.delete(
    "/interviews/{interview_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an interview session",
)
async def delete_interview_endpoint(
    interview_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete an interview session and all associated messages."""
    db = get_database()
    await delete_interview(db, interview_id, current_user["id"])
