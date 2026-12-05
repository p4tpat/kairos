"""
Integration tests for the Auth API & Account Onboarding (/api/auth endpoints).

Covers:
  - Admin login success/failure
  - Role escalation & portal mismatch prevention
  - Rejection of unknown accounts on login (no insecure self-registration)
  - Admin-provisioned Instructor/Student onboarding + single-use activation links
  - Forgot-password / reset-password token flow & PBKDF2 hash upgrade
  - GraphQL roster update/delete sync with User accounts
  - /me endpoint with valid, missing, and expired tokens
"""

import re
from datetime import datetime, timedelta, timezone

from kairos.auth import create_token, hash_password, needs_rehash, verify_password
from kairos.models import AccountActionToken, TokenPurpose, User, UserRole


def _extract_token_from_url(text_body: str) -> str:
    match = re.search(r"token=([A-Za-z0-9_\-]+)", text_body)
    assert match is not None, f"Could not extract token from email body: {text_body}"
    return match.group(1)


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
        assert data["user"]["must_change_password"] is False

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

    def test_admin_escalation_and_role_mismatch_blocked(self, client, seeded_db):
        """Non-admin user tries role: 'admin' → 403; role mismatch → 403."""
        login_res = client.post(
            "/api/auth/login",
            json={
                "email": "jane.smith@kairos.edu",
                "password": "12345678",
                "role": "instructor",
            },
        )
        assert login_res.status_code == 200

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

        portal_mismatch = client.post(
            "/api/auth/login",
            json={
                "email": "jane.smith@kairos.edu",
                "password": "12345678",
                "role": "student",
            },
        )
        assert portal_mismatch.status_code == 403

    def test_admin_login_nonexistent_account_blocked(self, client, seeded_db):
        """Non-existent admin email with role: 'admin' → 403."""
        res = client.post(
            "/api/auth/login",
            json={
                "email": "fake.admin@kairos.edu",
                "password": "anything",
                "role": "admin",
            },
        )
        assert res.status_code == 403

    def test_unknown_student_or_instructor_cannot_auto_register_on_login(
        self, unauth_client, seeded_db, db_session
    ):
        """Login with unknown email is rejected instead of auto-creating an account."""
        res = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "stranger@university.edu",
                "password": "newpassword123",
                "role": "student",
            },
        )
        assert res.status_code == 401
        assert db_session.query(User).filter_by(email="stranger@university.edu").first() is None


class TestLegacyPBKDF2TransparentUpgrade:
    def test_legacy_100k_hash_verified_and_rehashed_on_login(
        self, unauth_client, db_session
    ):
        legacy_hash = hash_password("legacyPass123", iterations=100_000).replace(
            "pbkdf2_sha256$100000$", "pbkdf2_sha256$"
        )
        assert needs_rehash(legacy_hash) is True
        user = User(
            email="legacy.user@kairos.edu",
            password_hash=legacy_hash,
            full_name="Legacy User",
            role=UserRole.STUDENT,
            is_active=True,
            is_verified=True,
            must_change_password=False,
        )
        db_session.add(user)
        db_session.commit()

        res = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "legacy.user@kairos.edu",
                "password": "legacyPass123",
                "role": "student",
            },
        )
        assert res.status_code == 200
        db_session.expire_all()
        updated = db_session.query(User).filter_by(email="legacy.user@kairos.edu").first()
        assert updated is not None
        assert needs_rehash(updated.password_hash) is False
        assert verify_password("legacyPass123", updated.password_hash) is True


class TestAuthMe:
    def test_me_endpoint_valid_token(self, client, seeded_db):
        """GET /auth/me with valid bearer token → user details."""
        login_res = client.post(
            "/api/auth/login",
            json={
                "email": "admin@kairos.edu",
                "password": "12345678",
                "role": "admin",
            },
        )
        token = login_res.json()["access_token"]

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

        expired_token = create_token(
            user_id=str(seed.admin_user_id),
            email="admin@kairos.edu",
            role="admin",
            expires_in=-1,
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
            unauth_client, "student0@student.kairos.edu", "12345678", "student"
        )
        headers = {"Authorization": f"Bearer {student_token}"}

        solver_res = unauth_client.post(
            "/api/solvers",
            json={"term_id": str(seeded_db.term_id)},
            headers=headers,
        )
        assert solver_res.status_code == 403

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


