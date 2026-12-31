import uuid
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import get_settings

bearer = HTTPBearer(auto_error=False)


@lru_cache
def get_jwks_client() -> jwt.PyJWKClient:
    # ASVS 9.1.3: keys come only from the configured Supabase project.
    return jwt.PyJWKClient(get_settings().jwks_url, timeout=10)


def get_user_id(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> uuid.UUID:
    unauthorized = HTTPException(401, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.")
    if credentials is None:
        raise unauthorized
    try:
        key = get_jwks_client().get_signing_key_from_jwt(credentials.credentials)
        # ASVS 9.1.1, 9.1.2, 9.2.1, 9.2.3: signature, algorithm allowlist,
        # expiry and audience.
        claims = jwt.decode(
            credentials.credentials,
            key.key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            issuer=get_settings().issuer,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
        return uuid.UUID(claims["sub"])
    except jwt.PyJWKClientConnectionError as exc:
        raise HTTPException(503, "Không kết nối được dịch vụ đăng nhập.") from exc
    except (jwt.PyJWTError, ValueError) as exc:
        raise unauthorized from exc


UserId = Annotated[uuid.UUID, Depends(get_user_id)]
