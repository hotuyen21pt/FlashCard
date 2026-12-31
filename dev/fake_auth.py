"""Stand-in for Supabase Auth on a developer's machine. Never deploy this.

It accepts any email with a password of 8 characters or more, so the app can be
tried without a Supabase project. The API still verifies real signed tokens.
"""

import json
import time
import uuid

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

ISSUER = "http://localhost:8011/auth/v1"
KEY = ec.generate_private_key(ec.SECP256R1())
KID = uuid.uuid4().hex

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def user_for(email: str) -> dict:
    return {
        "id": str(uuid.uuid5(uuid.NAMESPACE_URL, email)),
        "aud": "authenticated",
        "role": "authenticated",
        "email": email,
        "app_metadata": {},
        "user_metadata": {},
        "created_at": "2026-01-01T00:00:00Z",
    }


def session_for(email: str) -> dict:
    user = user_for(email)
    now = int(time.time())
    claims = {
        "iss": ISSUER,
        "sub": user["id"],
        "aud": "authenticated",
        "role": "authenticated",
        "email": email,
        "iat": now,
        "exp": now + 3600,
    }
    return {
        "access_token": jwt.encode(claims, KEY, algorithm="ES256", headers={"kid": KID}),
        "token_type": "bearer",
        "expires_in": 3600,
        "expires_at": now + 3600,
        "refresh_token": email,
        "user": user,
    }


@app.get("/auth/v1/settings")
def settings() -> dict:
    return {"external": {"email": True, "google": False}, "disable_signup": False}


async def sign_in(request: Request) -> dict:
    body = await request.json()
    if "refresh_token" in body:
        return session_for(body["refresh_token"])
    if len(body.get("password", "")) < 8:
        raise HTTPException(400, "Invalid login credentials")
    return session_for(body["email"].strip().lower())


app.post("/auth/v1/signup")(sign_in)
app.post("/auth/v1/token")(sign_in)


@app.get("/auth/v1/user")
def user(authorization: str = Header()) -> dict:
    token = authorization.removeprefix("Bearer ")
    claims = jwt.decode(
        token, KEY.public_key(), algorithms=["ES256"], audience="authenticated"
    )
    return user_for(claims["email"])


@app.post("/auth/v1/logout", status_code=204)
def logout() -> None:
    return None


@app.get("/auth/v1/.well-known/jwks.json")
def jwks() -> dict:
    key = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(KEY.public_key()))
    return {"keys": [key | {"kid": KID, "alg": "ES256", "use": "sig"}]}
