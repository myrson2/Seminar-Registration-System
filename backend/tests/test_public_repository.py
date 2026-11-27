from datetime import datetime
from types import SimpleNamespace
from typing import Any

import pytest
from sqlalchemy import event
from sqlalchemy.dialects import mysql
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.repositories import public as public_repo
from app.schemas.registration import RegistrationCreate


def _seed_organizer_and_event(
    db_session: Session,
    *,
    slug: str = "k7f2q9ab",
    title: str = "AI Research Seminar",
    description: str | None = "Deep dive into systems",
    location: str = "Auditorium A",
    capacity: int = 50,
    status: str = "open",
    uid_suffix: str = "1",
) -> Event:
    organizer = Organizer(
        firebase_uid=f"uid_pub_{uid_suffix}",
        email=f"org-{uid_suffix}@example.com",
    )
    db_session.add(organizer)
    db_session.commit()

    ev = Event(
        organizer_id=organizer.id,
        slug=slug,
        title=title,
        description=description,
        location=location,
        starts_at=datetime(2026, 12, 10, 9, 0, 0),
        ends_at=datetime(2026, 12, 10, 12, 0, 0),
        capacity=capacity,
        status=status,
    )
    db_session.add(ev)
    db_session.commit()
    db_session.refresh(ev)
    return ev


def test_get_public_event_with_count_returns_public_columns_and_accurate_count(
    db_session: Session,
) -> None:
    ev_main = _seed_organizer_and_event(db_session, slug="k7f2q9ab", uid_suffix="main")
    ev_empty = _seed_organizer_and_event(
        db_session, slug="m3p8x1cd", description=None, uid_suffix="empty"
    )
    ev_other = _seed_organizer_and_event(db_session, slug="z9y8x7w6", uid_suffix="other")

    db_session.add_all(
        [
            Registration(
                event_id=ev_main.id,
                full_name="Attendee One",
                email="one@example.com",
                organization="Org 1",
                contact_number="09170000001",
                qr_token="secret-qr-token-1",
                email_status="sent",
            ),
            Registration(
                event_id=ev_main.id,
                full_name="Attendee Two",
                email="two@example.com",
                organization=None,
                contact_number="09170000002",
                qr_token="secret-qr-token-2",
                email_status="pending",
            ),
            Registration(
                event_id=ev_other.id,
                full_name="Other Attendee",
                email="other@example.com",
                contact_number="09170000003",
                qr_token="secret-qr-token-3",
                email_status="sent",
            ),
        ]
    )
    db_session.commit()

    executed_sql: list[str] = []

    def _capture_sql(
        conn: Any,
        cursor: Any,
        statement: str,
        parameters: Any,
        context: Any,
        executemany: bool,
    ) -> None:
        executed_sql.append(statement)

    assert db_session.bind is not None
    event.listen(db_session.bind, "before_cursor_execute", _capture_sql)
    try:
        row = public_repo.get_public_event_with_count(db_session, "k7f2q9ab")
    finally:
        event.remove(db_session.bind, "before_cursor_execute", _capture_sql)

    assert row is not None
    expected_keys = {
        "slug",
        "title",
        "description",
        "location",
        "starts_at",
        "ends_at",
        "capacity",
        "status",
        "registered_count",
    }
    assert set(row._mapping.keys()) == expected_keys
    for forbidden in (
        "id",
        "organizer_id",
        "created_at",
        "updated_at",
        "registrations",
        "qr_token",
    ):
        assert forbidden not in row._mapping

    assert row._mapping["slug"] == "k7f2q9ab"
    assert row._mapping["title"] == "AI Research Seminar"
    assert row._mapping["description"] == "Deep dive into systems"
    assert row._mapping["location"] == "Auditorium A"
    assert row._mapping["capacity"] == 50
    assert row._mapping["status"] == "open"
    assert row._mapping["registered_count"] == 2

    assert len(executed_sql) == 1
    assert "organizer_id" not in executed_sql[0]
    assert "qr_token" not in executed_sql[0]

    # Event with zero registrations still returns a row with registered_count == 0
    empty_row = public_repo.get_public_event_with_count(db_session, ev_empty.slug)
    assert empty_row is not None
    assert empty_row._mapping["slug"] == "m3p8x1cd"
    assert empty_row._mapping["description"] is None
    assert empty_row._mapping["registered_count"] == 0


def test_get_public_event_with_count_missing_and_case_mismatch_return_none(
    db_session: Session,
) -> None:
    _seed_organizer_and_event(db_session, slug="k7f2q9ab", uid_suffix="case")

    assert public_repo.get_public_event_with_count(db_session, "unknown9") is None
    assert public_repo.get_public_event_with_count(db_session, "K7f2q9ab") is None
    assert public_repo.get_public_event_with_count(db_session, "K7F2Q9AB") is None


