import pytest
from app.core.auth import check_allowlist
from app.core.errors import DomainError
from app.core.firebase import get_firebase_app, verify_firebase_token
import app.core.firebase as fb_module


def test_check_allowlist_empty_or_none() -> None:
    assert check_allowlist("organizer@example.com", []) is True
    assert check_allowlist("organizer@example.com", None) is True


def test_check_allowlist_matched_email() -> None:
    allowlist = ["admin@example.com", "organizer@example.com"]
    assert check_allowlist("organizer@example.com", allowlist) is True


def test_check_allowlist_unmatched_email() -> None:
    allowlist = ["admin@example.com"]
    assert check_allowlist("stranger@example.com", allowlist) is False


def test_check_allowlist_casing_and_whitespace() -> None:
    allowlist = ["  Organizer@Example.Com  "]
    assert check_allowlist("organizer@example.com", allowlist) is True
    assert check_allowlist("ORGANIZER@EXAMPLE.COM", allowlist) is True
    assert check_allowlist("  organizer@example.com  ", allowlist) is True


def test_firebase_unconfigured_raises_domain_error(monkeypatch: pytest.MonkeyPatch) -> None:
    # Reset singleton
    monkeypatch.setattr(fb_module, "_firebase_app", None)
    
    # Mock settings with firebase_service_account_json=None
    from app.core.config import Settings
    dummy_settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        firebase_service_account_json=None,
    )
    monkeypatch.setattr(fb_module, "get_settings", lambda: dummy_settings)

    with pytest.raises(DomainError) as exc_info:
        get_firebase_app()
    assert exc_info.value.code == "firebase_not_configured"


def test_verify_firebase_token_tolerates_minor_clock_skew(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(fb_module, "get_firebase_app", lambda: object())

    def fake_verify_id_token(
        id_token: str,
        app: object = None,
        check_revoked: bool = False,
        clock_skew_seconds: int = 0,
    ) -> dict[str, object]:
        assert 0 <= clock_skew_seconds <= 60
        if clock_skew_seconds < 10:
            raise ValueError("Token used too early")
        return {"uid": "u1", "email": "organizer@example.com", "email_verified": True}

    monkeypatch.setattr(fb_module.auth, "verify_id_token", fake_verify_id_token)
    claims = verify_firebase_token("sample-token")
    assert claims["uid"] == "u1"
