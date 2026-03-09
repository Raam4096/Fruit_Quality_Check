## Fruit Quality App — Project Overview

### 1. Problem and goal

- **Problem**: It is hard to quickly judge if a fruit is fresh, damaged, or rotten, and whether it is still safe to eat. Non‑experts may either waste food or eat unsafe produce.
- **Goal**: Provide a **simple web app** where a user snaps or uploads a photo of a single fruit (apple/banana/strawberry) and immediately gets:
  - Predicted **fruit type**
  - **Quality**: fresh / damaged / rotten
  - **Ripeness**: unripe / ripe / overripe
  - **Safety** label + **recommended action** (eat now / process soon / discard)
  - A short **explanation** and a **Grad‑CAM heatmap** showing where the model looked.

At a very high level:
- **Frontend (React + Vite)**: modern, responsive UI for uploads, camera capture, results, history, and insights.
- **Backend (FastAPI + PyTorch)**: API that validates images, runs the CNN model, applies safety rules, stores scan history, and serves demo images.

---

### 2. High‑level architecture and technologies

- **Language**: TypeScript (frontend), Python (backend).
- **Frontend** (`frontend/`):
  - **React 18**: component‑based SPA.
  - **Vite**: fast dev server + bundler.
  - **React Router**: page routing (`Home`, `Scan`, `Results`, `History`, `Insights`, `About`).
  - **Tailwind CSS**: responsive, utility‑first styling.
  - Talks to backend via a Vite **proxy** on `/api` → `http://127.0.0.1:8002`.
- **Backend** (`backend/`):
  - **FastAPI**: typed, fast web framework for `/predict`, `/history`, `/insights`, `/demo-images`, `/health`.
  - **Uvicorn**: ASGI server (`python -m uvicorn app.main:app --port 8002`).
  - **PyTorch + Torchvision**: CNN model (ResNet18 or MobileNetV3‑small) for image classification.
  - **NumPy + Pillow + OpenCV**: image I/O, preprocessing, and quality checks (blur/dark/bright).
  - **aiosqlite / JSON file**: simple persistence for scan history.
  - **kagglehub / Kaggle CLI**: download the training dataset from Kaggle.

Backend is designed so that **model logic** lives under `app/ml/` and **API + services** under `app/main.py` and `app/services/`.

---

### 3. Core backend pieces and why they exist

#### 3.1 `app/config.py`
- Central config for **paths**, **limits**, and **label vocabularies**:
  - `DATA_DIR`, `DEMO_IMAGES_DIR`, `MODELS_DIR`, `DEFAULT_WEIGHTS_PATH`.
  - Image size (`INPUT_SIZE=224`), max upload size, supported formats.
  - Label lists: `QUALITY_LABELS`, `RIPENESS_LABELS`, `FRUIT_TYPE_LABELS`, `SAFETY_LABELS`, `RECOMMENDATIONS`.
  - Backbone selection via `FRUIT_BACKBONE` env var (`resnet18` or `mobilenet_v3_small`).
- **Why**: Keeps magic strings and constants in **one place**, so both training and inference agree on labels and model backbone.

#### 3.2 `app/ml/model.py`
- Defines `FruitQualityModel`, the multi‑task CNN:
  - Uses a **pretrained backbone** (ResNet18 or MobileNetV3) from `torchvision.models`.
  - Shared feature extractor → **three heads**:
    - `quality_head`: fresh / damaged / rotten.
    - `ripeness_head`: unripe / ripe / overripe.
    - `fruit_type_head`: apple / banana / strawberry.
- Provides `load_model(weights_path)`:
  - Builds the architecture from `MODEL_BACKBONE`.
  - Loads the saved checkpoint (`baseline.pt`), which stores `backbone` name + state dict.
- **Why**:
  - Pretrained backbone gives strong visual features with less data.
  - Multi‑task heads let one model jointly reason about **quality**, **ripeness**, and **fruit type**.

#### 3.3 `app/ml/preprocess.py`
- Contains `preprocess_image` and `check_image_quality`:
  - Converts BGR/RGB → consistent format, resizes to 224×224, normalizes pixel values.
  - `check_image_quality` uses OpenCV (e.g. Laplacian variance) to warn for:
    - Very **blurry** images.
    - Too **dark** or **over‑exposed** images.
- **Why**:
  - CNN expects a fixed input size and normalization; this keeps training and inference consistent.
  - User feedback on bad photos reduces garbage input and improves perceived accuracy.