class TestAdminProvisionedOnboardingFlow:
    def test_instructor_provision_activate_single_use_and_login(
        self, client, unauth_client, seeded_db, db_session, monkeypatch
    ):
        sent_emails = []

        def _fake_send_email(*, to_email, subject, text_body, html_body):
            from kairos.email_service import EmailDeliveryResult

            sent_emails.append(
                {
                    "to": to_email,
                    "subject": subject,
                    "text": text_body,
                    "html": html_body,
                }
            )
            return EmailDeliveryResult(status="sent", detail="Captured in test")

        monkeypatch.setattr("kairos.email_service.send_email", _fake_send_email)

        # Admin creates an instructor with an email -> User created in pending state
        create_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createInstructor(
                        firstName: "Elena",
                        lastName: "Rostova",
                        employmentType: "full-time",
                        maxUnits: 18,
                        email: "Elena.Rostova@iacademy.edu.ph"
                    ) {
                        id
                        email
                        accountStatus
                        inviteEmailStatus
                    }
                }
                """
            },
        )
        assert create_res.status_code == 200
        created = create_res.json()["data"]["createInstructor"]
        assert created["email"] == "elena.rostova@iacademy.edu.ph"
        assert created["accountStatus"] == "pending"
        assert created["inviteEmailStatus"] == "sent"
        assert len(sent_emails) == 1
        assert "/auth/activate?token=" in sent_emails[0]["text"]

        # Unactivated user cannot sign in until clicking activation link
        blocked_login = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "elena.rostova@iacademy.edu.ph",
                "password": "any-password",
                "role": "instructor",
            },
        )
        assert blocked_login.status_code == 403
        assert "not activated" in blocked_login.json()["detail"].lower()

        token = _extract_token_from_url(sent_emails[0]["text"])

        # Validate token endpoint reports valid metadata
        val_res = unauth_client.get(
            f"/api/auth/action-token/validate?token={token}"
        )
        assert val_res.status_code == 200
        val_data = val_res.json()
        assert val_data["valid"] is True
        assert val_data["role"] == "instructor"
        assert val_data["email"] == "elena.rostova@iacademy.edu.ph"

        # Weak password rejected
        weak_res = unauth_client.post(
            "/api/auth/activate",
            json={"token": token, "new_password": "short"},
        )
        assert weak_res.status_code == 400

        # Valid password activates user and logs them in
        act_res = unauth_client.post(
            "/api/auth/activate",
            json={"token": token, "new_password": "StrongPassword!2026"},
        )
        assert act_res.status_code == 200
        act_data = act_res.json()
        assert act_data["access_token"]
        assert act_data["user"]["role"] == "instructor"
        assert act_data["user"]["is_verified"] is True
        assert act_data["user"]["must_change_password"] is False

        # Token is single-use: replaying it fails
        replay_res = unauth_client.post(
            "/api/auth/activate",
            json={"token": token, "new_password": "AnotherPassword!2026"},
        )
        assert replay_res.status_code == 400

        # Login with chosen password succeeds now
        ok_login = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "elena.rostova@iacademy.edu.ph",
                "password": "StrongPassword!2026",
                "role": "instructor",
            },
        )
        assert ok_login.status_code == 200

        # GraphQL reports active status now
        q_res = client.post(
            "/api/graphql",
            json={"query": "query { instructors { id email accountStatus } }"},
        )
        matching = [
            i
            for i in q_res.json()["data"]["instructors"]
            if i["email"] == "elena.rostova@iacademy.edu.ph"
        ]
        assert matching[0]["accountStatus"] == "active"

    def test_student_onboarding_email_update_and_delete_lifecycle(
        self, client, unauth_client, seeded_db, db_session, monkeypatch
    ):
        sent_emails = []

        def _fake_send_email(*, to_email, subject, text_body, html_body):
            from kairos.email_service import EmailDeliveryResult

            sent_emails.append({"to": to_email, "text": text_body})
            return EmailDeliveryResult(status="sent", detail="Captured in test")

        monkeypatch.setattr("kairos.email_service.send_email", _fake_send_email)

        coh_id = seeded_db.cohort_ids[0]
        stu_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createStudent(
                        id: "2026-8888",
                        firstName: "Lina",
                        lastName: "Cruz",
                        email: "lina.cruz@student.kairos.edu",
                        termId: "{seeded_db.term_id}",
                        cohortId: "{coh_id}"
                    ) {{
                        id
                        email
                        accountStatus
                    }}
                }}
                """
            },
        )
        assert stu_res.status_code == 200
        assert stu_res.json()["data"]["createStudent"]["accountStatus"] == "pending"
        assert len(sent_emails) == 1

        # Activate student
        token1 = _extract_token_from_url(sent_emails[0]["text"])
        act1 = unauth_client.post(
            "/api/auth/activate",
            json={"token": token1, "new_password": "LinaSecretPassword1"},
        )
        assert act1.status_code == 200

        # Admin edits student's email -> reverts to pending and dispatches new link
        upd_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    updateStudent(
                        id: "2026-8888",
                        email: "lina.new@student.kairos.edu"
                    ) {
                        id
                        email
                        accountStatus
                        inviteEmailStatus
                    }
                }
                """
            },
        )
        assert upd_res.status_code == 200
        upd_data = upd_res.json()["data"]["updateStudent"]
        assert upd_data["accountStatus"] == "pending"
        assert len(sent_emails) == 2

        # Re-activate at new email
        token2 = _extract_token_from_url(sent_emails[1]["text"])
        act2 = unauth_client.post(
            "/api/auth/activate",
            json={"token": token2, "new_password": "LinaNewPassword2"},
        )
        assert act2.status_code == 200

        # Admin deletes student -> linked active User is deactivated & login blocked
        del_res = client.post(
            "/api/graphql",
            json={"query": 'mutation { deleteStudent(id: "2026-8888") }'},
        )
        assert del_res.json()["data"]["deleteStudent"] is True

        deactivated_login = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "lina.new@student.kairos.edu",
                "password": "LinaNewPassword2",
                "role": "student",
            },
        )
        assert deactivated_login.status_code == 403

    def test_role_email_collision_and_expired_token(
        self, client, unauth_client, seeded_db, db_session
    ):
        # Cannot add an instructor using existing admin email
        bad_inst = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createInstructor(
                        firstName: "Fake",
                        lastName: "Admin",
                        employmentType: "full-time",
                        maxUnits: 12,
                        email: "admin@kairos.edu"
                    ) { id }
                }
                """
            },
        )
        assert "errors" in bad_inst.json()
        assert "already registered" in bad_inst.json()["errors"][0]["message"].lower()

        # Expired token fails validation and activation
        create_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createInstructor(
                        firstName: "Expired",
                        lastName: "Case",
                        employmentType: "full-time",
                        maxUnits: 12,
                        email: "expired.case@kairos.edu",
                        provisionAccount: true
                    ) { id }
                }
                """
            },
        )
        assert create_res.status_code == 200
        user = db_session.query(User).filter_by(email="expired.case@kairos.edu").first()
        assert user is not None
        tok = db_session.query(AccountActionToken).filter_by(user_id=user.id).first()
        assert tok is not None
        tok.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
        db_session.commit()

        from kairos.onboarding import issue_action_token

        raw_expired = issue_action_token(
            db_session, user, TokenPurpose.ACTIVATE, ttl_hours=-1
        )
        db_session.commit()

        val_expired = unauth_client.get(
            f"/api/auth/action-token/validate?token={raw_expired}"
        )
        assert val_expired.json()["valid"] is False
        assert "expired" in val_expired.json()["detail"].lower()

    def test_resend_invite_and_forgot_password_reset(
        self, client, unauth_client, seeded_db, monkeypatch
    ):
        sent_emails = []

        def _fake_send_email(*, to_email, subject, text_body, html_body):
            from kairos.email_service import EmailDeliveryResult

            sent_emails.append({"to": to_email, "text": text_body})
            return EmailDeliveryResult(status="sent", detail="Captured in test")

        monkeypatch.setattr("kairos.email_service.send_email", _fake_send_email)

        # Create instructor pending activation
        inst_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createInstructor(
                        firstName: "Marco",
                        lastName: "Vega",
                        employmentType: "full-time",
                        maxUnits: 15,
                        email: "marco.vega@kairos.edu"
                    ) { id }
                }
                """
            },
        )
        inst_id = inst_res.json()["data"]["createInstructor"]["id"]
        first_token = _extract_token_from_url(sent_emails[-1]["text"])

        # Admin resends invite -> prior token is revoked, new token succeeds
        resend = client.post(
            "/api/auth/admin/resend-invite",
            json={"role": "instructor", "entity_id": inst_id},
        )
        assert resend.status_code == 200
        assert resend.json()["account_status"] == "pending"
        second_token = _extract_token_from_url(sent_emails[-1]["text"])
        assert first_token != second_token

        stale_act = unauth_client.post(
            "/api/auth/activate",
            json={"token": first_token, "new_password": "MarcoPassword123"},
        )
        assert stale_act.status_code == 400

        ok_act = unauth_client.post(
            "/api/auth/activate",
            json={"token": second_token, "new_password": "MarcoPassword123"},
        )
        assert ok_act.status_code == 200

        # Active user cannot receive initial invite via resend-invite
        already_active = client.post(
            "/api/auth/admin/resend-invite",
            json={"role": "instructor", "entity_id": inst_id},
        )
        assert already_active.status_code == 400

        # Forgot-password sends reset link for active user
        fp_res = unauth_client.post(
            "/api/auth/forgot-password",
            json={"email": "marco.vega@kairos.edu"},
        )
        assert fp_res.status_code == 200
        reset_token = _extract_token_from_url(sent_emails[-1]["text"])

        reset_ok = unauth_client.post(
            "/api/auth/activate",
            json={"token": reset_token, "new_password": "MarcoNewPassword456"},
        )
        assert reset_ok.status_code == 200

    def test_ensure_schema_up_to_date_migrates_legacy_users_table(self):
        """Legacy SQLite users tables missing must_change_password are migrated cleanly."""
        from sqlalchemy import create_engine, inspect, text
        from kairos.database import ensure_schema_up_to_date

        legacy_engine = create_engine("sqlite:///:memory:")
        with legacy_engine.begin() as conn:
            conn.execute(
                text(
                    """
                    CREATE TABLE users (
                        id TEXT PRIMARY KEY,
                        email TEXT NOT NULL UNIQUE,
                        password_hash TEXT NOT NULL,
                        full_name TEXT NOT NULL,
                        role TEXT NOT NULL,
                        is_active BOOLEAN NOT NULL DEFAULT 1,
                        is_verified BOOLEAN NOT NULL DEFAULT 1,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                    """
                )
            )
        ensure_schema_up_to_date(legacy_engine)
        cols = {c["name"] for c in inspect(legacy_engine).get_columns("users")}
        assert "must_change_password" in cols
        # Idempotent second call succeeds cleanly
        ensure_schema_up_to_date(legacy_engine)
        legacy_engine.dispose()


