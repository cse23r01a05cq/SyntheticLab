"""Phase 7 tests for Product Concept & Feature Testing across synthetic persona groups."""

import uuid

from fastapi.testclient import TestClient


def _setup_project_and_personas(client: TestClient) -> tuple[dict[str, str], str, list[str]]:
    email = f"concept-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Concept Tester"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "PulseFit Concept Lab",
            "product_name": "PulseFit AI",
            "product_description": "AI-powered fitness companion with adaptive coaching.",
            "product_category": "Health & Fitness",
            "target_audience": "Busy professionals, students, and endurance athletes",
            "age_range": "20-48",
            "geographic_location": "Denver, CO",
            "research_objective": "Evaluate new personalized workout feature before engineering.",
            "research_questions": ["Would adaptive workout plans improve your consistency?"],
            "target_persona_count": 4,
        },
    )
    project_id = proj.json()["id"]
    personas = client.post(
        f"/api/v1/projects/{project_id}/personas/generate",
        headers=headers,
        json={"count": 4},
    ).json()["items"]
    return headers, project_id, [p["id"] for p in personas]


def test_concept_test_lifecycle_and_segment_comparison(client: TestClient) -> None:
    headers, project_id, persona_ids = _setup_project_and_personas(client)

    res = client.post(
        f"/api/v1/projects/{project_id}/concept-tests",
        headers=headers,
        json={
            "concept_title": "Adaptive Recovery Coach",
            "target_feature": "Personalized workout recommendations",
            "concept_description": (
                "Automatically adjusts daily workout intensity based on sleep, soreness, "
                "and calendar availability with transparent reasoning."
            ),
            "persona_ids": persona_ids,
        },
    )
    assert res.status_code == 201
    ct = res.json()
    assert ct["is_simulated"] is True
    assert "does not predict actual market demand" in ct["disclaimer"].lower()
    assert len(ct["evaluations"]) == 4
    assert len(ct["segment_comparison"]) >= 2

    for ev in ct["evaluations"]:
        assert 1.0 <= ev["overall_appeal"] <= 10.0
        assert 1.0 <= ev["perceived_usefulness"] <= 10.0
        assert 1.0 <= ev["ease_of_use"] <= 10.0
        assert 1.0 <= ev["expected_value"] <= 10.0
        assert 1.0 <= ev["likelihood_to_try"] <= 10.0
        assert len(ev["concerns"]) >= 1
        assert len(ev["suggested_improvements"]) >= 1

    # Summary metrics must match mean of evaluations
    expected_avg_appeal = round(sum(e["overall_appeal"] for e in ct["evaluations"]) / 4, 2)
    assert ct["summary_metrics"]["avg_overall_appeal"] == expected_avg_appeal

    ct_id = ct["id"]
    assert client.get(f"/api/v1/concept-tests/{ct_id}", headers=headers).status_code == 200
    assert (
        client.get(f"/api/v1/projects/{project_id}/concept-tests", headers=headers).json()["total"]
        == 1
    )

    assert client.delete(f"/api/v1/concept-tests/{ct_id}", headers=headers).status_code == 204
    assert client.get(f"/api/v1/concept-tests/{ct_id}", headers=headers).status_code == 404
