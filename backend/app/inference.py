"""Inferência de teste com os dois pesos YOLO v51 treinados para Ovitra."""
from functools import lru_cache
from pathlib import Path
import os
import threading
import uuid

import cv2
import numpy as np
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from app.security import User, require_user

router = APIRouter(prefix="/analysis", tags=["leitura de ovos"])
MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}
_JOBS: dict[str, dict] = {}
_INFERENCE_LOCK = threading.Lock()

@lru_cache(maxsize=2)
def _model(path: str):
    from ultralytics import YOLO
    return YOLO(path)

def _weights(env: str) -> str:
    path = os.environ.get(env, "")
    if not path or not Path(path).is_file():
        raise HTTPException(503, "Modelo de leitura indisponível. Configure os pesos YOLO v51.")
    return path

def _run_inference(raw: bytes) -> dict:
    decoded = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    if decoded is None:
        raise HTTPException(400, "Não foi possível ler a imagem enviada.")
    try:
        eggs_model = _model(_weights("EGGS_MODEL_PATH"))
        clusters_model = _model(_weights("CLUSTERS_MODEL_PATH"))
        eggs = eggs_model.predict(decoded, imgsz=1280, conf=0.20, verbose=False)[0]
        clusters = clusters_model.predict(decoded, imgsz=1280, conf=0.20, verbose=False)[0]
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(503, "Falha ao executar os modelos de leitura.") from None
    detections = []
    for kind, result, color in (("ovo_individual", eggs, (60, 170, 80)), ("aglomerado", clusters, (0, 190, 230))):
        if result.boxes is None:
            continue
        for box in result.boxes:
            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
            confidence = float(box.conf[0])
            detections.append({"tipo": kind, "confianca": round(confidence, 4), "caixa": [x1, y1, x2, y2]})
            cv2.rectangle(decoded, (x1, y1), (x2, y2), color, 2)
    individual_count = sum(d["tipo"] == "ovo_individual" for d in detections)
    cluster_count = sum(d["tipo"] == "aglomerado" for d in detections)
    ok, encoded = cv2.imencode(".jpg", decoded, [cv2.IMWRITE_JPEG_QUALITY, 88])
    if not ok:
        raise HTTPException(500, "Não foi possível gerar a prévia marcada.")
    import base64
    return {"modo": "teste_modelo_v51", "ovos_individuais": individual_count,
            "aglomerados": cluster_count, "contagem_final": None,
            "requer_revisao_humana": True, "deteccoes": detections,
            "imagem_anotada": "data:image/jpeg;base64," + base64.b64encode(encoded).decode("ascii")}

def _process_job(job_id: str, raw: bytes):
    job = _JOBS.get(job_id)
    if not job:
        return
    # Garante que a CPU execute apenas uma palheta por vez no protótipo local.
    with _INFERENCE_LOCK:
        job["status"] = "running"
        try:
            job["result"] = _run_inference(raw)
            job["status"] = "completed"
        except HTTPException as error:
            job["error"] = error.detail
            job["status"] = "failed"
        except Exception:
            job["error"] = "Falha inesperada na leitura. Tente novamente."
            job["status"] = "failed"

@router.post("/count", status_code=202)
async def count_eggs(background_tasks: BackgroundTasks,
                     user: User = Depends(require_user("LABORATORIO", "GESTAO")),
                     image: UploadFile = File(...)):
    if image.content_type not in ALLOWED_TYPES:
        raise HTTPException(415, "Envie uma imagem JPG, PNG ou WebP.")
    raw = await image.read(MAX_IMAGE_BYTES + 1)
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "A imagem deve ter até 10 MB.")
    if cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR) is None:
        raise HTTPException(400, "Não foi possível ler a imagem enviada.")
    # A verificação dos pesos ocorre antes de aceitar o trabalho.
    _weights("EGGS_MODEL_PATH")
    _weights("CLUSTERS_MODEL_PATH")
    job_id = str(uuid.uuid4())
    _JOBS[job_id] = {"owner_id": str(user.id), "status": "queued", "result": None, "error": None}
    background_tasks.add_task(_process_job, job_id, raw)
    return {"job_id": job_id, "status": "queued"}

@router.get("/jobs/{job_id}")
def get_analysis_job(job_id: str, user: User = Depends(require_user("LABORATORIO", "GESTAO"))):
    job = _JOBS.get(job_id)
    if not job or job["owner_id"] != str(user.id):
        raise HTTPException(404, "Leitura não encontrada.")
    return {"job_id": job_id, "status": job["status"], "result": job["result"], "error": job["error"]}