class TestBrevoSMTPSupportAndDiagnostics:
    def test_brevo_host_without_credentials_stays_console_until_configured(
        self, monkeypatch
    ):
        from kairos.email_service import get_email_diagnostics, get_email_mode

        monkeypatch.delenv("KAIROS_EMAIL_MODE", raising=False)
        monkeypatch.setenv("KAIROS_SMTP_HOST", "smtp-relay.brevo.com")
        monkeypatch.setenv("KAIROS_SMTP_USERNAME", "")
        monkeypatch.setenv("KAIROS_SMTP_PASSWORD", "")
        assert get_email_mode() == "console"

        monkeypatch.setenv("KAIROS_SMTP_USERNAME", "testlogin@smtp-brevo.com")
        monkeypatch.setenv("KAIROS_SMTP_PASSWORD", "xsmtpsib-fake-test-key")
        monkeypatch.setenv("KAIROS_EMAIL_FROM", "Kairos <verified@example.com>")
        assert get_email_mode() == "smtp"
        diag = get_email_diagnostics()
        assert diag["provider"] == "Brevo SMTP"
        assert diag["credentials_configured"] is True
        assert "xsmtpsib" not in str(diag)

    def test_brevo_smtp_rbac_rejects_non_admin(self, unauth_client, seeded_db):
        stud_login = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "student0@student.kairos.edu",
                "password": "12345678",
                "role": "student",
            },
        )
        assert stud_login.status_code == 200
        stud_headers = {"Authorization": f"Bearer {stud_login.json()['access_token']}"}
        assert (
            unauth_client.get(
                "/api/auth/admin/email-status", headers=stud_headers
            ).status_code
            == 403
        )
        assert (
            unauth_client.post(
                "/api/auth/admin/test-email",
                json={"to_email": "check@example.com"},
                headers=stud_headers,
            ).status_code
            == 403
        )

    def test_brevo_smtp_send_and_auth_error_diagnostics(
        self, client, seeded_db, monkeypatch
    ):
        import smtplib

        sent_messages = []

        class FakeSMTP:
            def __init__(self, host, port, timeout=10):
                self.host = host
                self.port = port

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def ehlo(self):
                pass

            def starttls(self, context=None):
                pass

            def login(self, user, pwd):
                if pwd != "xsmtpsib-good-key":
                    raise smtplib.SMTPAuthenticationError(535, b"Auth failed")

            def send_message(self, msg):
                sent_messages.append(msg)

        monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)
        monkeypatch.setenv("KAIROS_SMTP_HOST", "smtp-relay.brevo.com")
        monkeypatch.setenv("KAIROS_SMTP_PORT", "587")
        monkeypatch.setenv("KAIROS_SMTP_USE_TLS", "1")
        monkeypatch.setenv("KAIROS_SMTP_USERNAME", "demo@smtp-brevo.com")
        monkeypatch.setenv("KAIROS_SMTP_PASSWORD", "wrong-key")
        monkeypatch.setenv("KAIROS_EMAIL_FROM", "Kairos <sender@example.com>")

        status_res = client.get("/api/auth/admin/email-status")
        assert status_res.status_code == 200
        assert status_res.json()["mode"] == "smtp"
        assert status_res.json()["provider"] == "Brevo SMTP"

        fail_test = client.post(
            "/api/auth/admin/test-email", json={"to_email": "check@example.com"}
        )
        assert fail_test.status_code == 200
        assert fail_test.json()["status"] == "failed"
        assert "535" in fail_test.json()["detail"]

        monkeypatch.setenv("KAIROS_SMTP_PASSWORD", "xsmtpsib-good-key")
        ok_test = client.post(
            "/api/auth/admin/test-email", json={"to_email": "check@example.com"}
        )
        assert ok_test.status_code == 200
        assert ok_test.json()["status"] == "sent"
        assert len(sent_messages) == 1
        assert sent_messages[0]["To"] == "check@example.com"


class TestChangePassword:
    def test_change_password_flow(self, unauth_client, seeded_db):
        """Authenticated user can update password after verifying old password."""
        login_res = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "student1@student.kairos.edu",
                "password": "12345678",
                "role": "student",
            },
        )
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        bad_res = unauth_client.post(
            "/api/auth/change-password",
            json={"current_password": "wrong", "new_password": "newpass123"},
            headers=headers,
        )
        assert bad_res.status_code == 401

        short_res = unauth_client.post(
            "/api/auth/change-password",
            json={"current_password": "12345678", "new_password": "short"},
            headers=headers,
        )
        assert short_res.status_code == 400

        ok_res = unauth_client.post(
            "/api/auth/change-password",
            json={"current_password": "12345678", "new_password": "updated_pw9"},
            headers=headers,
        )
        assert ok_res.status_code == 200

        relogin = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "student1@student.kairos.edu",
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

    def test_test_accounts_can_be_disabled_by_env(
        self, unauth_client, monkeypatch
    ):
        monkeypatch.setenv("KAIROS_ENABLE_TEST_ACCOUNTS", "0")
        res = unauth_client.get("/api/auth/test-accounts")
        assert res.status_code == 404
