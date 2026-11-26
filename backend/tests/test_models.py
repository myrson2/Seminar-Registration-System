import pytest
from sqlalchemy import CheckConstraint, DateTime, Integer, String, Text, UniqueConstraint, inspect
from app.db.base import Base

# Import models from app.models
from app.models import Organizer, Event, Registration


class TestOrganizerModelDefinition:
    def test_table_name(self):
        assert Organizer.__tablename__ == "organizers"

    def test_subclass_of_base(self):
        assert issubclass(Organizer, Base)

    def test_columns_exist(self):
        columns = Organizer.__table__.columns
        expected_columns = {
            "id",
            "firebase_uid",
            "email",
            "created_at",
            "updated_at",
        }
        assert set(columns.keys()) == expected_columns

    def test_column_types(self):
        table = Organizer.__table__
        assert isinstance(table.c.id.type, Integer)
        assert isinstance(table.c.firebase_uid.type, String)
        assert table.c.firebase_uid.type.length == 128
        assert isinstance(table.c.email.type, String)
        assert table.c.email.type.length == 255
        assert isinstance(table.c.created_at.type, DateTime)
        assert table.c.created_at.type.timezone is False
        assert isinstance(table.c.updated_at.type, DateTime)
        assert table.c.updated_at.type.timezone is False

    def test_nullability(self):
        table = Organizer.__table__
        assert table.c.id.nullable is False
        assert table.c.firebase_uid.nullable is False
        assert table.c.email.nullable is False
        assert table.c.created_at.nullable is False
        assert table.c.updated_at.nullable is False

    def test_primary_key(self):
        table = Organizer.__table__
        assert table.c.id.primary_key is True

    def test_unique_indexes(self):
        table = Organizer.__table__
        assert table.c.firebase_uid.unique is True
        assert table.c.email.unique is True


class TestEventModelDefinition:
    def test_table_name(self):
        assert Event.__tablename__ == "events"

    def test_subclass_of_base(self):
        assert issubclass(Event, Base)

    def test_columns_exist(self):
        columns = Event.__table__.columns
        expected_columns = {
            "id",
            "organizer_id",
            "slug",
            "title",
            "description",
            "location",
            "starts_at",
            "ends_at",
            "capacity",
            "status",
            "created_at",
            "updated_at",
        }
        assert set(columns.keys()) == expected_columns

    def test_column_types(self):
        table = Event.__table__
        assert isinstance(table.c.id.type, Integer)
        assert isinstance(table.c.organizer_id.type, Integer)
        assert isinstance(table.c.slug.type, String)
        assert table.c.slug.type.length == 16
        assert isinstance(table.c.title.type, String)
        assert table.c.title.type.length == 255
        assert isinstance(table.c.description.type, Text)
        assert isinstance(table.c.location.type, String)
        assert table.c.location.type.length == 255
        assert isinstance(table.c.starts_at.type, DateTime)
        assert table.c.starts_at.type.timezone is False
        assert isinstance(table.c.ends_at.type, DateTime)
        assert table.c.ends_at.type.timezone is False
        assert isinstance(table.c.capacity.type, Integer)
        assert isinstance(table.c.status.type, String)
        assert table.c.status.type.length == 16
        assert isinstance(table.c.created_at.type, DateTime)
        assert table.c.created_at.type.timezone is False
        assert isinstance(table.c.updated_at.type, DateTime)
        assert table.c.updated_at.type.timezone is False

    def test_nullability(self):
        table = Event.__table__
        assert table.c.id.nullable is False
        assert table.c.organizer_id.nullable is False
        assert table.c.slug.nullable is False
        assert table.c.title.nullable is False
        assert table.c.description.nullable is True
        assert table.c.location.nullable is False
        assert table.c.starts_at.nullable is False
        assert table.c.ends_at.nullable is False
        assert table.c.capacity.nullable is False
        assert table.c.status.nullable is False
        assert table.c.created_at.nullable is False
        assert table.c.updated_at.nullable is False

    def test_primary_key(self):
        table = Event.__table__
        assert table.c.id.primary_key is True

    def test_unique_indexes(self):
        table = Event.__table__
        assert table.c.slug.unique is True