#### 3.4 `app/ml/safety_logic.py`
- Functions to turn raw model probabilities into **safe decisions**:
  - `apply_conservative_quality_ripeness(q_probs, r_probs)`:
    - Chooses labels with thresholds to avoid calling obviously bad fruit “fresh”.
  - `compute_safety(quality_label, q_conf, ripeness_label, r_conf, is_fruit)`:
    - Maps model output to `safe`, `moderate_risk`, or `unsafe`.
  - `get_recommendation(...)`:
    - Returns `eat_now`, `process_soon`, or `discard`.
  - `get_reasons(...)`, `get_description(...)`:
    - Human‑readable explanation bullets and summary sentence.
- **Why**:
  - Raw softmax outputs are not enough; we need **domain rules** so the app is **conservative** about safety.

#### 3.5 `app/ml/gradcam.py`
- Implements Grad‑CAM:
  - `GradCAM(model)`: hooks into the last conv layers.
  - `generate(..., target_head="quality", target_class=idx)` → heatmap.
  - `apply_gradcam_overlay(img, cam, alpha)` and `overlay_to_base64_png`.
- Used by `/predict` to return `gradcam_overlay_base64`.
- **Why**:
  - Provides **visual explainability**: shows which regions influenced the “rotten/damaged” decision.

#### 3.6 `app/services/image_validation.py`
- Light validation for uploaded images:
  - Checks file extension, MIME type, size limits, and that the bytes decode successfully.
- **Why**:
  - Protects the backend from non‑image uploads or extremely large files.

#### 3.7 `app/services/history.py`
- Simple scan history service:
  - `add_scan(result, thumbnail_base64)` → appends to JSON/SQLite.
  - `get_history()` → used by `/history` and `/insights`.
  - `clear_history()` → used by `/history/clear`.
- **Why**:
  - Lets users see **past scans** and aggregate statistics without a heavy database.

#### 3.8 `app/main.py` (FastAPI app)
- Defines the API:
  - `GET /health`: quick status (and whether model is loaded).
  - `GET /demo-images`, `GET /demo-images/{filename}`: serve sample images for the frontend “demo” mode.
  - `POST /predict`: core endpoint; accepts image + optional fruit type.
  - `GET /history`, `POST /history/clear`: manage local scan history.
  - `GET /insights`: aggregates stats like counts by quality, ripeness, safety, recommendation, fruit type.
- The `/predict` handler:
  1. Reads the uploaded file and passes bytes through `validate_upload`.
  2. Decodes image bytes to a NumPy array.
  3. Runs `check_image_quality` to collect warning messages.
  4. Calls `_get_model()` (lazy loads the model and Grad‑CAM once).
  5. If no weights are available, returns a **demo fallback** with plausible values.
  6. Otherwise:
     - Preprocesses the image → tensor.
     - Runs the model → `quality_logits`, `ripeness_logits`, `fruit_logits`.
     - Applies softmax to get probabilities.
     - Uses `apply_conservative_quality_ripeness` and `compute_safety`.
     - Builds explanation text + Grad‑CAM overlay.
     - Stores the scan in history, returns a structured `PredictResponse`.
- **Why**:
  - Keeps request handling, safety rules, and history updating in one central place.

---

### 4. Training pipeline and dataset integration

#### 4.0 Training data summary
- Primary dataset: **Kaggle – “Fresh vs Rotten Fruit Images”**  
  (`abdulrafeyyashir/fresh-vs-rotten-fruit-images`)
- Focuses on **three fruits**: apple, banana, strawberry.
- Two main classes per fruit: **fresh** and **rotten** (no explicit “damaged”; damaged is partly simulated during training).
- In this repo, the prepared subset under `backend/data/raw/` contains **hundreds of images** (≈566 used in the sample run), balanced across:
  - `fresh_apple`, `rotten_apple`
  - `fresh_banana`, `rotten_banana`
  - `fresh_strawberry`, `rotten_strawberry`
- The model learns:
  - **Quality**: by mapping `fresh_*` → fresh, `rotten_*` → rotten and synthesizing some “damaged” cases.
  - **Ripeness**: approximated from quality (fresh ≈ ripe, rotten ≈ overripe) unless extra labels are added.
  - **Fruit type**: from the fruit name in the folder (`apple/banana/strawberry`).
- **Important**:
  - This repository ships with a pretrained checkpoint at `backend/models/baseline.pt` trained on this dataset, so **you do not need to retrain to run the app**.
  - For **review and reproducibility**, you should still run `python scripts/download_sample_data.py` (from `backend/`) so the original training data is present under `backend/data/raw/`.

#### 4.1 Data layout
- Training data is expected in:
  - `backend/data/raw/` with subfolders like:
    - `fresh_apple`, `rotten_apple`, `fresh_banana`, `rotten_banana`, `fresh_strawberry`, `rotten_strawberry`.
