from __future__ import annotations

import html
import logging
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage
from typing import Any, Dict, Optional

from .env_config import get_config_value

logger = logging.getLogger(__name__)

LOCAL_SMTP_HOSTS = {"localhost", "127.0.0.1", "mailpit", "mailhog"}


@dataclass
class EmailDeliveryResult:
    status: str  # "sent" | "logged" | "failed"
    detail: str


def _truthy(val: Optional[str], default: bool = False) -> bool:
    if val is None:
        return default
    return val.strip().lower() in {"1", "true", "yes", "on"}


def get_frontend_base_url() -> str:
    return (
        get_config_value("KAIROS_FRONTEND_URL", "http://localhost:5173")
        or "http://localhost:5173"
    ).rstrip("/")


def _detect_provider_name(host: str) -> str:
    lower = host.lower().strip()
    if "brevo.com" in lower or "sendinblue.com" in lower:
        return "Brevo SMTP"
    if "gmail.com" in lower:
        return "Gmail SMTP"
    if "resend.com" in lower:
        return "Resend SMTP"
    if lower in LOCAL_SMTP_HOSTS:
        return "Local SMTP Relay"
    return f"Custom SMTP ({host})" if host else "Not configured"


def get_smtp_settings() -> Dict[str, Any]:
    host = (get_config_value("KAIROS_SMTP_HOST", "") or "").strip()
    port_raw = get_config_value("KAIROS_SMTP_PORT", "587") or "587"
    try:
        port = int(port_raw)
    except ValueError:
        port = 587
    username = (get_config_value("KAIROS_SMTP_USERNAME", "") or "").strip()
    password = get_config_value("KAIROS_SMTP_PASSWORD", "") or ""
    use_ssl = _truthy(get_config_value("KAIROS_SMTP_USE_SSL"), default=(port == 465))
    use_tls = _truthy(get_config_value("KAIROS_SMTP_USE_TLS"), default=(not use_ssl))
    from_email = (
        get_config_value(
            "KAIROS_EMAIL_FROM",
            "Kairos Academic Scheduling <no-reply@kairos.edu>",
        )
        or "Kairos Academic Scheduling <no-reply@kairos.edu>"
    ).strip()
    timeout_raw = get_config_value("KAIROS_SMTP_TIMEOUT", "10") or "10"
    try:
        timeout = float(timeout_raw)
    except ValueError:
        timeout = 10.0

    is_local_relay = host.lower() in LOCAL_SMTP_HOSTS
    credentials_configured = bool(username and password.strip())
    return {
        "host": host,
        "port": port,
        "username": username,
        "password": password,
        "use_ssl": use_ssl,
        "use_tls": use_tls,
        "from_email": from_email,
        "timeout": timeout,
        "is_local_relay": is_local_relay,
        "credentials_configured": credentials_configured,
    }


def get_email_mode() -> str:
    explicit = (get_config_value("KAIROS_EMAIL_MODE", "") or "").strip().lower()
    if explicit in {"smtp", "console"}:
        return explicit
    cfg = get_smtp_settings()
    if cfg["host"] and (cfg["credentials_configured"] or cfg["is_local_relay"]):
        return "smtp"
    return "console"


def get_email_diagnostics() -> Dict[str, Any]:
    """Return safe, non-secret email transport diagnostics for Admin Settings."""
    cfg = get_smtp_settings()
    mode = get_email_mode()
    return {
        "mode": mode,
        "provider": _detect_provider_name(cfg["host"])
        if mode == "smtp" or cfg["host"]
        else "Console Outbox (Dev)",
        "smtp_host": cfg["host"] or None,
        "smtp_port": cfg["port"],
        "use_tls": cfg["use_tls"],
        "use_ssl": cfg["use_ssl"],
        "from_email": cfg["from_email"],
        "frontend_url": get_frontend_base_url(),
        "credentials_configured": cfg["credentials_configured"],
    }


