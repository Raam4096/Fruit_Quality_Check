"""FastAPI app: /predict, /health, /demo-images, /history."""
import time
from pathlib import Path
from typing import Literal, Optional

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.config import (
    DEMO_IMAGES_DIR,
    DEFAULT_WEIGHTS_PATH,
    FRUIT_TYPE_LABELS,
    QUALITY_LABELS,
    RIPENESS_LABELS,
)
from app.ml.preprocess import preprocess_image, check_image_quality
from app.ml.safety_logic import (
    apply_conservative_quality_ripeness,
    compute_safety,
    get_reasons,
    get_recommendation,
    get_description,
)
from app.services.image_validation import validate_upload
from app.services.history import add_scan, get_history, clear_history

app = FastAPI(title="Smart Fruit Quality & Safety Detection API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lazy-loaded model and device
_model = None
_device = None
_gradcam = None


def _get_model():
    global _model, _device, _gradcam
    if _model is not None:
        return _model, _device, _gradcam
    try:
        import torch
        from app.ml.model import load_model
        from app.ml.gradcam import GradCAM, apply_gradcam_overlay, overlay_to_base64_png
        DEFAULT_WEIGHTS_PATH.parent.mkdir(parents=True, exist_ok=True)
        _model, _device = load_model(weights_path=DEFAULT_WEIGHTS_PATH)
        _gradcam = GradCAM(_model)
        return _model, _device, _gradcam
    except Exception as e:
        return None, None, None


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": _model is not None}


@app.get("/demo-images")
def demo_images():
    if not DEMO_IMAGES_DIR.exists():
        return {"paths": []}
    paths = []
    for ext in ["*.jpg", "*.jpeg", "*.png", "*.webp"]:
        for p in DEMO_IMAGES_DIR.glob(ext):
            paths.append(p.name)
    return {"paths": sorted(paths)}


@app.get("/demo-images/{filename}")
def get_demo_image(filename: str):
    path = DEMO_IMAGES_DIR / filename
    if not path.is_file() or path.parent != DEMO_IMAGES_DIR:
        raise HTTPException(status_code=404, detail="Not found")
    from fastapi.responses import FileResponse
    return FileResponse(path)


class PredictResponse(BaseModel):
    fruit_type: str
    quality: dict
    ripeness: dict
    safety: dict
    recommendation: str
    reasons: list[str]
    warnings: list[str]
    explainability: dict
    timings_ms: dict
    is_fruit: bool = True
    quality_scores: list[float] = []  # [fresh, damaged, rotten] probabilities
    ripeness_scores: list[float] = []  # [unripe, ripe, overripe] probabilities
    description: str = ""


def _bytes_to_numpy(content: bytes) -> np.ndarray:
    arr = np.frombuffer(content, dtype=np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def _demo_fallback(
    fruit_type: str,
    warnings: list[str],
    timings_ms: dict,
) -> dict:
    """Return plausible demo response when model is missing."""
    return {
        "fruit_type": (fruit_type if fruit_type != "auto" else "apple") or "apple",
        "quality": {"label": "fresh", "confidence": 0.75},
        "ripeness": {"label": "ripe", "confidence": 0.72},
        "safety": {"label": "safe", "confidence": 0.78},
        "recommendation": "eat_now",
        "reasons": ["Demo mode: no trained model loaded. Train with scripts/train_baseline.py for real predictions."],
        "warnings": warnings,
        "explainability": {"gradcam_overlay_base64": ""},
        "timings_ms": timings_ms,
        "is_fruit": True,
        "quality_scores": [0.75, 0.15, 0.1],
        "ripeness_scores": [0.1, 0.72, 0.18],
        "description": "Demo mode: no trained model loaded. Train with scripts/train_baseline.py for real predictions.",
    }


@app.post("/predict", response_model=PredictResponse)
async def predict(
    image: UploadFile = File(...),
    fruit_type: Literal["apple", "banana", "strawberry", "auto"] = Form("auto"),
):
    t0 = time.perf_counter()
    content = await image.read()
    ok, err = validate_upload(content=content, filename=image.filename)
    if not ok:
        raise HTTPException(status_code=400, detail=err)
    img = _bytes_to_numpy(content)
    if img is None:
        raise HTTPException(status_code=400, detail="Could not decode image.")
    t1 = time.perf_counter()
    warnings, _ = check_image_quality(img)
    tensor = preprocess_image(img)
    t2 = time.perf_counter()
    model, device, gradcam_obj = _get_model()
    if model is None or device is None:
        timings_ms = {
            "preprocess": round((t2 - t1) * 1000, 1),
            "inference": 0,
            "postprocess": 0,
        }
        result = _demo_fallback(fruit_type, warnings, timings_ms)
        result["timings_ms"] = {**timings_ms, "total": round((time.perf_counter() - t0) * 1000, 1)}
        scan = {**result, "history_thumbnail": ""}
        add_scan(scan)
        return result
    import torch
    with torch.no_grad():
        tensor = tensor.to(device)
        quality_logits, ripeness_logits, fruit_logits = model(tensor)
        q_probs = torch.softmax(quality_logits, dim=1).cpu().numpy()[0]
        r_probs = torch.softmax(ripeness_logits, dim=1).cpu().numpy()[0]
        f_probs = torch.softmax(fruit_logits, dim=1).cpu().numpy()[0]
    t3 = time.perf_counter()
    f_idx = int(f_probs.argmax())
    predicted_fruit = FRUIT_TYPE_LABELS[f_idx] if f_idx < len(FRUIT_TYPE_LABELS) else "apple"
    chosen_fruit = predicted_fruit if fruit_type == "auto" else fruit_type
    # Use conservative rules so we don't call damaged/rotten fruit "fresh" or "safe"
    q_list = [float(q_probs[i]) for i in range(min(3, len(q_probs)))]
    r_list = [float(r_probs[i]) for i in range(min(3, len(r_probs)))]
    quality_label, q_conf, q_idx, ripeness_label, r_conf, r_idx = apply_conservative_quality_ripeness(q_list, r_list)
    is_fruit = q_conf > 0.25 and r_conf > 0.25
    safety_label, safety_conf = compute_safety(
        quality_label, q_conf, ripeness_label, r_conf, is_fruit=is_fruit,
    )
    recommendation = get_recommendation(safety_label, quality_label, ripeness_label, is_fruit)
    reasons = get_reasons(
        quality_label, q_conf, ripeness_label, r_conf, safety_label, warnings, is_fruit,
    )
    gradcam_b64 = ""
    try:
        from app.ml.gradcam import apply_gradcam_overlay, overlay_to_base64_png  # noqa: F401
        tensor_grad = tensor.clone().to(device).requires_grad_(True)
        cam = gradcam_obj.generate(tensor_grad, target_head="quality", target_class=q_idx)
        overlay = apply_gradcam_overlay(img, cam, alpha=0.5)
        gradcam_b64 = overlay_to_base64_png(overlay)
    except Exception:
        pass
    t4 = time.perf_counter()
    timings_ms = {
        "preprocess": round((t2 - t1) * 1000, 1),
        "inference": round((t3 - t2) * 1000, 1),
        "postprocess": round((t4 - t3) * 1000, 1),
        "total": round((t4 - t0) * 1000, 1),
    }
    description = get_description(
        quality_label, q_conf, ripeness_label, r_conf, safety_label, recommendation, is_fruit,
    )
    result = {
        "fruit_type": chosen_fruit,
        "quality": {"label": quality_label, "confidence": round(q_conf, 2)},
        "ripeness": {"label": ripeness_label, "confidence": round(r_conf, 2)},
        "safety": {"label": safety_label, "confidence": safety_conf},
        "recommendation": recommendation,
        "reasons": reasons,
        "warnings": warnings,
        "explainability": {"gradcam_overlay_base64": gradcam_b64},
        "timings_ms": timings_ms,
        "is_fruit": is_fruit,
        "quality_scores": [round(float(p), 3) for p in q_probs],
        "ripeness_scores": [round(float(p), 3) for p in r_probs],
        "description": description,
    }
    add_scan(result, thumbnail_base64="")
    return result


@app.get("/history")
def history():
    return {"items": get_history()}


@app.post("/history/clear")
def history_clear():
    clear_history()
    return {"status": "cleared"}


class InsightsResponse(BaseModel):
    total_scans: int
    by_quality: dict[str, int]
    by_ripeness: dict[str, int]
    by_safety: dict[str, int]
    by_recommendation: dict[str, int]
    by_fruit_type: dict[str, int]


@app.get("/insights", response_model=InsightsResponse)
def insights():
    """Aggregate analytics from scan history."""
    items = get_history()
    by_quality: dict[str, int] = {}
    by_ripeness: dict[str, int] = {}
    by_safety: dict[str, int] = {}
    by_recommendation: dict[str, int] = {}
    by_fruit_type: dict[str, int] = {}
    for item in items:
        r = item.get("result") or {}
        q = (r.get("quality") or {}).get("label") or "unknown"
        rp = (r.get("ripeness") or {}).get("label") or "unknown"
        s = (r.get("safety") or {}).get("label") or "unknown"
        rec = r.get("recommendation") or "unknown"
        ft = r.get("fruit_type") or "unknown"
        by_quality[q] = by_quality.get(q, 0) + 1
        by_ripeness[rp] = by_ripeness.get(rp, 0) + 1
        by_safety[s] = by_safety.get(s, 0) + 1
        by_recommendation[rec] = by_recommendation.get(rec, 0) + 1
        by_fruit_type[ft] = by_fruit_type.get(ft, 0) + 1
    return {
        "total_scans": len(items),
        "by_quality": by_quality,
        "by_ripeness": by_ripeness,
        "by_safety": by_safety,
        "by_recommendation": by_recommendation,
        "by_fruit_type": by_fruit_type,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