class TestRegistrationModelDefinition:
    def test_table_name(self):
        assert Registration.__tablename__ == "registrations"

    def test_subclass_of_base(self):
        assert issubclass(Registration, Base)

    def test_columns_exist(self):
        columns = Registration.__table__.columns
        expected_columns = {
            "id",
            "event_id",
            "full_name",
            "email",
            "organization",
            "contact_number",
            "qr_token",
            "email_status",
            "registered_at",
            "checked_in_at",
            "created_at",
            "updated_at",
        }
        assert set(columns.keys()) == expected_columns

    def test_column_types(self):
        table = Registration.__table__
        assert isinstance(table.c.id.type, Integer)
        assert isinstance(table.c.event_id.type, Integer)
        assert isinstance(table.c.full_name.type, String)
        assert table.c.full_name.type.length == 255
        assert isinstance(table.c.email.type, String)
        assert table.c.email.type.length == 255
        assert isinstance(table.c.organization.type, String)
        assert table.c.organization.type.length == 255
        assert isinstance(table.c.contact_number.type, String)
        assert table.c.contact_number.type.length == 64
        assert isinstance(table.c.qr_token.type, String)
        assert table.c.qr_token.type.length == 64
        assert isinstance(table.c.email_status.type, String)
        assert table.c.email_status.type.length == 16
        assert isinstance(table.c.registered_at.type, DateTime)
        assert table.c.registered_at.type.timezone is False
        assert isinstance(table.c.checked_in_at.type, DateTime)
        assert table.c.checked_in_at.type.timezone is False
        assert isinstance(table.c.created_at.type, DateTime)
        assert table.c.created_at.type.timezone is False
        assert isinstance(table.c.updated_at.type, DateTime)
        assert table.c.updated_at.type.timezone is False

    def test_nullability(self):
        table = Registration.__table__
        assert table.c.id.nullable is False
        assert table.c.event_id.nullable is False
        assert table.c.full_name.nullable is False
        assert table.c.email.nullable is False
        assert table.c.organization.nullable is True
        assert table.c.contact_number.nullable is False
        assert table.c.qr_token.nullable is False
        assert table.c.email_status.nullable is False
        assert table.c.registered_at.nullable is False
        assert table.c.checked_in_at.nullable is True
        assert table.c.created_at.nullable is False
        assert table.c.updated_at.nullable is False

    def test_primary_key(self):
        table = Registration.__table__
        assert table.c.id.primary_key is True

    def test_unique_indexes(self):
        table = Registration.__table__
        assert table.c.qr_token.unique is True


class TestConstraintsAndForeignKeys:
    def test_event_capacity_check_constraint(self):
        constraints = [c for c in Event.__table__.constraints if isinstance(c, CheckConstraint)]
        constraint_names = {c.name: str(c.sqltext) for c in constraints}
        assert "ck_events_capacity_positive" in constraint_names
        assert "capacity > 0" in constraint_names["ck_events_capacity_positive"]

    def test_event_status_check_constraint(self):
        constraints = [c for c in Event.__table__.constraints if isinstance(c, CheckConstraint)]
        constraint_names = {c.name: str(c.sqltext) for c in constraints}
        assert "ck_events_status_valid" in constraint_names
        assert "open" in constraint_names["ck_events_status_valid"]
        assert "closed" in constraint_names["ck_events_status_valid"]

    def test_registration_email_status_check_constraint(self):
        constraints = [c for c in Registration.__table__.constraints if isinstance(c, CheckConstraint)]
        constraint_names = {c.name: str(c.sqltext) for c in constraints}
        assert "ck_registrations_email_status_valid" in constraint_names
        sql = constraint_names["ck_registrations_email_status_valid"]
        for status in ["pending", "sent", "failed", "skipped"]:
            assert status in sql

    def test_registration_event_email_unique_constraint(self):
        unique_constraints = [c for c in Registration.__table__.constraints if isinstance(c, UniqueConstraint)]
        uq = next((c for c in unique_constraints if c.name == "uq_registrations_event_email"), None)
        assert uq is not None, "UniqueConstraint uq_registrations_event_email not found on registrations"
        col_names = [col.name for col in uq.columns]
        assert col_names == ["event_id", "email"]

    def test_event_organizer_foreign_key_ondelete_restrict(self):
        table = Event.__table__
        fks = list(table.c.organizer_id.foreign_keys)
        assert len(fks) == 1
        fk = fks[0]
        assert fk.target_fullname == "organizers.id"
        assert fk.ondelete.upper() == "RESTRICT"

    def test_registration_event_foreign_key_ondelete_cascade(self):
        table = Registration.__table__
        fks = list(table.c.event_id.foreign_keys)
        assert len(fks) == 1
        fk = fks[0]
        assert fk.target_fullname == "events.id"
        assert fk.ondelete.upper() == "CASCADE"


class TestRelationships:
    def test_organizer_events_relationship(self):
        mapper = inspect(Organizer)
        assert "events" in mapper.relationships
        rel = mapper.relationships["events"]
        assert rel.mapper.class_ is Event
        assert rel.back_populates == "organizer"
        assert rel.cascade.delete is True
        assert rel.cascade.delete_orphan is True

    def test_event_organizer_relationship(self):
        mapper = inspect(Event)
        assert "organizer" in mapper.relationships
        rel = mapper.relationships["organizer"]
        assert rel.mapper.class_ is Organizer
        assert rel.back_populates == "events"

    def test_event_registrations_relationship(self):
        mapper = inspect(Event)
        assert "registrations" in mapper.relationships
        rel = mapper.relationships["registrations"]
        assert rel.mapper.class_ is Registration
        assert rel.back_populates == "event"
        assert rel.cascade.delete is True
        assert rel.cascade.delete_orphan is True

    def test_registration_event_relationship(self):
        mapper = inspect(Registration)
        assert "event" in mapper.relationships
        rel = mapper.relationships["event"]
        assert rel.mapper.class_ is Event
        assert rel.back_populates == "registrations"

