"""Phase 8 tests for AI & NLP Research Analysis over stored research responses."""

import uuid

from fastapi.testclient import TestClient

from app.services.ai.research_analyzer import cluster_texts_tfidf


def _setup_project(client: TestClient) -> tuple[dict[str, str], str]:
    email = f"analysis-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Research Analyst"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "QuickBite Synthesis Study",
            "product_name": "QuickBite",
            "product_description": "Local food delivery app with upfront pricing.",
            "product_category": "Food Delivery",
            "target_audience": "Students, parents, professionals",
            "age_range": "20-45",
            "geographic_location": "Austin, TX",
            "research_objective": "Synthesize pain points and feature requests.",
            "research_questions": ["What frustrates you with food delivery?"],
            "target_persona_count": 3,
        },
    )
    return headers, proj.json()["id"]


def test_analysis_rejects_empty_project_without_fabricating(client: TestClient) -> None:
    headers, project_id = _setup_project(client)
    res = client.post(f"/api/v1/projects/{project_id}/analyses", headers=headers)
    assert res.status_code == 400
    assert "no interview" in res.json()["detail"].lower()


def test_analysis_computes_real_metrics_across_stored_research(client: TestClient) -> None:
    headers, project_id = _setup_project(client)

    # Generate 3 personas
    personas = client.post(
        f"/api/v1/projects/{project_id}/personas/generate",
        headers=headers,
        json={"count": 3},
    ).json()["items"]
    persona_ids = [p["id"] for p in personas]

    # Run 1 interview with 2 turns
    interview_id = client.post(
        f"/api/v1/projects/{project_id}/interviews",
        headers=headers,
        json={"persona_id": persona_ids[0]},
    ).json()["id"]
    client.post(
        f"/api/v1/interviews/{interview_id}/messages",
        headers=headers,
        json={"question": "What problems do you face with food delivery apps?"},
    )
    client.post(
        f"/api/v1/interviews/{interview_id}/messages",
        headers=headers,
        json={"question": "Would you pay for transparent pricing?"},
    )

    # Run 1 multi-agent simulation across 3 personas
    client.post(
        f"/api/v1/projects/{project_id}/simulations",
        headers=headers,
        json={
            "question": "What features would you expect from QuickBite?",
            "persona_ids": persona_ids,
        },
    )

    # Run 1 concept test across 3 personas
    client.post(
        f"/api/v1/projects/{project_id}/concept-tests",
        headers=headers,
        json={
            "concept_title": "Flat Delivery Fee Guarantee",
            "target_feature": "Zero hidden service fee checkout",
            "concept_description": "Shows the exact total price on the menu screen before checkout.",
            "persona_ids": persona_ids,
        },
    )

    # Run analysis
    res = client.post(f"/api/v1/projects/{project_id}/analyses", headers=headers)
    assert res.status_code == 201
    analysis = res.json()

    counts = analysis["source_counts"]
    assert counts["personas"] == 3
    assert counts["interview_responses"] == 2
    assert counts["simulation_responses"] == 3
    assert counts["concept_evaluations"] == 3
    assert counts["total_texts_analyzed"] == 8

    sentiment = analysis["sentiment_breakdown"]
    assert (
        sentiment["positive_count"]
        + sentiment["neutral_count"]
        + sentiment["negative_count"]
        == 8
    )
    assert len(analysis["common_pain_points"]) >= 1
    assert len(analysis["requested_features"]) >= 1
    assert len(analysis["semantic_clusters"]) >= 1
    assert len(analysis["segment_differences"]) >= 1
    assert len(analysis["improvement_opportunities"]) >= 1

    analysis_id = analysis["id"]
    assert client.get(f"/api/v1/analyses/{analysis_id}", headers=headers).status_code == 200
    assert client.delete(f"/api/v1/analyses/{analysis_id}", headers=headers).status_code == 204


def test_tfidf_clustering_groups_similar_texts() -> None:
    records = [
        {"text": "Hidden delivery fees and unexpected surge pricing make me abandon checkout."},
        {"text": "Unexpected checkout fees and surge pricing are my biggest frustration."},
        {"text": "Strict data privacy controls and explicit opt-in permissions matter most."},
    ]
    clusters = cluster_texts_tfidf(records, similarity_threshold=0.12)
    assert len(clusters) >= 2
    assert clusters[0].response_count == 2
