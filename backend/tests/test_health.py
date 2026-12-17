"""Tests verifying FastAPI initialization, MongoDB connectivity, and health endpoints."""

from fastapi.testclient import TestClient


def test_health_endpoint_returns_ok(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["app_name"] == "SyntheticLab"
    assert data["database_connected"] is True
    assert "ai_mode" in data
    assert isinstance(data["is_demo_ai_mode"], bool)


def test_system_info_includes_ai_disclaimer(client: TestClient) -> None:
    response = client.get("/api/v1/system/info")
    assert response.status_code == 200
    data = response.json()
    assert data["app_name"] == "SyntheticLab"
    assert data["database_connected"] is True
    assert "simulated" in data["ai_disclaimer"].lower()
    assert "llm_api_key" not in str(data).lower()
