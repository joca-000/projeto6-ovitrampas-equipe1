# Publicar o Ovitra no Render

Esta branch prepara o código para um deploy de demonstração no Render. O Render recebe quatro recursos separados: frontend estático, API Docker, PostgreSQL e Key Value compatível com Redis. O `docker-compose.yml` continua sendo usado localmente.

## Ajustes feitos no código

- A API escuta `PORT` (o Render usa 10000; localmente, sem a variável, mantém 8000 para continuar compatível com o Compose).
- Os dois pesos YOLO estão em `backend/models/` e são copiados para a imagem. Não são necessárias fotos de treinamento ou notebooks.
- O endereço da API do frontend é configurado pelo ambiente de build `API_BASE_URL`.
- A migração idempotente `python -m app.migrate` pode ser configurada como pre-deploy command.

## Deploy pelo painel

Crie os recursos na mesma região, na ordem abaixo:

1. **PostgreSQL**: crie uma instância e use sua conexão interna na API.
2. **Key Value**: crie uma instância Redis-compatible e use host/porta internos na API.
3. **API (Web Service)**: escolha o repositório e a branch `deploy-render`; Runtime Docker; Root Directory `backend`; Dockerfile `Dockerfile`; Docker context `.`; Health Check Path `/health`; Pre-Deploy Command `python -m app.migrate` (disponível em plano pago). Em plano gratuito, aplique o SQL da migração uma vez usando `psql` e a conexão externa do banco; não exponha a senha nos comandos compartilhados.
4. **Frontend (Static Site)**: mesmo repositório/branch; Root Directory `frontend`; Build Command abaixo; Publish Directory `.`.

Build command do Static Site (com `API_BASE_URL` definido no ambiente do site):

```sh
printf 'window.OVITRA_API_BASE = "%s";\n' "$API_BASE_URL" > api-config.js
```

## Variáveis da API

Configure como Environment Variables do Web Service:

- `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`: valores da conexão interna do PostgreSQL.
- `POSTGRES_SSLMODE=prefer`
- `REDIS_HOST`, `REDIS_PORT`: host e porta internos do Key Value.
- `REDIS_TLS=false`; deixe `REDIS_USERNAME` e `REDIS_PASSWORD` vazios se a URL interna não exigir autenticação.
- `JWT_SECRET_KEY`: gere 32 bytes hexadecimais (64 caracteres) localmente com `python -c "import secrets; print(secrets.token_hex(32))"`. Salve apenas no painel do Render.
- `JWT_ACCESS_TOKEN_MINUTES=20`
- `CORS_ALLOWED_ORIGINS`: URL HTTPS completa do Static Site, sem barra final.
- `EGGS_MODEL_PATH=/models/ovos_v51/best.pt`
- `CLUSTERS_MODEL_PATH=/models/aglomerados_v51/best.pt`
- `OTEL_TRACES_EXPORTER=none`, `OTEL_METRICS_EXPORTER=none`, `OTEL_LOGS_EXPORTER=none`

## Primeiro administrador

Depois que o PostgreSQL e a API estiverem prontos, abra o Shell do serviço API (plano pago) e execute:

```sh
python -m app.bootstrap_admin
```

Crie a senha pelo prompt, com no mínimo 12 caracteres. Não coloque senhas no Git.

## Verificação

- `https://<api>.onrender.com/health` deve retornar `{"status":"ok"}`.
- `https://<api>.onrender.com/docs` deve abrir a documentação da API.
- No frontend, teste login, criação de usuário administrativo e envio de uma imagem.

## Limitações atuais da leitura

O endpoint de leitura mantém a fila e o resultado em memória do processo da API. Reinícios podem perder trabalhos e imagens resultantes. Redis está configurado como serviço, mas o código atual ainda não usa Redis como fila. Para operação contínua com clientes, será preciso migrar os trabalhos para um worker/fila persistente e salvar as imagens/resultados em armazenamento durável.

Os recursos gratuitos do Render dormem quando ociosos e o PostgreSQL gratuito expira após 30 dias. O processamento YOLO com dois modelos também pode exceder os recursos de instâncias gratuitas; use-os apenas para um teste inicial.
