from pathlib import Path
import re
import qrcode
from app.core.errors import DomainError

UUID4_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
)


def is_uuid4_token(token: str) -> bool:
    return bool(UUID4_RE.fullmatch(token))


def qr_file_path(upload_dir: Path, token: str) -> Path:
    if not is_uuid4_token(token):
        raise DomainError("internal_error", "Internal server error")
    return upload_dir / f"{token}.png"


def ensure_qr_png(upload_dir: Path, token: str) -> Path:
    path = qr_file_path(upload_dir, token)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        image = qrcode.make(token)
        image.save(path, format="PNG")
    return path
