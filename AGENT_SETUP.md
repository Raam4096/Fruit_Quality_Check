## Agent Setup Guide — Fruit Quality App

This file is written for **AI assistants / copilots** that receive this project as a zip or via git.  
Follow these steps to **understand, set up, and run** the app locally, and download the required training dataset.

- A pretrained checkpoint already exists at `backend/models/baseline.pt`, so **retraining is not required** for normal use.
- However, for **review / reproducibility**, you **must download and prepare the Kaggle dataset** used to train the model.

---

### 1. Quick project understanding

- **Read these first** (in order):
  - `README.md` (root) — high‑level description and how to run.
  - `PROJECT_OVERVIEW.md` — detailed architecture, flow, and training data summary.
  - `backend/README.md` — backend API + model notes.
  - `backend/DATA.md` — training options and dataset links (for reference only; no retraining is required).
- **Key expectations**:
  - Frontend: React + Vite + Tailwind in `frontend/`.
  - Backend: FastAPI + PyTorch in `backend/`.
  - Vite proxy sends `/api/*` to the backend on **port 8002**.

---

### 2. Environment assumptions

- OS: any (Windows, macOS, Linux) with:
  - **Python** ≥ 3.10
  - **Node.js** ≥ 18 and `npm`
- This guide assumes the project root is the current working directory:
  - `fruit-quality-app/`

If Python or Node are missing, install them before proceeding.

---

### 3. Backend setup (FastAPI + model)

1. **Install Python dependencies** from `backend/requirements.txt`:

   ```bash
   cd backend
   pip install -r requirements.txt
   ```

2. **Verify model weights exist**:

   - Check that `backend/models/baseline.pt` is present (pretrained and shipped with the repo).
   - If it is missing, see section 6 – but generally **do not retrain** unless explicitly asked.

3. **Start the backend server on port 8002** (to match Vite’s proxy):

   ```bash
   cd backend
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8002
   ```

4. **Health check** (optional):

   - Call `GET http://127.0.0.1:8002/health` and confirm:
     - `"status": "ok"`
     - `"model_loaded": true` (if `baseline.pt` is present and readable).

Keep this server running while the frontend is in use.

---

### 4. Frontend setup (React + Vite)

1. **Install frontend dependencies**:

   ```bash
   cd frontend
   npm install
   ```

2. **Check Vite proxy configuration**:

   - In `frontend/vite.config.ts`, confirm:

     ```ts
     server: {
       port: 5173,
       proxy: {
         '/api': {
           target: 'http://127.0.0.1:8002',
           changeOrigin: true,
           rewrite: (p) => p.replace(/^\/api/, ''),
         },
       },
     }
     ```

   - If you change the backend port, also change this target URL accordingly.

3. **Start the frontend dev server**:

   ```bash
   cd frontend
   npm run dev
   ```

4. **Open the app**:

   - Visit `http://localhost:5173/` in the browser.
   - The frontend will call the backend via `/api/...` (proxied to port 8002).

---

### 5. Core runtime flow (for agents)

- **Entry points**:
  - Frontend: `frontend/src/main.tsx`, `frontend/src/App.tsx`.
  - Backend: `backend/app/main.py` (FastAPI app).
- **Primary API used by the UI**:
  - `POST /predict` — analyze a fruit image.
  - `GET /history`, `POST /history/clear` — scan history.
  - `GET /insights` — aggregated statistics.
  - `GET /demo-images`, `GET /demo-images/{filename}` — demo images.
- **Typical frontend flow**:
  - `pages/Scan.tsx` → selects or captures an image → calls `predict()` from `frontend/src/api/client.ts` → navigates to `pages/Results.tsx`.

For structural understanding, prefer reading `PROJECT_OVERVIEW.md` instead of re‑deriving the architecture.

---

### 6. Training dataset (mandatory) and retraining (optional)

**Important (for reviewers and agents)**:

- You **must download and prepare the original training dataset** used by this project so that:
  - The `backend/data/raw/` structure is present.
  - The training pipeline is reproducible for review.
- The repository already includes a trained model (`backend/models/baseline.pt`) based on this dataset, so **retraining is not required** to run the app, but the data itself must be present.

Retraining is only needed if:
- The user explicitly asks to **retrain** or **fine‑tune** the model.
- The existing checkpoint is missing or corrupted.

#### 6.1 Dataset description

- Source: **Kaggle – Fresh vs Rotten Fruit Images**.
- Fruits used in this project:
  - Apple, Banana, Strawberry.
- Labels:
  - **Fresh** vs **Rotten** per fruit.
  - “Damaged” is inferred/synthesized in the training pipeline (no explicit damaged folder in the Kaggle dataset).
- Internal layout after preparation (see `PROJECT_OVERVIEW.md` for details):
  - `backend/data/raw/fresh_apple`, `rotten_apple`, `fresh_banana`, `rotten_banana`, `fresh_strawberry`, `rotten_strawberry`.

#### 6.2 Downloading and preparing the dataset (required)

From `backend/` (this step is **mandatory** during setup):

```bash
cd backend
python scripts/download_sample_data.py
```

This script will:
- Prefer **KaggleHub**:
  - Use `kagglehub.dataset_download("abdulrafeyyashir/fresh-vs-rotten-fruit-images")`.
  - Normalize the folder structure into `backend/data/raw/fresh_apple`, `rotten_banana`, etc.
- Fall back to the **Kaggle CLI** if KaggleHub is unavailable.

After successful execution:
- Confirm `backend/data/raw/` exists and contains the six class folders listed above.

#### 6.3 Retraining (only if explicitly asked)

If (and only if) retraining is requested:

```bash
cd backend
python scripts/train_baseline.py
```

This will train a new model on the prepared dataset and overwrite `models/baseline.pt`.  
After retraining, restart the backend so it loads the new weights.

---

### 7. Safe defaults for agents

When operating autonomously on this project:

- **Do**:
  - Use `AGENT_SETUP.md` + `PROJECT_OVERVIEW.md` as primary references.
  - Start backend on **port 8002** (or keep Vite proxy in sync if you change it).
  - Respect the existing labels and backbone configuration from `backend/app/config.py`.
  - Prefer non‑destructive changes and keep API contracts in sync with `frontend/src/api/types.ts`.
- **Do not**:
  - Retrain the model unless explicitly instructed.
  - Change the meaning of quality/ripeness/safety labels without also updating `safety_logic.py` and the UI.
  - Hard‑code dataset‑specific paths outside `backend/data/*` or `backend/models/*`.

Following this guide, an agent should be able to **set up, run, and extend** the project without breaking the default user experience.

