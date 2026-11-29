# Breathe it

**Know your air. Own your day.** An AI-powered urban air quality assistant.

In development: see [PROJECT_STATUS.md](PROJECT_STATUS.md). The dashboard, forecast, city explorer and day planner work on modelled Open-Meteo data. The AI assistant uses Gemini once a key and model are configured. The planner ranks forecast hours in the browser.

## Requirements
Node.js 22.12+ and Python 3.13.

## Backend (http://localhost:8000)
```bash
cd backend
python -m venv .venv
source .venv/bin/activate      # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```
Check: `http://localhost:8000/health`. Tests: `pytest`.

## Frontend (http://localhost:5173)
In a second terminal:
```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```
Production build: `npm run build`.

## API

| Endpoint | Parameters |
|---|---|
| `GET /api/v1/locations/search` | `q` (2 to 80 characters) |
| `GET /api/v1/air/current` | `lat`, `lon` |
| `GET /api/v1/air/forecast` | `lat`, `lon`, `days` (1 to 5, default 5) |
| `POST /api/v1/compare` | `{"locations": [{"name", "latitude", "longitude"}]}`, 2 to 4 |

Interactive docs: `http://localhost:8000/docs`. Errors look like `{"error": {"code", "message"}}`.

Live smoke test against the real Open-Meteo APIs (from `backend/`, no server needed):
```bash
python -m scripts.live_smoke
```

Manual check, with the server running (use `curl.exe` in PowerShell):
```bash
curl "http://localhost:8000/api/v1/locations/search?q=Lucknow"
curl "http://localhost:8000/api/v1/air/current?lat=26.85&lon=80.92"
curl "http://localhost:8000/api/v1/air/forecast?lat=26.85&lon=80.92&days=2"
```

## AI assistant

Add to `backend/.env` (never commit it), then restart the backend:
```
GEMINI_API_KEY=
GEMINI_MODEL=
```
Create the key in [Google AI Studio](https://aistudio.google.com/) and set the model to a model ID that has free quota in your account. There is no default model. On Render, set both in the service's environment settings. Never put them in the frontend.

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/assistant/status` | `{"configured": bool}`; only checks that both values are set |
| `POST /api/v1/assistant/chat` | `{"location": {name, latitude, longitude}, "message", "history": [{role, content}], "compare_with": []}` |

The reply is server-sent events: `token` `{"text"}`, then `done`, or `error` `{"code","message"}`. A missing configuration returns HTTP 503 and invalid input 422, before any stream.

The server fetches current and forecast data itself; readings sent by a client are ignored. `compare_with` (optional, up to 4) carries the cities saved in City Explorer. The last 6 history turns are used. Limits: 5 chats per minute per client, 30 overall. The prompt asks the model to use only supplied data and not to diagnose, but AI output can still be wrong.

Questions, recent chat history, place names and the air data for them are sent to Google. Check Google's terms for how free-tier content is used.

## How AQI is calculated

**These are modelled estimates, not monitoring-station observations and not an official CPCB AQI.**
Open-Meteo serves CAMS model output; outside Europe the grid is about 45 km and 3-hourly, so hourly values may be interpolated. Meeting the hour counts below does not make them measurements.

- **Estimated Indian AQI:** breakpoints from the CPCB National AQI report, Table 3.11 ([copy hosted by NIUA](https://smartnet.niua.org/sites/default/files/resources/Air%20Quality%20Index.pdf)), cross-checked with [Arthapedia](https://ies.gov.in/arthapedia/concept/national-air-quality-index).
- 24-hour average for PM2.5, PM10, NO2, SO2, NH3 (at least 16 hours); 8-hour average for O3 and CO (at least 6 hours, our own rule).
- At least 3 pollutants, including PM2.5 or PM10. Otherwise the value is `null` with a reason.
- Overall value is the highest sub-index. Averages are rounded to table precision.
- **Severe band (our convention):** the report gives no upper concentration, so we continue the Very Poor slope, cap at 500 and set `extrapolated: true`.
- NH3 is only available in Europe; lead is not available.
- **US AQI** is taken from Open-Meteo and reported separately. Neither value ever replaces the other.
- Forecast daily figures are the average and peak of the hourly estimates, not an official daily AQI. The current day covers only the remaining hours.

## Caching and limits
Air data is cached 15 minutes (searches 24 hours), and identical requests in flight are merged. If Open-Meteo fails, cached air data up to about 3 hours old is returned with `meta.stale: true`. Limits: 60 requests per minute per client, 300 overall. Cache and limits are in memory, so they reset on restart.

Data: [Open-Meteo](https://open-meteo.com/) and CAMS (attribution required; the free API is for non-commercial use, so check their terms).

## Test deploy
1. Push this folder to GitHub.
2. **Render:** New > Blueprint, pick the repo (uses `render.yaml`).
3. **Vercel:** import the repo, set root directory to `frontend`, add `VITE_API_BASE_URL` = your Render URL.
4. In Render, set `CORS_ORIGINS` = your Vercel URL (no trailing slash) and redeploy.

Never commit `.env` files or API keys.
