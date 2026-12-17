"""Phase 9 tests verifying real-data analytics KPIs, chart series, and empty state."""

import uuid

from fastapi.testclient import TestClient


def _register_user(client: TestClient) -> dict[str, str]:
    email = f"analytics-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Analytics Owner"},
    )
    return {"Authorization": f"Bearer {reg.json()['access_token']}"}


def test_analytics_returns_zeroes_and_empty_series_for_new_user(client: TestClient) -> None:
    headers = _register_user(client)
    res = client.get("/api/v1/analytics/overview", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["has_data"] is False
    assert data["kpis"] == {
        "total_projects": 0,
        "total_personas": 0,
        "total_interviews": 0,
        "total_simulations": 0,
        "total_concept_tests": 0,
        "total_analyzed_responses": 0,
    }
    assert data["sentiment_distribution"] == []
    assert data["common_pain_points"] == []
    assert data["popular_feature_requests"] == []
    assert data["persona_comparison"] == []
    assert data["research_activity"] == []


def test_analytics_computes_real_counts_from_stored_research(client: TestClient) -> None:
    headers = _register_user(client)

    proj_id = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "Analytics Verification Project",
            "product_name": "FinFlow",
            "product_description": "Automated cashflow forecasting for freelancers.",
            "product_category": "FinTech",
            "target_audience": "Freelancers and solo consultants",
            "age_range": "23-50",
            "geographic_location": "New York, NY",
            "research_objective": "Measure pricing and trust barriers.",
            "research_questions": ["What frustrates you about bookkeeping?"],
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
        json={"question": "What problems do you face with existing FinTech apps?"},
    )

    client.post(
        f"/api/v1/projects/{proj_id}/simulations",
        headers=headers,
        json={
            "question": "What features would make you try FinFlow?",
            "persona_ids": persona_ids,
        },
    )

    client.post(
        f"/api/v1/projects/{proj_id}/concept-tests",
        headers=headers,
        json={
            "concept_title": "Tax Vault Auto-Split",
            "target_feature": "Automated tax reserve bucket",
            "concept_description": "Moves a transparent percentage of incoming invoices into a tax vault.",
            "persona_ids": persona_ids,
        },
    )

    overview = client.get("/api/v1/analytics/overview", headers=headers)
    assert overview.status_code == 200
    data = overview.json()
    assert data["has_data"] is True
    assert data["kpis"]["total_projects"] == 1
    assert data["kpis"]["total_personas"] == 3
    assert data["kpis"]["total_interviews"] == 1
    assert data["kpis"]["total_simulations"] == 1
    assert data["kpis"]["total_concept_tests"] == 1
    # 1 interview reply + 3 simulation answers + 3 concept evaluations = 7
    assert data["kpis"]["total_analyzed_responses"] == 7

    assert sum(item["count"] for item in data["sentiment_distribution"]) == 7
    assert len(data["common_pain_points"]) >= 1
    assert len(data["popular_feature_requests"]) >= 1
    assert len(data["persona_comparison"]) == 3
    assert len(data["research_activity"]) >= 1

    # Project-scoped analytics matches
    proj_analytics = client.get(f"/api/v1/projects/{proj_id}/analytics", headers=headers)
    assert proj_analytics.status_code == 200
    assert proj_analytics.json()["kpis"]["total_analyzed_responses"] == 7
