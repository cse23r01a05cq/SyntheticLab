"""Phase 4 tests for AI Persona Generation, diversity, CRUD, and LLM provider mocks."""

import json
import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.services.ai.llm_provider import LLMProvider, LLMResult, LLMServiceError, extract_json_payload
from app.services.ai.persona_generator import PersonaGeneratorService


def _create_user_and_project(client: TestClient) -> tuple[dict[str, str], str]:
    email = f"persona-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Persona Researcher"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "project_name": "QuickBite Study",
            "product_name": "QuickBite",
            "product_description": "Transparent neighborhood food delivery app with zero hidden fees.",
            "product_category": "Food Delivery",
            "target_audience": "Students, parents, and urban professionals",
            "age_range": "20-45",
            "geographic_location": "Chicago, IL",
            "research_objective": "Discover fee friction and ordering frequency drivers.",
            "research_questions": ["What frustrates you with food delivery apps?"],
            "target_persona_count": 4,
        },
    )
    assert proj.status_code == 201
    return headers, proj.json()["id"]


def test_generate_diverse_personas_and_crud(client: TestClient) -> None:
    headers, project_id = _create_user_and_project(client)

    gen_res = client.post(
        f"/api/v1/projects/{project_id}/personas/generate",
        headers=headers,
        json={"count": 4},
    )
    assert gen_res.status_code == 201
    payload = gen_res.json()
    assert payload["total"] == 4
    personas = payload["items"]

    # Verify meaningful diversity: unique names, distinct occupations, and multiple tech levels
    names = {p["name"] for p in personas}
    occupations = {p["occupation"] for p in personas}
    segments = {p["segment_label"] for p in personas}
    assert len(names) == 4
    assert len(occupations) == 4
    assert len(segments) == 4
    for persona in personas:
        assert persona["is_simulated"] is True
        assert persona["generation_mode"] == "demo"
        assert "simulated" in persona["disclaimer"].lower()
        assert 20 <= persona["age"] <= 45

    first_id = personas[0]["id"]
    first_name = personas[0]["name"]

    # Filter by tech familiarity
    filter_res = client.get(
        f"/api/v1/projects/{project_id}/personas?tech_familiarity=Power%20User",
        headers=headers,
    )
    assert filter_res.status_code == 200
    assert all(p["technology_familiarity"] == "Power User" for p in filter_res.json()["items"])

    # Get single persona detail
    detail_res = client.get(f"/api/v1/personas/{first_id}", headers=headers)
    assert detail_res.status_code == 200
    assert detail_res.json()["name"] == first_name

    # Edit persona
    patch_res = client.patch(
        f"/api/v1/personas/{first_id}",
        headers=headers,
        json={
            "occupation": "Graduate Research Assistant",
            "communication_style": "Very analytical and budget-oriented",
        },
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["occupation"] == "Graduate Research Assistant"

    # Regenerate persona replaces profile with a new distinct name
    regen_res = client.post(f"/api/v1/personas/{first_id}/regenerate", headers=headers)
    assert regen_res.status_code == 200
    assert regen_res.json()["name"] != first_name

    # Delete persona
    del_res = client.delete(f"/api/v1/personas/{first_id}", headers=headers)
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/personas/{first_id}", headers=headers).status_code == 404


def test_persona_ownership_isolation(client: TestClient) -> None:
    owner_headers, project_id = _create_user_and_project(client)
    gen_res = client.post(
        f"/api/v1/projects/{project_id}/personas/generate",
        headers=owner_headers,
        json={"count": 2},
    )
    persona_id = gen_res.json()["items"][0]["id"]

    other_reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"other-{uuid.uuid4().hex[:8]}@syntheticlab.dev",
            "password": "Password123!",
            "full_name": "Other User",
        },
    )
    other_headers = {"Authorization": f"Bearer {other_reg.json()['access_token']}"}

    assert client.get(f"/api/v1/personas/{persona_id}", headers=other_headers).status_code == 403
    assert (
        client.patch(
            f"/api/v1/personas/{persona_id}",
            headers=other_headers,
            json={"occupation": "Unauthorized"},
        ).status_code
        == 403
    )
    assert client.delete(f"/api/v1/personas/{persona_id}", headers=other_headers).status_code == 403


def test_extract_json_payload_handles_code_fences_and_invalid_json() -> None:
    fenced = '```json\n{"personas": [{"name": "Test"}]}\n```'
    assert extract_json_payload(fenced) == {"personas": [{"name": "Test"}]}

    with pytest.raises(LLMServiceError):
        extract_json_payload("Not valid JSON at all")


@pytest.mark.anyio
async def test_live_llm_persona_generator_with_mocked_provider() -> None:
    class MockLiveLLM(LLMProvider):
        def __init__(self) -> None:
            super().__init__(
                Settings(LLM_PROVIDER="openai", LLM_API_KEY="sk-test-mock", LLM_MODEL="gpt-4o-mini")
            )

        async def generate_text(
            self,
            system_prompt: str,
            user_prompt: str,
            temperature: float | None = None,
            json_mode: bool = False,
        ) -> LLMResult:
            mock_payload = {
                "personas": [
                    {
                        "name": "Jordan Alvarez",
                        "age": 31,
                        "occupation": "Operations Analyst",
                        "location": "Austin, TX",
                        "education": "B.S. Supply Chain",
                        "income_range": "$78,000 - $95,000",
                        "lifestyle": "Hybrid schedule with evening gym sessions.",
                        "technology_familiarity": "High",
                        "shopping_behavior": "Reads fee breakdowns carefully.",
                        "goals_motivations": ["Fast delivery", "Accurate ETAs"],
                        "frustrations_pain_points": ["Hidden service fees", "Cold food"],
                        "product_preferences": ["Live courier map", "Flat delivery fee"],
                        "decision_making_behavior": "Compares total checkout price across two apps.",
                        "personality_traits": ["Pragmatic", "Detail-oriented"],
                        "communication_style": "Direct and concise.",
                        "product_expectations": ["Transparent fees", "Reliable 30-min ETA"],
                        "segment_label": "Urban Analyst",
                    }
                ]
            }
            return LLMResult(
                content=json.dumps(mock_payload),
                parsed_json=mock_payload,
                is_simulated=True,
                generation_mode="live:openai",
                model_used="gpt-4o-mini",
            )

    service = PersonaGeneratorService(llm_provider=MockLiveLLM())
    personas, is_sim, mode, model = await service.generate_personas(
        project={
            "project_name": "QuickBite Study",
            "product_name": "QuickBite",
            "product_category": "Food Delivery",
            "product_description": "Local delivery app",
            "target_audience": "Urban professionals",
            "age_range": "22-45",
            "geographic_location": "Austin, TX",
            "research_objective": "Test fee sensitivity",
        },
        count=1,
    )
    assert is_sim is True
    assert mode == "live:openai"
    assert model == "gpt-4o-mini"
    assert personas[0].name == "Jordan Alvarez"
