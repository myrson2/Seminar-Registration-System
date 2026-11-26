from pathlib import Path
from alembic.config import Config
from alembic.script import ScriptDirectory


def test_alembic_sqlalchemy_url_is_blank() -> None:
    alembic_ini_path = Path(__file__).resolve().parents[1] / "alembic.ini"
    assert alembic_ini_path.exists(), "alembic.ini must exist"
    config = Config(str(alembic_ini_path))
    url = config.get_main_option("sqlalchemy.url")
    assert url == "" or url is None, "sqlalchemy.url in alembic.ini must be blank"


def test_alembic_revisions() -> None:
    alembic_ini_path = Path(__file__).resolve().parents[1] / "alembic.ini"
    config = Config(str(alembic_ini_path))
    script = ScriptDirectory.from_config(config)
    heads = script.get_heads()
    assert heads == ["001"], f"Expected ['001'] in alembic heads, found: {heads}"
