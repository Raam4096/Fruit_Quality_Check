# Fruit Quality App

A full-stack fruit quality detection app with:

- `frontend/`: React + Vite UI
- `backend/`: FastAPI API + PyTorch model

The project already includes a trained model at `backend/models/baseline.pt`, so another user can run the app without training first.

## What the app does

The backend predicts:

- fruit type
- quality: `fresh`, `damaged`, `rotten`
- ripeness: `unripe`, `ripe`, `overripe`
- safety recommendation
- Grad-CAM explainability overlay

## Requirements

- Python 3.10+
- Node.js 18+
- npm

## Project structure

```text
fruit-quality-app/
  backend/
  frontend/
```

## Setup

### Backend

From the project root:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

CMD:

```cmd
.venv\Scripts\activate.bat
```

Install Python dependencies:

```bash
pip install -r requirements.txt
```

### Frontend

In a second terminal:

```bash
cd frontend
npm install
```

## Run the project

You need two terminals.

### Terminal 1: Start backend

```bash
cd backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8002
```

Backend URL:

```text
http://localhost:8002
```

### Terminal 2: Start frontend

```bash
cd frontend
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

Open the frontend URL in your browser.

## Frontend pages (product overview)

- **Scan**:
  - Upload an image, use your camera, or pick a demo image of a single fruit (apple, banana, or strawberry).
  - Choose a fruit type manually or let the app auto‑detect.
  - After analysis, you are taken to the **Results** page.
- **Results**:
  - Shows predicted **fruit type**, **quality** (fresh/damaged/rotten), **ripeness**, and **safety**.
  - Includes a recommended action (eat now / process soon / discard) with short textual reasons.
  - Displays confidence scores and a Grad‑CAM heatmap overlay so you can see what the model focused on.
- **History**:
  - Lists previous scans with timestamps, thumbnails, and key labels.
  - Useful for tracking how fruit quality changed over time or for comparing multiple samples.
- **Insights**:
  - Aggregated statistics over your scan history: counts by quality, ripeness, safety, recommendation, and fruit type.
  - Helps you see patterns such as how often fruit is discarded vs safe to eat.

## Important notes

- The trained model is included in the repo: `backend/models/baseline.pt`
- You do **not** need to train the model to run the app
- Local scan history is stored in `backend/data/scan_history.json`
- Raw training datasets are not included in version control

## Optional: retrain the model

If you want to retrain later:

```bash
cd backend
python scripts/train_baseline.py
```

After retraining, restart the backend so it loads the new weights.

## Sharing this project

Someone receiving this project should only need to:

1. copy or clone the project
2. install backend dependencies
3. install frontend dependencies
4. start the backend
5. start the frontend

Because the trained model is already included, they can use the app immediately.

## Additional docs

- `backend/README.md` for backend/API details
- `backend/DATA.md` for datasets and training notes
