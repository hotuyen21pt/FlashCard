import time
import uuid
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import text

from app import auth
from app.config import get_settings
from app.db import get_engine
from app.main import app

KEY = ec.generate_private_key(ec.SECP256R1())


def token(user_id, key=KEY, **claims):
    payload = {
        "sub": str(user_id),
        "aud": "authenticated",
        "iss": get_settings().issuer,
        "exp": int(time.time()) + 60,
    } | claims
    return jwt.encode(payload, key, algorithm="ES256")


@pytest.fixture(autouse=True)
def signing_key(monkeypatch):
    signing = SimpleNamespace(key=KEY.public_key())
    fake = SimpleNamespace(get_signing_key_from_jwt=lambda _: signing)
    monkeypatch.setattr(auth, "get_jwks_client", lambda: fake)


@pytest.fixture
def sign_in():
    """Makes clients of new users. What they saved is deleted afterwards."""
    ids = []

    def new_user():
        user_id = uuid.uuid4()
        ids.append(user_id)
        client = TestClient(app, headers={"Authorization": f"Bearer {token(user_id)}"})
        client.user_id = user_id
        return client

    yield new_user
    with get_engine().begin() as conn:
        for table in ("decks", "progress", "push_devices"):
            query = text(f"delete from {table} where user_id = any(:ids)")
            conn.execute(query, {"ids": ids})


@pytest.fixture
def client(sign_in):
    return sign_in()
