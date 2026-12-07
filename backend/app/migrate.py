"""Aplica migrações SQL idempotentes antes do deploy no Render."""
from pathlib import Path

from app.security import connection


def main() -> None:
    migration_dir = Path(__file__).resolve().parent.parent / "migrations"
    migrations = sorted(migration_dir.glob("*.sql"))
    if not migrations:
        raise SystemExit("Nenhuma migração SQL encontrada.")
    with connection() as conn:
        for migration in migrations:
            conn.execute(migration.read_text(encoding="utf-8"))
            print(f"Migração aplicada: {migration.name}")


if __name__ == "__main__":
    main()
