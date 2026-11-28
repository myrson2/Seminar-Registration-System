from datetime import datetime
import pytest
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.core.errors import DomainError
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.repositories import check_in as check_in_repo

TOKEN_1 = "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b"
TOKEN_2 = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"


def _seed_db(db_session: Session) -> tuple[Organizer, Event, Registration]:
    org = Organizer(
        firebase_uid="uid_repo_test",
        email="repo_org@example.com",
    )
    db_session.add(org)
    db_session.commit()

    ev = Event(
        organizer_id=org.id,
        slug="repoev01",
        title="CheckIn Repo Event",
        description="Event for repository test",
        location="Room 101",
        starts_at=datetime(2026, 12, 1, 9, 0, 0),
        ends_at=datetime(2026, 12, 1, 12, 0, 0),
        capacity=50,
        status="open",
    )
    db_session.add(ev)
    db_session.commit()

    reg = Registration(
        event_id=ev.id,
        full_name="Alice Smith",
        email="alice@example.com",
        contact_number="09170000001",
        qr_token=TOKEN_1,
        email_status="sent",
    )
    db_session.add(reg)
    db_session.commit()
    db_session.refresh(reg)
    return org, ev, reg


def test_get_registration_by_token(db_session: Session) -> None:
    _seed_db(db_session)
    found = check_in_repo.get_registration_by_token(db_session, TOKEN_1)
    assert found is not None
    assert found.qr_token == TOKEN_1
    assert found.email == "alice@example.com"

    not_found = check_in_repo.get_registration_by_token(db_session, "99999999-9999-4999-8999-999999999999")
    assert not_found is None


@pytest.mark.critical
def test_claim_check_in_first_time(db_session: Session) -> None:
    _, _, reg = _seed_db(db_session)
    check_in_time = datetime(2026, 12, 1, 9, 15, 0)

    claimed, stored_at = check_in_repo.claim_check_in(db_session, reg.id, check_in_time)
    assert claimed is True
    assert stored_at == check_in_time

    # Verify persisted in DB
    db_session.refresh(reg)
    assert reg.checked_in_at == check_in_time


@pytest.mark.critical
def test_claim_check_in_repeat_preserves_first_timestamp(db_session: Session) -> None:
    _, _, reg = _seed_db(db_session)
    first_time = datetime(2026, 12, 1, 9, 15, 0)
    second_time = datetime(2026, 12, 1, 9, 30, 0)

    # First claim
    claimed1, stored1 = check_in_repo.claim_check_in(db_session, reg.id, first_time)
    assert claimed1 is True
    assert stored1 == first_time

    # Second claim with later timestamp
    claimed2, stored2 = check_in_repo.claim_check_in(db_session, reg.id, second_time)
    assert claimed2 is False
    assert stored2 == first_time

    # Verify original timestamp was not overwritten
    db_session.refresh(reg)
    assert reg.checked_in_at == first_time


def test_claim_check_in_nonexistent_registration_raises_internal_error(db_session: Session) -> None:
    with pytest.raises(DomainError) as exc_info:
        check_in_repo.claim_check_in(db_session, 999999, datetime(2026, 12, 1, 9, 15, 0))
    assert exc_info.value.code == "internal_error"


def test_claim_check_in_exception_triggers_rollback(db_session: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    _, _, reg = _seed_db(db_session)

    def failing_execute(*args, **kwargs):
        raise SQLAlchemyError("Simulated DB failure")

    monkeypatch.setattr(db_session, "execute", failing_execute)

    with pytest.raises(SQLAlchemyError):
        check_in_repo.claim_check_in(db_session, reg.id, datetime(2026, 12, 1, 9, 15, 0))
