"""Light integration tests around /predict and /demo-images."""
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.config import DEMO_IMAGES_DIR


client = TestClient(app)


def _get_any_demo_image() -> Path:
    exts = ("*.jpg", "*.jpeg", "*.png", "*.webp")
    for ext in exts:
        for p in DEMO_IMAGES_DIR.glob(ext):
            return p
    raise RuntimeError(f"No demo images found in {DEMO_IMAGES_DIR}")


def test_health_endpoint():
    """Basic sanity check that /health responds."""
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("status") == "ok"
    # Either running with a real model or demo mode is fine;
    # just ensure the key is present.
    assert "model_loaded" in data


def test_predict_with_demo_image():
    """Send a real image through /predict to catch regressions."""
    img_path = _get_any_demo_image()
    with img_path.open("rb") as f:
        files = {"image": (img_path.name, f, "image/jpeg")}
        data = {"fruit_type": "auto"}
        resp = client.post("/predict", files=files, data=data)
    assert resp.status_code == 200
    result = resp.json()

    # Check core response structure
    assert "quality" in result and "ripeness" in result and "safety" in result
    assert isinstance(result.get("reasons"), list)
    assert isinstance(result.get("warnings"), list)
    assert "timings_ms" in result

