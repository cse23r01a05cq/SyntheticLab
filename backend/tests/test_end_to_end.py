"""Phase 11 end-to-end integration test exercising the complete SyntheticLab workflow."""

import uuid

from fastapi.testclient import TestClient


def test_complete_end_to_end_research_workflow(client: TestClient) -> None:
    email = f"e2e-{uuid.uuid4().hex[:8]}@syntheticlab.dev"

    # 1. Register researcher
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "EndToEndPassword123!",
            "full_name": "E2E Product Lead",
            "role": "Head of Product",
            "organization": "SyntheticLab Portfolio",
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # 2. Create research project
    project = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "PulseFit E2E Study",
            "product_name": "PulseFit",
            "product_description": "AI-powered adaptive workout planner for busy schedules.",
            "product_category": "Health & Fitness",
            "target_audience": "Students, parents, and working professionals",
            "age_range": "20-45",
            "geographic_location": "San Francisco, CA",
            "research_objective": "Validate onboarding, pricing, and workout personalization.",
            "research_questions": ["What prevents you from sticking to workout apps?"],
            "target_persona_count": 3,
        },
    )
    assert project.status_code == 201
    project_id = project.json()["id"]

    # 3. Generate synthetic personas
    gen = client.post(
        f"/api/v1/projects/{project_id}/personas/generate",
        headers=headers,
        json={"count": 3},
    )
    assert gen.status_code == 201
    persona_ids = [p["id"] for p in gen.json()["items"]]
    assert len(persona_ids) == 3

    # 4. Run 1-on-1 interview
    interview_id = client.post(
        f"/api/v1/projects/{project_id}/interviews",
        headers=headers,
        json={"persona_id": persona_ids[0]},
    ).json()["id"]
    turn = client.post(
        f"/api/v1/interviews/{interview_id}/messages",
        headers=headers,
        json={"question": "What features would you expect from PulseFit?"},
    )
    assert turn.status_code == 201

    # 5. Run Multi-Agent Simulation
    sim = client.post(
        f"/api/v1/projects/{project_id}/simulations",
        headers=headers,
        json={
            "question": "What is your biggest concern about paying for a fitness app?",
            "persona_ids": persona_ids,
        },
    )
    assert sim.status_code == 201
    assert len(sim.json()["responses"]) == 3

    # 6. Run Product Concept Test
    ct = client.post(
        f"/api/v1/projects/{project_id}/concept-tests",
        headers=headers,
        json={
            "concept_title": "15-Min Calendar Sync Workouts",
            "target_feature": "Personalized micro-workouts",
            "concept_description": "Detects 15-minute gaps in your calendar and builds tailored sessions.",
            "persona_ids": persona_ids,
        },
    )
    assert ct.status_code == 201

    # 7. Run AI Research Analysis
    analysis = client.post(f"/api/v1/projects/{project_id}/analyses", headers=headers)
    assert analysis.status_code == 201
    assert analysis.json()["source_counts"]["total_texts_analyzed"] == 7

    # 8. Verify Analytics Overview
    analytics = client.get(f"/api/v1/projects/{project_id}/analytics", headers=headers)
    assert analytics.status_code == 200
    assert analytics.json()["kpis"]["total_analyzed_responses"] == 7

    # 9. Generate 13-Section Report & Export PDF
    report = client.post(
        f"/api/v1/projects/{project_id}/reports",
        headers=headers,
        json={"title": "PulseFit E2E Research Report"},
    )
    assert report.status_code == 201
    report_id = report.json()["id"]

    pdf = client.get(f"/api/v1/reports/{report_id}/pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF-")

    # 10. Clean up project (cascading delete removes dependent docs)
    assert client.delete(f"/api/v1/projects/{project_id}", headers=headers).status_code == 204
    assert client.get(f"/api/v1/projects/{project_id}", headers=headers).status_code == 404
    assert client.get(f"/api/v1/reports/{report_id}", headers=headers).status_code == 404
