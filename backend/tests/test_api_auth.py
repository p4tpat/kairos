"""
Integration tests for the Auth API (/api/auth endpoints).

Covers:
  - Admin login success/failure
  - Role escalation prevention
  - Auto-creation of student accounts
  - /me endpoint with valid, missing, and expired tokens
"""

import time
import pytest

from kairos.auth import create_token


class TestAuthLogin:
    def test_admin_login_success(self, client, seeded_db):
        """Login with seeded admin credentials, verify token and role."""
        res = client.post(
            "/api/auth/login",
            json={
                "email": "admin@kairos.edu",
                "password": "12345678",
                "role": "admin",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert data["user"]["role"] == "admin"
        assert data["user"]["email"] == "admin@kairos.edu"

    def test_admin_login_wrong_password(self, client, seeded_db):
        """Wrong password for admin → 401."""
        res = client.post(
            "/api/auth/login",
            json={
                "email": "admin@kairos.edu",
                "password": "wrong_password",
                "role": "admin",
            },
        )
        assert res.status_code == 401
        assert "Invalid email or password" in res.json()["detail"]

    def test_admin_escalation_blocked(self, client, seeded_db):
        """Non-admin user tries role: 'admin' → 403."""
        # First login as instructor (seeded)
        login_res = client.post(
            "/api/auth/login",
            json={
                "email": "jane.smith@kairos.edu",
                "password": "12345678",
                "role": "instructor",
            },
        )
        assert login_res.status_code == 200

        # Now try to escalate to admin
        escalation_res = client.post(
            "/api/auth/login",
            json={
                "email": "jane.smith@kairos.edu",
                "password": "12345678",
                "role": "admin",
            },
        )
        assert escalation_res.status_code == 403
        assert "administrator" in escalation_res.json()["detail"].lower()

    def test_admin_login_nonexistent_account_blocked(self, client, seeded_db):
        """Non-existent admin email with role: 'admin' → 403 (no auto-create for admin)."""
        res = client.post(
            "/api/auth/login",
            json={
                "email": "fake.admin@kairos.edu",
                "password": "anything",
                "role": "admin",
            },
        )
        assert res.status_code == 403

    def test_auto_create_student_on_login(self, client, seeded_db):
        """Login with unknown email → auto-creates student user."""
        res = client.post(
            "/api/auth/login",
            json={
                "email": "newstudent@university.edu",
                "password": "newpassword123",
                "role": "student",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["user"]["role"] == "student"
        assert data["user"]["email"] == "newstudent@university.edu"

        # Verify can login again with same credentials
        res2 = client.post(
            "/api/auth/login",
            json={
                "email": "newstudent@university.edu",
                "password": "newpassword123",
                "role": "student",
            },
        )
        assert res2.status_code == 200


class TestAuthMe:
    def test_me_endpoint_valid_token(self, client, seeded_db):
        """GET /auth/me with valid bearer token → user details."""
        # Login first to get token
        login_res = client.post(
            "/api/auth/login",
            json={
                "email": "admin@kairos.edu",
                "password": "12345678",
                "role": "admin",
            },
        )
        token = login_res.json()["access_token"]

        # Call /me
        me_res = client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_res.status_code == 200
        data = me_res.json()
        assert data["email"] == "admin@kairos.edu"
        assert data["role"] == "admin"

    def test_me_endpoint_no_token(self, client, seeded_db):
        """GET /auth/me without token → 401."""
        res = client.get("/api/auth/me")
        assert res.status_code == 401
        assert "Missing or invalid" in res.json()["detail"]

    def test_me_endpoint_expired_token(self, client, seeded_db):
        """GET /auth/me with expired token → 401."""
        seed = seeded_db

        # Create a token that expired 1 second ago
        expired_token = create_token(
            user_id=str(seed.admin_user_id),
            email="admin@kairos.edu",
            role="admin",
            expires_in=-1,  # Already expired
        )

        res = client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        )
        assert res.status_code == 401
        assert "Invalid or expired" in res.json()["detail"]
