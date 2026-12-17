"""Phase 3 tests for Research Project CRUD, filtering, pagination, and ownership checks."""

import uuid

from fastapi.testclient import TestClient


def _register_and_get_headers(client: TestClient) -> dict[str, str]:
    email = f"proj-{uuid.uuid4().hex[:8]}@syntheticlab.dev"
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "Password123!",
            "full_name": "Project Owner",
        },
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _sample_project_payload(name: str = "QuickBite Discovery") -> dict:
    return {
        "project_name": name,
        "product_name": "QuickBite",
        "product_description": "An AI-assisted local meal delivery mobile app focused on transparent pricing.",
        "product_category": "Food Delivery",
        "target_audience": "College students, busy parents, and urban working professionals",
        "age_range": "19-45",
        "geographic_location": "United States",
        "research_objective": "Understand ordering friction, fee sensitivity, and subscription willingness.",
        "research_questions": [
            "What frustrates you most about existing delivery apps?",
            "What would make you switch to a new delivery service?",
        ],
        "target_persona_count": 5,
    }


def test_project_crud_lifecycle(client: TestClient) -> None:
    headers = _register_and_get_headers(client)

    # Create
    create_res = client.post(
        "/api/v1/projects",
        headers=headers,
        json=_sample_project_payload(),
    )
    assert create_res.status_code == 201
    project = create_res.json()
    project_id = project["id"]
    assert project["project_name"] == "QuickBite Discovery"
    assert project["target_persona_count"] == 5
    assert len(project["research_questions"]) == 2
    assert project["counts"]["personas"] == 0

    # List
    list_res = client.get("/api/v1/projects", headers=headers)
    assert list_res.status_code == 200
    listed = list_res.json()
    assert listed["total"] == 1
    assert listed["items"][0]["id"] == project_id

    # Get single
    get_res = client.get(f"/api/v1/projects/{project_id}", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["product_name"] == "QuickBite"

    # Update
    patch_res = client.patch(
        f"/api/v1/projects/{project_id}",
        headers=headers,
        json={
            "project_name": "QuickBite Discovery v2",
            "status": "completed",
            "target_persona_count": 6,
        },
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["project_name"] == "QuickBite Discovery v2"
    assert patch_res.json()["status"] == "completed"
    assert patch_res.json()["target_persona_count"] == 6

    # Delete
    del_res = client.delete(f"/api/v1/projects/{project_id}", headers=headers)
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/projects/{project_id}", headers=headers).status_code == 404


def test_project_search_filter_and_pagination(client: TestClient) -> None:
    headers = _register_and_get_headers(client)

    payload_a = _sample_project_payload("FinTrack Mobile Study")
    payload_a["product_name"] = "FinTrack"
    payload_a["product_category"] = "FinTech"

    payload_b = _sample_project_payload("PulseFit AI Workout")
    payload_b["product_name"] = "PulseFit"
    payload_b["product_category"] = "Health & Fitness"

    assert client.post("/api/v1/projects", headers=headers, json=payload_a).status_code == 201
    assert client.post("/api/v1/projects", headers=headers, json=payload_b).status_code == 201

    search_res = client.get("/api/v1/projects?search=FinTrack", headers=headers)
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1
    assert search_res.json()["items"][0]["product_name"] == "FinTrack"

    cat_res = client.get("/api/v1/projects?category=Health%20%26%20Fitness", headers=headers)
    assert cat_res.status_code == 200
    assert cat_res.json()["total"] == 1

    page_res = client.get("/api/v1/projects?page=1&page_size=1", headers=headers)
    assert page_res.status_code == 200
    assert page_res.json()["total"] == 2
    assert len(page_res.json()["items"]) == 1


def test_project_ownership_isolation(client: TestClient) -> None:
    owner_headers = _register_and_get_headers(client)
    other_headers = _register_and_get_headers(client)

    create_res = client.post(
        "/api/v1/projects",
        headers=owner_headers,
        json=_sample_project_payload("Private Research Study"),
    )
    project_id = create_res.json()["id"]

    # Another user cannot read, update, or delete owner's project
    assert client.get(f"/api/v1/projects/{project_id}", headers=other_headers).status_code == 403
    assert (
        client.patch(
            f"/api/v1/projects/{project_id}",
            headers=other_headers,
            json={"project_name": "Hijacked"},
        ).status_code
        == 403
    )
    assert client.delete(f"/api/v1/projects/{project_id}", headers=other_headers).status_code == 403
    # Unauthenticated requests fail with 401
    assert client.get("/api/v1/projects").status_code == 401
