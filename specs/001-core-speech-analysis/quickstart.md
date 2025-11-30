# Quickstart – OrateIQ Core Speech Analysis (Dev)

## Prerequisites
- Docker Desktop
- Node.js 20.x (optional for local runs)

## Environment
- Create `.env` files based on examples:
  - `backend/.env.example` → `backend/.env`
  - `frontend/.env.example` → `frontend/.env`
- Minimum variables:
  - Backend: `MONGODB_URI`, `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_ENDPOINT`, `JWT_SECRET`
  - Frontend: `VITE_API_BASE_URL`

## Start Dev Stack
```powershell
# From repo root
docker compose up --build
```
Services:
- `mongodb` (port 27017)
- `backend-api` (port 3000)
- `backend-worker` (no port; logs in compose)
- `frontend` (port 5173)

Open `http://localhost:5173`.

## API Smoke Test
```powershell
# Check health (if implemented) or list endpoint
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/speeches | Select-Object -ExpandProperty StatusCode
```

## Development Notes
- Upload returns 201 quickly; status updates via polling every 10s.
- When stuck jobs occur, recovery cron resets after ~15m.
- Logs include `correlationId` to trace requests through the pipeline.

## Tasks Next
- Implement schemas and upload route.
- Implement queue service and worker claim.
- Add status endpoint and polling in frontend.