import os
import tempfile

_test_db_fd, _test_db_path = tempfile.mkstemp(prefix="pharmacomply_test_", suffix=".db")
os.close(_test_db_fd)
os.environ["DATABASE_URL"] = f"sqlite:///{_test_db_path}"
os.environ["APP_SECRET_KEY"] = "test-only-secret-key-for-unit-tests"
os.environ["SEED_DEMO_ADMIN"] = "true"

from fastapi.testclient import TestClient

import main
from core.security import get_app_secret, hash_password, verify_password


client = TestClient(main.app)


def _login_admin() -> str:
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@pharmacomply.local", "password": "ChangeMe123!"},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_password_hash_round_trip():
    password_hash = hash_password("TestPassword123!")
    assert verify_password("TestPassword123!", password_hash)
    assert not verify_password("wrong-password", password_hash)


def test_login_and_inbox_require_valid_session():
    unauthenticated = client.get("/api/inbox/messages")
    assert unauthenticated.status_code == 401

    token = _login_admin()

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "admin@pharmacomply.local"

    inbox = client.get(
        "/api/inbox/messages",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert inbox.status_code == 200
    assert isinstance(inbox.json(), list)


def test_complaint_and_ai_endpoints_require_auth():
    assert client.get("/api/complaints").status_code == 401
    assert client.post("/api/extract", data={"text": "sample"}).status_code == 401
    assert client.post("/api/ai/completeness-check", json={"complaint_data": {}}).status_code == 401

    token = _login_admin()
    complaints = client.get(
        "/api/complaints",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert complaints.status_code == 200
    assert isinstance(complaints.json(), list)


def test_production_secret_validation(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("APP_SECRET_KEY", "development-only-secret-change-me")
    try:
        get_app_secret()
        assert False, "Expected RuntimeError for default secret in production"
    except RuntimeError:
        pass

    monkeypatch.setenv("APP_SECRET_KEY", "a-strong-random-production-secret")
    assert get_app_secret() == "a-strong-random-production-secret"
