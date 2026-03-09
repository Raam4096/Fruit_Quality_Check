@echo off
cd /d "%~dp0"
echo Starting backend...
start "Backend" cmd /c "cd /d backend && .venv\Scripts\activate && uvicorn app.main:app --host 0.0.0.0 --port 8000"
timeout /t 3 /nobreak >nul
echo Starting frontend...
cd frontend
if not exist node_modules npm install
echo Open http://127.0.0.1:5173 in your browser.
npm run dev
