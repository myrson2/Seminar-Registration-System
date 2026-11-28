from pathlib import Path
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
import pytest


def test_alembic_heads_contains_001() -> None:
    alembic_ini_path = Path(__file__).resolve().parents[1] / "alembic.ini"
    config = Config(str(alembic_ini_path))
    script = ScriptDirectory.from_config(config)
    heads = script.get_heads()
    assert heads == ["001"], f"Expected ['001'] in alembic heads, found: {heads}"


def test_migration_001_script_metadata() -> None:
    alembic_ini_path = Path(__file__).resolve().parents[1] / "alembic.ini"
    config = Config(str(alembic_ini_path))
    script = ScriptDirectory.from_config(config)
    rev = script.get_revision("001")
    assert rev is not None, "Revision 001 must exist"
    assert rev.revision == "001"
    assert rev.down_revision is None

    # Verify migration module is loadable and has upgrade and downgrade
    module = rev.module
    assert hasattr(module, "upgrade"), "Migration 001 must define upgrade()"
    assert callable(module.upgrade)
    assert hasattr(module, "downgrade"), "Migration 001 must define downgrade()"
    assert callable(module.downgrade)


def test_migration_001_sql_upgrade_downgrade(capsys: pytest.CaptureFixture[str]) -> None:
    alembic_ini_path = Path(__file__).resolve().parents[1] / "alembic.ini"
    config = Config(str(alembic_ini_path))
    config.attributes["configure_logger"] = False

    # Test offline upgrade SQL generation
    command.upgrade(config, "head", sql=True)
    captured = capsys.readouterr()
    assert "CREATE TABLE organizers" in captured.out
    assert "CREATE TABLE events" in captured.out
    assert "CREATE TABLE registrations" in captured.out
    assert "ck_events_capacity_positive" in captured.out
    assert "uq_registrations_event_email" in captured.out

    # Test offline downgrade SQL generation
    command.downgrade(config, "001:base", sql=True)
    captured_down = capsys.readouterr()
    assert "DROP TABLE registrations" in captured_down.out
    assert "DROP TABLE events" in captured_down.out
    assert "DROP TABLE organizers" in captured_down.out
