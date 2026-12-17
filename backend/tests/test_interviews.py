"""Phase 5 tests for stateful 1-on-1 AI persona interviews, continuity, and sentiment."""

import uuid

from fastapi.testclient import TestClient

from app.services.ai.sentiment import analyze_sentiment


def _setup_project_and_persona(client: TestClient) -> tuple[dict[str, str], str, str]:
    email = f"interview-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Interviewer"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "QuickBite Interviews",
            "product_name": "QuickBite",
            "product_description": "Local food delivery app with upfront transparent fees.",
            "product_category": "Food Delivery",
            "target_audience": "Students and busy professionals",
            "age_range": "20-45",
            "geographic_location": "Seattle, WA",
            "research_objective": "Understand ordering friction and willingness to pay.",
            "research_questions": ["What problems do you face with food delivery apps?"],
            "target_persona_count": 2,
        },
    )
    project_id = proj.json()["id"]
    personas = client.post(
        f"/api/v1/projects/{project_id}/personas/generate",
        headers=headers,
        json={"count": 2},
    ).json()["items"]
    return headers, project_id, personas[0]["id"]


def test_interview_workflow_and_conversation_continuity(client: TestClient) -> None:
    headers, project_id, persona_id = _setup_project_and_persona(client)

    # Start interview
    create_res = client.post(
        f"/api/v1/projects/{project_id}/interviews",
        headers=headers,
        json={"persona_id": persona_id},
    )
    assert create_res.status_code == 201
    interview = create_res.json()
    interview_id = interview["id"]
    assert interview["is_simulated"] is True
    assert len(interview["suggested_questions"]) >= 4
    assert interview["messages"] == []

    # Turn 1
    turn1 = client.post(
        f"/api/v1/interviews/{interview_id}/messages",
        headers=headers,
        json={"question": "What problems do you face with existing food delivery apps?"},
    )
    assert turn1.status_code == 201
    t1_data = turn1.json()
    assert t1_data["researcher_message"]["role"] == "researcher"
    assert t1_data["persona_message"]["role"] == "persona"
    assert t1_data["persona_message"]["is_simulated"] is True
    assert t1_data["persona_message"]["sentiment_label"] in ("positive", "neutral", "negative")
    assert t1_data["interview"]["message_count"] == 2

    # Turn 2 tests continuity reference to prior turn
    turn2 = client.post(
        f"/api/v1/interviews/{interview_id}/messages",
        headers=headers,
        json={"question": "Would you pay for this service?"},
    )
    assert turn2.status_code == 201
    t2_data = turn2.json()
    assert "earlier" in t2_data["persona_message"]["content"].lower()
    assert t2_data["interview"]["message_count"] == 4

    # Reopen interview and confirm persisted transcript
    detail = client.get(f"/api/v1/interviews/{interview_id}", headers=headers)
    assert detail.status_code == 200
    assert len(detail.json()["messages"]) == 4

    # List project interviews
    listed = client.get(f"/api/v1/projects/{project_id}/interviews", headers=headers)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    # Delete interview
    assert client.delete(f"/api/v1/interviews/{interview_id}", headers=headers).status_code == 204
    assert client.get(f"/api/v1/interviews/{interview_id}", headers=headers).status_code == 404


def test_interview_ownership_isolation(client: TestClient) -> None:
    headers, project_id, persona_id = _setup_project_and_persona(client)
    interview_id = client.post(
        f"/api/v1/projects/{project_id}/interviews",
        headers=headers,
        json={"persona_id": persona_id},
    ).json()["id"]

    other_reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"other-int-{uuid.uuid4().hex[:8]}@syntheticlab.dev",
            "password": "Password123!",
            "full_name": "Other Researcher",
        },
    )
    other_headers = {"Authorization": f"Bearer {other_reg.json()['access_token']}"}

    assert client.get(f"/api/v1/interviews/{interview_id}", headers=other_headers).status_code == 403
    assert (
        client.post(
            f"/api/v1/interviews/{interview_id}/messages",
            headers=other_headers,
            json={"question": "Test question"},
        ).status_code
        == 403
    )


def test_sentiment_analyzer_classifies_positive_and_negative_text() -> None:
    pos_label, pos_score = analyze_sentiment("This is fast, intuitive, transparent, and very helpful!")
    neg_label, neg_score = analyze_sentiment("It is overpriced, confusing, slow, and frustrating.")
    assert pos_label == "positive" and pos_score > 0
    assert neg_label == "negative" and neg_score < 0
