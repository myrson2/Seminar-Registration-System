import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_cors_origins_comma_separated() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test, https://b.test",
    )
    assert settings.cors_origins == ["http://a.test", "https://b.test"]


def test_cors_rejects_wildcard() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            database_url="mysql+pymysql://u:p@db/x",
            cors_origins="*",
        )


def test_cors_rejects_empty() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            database_url="mysql+pymysql://u:p@db/x",
            cors_origins="",
        )


def test_cors_rejects_trailing_slash() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            database_url="mysql+pymysql://u:p@db/x",
            cors_origins="http://a.test/",
        )


def test_cors_rejects_path() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            database_url="mysql+pymysql://u:p@db/x",
            cors_origins="http://a.test/app",
        )


def test_database_url_required() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,  # type: ignore[call-arg]
            cors_origins="http://a.test",
        )


def test_extra_env_ignored() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        unknown_future_key="ignored",  # type: ignore[call-arg]
    )
    assert settings.database_url == "mysql+pymysql://u:p@db/x"


def test_organizer_allowlist_parsing_and_normalization() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        organizer_allowlist=" Alice@example.com , Bob@Example.Com,  ",
    )
    assert settings.organizer_allowlist == ["alice@example.com", "bob@example.com"]


def test_organizer_allowlist_empty_or_none() -> None:
    settings_empty = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        organizer_allowlist="",
    )
    assert settings_empty.organizer_allowlist == []

    settings_default = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
    )
    assert settings_default.organizer_allowlist == []


def test_firebase_service_account_json_optional() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
    )
    assert settings.firebase_service_account_json is None

    settings_configured = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        firebase_service_account_json="/path/to/sa.json",
    )
    assert settings_configured.firebase_service_account_json == "/path/to/sa.json"


def test_resend_settings_optional() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
    )
    assert settings.resend_api_key is None
    assert settings.resend_from is None

    configured = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        resend_api_key="re_secret_key",
        resend_from="noreply@example.com",
    )
    assert configured.resend_api_key == "re_secret_key"
    assert configured.resend_from == "noreply@example.com"


def test_app_base_url_default_and_validation() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
    )
    assert settings.app_base_url == "http://127.0.0.1:5173"
    assert settings.upload_dir == "uploads/qrcodes"

    override = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        app_base_url="https://seminar.example:8443/",
        upload_dir="custom/qr/path",
    )
    assert override.app_base_url == "https://seminar.example:8443"
    assert override.upload_dir == "custom/qr/path"

    for invalid in ["*", "ftp://example.com", "http://example.com/path", "http://example.com:8000/"]:
        if invalid == "http://example.com:8000/":
            # trailing slash alone strips to origin, so this should pass:
            valid_stripped = Settings(
                _env_file=None,
                database_url="mysql+pymysql://u:p@db/x",
                cors_origins="http://a.test",
                app_base_url=invalid,
            )
            assert valid_stripped.app_base_url == "http://example.com:8000"
        else:
            with pytest.raises(ValidationError):
                Settings(
                    _env_file=None,
                    database_url="mysql+pymysql://u:p@db/x",
                    cors_origins="http://a.test",
                    app_base_url=invalid,
                )

