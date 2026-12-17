"""Research Report generation and PDF export API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, Query, Response, status

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.schemas.report import (
    ReportCreateRequest,
    ResearchReportListResponse,
    ResearchReportResponse,
)
from app.services.pdf_report_service import build_research_report_pdf
from app.services.report_service import (
    delete_report,
    generate_report,
    get_report_detail,
    list_reports,
)

router = APIRouter()


@router.post(
    "/projects/{project_id}/reports",
    response_model=ResearchReportResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate a 13-section research report for a project",
)
async def create_report_endpoint(
    project_id: str,
    payload: ReportCreateRequest = ReportCreateRequest(),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchReportResponse:
    """Assemble and persist a comprehensive synthetic research report."""
    db = get_database()
    return await generate_report(db, project_id, current_user["id"], payload)


@router.get(
    "/projects/{project_id}/reports",
    response_model=ResearchReportListResponse,
    summary="List reports for a research project",
)
async def list_project_reports_endpoint(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchReportListResponse:
    """List saved research reports belonging to a project."""
    db = get_database()
    return await list_reports(db, current_user["id"], project_id=project_id)


@router.get(
    "/reports",
    response_model=ResearchReportListResponse,
    summary="List all research reports for the authenticated researcher",
)
async def list_all_reports_endpoint(
    project_id: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchReportListResponse:
    """List reports owned by the user across projects."""
    db = get_database()
    return await list_reports(db, current_user["id"], project_id=project_id)


@router.get(
    "/reports/{report_id}",
    response_model=ResearchReportResponse,
    summary="Get research report details",
)
async def get_report_endpoint(
    report_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ResearchReportResponse:
    """Retrieve a single 13-section research report."""
    db = get_database()
    return await get_report_detail(db, report_id, current_user["id"])


@router.get(
    "/reports/{report_id}/pdf",
    summary="Export research report as PDF",
)
async def download_report_pdf_endpoint(
    report_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> Response:
    """Render and download a 13-section PDF research report with simulation disclaimer."""
    db = get_database()
    report = await get_report_detail(db, report_id, current_user["id"])
    pdf_bytes = build_research_report_pdf(report)
    safe_filename = f"syntheticlab-report-{report.id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename}"'},
    )


@router.delete(
    "/reports/{report_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a research report",
)
async def delete_report_endpoint(
    report_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete an owned research report."""
    db = get_database()
    await delete_report(db, report_id, current_user["id"])
