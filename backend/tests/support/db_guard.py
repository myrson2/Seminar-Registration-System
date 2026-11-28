from sqlalchemy.engine import make_url

TEST_DATABASE_NAME = "seminar_registration_test"


class UnsafeTestDatabaseError(RuntimeError):
    pass


def assert_test_database_url(url: str) -> None:
    try:
        parsed = make_url(url)
        name = parsed.database
    except Exception as exc:
        raise UnsafeTestDatabaseError("unparseable test DB URL") from exc
    if name != TEST_DATABASE_NAME:
        raise UnsafeTestDatabaseError(f"refusing to use database {name!r}")
