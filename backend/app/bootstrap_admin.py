"""Cria a primeira conta ADMIN sem senha padrão (execute dentro do contêiner da API)."""
from getpass import getpass
import re
from app.security import connection, password_hash

def main():
    email = input("E-mail do primeiro administrador: ").strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise SystemExit("E-mail inválido.")
    password = getpass("Senha inicial (mínimo 12 caracteres): ")
    if len(password) < 12:
        raise SystemExit("A senha precisa ter pelo menos 12 caracteres.")
    with connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT 1 FROM app_users WHERE role='ADMIN' LIMIT 1")
        if cur.fetchone():
            raise SystemExit("Já existe uma conta ADMIN.")
        cur.execute("INSERT INTO app_users(email,role,password_hash,must_change_password) VALUES (%s,'ADMIN',%s,TRUE) RETURNING id", (email,password_hash.hash(password)))
        admin_id = cur.fetchone()["id"]
        cur.execute("INSERT INTO audit_events(actor_user_id,action,target_user_id) VALUES (%s,'first_admin_bootstrapped',%s)", (admin_id,admin_id))
    print("Conta inicial criada; será necessário trocar a senha ao entrar.")

if __name__ == "__main__":
    main()