def test_exact_case_slug_guard_rejects_simulated_mysql_ci_match() -> None:
    # Simulate MySQL utf8mb4_0900_ai_ci returning a lowercase slug row for mixed-case lookup
    ci_row = ("k7f2q9ab", "Seminar", None, "Room 1", datetime(2026, 12, 10, 9, 0), datetime(2026, 12, 10, 12, 0), 50, "open", 0)

    class FakeResult:
        def __init__(self, row: Any) -> None:
            self._row = row

        def one_or_none(self) -> Any:
            return self._row

    class FakeSession:
        def __init__(self, row: Any, scalar_obj: Any) -> None:
            self._row = row
            self._scalar_obj = scalar_obj

        def execute(self, stmt: Any) -> FakeResult:
            return FakeResult(self._row)

        def scalar(self, stmt: Any) -> Any:
            return self._scalar_obj

    ci_event = SimpleNamespace(slug="k7f2q9ab")
    fake_db: Any = FakeSession(row=ci_row, scalar_obj=ci_event)

    # Case-mismatched lookup must be rejected in Python even when SQL matched case-insensitively
    assert public_repo.get_public_event_with_count(fake_db, "K7f2q9ab") is None
    assert public_repo.lock_event_for_registration(fake_db, "K7f2q9ab") is None

    # Exact-case lookup succeeds
    assert public_repo.get_public_event_with_count(fake_db, "k7f2q9ab") == ci_row
    assert public_repo.lock_event_for_registration(fake_db, "k7f2q9ab") is ci_event


def test_lock_event_for_registration_mysql_for_update_and_lookup(
    db_session: Session,
) -> None:
    stmt = public_repo.build_lock_event_stmt("k7f2q9ab")
    compiled_mysql = str(stmt.compile(dialect=mysql.dialect()))
    assert "FOR UPDATE" in compiled_mysql

    seeded = _seed_organizer_and_event(db_session, slug="k7f2q9ab", uid_suffix="lock")

    locked = public_repo.lock_event_for_registration(db_session, "k7f2q9ab")
    assert locked is not None
    assert locked.id == seeded.id
    assert locked.slug == "k7f2q9ab"

    assert public_repo.lock_event_for_registration(db_session, "K7f2q9ab") is None
    assert public_repo.lock_event_for_registration(db_session, "unknown9") is None


def test_get_registration_count(db_session: Session) -> None:
    ev_a = _seed_organizer_and_event(db_session, slug="counta12", uid_suffix="cnta")
    ev_b = _seed_organizer_and_event(db_session, slug="countb12", uid_suffix="cntb")

    assert public_repo.get_registration_count(db_session, ev_a.id) == 0

    db_session.add_all(
        [
            Registration(
                event_id=ev_a.id,
                full_name="A1",
                email="a1@example.com",
                contact_number="111",
                qr_token="qr-cnt-1",
            ),
            Registration(
                event_id=ev_a.id,
                full_name="A2",
                email="a2@example.com",
                contact_number="222",
                qr_token="qr-cnt-2",
            ),
            Registration(
                event_id=ev_b.id,
                full_name="B1",
                email="b1@example.com",
                contact_number="333",
                qr_token="qr-cnt-3",
            ),
        ]
    )
    db_session.commit()

    assert public_repo.get_registration_count(db_session, ev_a.id) == 2
    assert public_repo.get_registration_count(db_session, ev_b.id) == 1


def test_find_registration_id_by_email_selects_only_id_never_qr_token(
    db_session: Session,
) -> None:
    ev = _seed_organizer_and_event(db_session, slug="findid12", uid_suffix="find")
    other_ev = _seed_organizer_and_event(db_session, slug="otherf12", uid_suffix="find2")

    reg = Registration(
        event_id=ev.id,
        full_name="Jane Doe",
        email="jane@example.com",
        contact_number="09171112222",
        qr_token="top-secret-qr-token",
        email_status="sent",
    )
    db_session.add(reg)
    db_session.commit()
    db_session.refresh(reg)
    ev_id = ev.id
    other_ev_id = other_ev.id

    executed_sql: list[str] = []

    def _capture_sql(
        conn: Any,
        cursor: Any,
        statement: str,
        parameters: Any,
        context: Any,
        executemany: bool,
    ) -> None:
        executed_sql.append(statement)

    assert db_session.bind is not None
    event.listen(db_session.bind, "before_cursor_execute", _capture_sql)
    try:
        found_id = public_repo.find_registration_id_by_email(
            db_session, ev_id, "jane@example.com"
        )
    finally:
        event.remove(db_session.bind, "before_cursor_execute", _capture_sql)

    assert found_id == reg.id
    assert isinstance(found_id, int)
    assert len(executed_sql) == 1
    assert "registrations.id" in executed_sql[0]
    assert "qr_token" not in executed_sql[0]

    assert (
        public_repo.find_registration_id_by_email(
            db_session, ev_id, "nobody@example.com"
        )
        is None
    )
    assert (
        public_repo.find_registration_id_by_email(
            db_session, other_ev_id, "jane@example.com"
        )
        is None
    )


def test_add_registration_flushes_pending_row_without_committing(
    db_session: Session,
) -> None:
    ev = _seed_organizer_and_event(db_session, slug="addreg12", uid_suffix="add")
    payload = RegistrationCreate(
        full_name="  Jane Doe  ",
        email="  Jane@Example.com  ",
        organization="  Example Corp  ",
        contact_number="  09171234567  ",
    )

    created = public_repo.add_registration(
        db_session, ev.id, payload, qr_token="generated-qr-token-xyz"
    )

    assert created.id is not None
    assert created.event_id == ev.id
    assert created.full_name == "Jane Doe"
    assert created.email == "jane@example.com"
    assert created.organization == "Example Corp"
    assert created.contact_number == "09171234567"
    assert created.qr_token == "generated-qr-token-xyz"
    assert created.email_status == "pending"

    # Verify flush populated the row inside the active transaction without committing
    db_session.rollback()
    assert public_repo.get_registration_count(db_session, ev.id) == 0
