import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
import os
import base64
import warnings

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from core.database import get_db
from models.orm import Role, User, UserRole


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000)
    return f"pbkdf2_sha256${salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algorithm, salt, expected = stored_hash.split("$", 2)
        if algorithm != "pbkdf2_sha256":
            return False
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000).hex()
        return hmac.compare_digest(actual, expected)
    except (ValueError, AttributeError):
        return False


def create_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


_INSECURE_DEFAULTS = {
    "",
    "development-only-secret-change-me",
    "replace_with_a_long_random_secret",
}


def get_app_secret() -> str:
    secret = os.getenv("APP_SECRET_KEY", "").strip()
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    if secret in _INSECURE_DEFAULTS:
        if app_env == "production":
            raise RuntimeError(
                "APP_SECRET_KEY must be set to a strong, non-default secret when APP_ENV=production."
            )
        warnings.warn(
            "Using development fallback APP_SECRET_KEY. Set a strong APP_SECRET_KEY before deploying.",
            stacklevel=2,
        )
        return "development-only-secret-change-me"
    return secret


def encrypt_secret(value: str) -> str:
    from cryptography.fernet import Fernet
    key = base64.urlsafe_b64encode(hashlib.sha256(get_app_secret().encode()).digest())
    return Fernet(key).encrypt(value.encode()).decode()


def decrypt_secret(value: str) -> str:
    from cryptography.fernet import Fernet
    key = base64.urlsafe_b64encode(hashlib.sha256(get_app_secret().encode()).digest())
    return Fernet(key).decrypt(value.encode()).decode()


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")

    token = authorization.removeprefix("Bearer ").strip()
    token_hash = hash_token(token)
    user = db.query(User).filter(
        User.session_token_hash == token_hash,
        User.is_active.is_(True),
    ).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    if user.session_expires_at:
        expires_at = user.session_expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Invalid or expired session")
    return user


def require_role(*allowed_roles: str):
    def dependency(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        role_names = {
            role.name
            for role in db.query(Role)
            .join(UserRole, Role.id == UserRole.role_id)
            .filter(UserRole.user_id == user.id)
            .all()
        }
        if not role_names.intersection(allowed_roles):
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user

    return dependency
