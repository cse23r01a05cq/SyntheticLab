"""Phase 2 authentication, JWT protection, and user settings tests."""

import uuid

from fastapi.testclient import TestClient


def _unique_email() -> str:
    return f"researcher-{uuid.uuid4().hex[:8]}@syntheticlab.dev"


def test_register_login_and_me_flow(client: TestClient) -> None:
    email = _unique_email()
    register_payload = {
        "email": email,
        "password": "StrongPassword123!",
        "full_name": "Alex Rivera",
        "role": "Senior UX Researcher",
        "organization": "Acme Labs",
    }

    reg_res = client.post("/api/v1/auth/register", json=register_payload)
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert reg_data["token_type"] == "bearer"
    assert reg_data["access_token"]
    assert reg_data["user"]["email"] == email
    assert reg_data["user"]["full_name"] == "Alex Rivera"
    assert "hashed_password" not in str(reg_data)

    # Duplicate email should return 409
    dup_res = client.post("/api/v1/auth/register", json=register_payload)
    assert dup_res.status_code == 409

    # Login with valid credentials
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123!"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]

    # Protected /auth/me succeeds with Bearer token
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == email


def test_protected_routes_reject_missing_or_invalid_token(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.get(
            "/api/v1/users/me",
            headers={"Authorization": "Bearer invalid.jwt.token"},
        ).status_code
        == 401
    )


def test_wrong_password_returns_401(client: TestClient) -> None:
    email = _unique_email()
    client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "ValidPassword123!",
            "full_name": "Taylor Kim",
        },
    )
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "WrongPassword999!"},
    )
    assert res.status_code == 401


def test_update_user_profile_and_change_password(client: TestClient) -> None:
    email = _unique_email()
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "InitialPassword123!",
            "full_name": "Jordan Lee",
        },
    )
    token = reg_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    patch_res = client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={
            "role": "Lead Product Manager",
            "organization": "Synthetic Corp",
            "preferences": {"default_persona_count": 6, "default_geographic_location": "UK"},
        },
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["role"] == "Lead Product Manager"
    assert updated["organization"] == "Synthetic Corp"
    assert updated["preferences"]["default_persona_count"] == 6
    assert updated["preferences"]["default_geographic_location"] == "UK"

    pw_res = client.post(
        "/api/v1/users/me/change-password",
        headers=headers,
        json={
            "current_password": "InitialPassword123!",
            "new_password": "RotatedPassword456!",
        },
    )
    assert pw_res.status_code == 200

    # Old password fails, new password succeeds
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "InitialPassword123!"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "RotatedPassword456!"},
        ).status_code
        == 200
    )
