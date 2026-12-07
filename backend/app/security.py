"""Autenticação JWT e autorização por perfil para a API."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta
import os
import re
from typing import Annotated, Literal
from uuid import UUID

import jwt
import psycopg
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt.exceptions import InvalidTokenError
from psycopg.rows import dict_row
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, Field, field_validator


Role = Literal["LABORATORIO", "GESTAO", "ADMIN"]
password_hash = PasswordHash.recommended()
dummy_hash = password_hash.hash("timing-only-password-not-used")
bearer = HTTPBearer(auto_error=False)


class User(BaseModel):
    id: UUID
    email: str
    role: Role
    is_active: bool
    must_change_password: bool
    token_version: int


class UserPublic(BaseModel):
    id: UUID
    email: str
    role: Role
    is_active: bool
    must_change_password: bool
    created_at: datetime


class LoginInput(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
            raise ValueError("Informe um e-mail válido.")
        return value


class CreateUserInput(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=12, max_length=128)
    role: Role

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return LoginInput.normalize_email(value)


class UpdateUserInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Role | None = None
    is_active: bool | None = None


class ChangePasswordInput(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


def connection():
    return psycopg.connect(
        host=os.environ["POSTGRES_HOST"], port=os.environ.get("POSTGRES_PORT", "5432"),
        user=os.environ["POSTGRES_USER"], password=os.environ["POSTGRES_PASSWORD"],
        dbname=os.environ["POSTGRES_DB"], sslmode=os.environ.get("POSTGRES_SSLMODE", "prefer"),
        connect_timeout=3, row_factory=dict_row,
    )


def _jwt_key() -> str:
    key = os.environ.get("JWT_SECRET_KEY", "")
    if len(key) < 64 or not re.fullmatch(r"[0-9a-fA-F]+", key):
        raise HTTPException(503, "Autenticação temporariamente indisponível.")
    return key


def log_event(actor: UUID | None, action: str, target: UUID | None = None):
    with connection() as conn, conn.cursor() as cur:
        cur.execute("INSERT INTO audit_events(actor_user_id, action, target_user_id) VALUES (%s,%s,%s)", (actor, action, target))


def login(data: LoginInput):
    with connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT id,email,role,password_hash,is_active,must_change_password,token_version FROM app_users WHERE email=%s", (data.email,))
        row = cur.fetchone()
    valid = password_hash.verify(data.password, row["password_hash"] if row else dummy_hash)
    if not row or not row["is_active"] or not valid:
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos.", headers={"WWW-Authenticate": "Bearer"})
    expiry = max(5, min(int(os.environ.get("JWT_ACCESS_TOKEN_MINUTES", "20")), 60)) * 60
    now = datetime.now(UTC)
    token = jwt.encode({"sub": str(row["id"]), "ver": row["token_version"], "iat": now,
                        "exp": now + timedelta(seconds=expiry), "iss": "ovitrampas-api", "aud": "ovitrampas-client"},
                       _jwt_key(), algorithm="HS256")
    log_event(row["id"], "login_succeeded", row["id"])
    return {"access_token": token, "token_type": "bearer", "expires_in": expiry,
            "must_change_password": row["must_change_password"]}


def current_user(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> User:
    unauthorized = HTTPException(401, "Credenciais inválidas ou expiradas.", headers={"WWW-Authenticate": "Bearer"})
    if credentials is None:
        raise unauthorized
    try:
        claims = jwt.decode(credentials.credentials, _jwt_key(), algorithms=["HS256"], issuer="ovitrampas-api", audience="ovitrampas-client")
        user_id, version = UUID(claims["sub"]), int(claims["ver"])
    except (InvalidTokenError, KeyError, ValueError):
        raise unauthorized from None
    with connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT id,email,role,is_active,must_change_password,token_version FROM app_users WHERE id=%s", (user_id,))
        row = cur.fetchone()
    if not row or not row["is_active"] or row["token_version"] != version:
        raise unauthorized
    return User(**row)


def require_user(*roles: Role, allow_password_change: bool = False):
    def dependency(user: Annotated[User, Depends(current_user)]) -> User:
        if user.must_change_password and not allow_password_change:
            raise HTTPException(403, "Altere sua senha antes de continuar.")
        if roles and user.role not in roles:
            raise HTTPException(403, "Você não tem permissão para esta ação.")
        return user
    return dependency
