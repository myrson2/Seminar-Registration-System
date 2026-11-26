import json
import os
from typing import Any
import firebase_admin
from firebase_admin import auth, credentials
from app.core.config import get_settings
from app.core.errors import DomainError

_firebase_app: firebase_admin.App | None = None


def get_firebase_app() -> firebase_admin.App:
    global _firebase_app
    if _firebase_app is not None:
        return _firebase_app

    settings = get_settings()
    cred_source = settings.firebase_service_account_json
    if not cred_source:
        raise DomainError("firebase_not_configured", "Firebase Admin credentials are not configured")

    if os.path.exists(cred_source):
        cred = credentials.Certificate(cred_source)
    else:
        try:
            cert_dict = json.loads(cred_source)
            cred = credentials.Certificate(cert_dict)
        except Exception:
            cred = credentials.Certificate(cred_source)

    try:
        _firebase_app = firebase_admin.get_app()
    except ValueError:
        _firebase_app = firebase_admin.initialize_app(cred)
    return _firebase_app


def verify_firebase_token(token: str) -> dict[str, Any]:
    get_firebase_app()
    return auth.verify_id_token(token, clock_skew_seconds=60)  # type: ignore[no-any-return]