- This is derived from:
  - **Kaggle “Fresh vs Rotten Fruit Images”** via `scripts/download_sample_data.py`.
  - Or manual datasets arranged to the same naming convention.

#### 4.2 `scripts/download_sample_data.py`
- Knows how to download the dataset in two main ways:
  - **KaggleHub** (`kagglehub.dataset_download("abdulrafeyyashir/fresh-vs-rotten-fruit-images")`):
    - Downloads and extracts the dataset into the local Kaggle cache.
    - Walks the directory tree, infers `fruit_name` and `fresh/rotten` from folder names.
    - Copies images into `backend/data/raw/fresh_apple`, `rotten_banana`, etc.
  - **Kaggle CLI** (fallback):
    - Uses `kaggle datasets download ...` to fetch a zip into `backend/data/downloaded/`.
    - Unzips and normalizes filenames/folders via `_class_folder_name`.
- **Why**:
  - Automates dataset preparation so users can run:
    - `python scripts/download_sample_data.py`
    - `python scripts/train_baseline.py`
    - …without manually organizing hundreds of images.

#### 4.3 `scripts/train_baseline.py`
- End‑to‑end training script:
  1. Locates data:
     - Prefers `data/raw/`; if missing, can fall back to `data/downloaded/` or demo images.
  2. Uses helpers:
     - `load_raw_data(raw_dir)` to map folder names → labels:
       - `fresh_*` → quality=fresh, ripeness=ripe.
       - `rotten_*` → quality=rotten, ripeness=overripe.
       - Optional `damaged_*` for explicit damaged images.
  3. Builds `FruitDataset` (PyTorch `Dataset`):
     - Loads images with Pillow, converts to RGB.
     - Applies data augmentation:
       - Random horizontal flip, small brightness/contrast jitter.
       - Synthetic damage: a proportion of fresh images are darkened with a brownish “bruise” patch to teach borderline cases.
  4. Splits into train/validation.
  5. Uses **WeightedRandomSampler** to reduce class imbalance (e.g. many fresh vs few rotten).
  6. Trains for up to 32 epochs with:
     - AdamW optimizer, ReduceLROnPlateau scheduler.
     - Label smoothing and gradient clipping for stability.
     - Early stopping based on validation loss.
  7. Saves best model to `models/baseline.pt` with safe, atomic replacement.
- **Why**:
  - Makes it easy to **retrain** with different datasets or backbones while keeping the API unchanged.

---

### 5. Frontend structure and flow

#### 5.1 Pages and routing (`frontend/src/`)
- Main entry:
  - `main.tsx` + `App.tsx`: sets up React, routes, and layout.
- Key pages:
  - `pages/Home.tsx`: high‑level introduction, quick actions.
  - `pages/Scan.tsx`: core workflow for image upload/camera/demo selection.
  - `pages/Results.tsx`: shows a single scan result with quality/ripeness/safety, scores, and Grad‑CAM overlay.
  - `pages/History.tsx`: list of previous scans and thumbnails.
  - `pages/Insights.tsx`: aggregated statistics (charts, counts).
  - `pages/About.tsx`: describes the app, limitations, and how it works.
- Layout and components:
  - `components/Layout.tsx`: shared shell (header, content container).
  - `components/UploadCard.tsx`: drag‑and‑drop + file picker UI.
  - `components/WebcamCapture.tsx`: camera capture flow using the browser MediaDevices API.
  - `components/ResultCard.tsx`, `DonutChart.tsx`, `HeatmapViewer.tsx`, `Badge.tsx`, `Spinner.tsx`, `Toast.tsx`:
    - Reusable pieces for visualizing predictions, loading states, and notifications.
- **Why**:
  - Clear separation of **pages** (routing/URLs) and **components** (reusable UI).

#### 5.2 API client (`frontend/src/api/client.ts` and `types.ts`)
- `client.ts`:
  - Wraps `fetch` calls to backend endpoints:
    - `health()`, `getDemoImages()`, `getHistory()`, `clearHistory()`, `getInsights()`, `predict(image, fruitType)`.
  - Uses `/api/...` paths so the Vite dev server proxy sends them to FastAPI.
- `types.ts`:
  - TypeScript interfaces mirroring backend responses:
    - `PredictResponse`, `HistoryResponse`, `InsightsResponse`, etc.
- **Why**:
  - Single place for networking logic and strong typing between frontend and backend.

#### 5.3 Tailwind CSS styling
- `index.css` and Tailwind config:
  - Defines theme tokens (colors, radii, shadows).
  - Uses utility classes for responsive design: grids, flex layouts, typography, animations.
- **Why**:
  - Keeps styles consistent and makes layout adjustments easy without custom CSS per component.

---

