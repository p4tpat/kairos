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


class TestRBACEnforcement:
    def _login(self, client, email: str, password: str, role: str) -> str:
        res = client.post(
            "/api/auth/login",
            json={"email": email, "password": password, "role": role},
        )
        assert res.status_code == 200
        return res.json()["access_token"]

    def test_graphql_and_solver_require_authentication(self, unauth_client, seeded_db):
        """Unauthenticated calls to /api/graphql and /api/solvers/* return 401."""
        gql_res = unauth_client.post(
            "/api/graphql",
            json={"query": "query { terms { id name } }"},
        )
        assert gql_res.status_code == 401

        solver_res = unauth_client.post(
            "/api/solvers",
            json={"term_id": str(seeded_db.term_id)},
        )
        assert solver_res.status_code == 401

    def test_solver_and_admin_mutations_reject_non_admin(
        self, unauth_client, seeded_db
    ):
        """Students cannot start solver runs or perform admin GraphQL mutations."""
        student_token = self._login(
            unauth_client, "rbac.student@university.edu", "pass1234", "student"
        )
        headers = {"Authorization": f"Bearer {student_token}"}

        # REST solver endpoint requires admin -> 403
        solver_res = unauth_client.post(
            "/api/solvers",
            json={"term_id": str(seeded_db.term_id)},
            headers=headers,
        )
        assert solver_res.status_code == 403

        # GraphQL admin mutation blocked
        admin_mut_res = unauth_client.post(
            "/api/graphql",
            json={
                "query": 'mutation { createCohort(code: "HACK-1A") { id code } }'
            },
            headers=headers,
        )
        assert admin_mut_res.status_code == 200
        assert "errors" in admin_mut_res.json()
        assert (
            "administrator privileges required"
            in admin_mut_res.json()["errors"][0]["message"].lower()
        )

        # Student CAN query and call self-service savePreferences
        read_res = unauth_client.post(
            "/api/graphql",
            json={"query": "query { terms { id name } }"},
            headers=headers,
        )
        assert read_res.status_code == 200
        assert "errors" not in read_res.json()

        pref_res = unauth_client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    savePreferences(
                        termId: "{seeded_db.term_id}",
                        entityId: "{seeded_db.student_ids[0]}",
                        entityType: "student",
                        dayRatings: [{{ day: 0, score: 8 }}],
                        slotRatings: [{{ slot_id: 0, score: 9 }}],
                        gapDesire: 6
                    ) {{ id entityType }}
                }}
                """
            },
            headers=headers,
        )
        assert pref_res.status_code == 200
        assert "errors" not in pref_res.json()


class TestChangePassword:
    def test_change_password_flow(self, unauth_client, seeded_db):
        """Authenticated user can update password after verifying old password."""
        login_res = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "changepw@university.edu",
                "password": "initial_pw",
                "role": "student",
            },
        )
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Wrong current password -> 401
        bad_res = unauth_client.post(
            "/api/auth/change-password",
            json={"current_password": "wrong", "new_password": "newpass123"},
            headers=headers,
        )
        assert bad_res.status_code == 401

        # Too short new password -> 400
        short_res = unauth_client.post(
            "/api/auth/change-password",
            json={"current_password": "initial_pw", "new_password": "123"},
            headers=headers,
        )
        assert short_res.status_code == 400

        # Valid change -> 200 & login with new password works
        ok_res = unauth_client.post(
            "/api/auth/change-password",
            json={"current_password": "initial_pw", "new_password": "updated_pw9"},
            headers=headers,
        )
        assert ok_res.status_code == 200

        relogin = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "changepw@university.edu",
                "password": "updated_pw9",
                "role": "student",
            },
        )
        assert relogin.status_code == 200


class TestTemporaryAccountSwitcher:
    def test_test_accounts_lists_instructors_and_students(
        self, unauth_client, seeded_db, db_session
    ):
        """GET /api/auth/test-accounts exposes instructor and cohort-tagged student lists for testing."""
        res = unauth_client.get("/api/auth/test-accounts")
        assert res.status_code == 200
        data = res.json()
        assert data["enabled"] is True
        assert len(data["instructors"]) >= 1
        assert len(data["students"]) >= 1
        assert all(item["email"] for item in data["instructors"])
        assert all(item["cohort"] for item in data["students"])

    def test_auto_created_student_uses_profile_full_name(
        self, unauth_client, seeded_db, db_session
    ):
        """Student without an existing User record gets full_name from Student table on login."""
        from kairos.models import Student

        student = Student(
            id="2026-9999",
            first_name="Mateo",
            last_name="Cruz",
            email="mateo.cruz@iacademy.edu.ph",
        )
        db_session.add(student)
        db_session.commit()

        res = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "mateo.cruz@iacademy.edu.ph",
                "password": "12345678",
                "role": "student",
            },
        )
        assert res.status_code == 200
        assert res.json()["user"]["full_name"] == "Mateo Cruz"

    def test_test_accounts_can_be_disabled_by_env(
        self, unauth_client, monkeypatch
    ):
        monkeypatch.setenv("KAIROS_ENABLE_TEST_ACCOUNTS", "0")
        res = unauth_client.get("/api/auth/test-accounts")
        assert res.status_code == 404