def send_email(
    *,
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> EmailDeliveryResult:
    """
    Send an email via configured SMTP transport (e.g. Brevo SMTP) or log cleanly
    in local console mode.
    """
    mode = get_email_mode()
    cfg = get_smtp_settings()
    from_email = cfg["from_email"]

    if mode != "smtp":
        logger.info(
            "\n"
            "=== KAIROS DEV EMAIL OUTBOX (KAIROS_EMAIL_MODE=console) ===\n"
            "To: %s\n"
            "From: %s\n"
            "Subject: %s\n"
            "%s\n"
            "==========================================================",
            to_email,
            from_email,
            subject,
            text_body,
        )
        return EmailDeliveryResult(
            status="logged",
            detail="Console mode active (no SMTP credentials configured); email written to backend server logs.",
        )

    host = cfg["host"]
    if not host:
        return EmailDeliveryResult(
            status="failed",
            detail="KAIROS_SMTP_HOST is empty while KAIROS_EMAIL_MODE=smtp.",
        )
    if not cfg["is_local_relay"] and not cfg["credentials_configured"]:
        return EmailDeliveryResult(
            status="failed",
            detail=(
                "KAIROS_SMTP_USERNAME or KAIROS_SMTP_PASSWORD is empty in .env. "
                "Add your Brevo SMTP login and xsmtpsib-... SMTP key."
            ),
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_email
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    try:
        context = ssl.create_default_context()
        if cfg["use_ssl"]:
            with smtplib.SMTP_SSL(
                host, cfg["port"], timeout=cfg["timeout"], context=context
            ) as server:
                if cfg["username"]:
                    server.login(cfg["username"], cfg["password"])
                server.send_message(msg)
        else:
            with smtplib.SMTP(host, cfg["port"], timeout=cfg["timeout"]) as server:
                server.ehlo()
                if cfg["use_tls"]:
                    server.starttls(context=context)
                    server.ehlo()
                if cfg["username"]:
                    server.login(cfg["username"], cfg["password"])
                server.send_message(msg)
        return EmailDeliveryResult(
            status="sent",
            detail=f"Sent via {_detect_provider_name(host)} ({host}:{cfg['port']}).",
        )
    except smtplib.SMTPAuthenticationError as exc:
        logger.error("SMTP authentication failed sending to %s: %s", to_email, exc)
        return EmailDeliveryResult(
            status="failed",
            detail=(
                "SMTP authentication failed (535). Verify KAIROS_SMTP_USERNAME matches "
                "your Brevo SMTP Login and KAIROS_SMTP_PASSWORD is your xsmtpsib-... SMTP key."
            ),
        )
    except smtplib.SMTPSenderRefused as exc:
        logger.error("SMTP sender refused (%s): %s", from_email, exc)
        return EmailDeliveryResult(
            status="failed",
            detail=(
                f"Sender '{from_email}' rejected by SMTP server. Ensure KAIROS_EMAIL_FROM "
                "matches a Verified Sender in Brevo."
            ),
        )
    except smtplib.SMTPRecipientsRefused as exc:
        logger.error("SMTP recipient refused (%s): %s", to_email, exc)
        return EmailDeliveryResult(
            status="failed",
            detail=f"Recipient address '{to_email}' was rejected by the SMTP server.",
        )
    except Exception as exc:
        logger.error("Failed to send email to %s: %s", to_email, exc)
        return EmailDeliveryResult(status="failed", detail=str(exc))


def send_onboarding_activation_email(
    *,
    to_email: str,
    full_name: str,
    role_label: str,
    raw_token: str,
    expires_hours: int = 48,
) -> EmailDeliveryResult:
    """Dispatch initial account activation email with one-time setup link."""
    activation_url = f"{get_frontend_base_url()}/auth/activate?token={raw_token}"
    safe_name = html.escape(full_name)
    safe_role = html.escape(role_label)
    safe_url = html.escape(activation_url, quote=True)

    subject = f"Activate your Kairos {role_label} account"
    text_body = (
        f"Hello {full_name},\n\n"
        f"An administrator has created your Kairos {role_label} account for {to_email}.\n"
        f"To protect your account, you must set your own password before signing in.\n\n"
        f"Activate your account and set your password:\n{activation_url}\n\n"
        f"This one-time link expires in {expires_hours} hours.\n"
        f"If you were not expecting this invitation, please contact your academic administrator."
    )
    html_body = f"""<!DOCTYPE html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f8fafc; color:#0f172a; padding:24px;">
    <div style="max-width:540px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:28px;">
      <div style="font-size:20px; font-weight:800; letter-spacing:0.12em; margin-bottom:16px;">
        K<span style="color:#155DFC;">AI</span>ROS
      </div>
      <h2 style="margin:0 0 12px; font-size:18px;">Activate your {safe_role} account</h2>
      <p style="margin:0 0 14px; font-size:14px; line-height:1.6; color:#334155;">
        Hello {safe_name}, an administrator has created your Kairos <strong>{safe_role}</strong> portal account.
        Before you can sign in, set your personal password using the one-time activation link below.
      </p>
      <p style="margin:22px 0;">
        <a href="{safe_url}" style="display:inline-block; background:#155DFC; color:#ffffff; text-decoration:none; font-weight:600; font-size:14px; padding:12px 20px; border-radius:10px;">
          Activate Account &amp; Set Password
        </a>
      </p>
      <p style="margin:0 0 10px; font-size:12px; color:#64748b; line-height:1.5;">
        If the button does not work, copy and paste this URL into your browser:<br />
        <a href="{safe_url}" style="color:#155DFC; word-break:break-all;">{safe_url}</a>
      </p>
      <p style="margin:14px 0 0; font-size:12px; color:#64748b;">
        This link is valid for one use and expires in {expires_hours} hours.
      </p>
    </div>
  </body>
</html>"""

    return send_email(
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )


def send_password_reset_email(
    *,
    to_email: str,
    full_name: str,
    raw_token: str,
    expires_minutes: int = 60,
) -> EmailDeliveryResult:
    """Dispatch single-use password reset email."""
    reset_url = f"{get_frontend_base_url()}/auth/activate?token={raw_token}&mode=reset"
    safe_name = html.escape(full_name)
    safe_url = html.escape(reset_url, quote=True)

    subject = "Reset your Kairos password"
    text_body = (
        f"Hello {full_name},\n\n"
        f"We received a request to reset the password for your Kairos account ({to_email}).\n\n"
        f"Set a new password:\n{reset_url}\n\n"
        f"This one-time link expires in {expires_minutes} minutes.\n"
        f"If you did not request a password reset, you can safely ignore this email."
    )
    html_body = f"""<!DOCTYPE html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f8fafc; color:#0f172a; padding:24px;">
    <div style="max-width:540px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:28px;">
      <div style="font-size:20px; font-weight:800; letter-spacing:0.12em; margin-bottom:16px;">
        K<span style="color:#155DFC;">AI</span>ROS
      </div>
      <h2 style="margin:0 0 12px; font-size:18px;">Password Reset Request</h2>
      <p style="margin:0 0 14px; font-size:14px; line-height:1.6; color:#334155;">
        Hello {safe_name}, click the link below to choose a new password for your Kairos account.
      </p>
      <p style="margin:22px 0;">
        <a href="{safe_url}" style="display:inline-block; background:#155DFC; color:#ffffff; text-decoration:none; font-weight:600; font-size:14px; padding:12px 20px; border-radius:10px;">
          Reset Password
        </a>
      </p>
      <p style="margin:0 0 10px; font-size:12px; color:#64748b; line-height:1.5;">
        Or copy and paste this URL:<br />
        <a href="{safe_url}" style="color:#155DFC; word-break:break-all;">{safe_url}</a>
      </p>
      <p style="margin:14px 0 0; font-size:12px; color:#64748b;">
        This link expires in {expires_minutes} minutes and can only be used once.
      </p>
    </div>
  </body>
</html>"""

    return send_email(
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )


def send_smtp_test_email(*, to_email: str, admin_name: str) -> EmailDeliveryResult:
    """Verify configured SMTP transport by sending a live diagnostic test email."""
    safe_name = html.escape(admin_name)
    safe_url = html.escape(get_frontend_base_url(), quote=True)
    subject = "Kairos SMTP Verification Test"
    text_body = (
        f"Hello {admin_name},\n\n"
        f"Your Kairos outbound email configuration is working.\n"
        f"Frontend activation base URL: {get_frontend_base_url()}\n"
    )
    html_body = f"""<!DOCTYPE html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f8fafc; color:#0f172a; padding:24px;">
    <div style="max-width:540px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:28px;">
      <div style="font-size:20px; font-weight:800; letter-spacing:0.12em; margin-bottom:16px;">
        K<span style="color:#155DFC;">AI</span>ROS
      </div>
      <h2 style="margin:0 0 12px; font-size:18px;">SMTP Connection Verified</h2>
      <p style="margin:0 0 12px; font-size:14px; line-height:1.6; color:#334155;">
        Hello {safe_name}, this test confirms Kairos can send onboarding activation and password-reset links via your configured SMTP relay.
      </p>
      <p style="margin:0; font-size:12px; color:#64748b;">
        Activation URL base: <a href="{safe_url}" style="color:#155DFC;">{safe_url}</a>
      </p>
    </div>
  </body>
</html>"""
    return send_email(
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )
