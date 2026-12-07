# Infra local do Projeto 6 (Ovitrampas / GEVACZ)

Sobe o banco PostgreSQL e uma tela web (Adminer) para ver as tabelas, com um comando.

## Pré-requisitos
- Docker Desktop instalado e **aberto** (Windows/Mac) ou Docker Engine + plugin compose (Linux).
- Teste: `docker compose version` deve mostrar uma versão.

## Como rodar (primeira vez)
1. Copie o arquivo de variáveis e configure os segredos:
   - Linux/Mac: `cp .env.example .env`
   - Windows (PowerShell): `Copy-Item .env.example .env`
   - Abra o `.env`, troque `POSTGRES_PASSWORD` e `REDIS_PASSWORD` por senhas fortes.
   - Gere uma chave JWT com `openssl rand -hex 32` e cole o resultado em `JWT_SECRET_KEY`.
   - Não envie nem coloque a chave JWT ou senhas no Git; `.env` é ignorado.
2. Suba tudo: `docker compose up -d`
3. Aplique a migração de autenticação sem apagar os dados existentes:
   - `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /migrations/001_auth_and_audit.sql'`
4. Crie a primeira conta ADMIN; a senha é digitada sem aparecer na tela:
   - `docker compose exec -it api python -m app.bootstrap_admin`
5. Veja se os serviços estão saudáveis: `docker compose ps`.
6. A API local está em http://localhost:8000 e sua documentação de desenvolvimento em http://localhost:8000/docs.
7. Para acessar o Adminer local, abra http://localhost:8080 e entre com:
   - Sistema: PostgreSQL | Servidor: `db` | Usuário/Senha/Base: os valores do seu `.env`.
   - Deve existir a tabela `teste_compose` (criada pelo script em `db/init/`).

As novas contas criadas pela API recebem uma senha temporária definida pelo ADMIN e precisam trocá-la no primeiro acesso. Até existir envio de convite por e-mail, entregue a senha temporária por um canal separado e seguro.

## Comandos do dia a dia
| Comando | O que faz |
|---|---|
| `docker compose up -d` | liga tudo em segundo plano |
| `docker compose logs -f db` | acompanha o log do banco (Ctrl+C sai) |
| `docker compose down` | desliga (dados do banco continuam) |
| `docker compose down -v` | desliga e **apaga os dados** |

## Atenção
- `.env` nunca vai para o Git (já está no `.gitignore`).
- Scripts em `db/init/` só rodam quando o banco é criado do zero. Se mudar um script e quiser reaplicar: `docker compose down -v` e `docker compose up -d`.
- Migrações em `db/migrations/` são aplicadas manualmente e não exigem apagar o volume do banco.
- A documentação interativa da API é habilitada apenas no ambiente local de desenvolvimento. Em implantação, mantenha `APP_ENV` diferente de `development`.
- Armazenamento das fotos das palhetas: ainda NÃO incluído (decisão pendente do grupo).
