import pytest
from tests.support.db_guard import (
    TEST_DATABASE_NAME,
    UnsafeTestDatabaseError,
    assert_test_database_url,
)

SAFE_URLS = [
    "mysql+pymysql://u:p@localhost:3306/seminar_registration_test?charset=utf8mb4",
    "mysql+pymysql://user:secret@127.0.0.1:3306/seminar_registration_test",
    "sqlite:///seminar_registration_test",
]

UNSAFE_URLS = [
    "mysql+pymysql://u:p@localhost/seminar_registration",
    "mysql+pymysql://u:p@localhost/seminar_registration_test_old",
    "mysql+pymysql://u:p@localhost/prod_seminar_registration_test",
    "mysql+pymysql://u:p@localhost/",
    "",
    "not a url",
    ":///",
]


@pytest.mark.parametrize("url", SAFE_URLS)
def test_assert_test_database_url_accepts_valid_test_db(url: str) -> None:
    # Should not raise any exception
    assert_test_database_url(url)


@pytest.mark.parametrize("url", UNSAFE_URLS)
def test_assert_test_database_url_rejects_unsafe_db(url: str) -> None:
    with pytest.raises(UnsafeTestDatabaseError):
        assert_test_database_url(url)
