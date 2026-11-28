import ast
import logging
import os
import threading
import uuid
from datetime import datetime
from pathlib import Path

import pytest
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.core.errors import DomainError
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.repositories import public as public_repo
from app.schemas.registration import RegistrationCreate
from app.services import registration as registration_service

UUID_FIXTURE = "550e8400-e29b-41d4-a716-446655440000"


def _seed_event(
    db_session: Session,
    *,
    slug: str = "k7f2q9ab",
    title: str = "Research Seminar",
    status: str = "open",
    capacity: int = 100,
    uid_suffix: str = "1",
) -> Event:
    org = Organizer(
        firebase_uid=f"uid_reg_svc_{uid_suffix}",
        email=f"reg-svc-{uid_suffix}@example.com",
    )
    db_session.add(org)
    db_session.commit()

    ev = Event(
        organizer_id=org.id,
        slug=slug,
        title=title,
        description="Department seminar",
        location="Auditorium A",
        starts_at=datetime(2026, 12, 15, 14, 0, 0),
        ends_at=datetime(2026, 12, 15, 16, 0, 0),
        capacity=capacity,
        status=status,
    )
    db_session.add(ev)
    db_session.commit()
    db_session.refresh(ev)
    return ev


def test_register_attendee_success_persists_uuid_and_returns_receipt(
    db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _seed_event(
        db_session,
        slug="k7f2q9ab",
        title="Research Seminar",
        status="open",
        capacity=10,
        uid_suffix="ok",
    )
    monkeypatch.setattr(uuid, "uuid4", lambda: uuid.UUID(UUID_FIXTURE))

    payload = RegistrationCreate(
        full_name="  Jane Doe  ",
        email="  JANE@Example.com  ",
        organization="  AI Lab  ",
        contact_number=" 09171234567 ",
    )
    receipt = registration_service.register_attendee(db_session, "  k7f2q9ab  ", payload)

    assert isinstance(receipt.id, int)
    assert receipt.full_name == "Jane Doe"
    assert receipt.email == "jane@example.com"
    assert receipt.event_title == "Research Seminar"
    assert isinstance(receipt.registered_at, datetime)
    assert receipt.email_status == "pending"
    assert "qr_token" not in receipt.model_dump()

    stored = db_session.get(Registration, receipt.id)
    assert stored is not None
    assert stored.qr_token == UUID_FIXTURE
    assert stored.full_name == "Jane Doe"
    assert stored.email == "jane@example.com"
    assert stored.organization == "AI Lab"
    assert stored.contact_number == "09171234567"
    assert stored.email_status == "pending"


@pytest.mark.critical
def test_register_attendee_check_order_duplicate_before_closed_and_full(
    db_session: Session, caplog: pytest.LogCaptureFixture
) -> None:
    closed_full = _seed_event(
        db_session,
        slug="closedfull",
        status="closed",
        capacity=1,
        uid_suffix="cf",
    )
    db_session.add(
        Registration(
            event_id=closed_full.id,
            full_name="Jane Doe",
            email="jane@example.com",
            contact_number="09170000001",
            qr_token="secret-qr-closed-full",
            email_status="sent",
        )
    )
    open_full = _seed_event(
        db_session,
        slug="openfull1",
        status="open",
        capacity=1,
        uid_suffix="of",
    )
    db_session.add(
        Registration(
            event_id=open_full.id,
            full_name="Jane Doe",
            email="jane@example.com",
            contact_number="09170000002",
            qr_token="secret-qr-open-full",
            email_status="pending",
        )
    )
    db_session.commit()

    caplog.set_level(logging.DEBUG)
    dup_payload = RegistrationCreate(
        full_name="Jane Duplicate",
        email="  JANE@Example.com ",
        contact_number="09179999999",
    )

    with pytest.raises(DomainError) as closed_exc:
        registration_service.register_attendee(db_session, "closedfull", dup_payload)
    assert closed_exc.value.code == "already_registered"
    assert closed_exc.value.message == "Email is already registered for this event"

    with pytest.raises(DomainError) as full_exc:
        registration_service.register_attendee(db_session, "openfull1", dup_payload)
    assert full_exc.value.code == "already_registered"
    assert full_exc.value.message == "Email is already registered for this event"

    assert "secret-qr-closed-full" not in caplog.text
    assert "secret-qr-open-full" not in caplog.text


def test_register_attendee_check_order_closed_before_full(db_session: Session) -> None:
    ev = _seed_event(
        db_session,
        slug="closedcap1",
        status="closed",
        capacity=1,
        uid_suffix="closedfirst",
    )
    db_session.add(
        Registration(
            event_id=ev.id,
            full_name="Alice",
            email="alice@example.com",
            contact_number="09170000003",
            qr_token="qr-alice-closed",
            email_status="pending",
        )
    )
    db_session.commit()

    payload = RegistrationCreate(
        full_name="Bob",
        email="bob@example.com",
        contact_number="09170000004",
    )
    with pytest.raises(DomainError) as exc_info:
        registration_service.register_attendee(db_session, "closedcap1", payload)
    assert exc_info.value.code == "event_closed"
    assert exc_info.value.message == "Event is closed"


@pytest.mark.critical
def test_register_attendee_serial_final_capacity_contention(db_session: Session) -> None:
    ev = _seed_event(
        db_session,
        slug="cap1open",
        status="open",
        capacity=1,
        uid_suffix="serialcap",
    )

    first = registration_service.register_attendee(
        db_session,
        "cap1open",
        RegistrationCreate(
            full_name="First Attendee",
            email="first@example.com",
            contact_number="09171111111",
        ),
    )
    assert first.email == "first@example.com"

    with pytest.raises(DomainError) as exc_info:
        registration_service.register_attendee(
            db_session,
            "cap1open",
            RegistrationCreate(
                full_name="Second Attendee",
                email="second@example.com",
                contact_number="09172222222",
            ),
        )
    assert exc_info.value.code == "event_full"
    assert exc_info.value.message == "Event has reached maximum capacity"
    assert public_repo.get_registration_count(db_session, ev.id) == 1


def test_register_attendee_slug_not_found_case_sensitive_and_blank_validation(
    db_session: Session,
) -> None:
    _seed_event(db_session, slug="k7f2q9ab", uid_suffix="slugs")
    payload = RegistrationCreate(
        full_name="Jane Doe",
        email="jane@example.com",
        contact_number="09171234567",
    )

    with pytest.raises(DomainError) as missing_exc:
        registration_service.register_attendee(db_session, "unknown9", payload)
    assert missing_exc.value.code == "event_not_found"
    assert missing_exc.value.message == "Event not found"

    with pytest.raises(DomainError) as case_exc:
        registration_service.register_attendee(db_session, "K7f2q9ab", payload)
    assert case_exc.value.code == "event_not_found"
    assert case_exc.value.message == "Event not found"

    with pytest.raises(DomainError) as blank_exc:
        registration_service.register_attendee(db_session, "   ", payload)
    assert blank_exc.value.code == "validation_error"
    assert blank_exc.value.message == "Request validation failed"


def test_register_attendee_unique_constraint_race_maps_to_already_registered(
    db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    ev = _seed_event(db_session, slug="raceev01", uid_suffix="race")
    payload = RegistrationCreate(
        full_name="Race User",
        email="race@example.com",
        contact_number="09171234567",
    )

    lookup_results = iter([None, 42])
    monkeypatch.setattr(
        public_repo,
        "find_registration_id_by_email",
        lambda db, event_id, email: next(lookup_results),
    )

    def _raise_integrity_error(
        db: Session, event_id: int, data: RegistrationCreate, qr_token: str
    ) -> Registration:
        raise IntegrityError(
            "INSERT INTO registrations",
            params={},
            orig=Exception("uq_registrations_event_email"),
        )

    monkeypatch.setattr(public_repo, "add_registration", _raise_integrity_error)

    with pytest.raises(DomainError) as exc_info:
        registration_service.register_attendee(db_session, "raceev01", payload)

    assert exc_info.value.code == "already_registered"
    assert exc_info.value.message == "Email is already registered for this event"
    assert db_session.in_transaction() is False
    assert public_repo.get_registration_count(db_session, ev.id) == 0


def test_register_attendee_qr_token_collision_maps_to_internal_error_and_rolls_back(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    ev = _seed_event(db_session, slug="qrcol001", uid_suffix="qrcol")
    db_session.add(
        Registration(
            event_id=ev.id,
            full_name="Existing Attendee",
            email="alice@example.com",
            contact_number="09170000010",
            qr_token=UUID_FIXTURE,
            email_status="pending",
        )
    )
    db_session.commit()

    # Force duplicate qr_token for a different attendee email
    monkeypatch.setattr(uuid, "uuid4", lambda: uuid.UUID(UUID_FIXTURE))
    caplog.set_level(logging.DEBUG)

    payload = RegistrationCreate(
        full_name="Bob Attendee",
        email="bob@example.com",
        contact_number="09170000011",
    )
    with pytest.raises(DomainError) as exc_info:
        registration_service.register_attendee(db_session, "qrcol001", payload)

    assert exc_info.value.code == "internal_error"
    assert exc_info.value.message == "Internal server error"
    assert db_session.in_transaction() is False
    assert public_repo.get_registration_count(db_session, ev.id) == 1
    assert public_repo.find_registration_id_by_email(db_session, ev.id, "bob@example.com") is None
    assert UUID_FIXTURE not in caplog.text


def test_register_attendee_autobegin_compatibility_never_calls_session_begin(
    db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    # AST check: service never calls .begin() directly (only .begin_nested())
    service_path = Path(__file__).resolve().parents[1] / "app" / "services" / "registration.py"
    tree = ast.parse(service_path.read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute):
            assert node.func.attr != "begin", "services/registration.py must never call Session.begin()"

    ev = _seed_event(db_session, slug="autobeg1", uid_suffix="autobegin")
    # _seed_event calls db_session.refresh(ev), leaving an autobegun transaction active!
    assert db_session.in_transaction() is True

    orig_begin = db_session.begin

    def _forbid_non_nested_begin(nested: bool = False):  # type: ignore[no-untyped-def]
        if not nested:
            raise AssertionError("Session.begin() must not be called")
        return orig_begin(nested=nested)

    monkeypatch.setattr(db_session, "begin", _forbid_non_nested_begin)

    receipt = registration_service.register_attendee(
        db_session,
        "autobeg1",
        RegistrationCreate(
            full_name="Autobegin User",
            email="autobegin@example.com",
            contact_number="09175555555",
        ),
    )
    assert receipt.id > 0
    assert receipt.email == "autobegin@example.com"
    assert public_repo.get_registration_count(db_session, ev.id) == 1


@pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL", "").startswith("mysql"),
    reason="Requires MySQL row-level locking via TEST_DATABASE_URL=mysql...",
)
def test_concurrent_final_capacity_slot_mysql(
    db_session: Session, test_engine: Engine
) -> None:
    ev = _seed_event(
        db_session,
        slug="mysqlcap",
        status="open",
        capacity=1,
        uid_suffix="mysql",
    )
    event_id = ev.id
    db_session.commit()
    db_session.close()

    SessionFactory = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    barrier = threading.Barrier(2)
    outcomes: list[str] = []
    outcomes_lock = threading.Lock()

    def _worker(idx: int) -> None:
        session = SessionFactory()
        try:
            payload = RegistrationCreate(
                full_name=f"Concurrent {idx}",
                email=f"concurrent-{idx}@example.com",
                contact_number=f"0917000010{idx}",
            )
            barrier.wait(timeout=10)
            registration_service.register_attendee(session, "mysqlcap", payload)
            with outcomes_lock:
                outcomes.append("201")
        except DomainError as exc:
            with outcomes_lock:
                outcomes.append(exc.code)
        finally:
            session.close()

    threads = [threading.Thread(target=_worker, args=(1,)), threading.Thread(target=_worker, args=(2,))]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=15)

    verify_session = SessionFactory()
    try:
        final_count = public_repo.get_registration_count(verify_session, event_id)
    finally:
        verify_session.close()

    assert set(outcomes) == {"201", "event_full"}
    assert final_count == 1
