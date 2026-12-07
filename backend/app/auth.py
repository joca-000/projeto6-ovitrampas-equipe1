"""Rotas de autenticação e conta atual."""
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from app.security import ChangePasswordInput, LoginInput, User, connection, current_user, log_event, login, password_hash, require_user

router = APIRouter(prefix="/auth", tags=["autenticação"])

@router.post("/login")
def create_session(payload: LoginInput):
    return login(payload)

@router.get("/me")
def me(user: Annotated[User, Depends(current_user)]):
    return user.model_dump(exclude={"token_version"})

@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(payload: ChangePasswordInput, user: Annotated[User, Depends(require_user(allow_password_change=True))]):
    with connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT password_hash FROM app_users WHERE id=%s FOR UPDATE", (user.id,))
        row = cur.fetchone()
        if not row or not password_hash.verify(payload.current_password, row["password_hash"]):
            raise HTTPException(401, "Senha atual inválida.")
        if payload.current_password == payload.new_password:
            raise HTTPException(400, "A nova senha deve ser diferente da atual.")
        cur.execute("UPDATE app_users SET password_hash=%s,must_change_password=FALSE,token_version=token_version+1,updated_at=now() WHERE id=%s",
                    (password_hash.hash(payload.new_password), user.id))
        cur.execute("INSERT INTO audit_events(actor_user_id,action,target_user_id) VALUES (%s,'password_changed',%s)", (user.id,user.id))
    return None
