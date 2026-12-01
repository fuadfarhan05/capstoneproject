import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

import app.auth as auth_module
from app.auth import get_current_user
from main import app

client = TestClient(app)
protected_app = FastAPI()


# Exposes one test-only route so Firebase verification remains covered.
@protected_app.get("/protected")
def protected_route(user: dict = Depends(get_current_user)):
    return {"uid": user["uid"]}


protected_client = TestClient(protected_app)


# Uses the real dependency while replacing Firebase's external verification call.
@pytest.fixture(autouse=True)
def real_login_check(monkeypatch):
    monkeypatch.setattr(auth_module, "_init_firebase", lambda: None)


# Accepts one known token and rejects every other test token.
def _verify(token):
    if token == "good-token":
        return {"uid": "test-user"}
    raise ValueError("bad token")


# Verifies public event discovery does not require a Firebase token.
def test_event_search_stays_public():
    response = client.get("/api/events?source=sample")

    assert response.status_code == 200


# Verifies a protected route rejects requests without a bearer token.
def test_no_token_returns_401(monkeypatch):
    monkeypatch.setattr(auth_module.auth, "verify_id_token", _verify)

    response = protected_client.get("/protected")

    assert response.status_code == 401
    assert response.json()["detail"] == "Missing authentication token"


# Verifies a protected route rejects an invalid Firebase token.
def test_fake_token_returns_401(monkeypatch):
    monkeypatch.setattr(auth_module.auth, "verify_id_token", _verify)

    response = protected_client.get(
        "/protected",
        headers={"Authorization": "Bearer fake123"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired token"


# Verifies a protected route accepts a valid Firebase token.
def test_valid_token_returns_200(monkeypatch):
    monkeypatch.setattr(auth_module.auth, "verify_id_token", _verify)

    response = protected_client.get(
        "/protected",
        headers={"Authorization": "Bearer good-token"},
    )

    assert response.status_code == 200
    assert response.json() == {"uid": "test-user"}


# Verifies the deployment health check remains public.
def test_health_stays_public(monkeypatch):
    monkeypatch.setattr(auth_module.auth, "verify_id_token", _verify)

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
