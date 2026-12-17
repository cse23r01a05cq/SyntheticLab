"""Phase 6 tests for Multi-Agent Research Simulation and partial failure isolation."""

import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.services.ai.llm_provider import LLMProvider, LLMServiceError
from app.services.ai.multi_agent_simulator import MultiAgentSimulatorService
from app.services.ai.persona_responder import PersonaResponderService


def _setup_project_with_personas(client: TestClient) -> tuple[dict[str, str], str, list[str]]:
    email = f"sim-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Panel Lead"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "QuickBite Multi-Agent Panel",
            "product_name": "QuickBite",
            "product_description": "Local food delivery app with upfront flat fees.",
            "product_category": "Food Delivery",
            "target_audience": "Students, parents, professionals, health-conscious users",
            "age_range": "19-48",
            "geographic_location": "Boston, MA",
            "research_objective": "Compare reactions across diverse customer segments.",
            "research_questions": ["What concerns you most about food delivery pricing?"],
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


def test_multi_agent_simulation_lifecycle_and_distinct_responses(client: TestClient) -> None:
    headers, project_id, persona_ids = _setup_project_with_personas(client)

    sim_res = client.post(
        f"/api/v1/projects/{project_id}/simulations",
        headers=headers,
        json={
            "question": "What concerns or expectations would make you try or avoid QuickBite pricing?",
            "persona_ids": persona_ids,
        },
    )
    assert sim_res.status_code == 201
    sim = sim_res.json()
    assert sim["is_simulated"] is True
    assert len(sim["responses"]) == 4

    # Ensure personas produce distinct, non-identical responses
    answers = {r["answer"] for r in sim["responses"]}
    assert len(answers) == 4
    assert all(r["status"] == "completed" for r in sim["responses"])
    assert all(r["is_simulated"] is True for r in sim["responses"])

    agg = sim["aggregated_analysis"]
    assert len(agg["common_preferences"]) >= 1
    assert len(agg["frequent_problems"]) >= 1
    assert len(agg["feature_requests"]) >= 1
    assert len(agg["potential_objections"]) >= 1

    sim_id = sim["id"]
    assert client.get(f"/api/v1/simulations/{sim_id}", headers=headers).status_code == 200
    assert (
        client.get(f"/api/v1/projects/{project_id}/simulations", headers=headers).json()["total"]
        == 1
    )

    assert client.delete(f"/api/v1/simulations/{sim_id}", headers=headers).status_code == 204
    assert client.get(f"/api/v1/simulations/{sim_id}", headers=headers).status_code == 404


@pytest.mark.anyio
async def test_multi_agent_partial_failure_graceful_handling() -> None:
    class FlakyResponder(PersonaResponderService):
        def __init__(self) -> None:
            super().__init__(
                llm_provider=LLMProvider(
                    Settings(LLM_PROVIDER="openai", LLM_API_KEY="sk-mock", LLM_MODEL="gpt-4o-mini")
                )
            )

        async def generate_reply(self, project, persona, question, history=None):
            if persona["id"] == "p2":
                raise LLMServiceError("Simulated rate limit", status_code=429)
            return (
                f"As {persona['name']}, I value transparent fees in {project['product_name']}.",
                True,
                "live:openai",
                "gpt-4o-mini",
            )

    simulator = MultiAgentSimulatorService(
        llm_provider=LLMProvider(Settings(LLM_PROVIDER="demo")),
        responder=FlakyResponder(),
    )
    personas = [
        {
            "id": "p1",
            "name": "Maya Lin",
            "segment_label": "Student",
            "technology_familiarity": "High",
            "product_preferences": ["No hidden fees"],
            "frustrations_pain_points": ["Surge pricing"],
            "product_expectations": ["Clear checkout"],
        },
        {
            "id": "p2",
            "name": "Marcus Vance",
            "segment_label": "Professional",
            "technology_familiarity": "Power User",
            "product_preferences": ["Fast ETA"],
            "frustrations_pain_points": ["Late deliveries"],
            "product_expectations": ["Live tracking"],
        },
    ]
    responses, agg = await simulator.run_simulation(
        project={"product_name": "QuickBite", "product_category": "Food Delivery"},
        personas=personas,
        question="Would you try QuickBite?",
    )
    assert len(responses) == 2
    assert responses[0].status == "completed"
    assert responses[1].status == "failed"
    assert "rate limit" in (responses[1].error_detail or "").lower()
    assert len(agg.common_preferences) >= 1
