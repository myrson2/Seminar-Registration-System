from pathlib import Path
import pytest
from app.core.errors import DomainError
from app.core.qr import is_uuid4_token, qr_file_path, ensure_qr_png

CANONICAL_UUID = "550e8400-e29b-41d4-a716-446655440000"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


def test_is_uuid4_token_accepts_canonical_uuid() -> None:
    assert is_uuid4_token(CANONICAL_UUID) is True


def test_is_uuid4_token_rejects_invalid_tokens() -> None:
    invalid_tokens = [
        "550E8400-E29B-41D4-A716-446655440000",  # uppercase
        "550e8400-e29b-11d4-a716-446655440000",  # v1 UUID
        "../../etc/passwd",
        " 550e8400-e29b-41d4-a716-446655440000",
        "550e8400-e29b-41d4-a716-446655440000 ",
        "",
        "not-a-uuid",
    ]
    for token in invalid_tokens:
        assert is_uuid4_token(token) is False


def test_qr_file_path_valid_and_invalid(tmp_path: Path) -> None:
    path = qr_file_path(tmp_path, CANONICAL_UUID)
    assert path == tmp_path / f"{CANONICAL_UUID}.png"

    with pytest.raises(DomainError) as exc_info:
        qr_file_path(tmp_path, "invalid-token")
    assert exc_info.value.code == "internal_error"


def test_ensure_qr_png_creates_png_and_reuses(tmp_path: Path) -> None:
    upload_dir = tmp_path / "custom_qrcodes"
    assert not upload_dir.exists()

    path = ensure_qr_png(upload_dir, CANONICAL_UUID)
    assert path.exists()
    assert path.is_file()
    assert path.name == f"{CANONICAL_UUID}.png"

    content = path.read_bytes()
    assert content.startswith(PNG_MAGIC)

    mtime = path.stat().st_mtime_ns

    # Second call should reuse and not overwrite
    path2 = ensure_qr_png(upload_dir, CANONICAL_UUID)
    assert path2 == path
    assert path2.stat().st_mtime_ns == mtime
