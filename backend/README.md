# Fruit Quality & Safety Detection — Backend

FastAPI backend for the fruit quality app: image upload, preprocessing, CNN inference, safety/recommendation rules, Grad-CAM, and scan history.

## Quick start

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

- **Predict:** `POST /predict` with `image` (file) and optional `fruit_type` (apple | banana | strawberry | auto).
- **Health:** `GET /health` — reports if the model is loaded.
- **History / Insights:** `GET /history`, `GET /insights`, `POST /history/clear`.
- **Demo images:** `GET /demo-images`, `GET /demo-images/{filename}`.

## Model

- **Backbone:** ResNet18 by default (or MobileNetV3-small if `FRUIT_BACKBONE=mobilenet_v3_small`). Pretrained on ImageNet; checkpoint stores the backbone name.
- **Heads:** Quality (fresh / damaged / rotten), ripeness (unripe / ripe / overripe), fruit type (apple / banana / strawberry). Safety and recommendation are rule-based from quality/ripeness and confidences.
- **Weights:** Saved to `models/baseline.pt` after training. If missing, the app runs in demo mode or uses pretrained backbone only.

## Training

See **[DATA.md](DATA.md)** for:

- Model and backbone options (ResNet18 vs MobileNetV3)
- Sample datasets (Mendeley, Kaggle, folder layout)
- Improving damaged detection
- Commands: `python scripts/download_sample_data.py`, `python scripts/train_baseline.py`

Training uses the same backbone as configured (env `FRUIT_BACKBONE`); the saved checkpoint is loaded automatically by the API.
