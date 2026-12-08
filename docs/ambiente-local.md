# Ambiente local do Projeto 6 — Ovitra AI

Este guia prepara o projeto para rodar localmente com Docker: frontend, API, banco PostgreSQL, Redis e Adminer.

## Pré-requisitos

- Git instalado.
- Docker Desktop instalado e aberto no Windows ou Mac. No Linux, Docker Engine e Docker Compose.
- Espaço livre em disco e memória suficiente para executar a API e os modelos YOLO.
- Os dois arquivos de pesos YOLO do projeto. Eles não estão incluídos no Git.

Para conferir o Docker, abra o PowerShell ou terminal e execute:

```powershell
docker compose version
```

Deve aparecer a versão do Docker Compose.

## 1. Baixe o projeto

Clone o repositório e entre na pasta:

```powershell
git clone https://github.com/joca-000/projeto6-ovitrampas-equipe1.git
cd projeto6-ovitrampas-equipe1
```

Se for usar outra branch, acrescente `-b NOME-DA-BRANCH` ao comando `git clone`.

## 2. Prepare os modelos de IA

Peça à equipe os dois arquivos `best.pt` usados pelo modelo YOLO e coloque-os nestes caminhos, a partir da pasta principal do projeto:

```text
runs/ovitrampas/ovos_revisado_v51/weights/best.pt
runs/ovitrampas/aglomerados_revisado_v51/weights/best.pt
```

O Compose monta esses arquivos dentro do contêiner da API. Sem eles, a API pode iniciar, mas a leitura de imagens não funcionará. Os arquivos `.pt` não são enviados ao Git; portanto, cada pessoa que for rodar a leitura precisa obtê-los separadamente.

## 3. Ative o frontend no Docker

O `docker-compose.yml` atual não inicia um servidor para a pasta `frontend`. Abra esse arquivo e acrescente o serviço abaixo dentro de `services:`, no mesmo nível de `api`, `db` e `redis`:

```yaml
  frontend:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - "127.0.0.1:5500:80"
    volumes:
      - ./frontend:/usr/share/nginx/html:ro
```

Salve o arquivo. Esse serviço permitirá abrir o site em `http://localhost:5500`.

## 4. Crie e configure o arquivo `.env`

Na pasta principal do projeto, copie o arquivo de exemplo:

```powershell
Copy-Item .env.example .env
```

Abra o `.env` e substitua as senhas de exemplo por senhas locais fortes para:

```text
POSTGRES_PASSWORD=
REDIS_PASSWORD=
JWT_SECRET_KEY=
```

Para gerar uma chave JWT aleatória com o Docker, execute:

```powershell
docker run --rm python:3.12-slim python -c "import secrets; print(secrets.token_hex(32))"
```

Copie o resultado e use-o como valor de `JWT_SECRET_KEY` no `.env`. Não compartilhe nem envie esse arquivo ao GitHub. Use apenas credenciais locais, nunca as credenciais do Render.

## 5. Inicie os serviços

Na pasta principal do projeto, execute:

```powershell
docker compose up -d --build
```

Na primeira vez, o Docker precisará baixar imagens e construir a API, então a inicialização pode demorar.

Confira o estado:

```powershell
docker compose ps
```

Os serviços devem aparecer como em execução. Se algum deles parar, veja os registros com:

```powershell
docker compose logs --tail=100 api
```

## 6. Prepare o banco e crie a conta ADMIN

Aplique a migração de autenticação:

```powershell
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /migrations/001_auth_and_audit.sql'
```

Depois, crie a primeira conta administradora:

```powershell
docker compose exec -it api python -m app.bootstrap_admin
```

Informe o e-mail e a senha quando forem solicitados. A senha não aparece enquanto é digitada. Guarde-a em local seguro.

## 7. Acesse o sistema

- **Site:** http://localhost:5500
- **API:** http://localhost:8000
- **Documentação da API:** http://localhost:8000/docs
- **Adminer:** http://localhost:8080

Para entrar no Adminer:

- Sistema: PostgreSQL
- Servidor: `db`
- Usuário: valor de `POSTGRES_USER` no `.env`
- Senha: valor de `POSTGRES_PASSWORD` no `.env`
- Banco de dados: valor de `POSTGRES_DB` no `.env`

## Comandos do dia a dia

| Comando | O que faz |
|---|---|
| `docker compose up -d` | Inicia os serviços em segundo plano |
| `docker compose ps` | Mostra o estado dos serviços |
| `docker compose logs -f api` | Acompanha os registros da API; Ctrl+C encerra a exibição |
| `docker compose down` | Para os serviços e mantém os dados |
| `docker compose down -v` | Para os serviços e apaga os volumes do banco e do Redis |

**Atenção:** não use `docker compose down -v` se quiser preservar os dados locais.

## Limitações do ambiente de teste

As leituras e imagens desta versão ficam na memória da API e não são armazenadas de forma permanente. Se o contêiner da API reiniciar, as leituras em andamento e seus resultados temporários serão perdidos. O Redis é iniciado pelo Compose, mas as leituras do código atual são processadas pela API.

O banco e o Redis deste guia são locais ao computador. Eles não são o banco nem o Redis do Render.
