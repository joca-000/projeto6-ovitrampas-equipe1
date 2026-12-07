"""Rotas de gestão de contas e consulta da auditoria."""
from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from psycopg import IntegrityError
from app.security import CreateUserInput, UpdateUserInput, User, connection, log_event, password_hash, require_user

router = APIRouter(prefix="/admin", tags=["administração"])
Admin = Annotated[User, Depends(require_user("ADMIN"))]

@router.get("/users")
def list_users(_: Admin):
    with connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT id,email,role,is_active,must_change_password,created_at FROM app_users ORDER BY email")
        return cur.fetchall()

@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(payload: CreateUserInput, admin: Admin):
    try:
        with connection() as conn, conn.cursor() as cur:
            cur.execute("INSERT INTO app_users(email,role,password_hash,is_active,must_change_password,created_by) VALUES (%s,%s,%s,TRUE,TRUE,%s) RETURNING id,email,role,is_active,must_change_password,created_at",
                        (payload.email, payload.role, password_hash.hash(payload.password), admin.id))
            row = cur.fetchone()
            cur.execute("INSERT INTO audit_events(actor_user_id,action,target_user_id) VALUES (%s,'user_created',%s)", (admin.id,row["id"]))
            return row
    except IntegrityError:
        raise HTTPException(409, "Já existe uma conta para esse e-mail.") from None

@router.patch("/users/{user_id}")
def update_user(user_id: UUID, payload: UpdateUserInput, admin: Admin):
    updates = payload.model_dump(exclude_unset=True)
    if not updates or any(value is None for value in updates.values()):
        raise HTTPException(400, "Informe um perfil ou estado válido.")
    with connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(1908202601,1)")
        cur.execute("SELECT id,email,role,is_active,must_change_password,created_at FROM app_users WHERE id=%s FOR UPDATE", (user_id,))
        user = cur.fetchone()
        if not user:
            raise HTTPException(404, "Conta não encontrada.")
        next_role = updates.get("role", user["role"])
        next_active = updates.get("is_active", user["is_active"])
        if user_id == admin.id and (next_role != "ADMIN" or not next_active):
            raise HTTPException(400, "Não é permitido desativar ou rebaixar a própria conta ADMIN.")
        if user["role"] == "ADMIN" and user["is_active"] and (next_role != "ADMIN" or not next_active):
            cur.execute("SELECT count(*) AS total FROM app_users WHERE role='ADMIN' AND is_active=TRUE AND id<>%s", (user_id,))
            if cur.fetchone()["total"] == 0:
                raise HTTPException(400, "Não é permitido remover o último ADMIN ativo.")
        cur.execute("UPDATE app_users SET role=%s,is_active=%s,token_version=token_version+1,updated_at=now() WHERE id=%s RETURNING id,email,role,is_active,must_change_password,created_at",
                    (next_role,next_active,user_id))
        row = cur.fetchone()
        cur.execute("INSERT INTO audit_events(actor_user_id,action,target_user_id) VALUES (%s,'user_permissions_updated',%s)", (admin.id,user_id))
        return row

@router.get("/audit")
def list_audit(_: Admin, limit: int = 100):
    limit = max(1, min(limit, 500))
    with connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT e.id,e.action,e.occurred_at,a.email AS actor_email,t.email AS target_email FROM audit_events e LEFT JOIN app_users a ON a.id=e.actor_user_id LEFT JOIN app_users t ON t.id=e.target_user_id ORDER BY e.occurred_at DESC LIMIT %s", (limit,))
        return cur.fetchall()
