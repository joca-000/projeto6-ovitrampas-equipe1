# Imagem base Python compatível com as dependências da API.
FROM public.ecr.aws/docker/library/python:3.12-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    libxcb1 libxext6 libxrender1 libsm6 libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    EGGS_MODEL_PATH=/models/ovos_v51/best.pt \
    CLUSTERS_MODEL_PATH=/models/aglomerados_v51/best.pt

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY migrations ./migrations
COPY models /models

RUN useradd --system --uid 10001 --no-create-home appuser
USER 10001

EXPOSE 8000
CMD ["sh", "-c", "opentelemetry-instrument uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]