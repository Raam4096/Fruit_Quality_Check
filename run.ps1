# Start backend and frontend for Fruit Quality App
# Run from repo root: .\run.ps1

$backendDir = Join-Path $PSScriptRoot "backend"
$frontendDir = Join-Path $PSScriptRoot "frontend"

# Ensure venv and deps
if (-not (Test-Path (Join-Path $backendDir ".venv"))) {
    Write-Host "Creating backend venv..."
    Set-Location $backendDir
    python -m venv .venv
    & .\.venv\Scripts\Activate.ps1
    pip install -q -r requirements.txt
    if (Test-Path "scripts\seed_demo_data.py") { python scripts/seed_demo_data.py }
    Set-Location $PSScriptRoot
}

# Start backend in background
Write-Host "Starting backend on http://127.0.0.1:8000 ..."
$backendJob = Start-Job -ScriptBlock {
    Set-Location $using:backendDir
    & .\.venv\Scripts\Activate.ps1
    uvicorn app.main:app --host 0.0.0.0 --port 8000
}

Start-Sleep -Seconds 3

# Start frontend (foreground so you see logs; Ctrl+C stops both)
Write-Host "Starting frontend on http://127.0.0.1:5173 ..."
Write-Host "Open http://127.0.0.1:5173 in your browser. Press Ctrl+C to stop."
Set-Location $frontendDir
if (-not (Test-Path "node_modules")) { npm install }
npm run dev

# When frontend exits, stop backend
Stop-Job $backendJob
Remove-Job $backendJob
