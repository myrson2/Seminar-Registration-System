import random
import secrets
import string

BASE62 = string.ascii_letters + string.digits


def generate_slug(rng: random.Random | None = None, length: int = 8) -> str:
    if rng is not None:
        return "".join(rng.choice(BASE62) for _ in range(length))
    return "".join(secrets.choice(BASE62) for _ in range(length))
