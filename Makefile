# Smart Fruit Quality & Safety Detection
# Usage: make backend | make frontend | make seed | make train

.PHONY: backend frontend seed train test

backend:
	cd backend && .venv/Scripts/activate 2>nul || true && uvicorn app.main:app --host 0.0.0.0 --port 8000

frontend:
	cd frontend && npm run dev

seed:
	cd backend && python scripts/seed_demo_data.py

train:
	cd backend && python scripts/train_baseline.py

test:
	cd backend && python -m pytest tests/ -v
