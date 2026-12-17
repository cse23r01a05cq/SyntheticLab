"""Phase 10 tests for 13-section Research Report generation and PDF export."""

import uuid

from fastapi.testclient import TestClient


def _setup_populated_project(client: TestClient) -> tuple[dict[str, str], str]:
    email = f"report-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Report Author"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    proj_id = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "QuickBite Executive Report Study",
            "product_name": "QuickBite",
            "product_description": "Local meal delivery platform with upfront transparent pricing.",
            "product_category": "Food Delivery",
            "target_audience": "Students, parents, and urban professionals",
            "age_range": "20-45",
            "geographic_location": "San Diego, CA",
            "research_objective": "Evaluate pricing transparency and retention drivers.",
            "research_questions": ["What frustrates you with food delivery apps?"],
            "target_persona_count": 3,
        },
    ).json()["id"]

    personas = client.post(
        f"/api/v1/projects/{proj_id}/personas/generate",
        headers=headers,
        json={"count": 3},
    ).json()["items"]
    persona_ids = [p["id"] for p in personas]

    interview_id = client.post(
        f"/api/v1/projects/{proj_id}/interviews",
        headers=headers,
        json={"persona_id": persona_ids[0]},
    ).json()["id"]
    client.post(
        f"/api/v1/interviews/{interview_id}/messages",
        headers=headers,
        json={"question": "What problems do you face with existing delivery apps?"},
    )

    client.post(
        f"/api/v1/projects/{proj_id}/simulations",
        headers=headers,
        json={
            "question": "Would flat pricing make you try QuickBite?",
            "persona_ids": persona_ids,
        },
    )

    return headers, proj_id


def test_generate_13_section_report_and_export_pdf(client: TestClient) -> None:
    headers, project_id = _setup_populated_project(client)

    res = client.post(
        f"/api/v1/projects/{project_id}/reports",
        headers=headers,
        json={"title": "Q1 QuickBite Discovery Report"},
    )
    assert res.status_code == 201
    report = res.json()
    report_id = report["id"]
    assert report["title"] == "Q1 QuickBite Discovery Report"
    assert report["is_simulated"] is True
    assert "validated with real human users" in report["disclaimer"].lower()

    snap = report["report_snapshot"]
    assert snap["project_overview"]["Product Name"] == "QuickBite"
    assert snap["research_objective"]
    assert snap["target_audience"]["Age Range"] == "20-45"
    assert len(snap["persona_descriptions"]) == 3
    assert len(snap["interview_questions"]) >= 1
    assert len(snap["persona_responses"]) == 4  # 1 interview + 3 simulation
    assert "positive_count" in snap["sentiment_analysis"]
    assert len(snap["common_pain_points"]) >= 1
    assert len(snap["feature_preferences"]) >= 1
    assert len(snap["audience_segment_comparison"]) >= 1
    assert len(snap["product_improvement_suggestions"]) >= 1
    assert len(snap["key_findings"]) >= 1
    assert len(snap["limitations_of_synthetic_research"]) >= 3

    # Export PDF
    pdf_res = client.get(f"/api/v1/reports/{report_id}/pdf", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 1500

    # List and delete report
    assert (
        client.get(f"/api/v1/projects/{project_id}/reports", headers=headers).json()["total"]
        == 1
    )
    assert client.delete(f"/api/v1/reports/{report_id}", headers=headers).status_code == 204
    assert client.get(f"/api/v1/reports/{report_id}", headers=headers).status_code == 404
