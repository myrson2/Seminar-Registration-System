import random
import re
import pytest

from app.core.slug import BASE62, generate_slug


def test_slug_length_and_alphabet() -> None:
    slug = generate_slug()
    assert len(slug) == 8
    assert re.fullmatch(r"^[A-Za-z0-9]{8}$", slug)


def test_slug_deterministic_with_seeded_rng() -> None:
    rng1 = random.Random(12345)
    rng2 = random.Random(12345)
    assert generate_slug(rng1) == generate_slug(rng2)


def test_slug_custom_length() -> None:
    rng = random.Random(42)
    slug = generate_slug(rng, length=12)
    assert len(slug) == 12
    assert all(c in BASE62 for c in slug)