### 6. End‑to‑end request flow

1. **User opens the app** at `http://localhost:5173/`.
2. On the **Scan** page:
   - They choose **Upload**, **Camera**, or **Demo**.
   - An image `File` is created in the browser and previewed locally.
3. Clicking **Analyze**:
   - Frontend calls `predict(file, fruitType)` in `client.ts`.
   - Vite proxy forwards `POST /api/predict` → `http://127.0.0.1:8002/predict`.
4. Backend `/predict`:
   - Validates and decodes the file.
   - Checks basic image quality (blur/dark/bright).
   - Loads or reuses the CNN model and device.
   - Runs inference → predictions for quality, ripeness, fruit type.
   - Applies safety logic and builds explanations + Grad‑CAM overlay.
   - Saves the scan into history.
   - Returns a JSON `PredictResponse`.
5. Frontend **Results** page:
   - Receives `PredictResponse` and displays:
     - Predicted labels + confidences.
     - Safety + recommendation chips.
     - Score breakdown charts and Grad‑CAM overlay image.
     - Any warnings (e.g. blurry image).
6. Later, the user can:
   - Visit **History** to review previous scans.
   - Visit **Insights** to see aggregated statistics fetched from `/insights`.

---

### 7. How to read this project

If you want to understand or modify a specific part:
- **Change model behavior**:
  - Start with `app/ml/model.py`, `app/ml/preprocess.py`, `app/ml/safety_logic.py`.
- **Adjust training**:
  - Read `backend/DATA.md` and `scripts/train_baseline.py`.
- **Modify API or add endpoints**:
  - Look at `app/main.py` and `app/services/`.
- **Change UI / UX**:
  - Check `frontend/src/pages/*.tsx` and `frontend/src/components/*`.
- **Change routing or API URLs**:
  - Edit `frontend/src/App.tsx`, `frontend/vite.config.ts`, and `frontend/src/api/client.ts`.

Using this file together with `README.md`, `backend/README.md`, and `backend/DATA.md`, a new developer should be able to navigate every important part of the project.

---

### 8. Helper scripts and automation files

#### 8.1 `run.bat` (Windows CMD)
- Location: project root.
- Purpose: **one‑command startup** for Windows users using the classic Command Prompt.
- What it does:
  1. Changes to the repo root.
  2. Starts a new `cmd` window titled `"Backend"` that:
     - `cd`s into `backend`
     - Activates the virtual environment `.venv\Scripts\activate`
     - Runs `uvicorn app.main:app --host 0.0.0.0 --port 8000`
  3. Waits 3 seconds.
  4. In the current window:
     - `cd`s into `frontend`
     - Runs `npm install` if `node_modules` is missing
     - Runs `npm run dev`
- Notes:
  - This script still uses **port 8000** for the backend; if you standardize on 8002, update the port in `run.bat` or prefer the documented manual commands.

#### 8.2 `run.ps1` (Windows PowerShell)
- Location: project root.
- Purpose: A more robust **PowerShell launcher** that manages a backend job and frontend dev server together.
- What it does:
  1. Defines `$backendDir` and `$frontendDir` from the script location.
  2. If `backend/.venv` does not exist:
     - Creates a Python virtualenv.
     - Activates it and installs `backend/requirements.txt`.
     - Optionally seeds demo data via `python scripts/seed_demo_data.py`.
  3. Starts the backend in a **background job**:
     - Uses the venv.
     - Runs `uvicorn app.main:app --host 0.0.0.0 --port 8000`.
  4. Waits 3 seconds.
  5. Starts the frontend in the foreground:
     - Installs `npm` deps if `node_modules` is missing.
     - Runs `npm run dev`.
  6. When the frontend process exits, it stops and cleans up the backend job.
- Notes:
  - Also uses backend **port 8000**; align this with the Vite proxy or switch to the manual `uvicorn` command on 8002 as documented in `README.md`.

#### 8.3 `Makefile`
- Location: project root.
- Purpose: Simple **task shortcuts** for environments with `make` available (Linux/macOS, or Windows with make installed).
- Targets:
  - `make backend`:
    - `cd backend`, tries to activate `.venv/Scripts/activate` (Windows‑style), then runs `uvicorn app.main:app --host 0.0.0.0 --port 8000`.
  - `make frontend`:
    - `cd frontend && npm run dev`.
  - `make seed`:
    - Runs `python backend/scripts/seed_demo_data.py`.
  - `make train`:
    - Runs `python backend/scripts/train_baseline.py`.
  - `make test`:
    - Runs `python -m pytest tests/ -v` inside `backend`.
- Notes:
  - The `backend` target also assumes **port 8000**; if you standardize on another port, update this target accordingly.

