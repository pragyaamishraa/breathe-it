# Breathe it: project status

Deadline: **29 November 2026, 11:59 PM IST**

## Done
- Architecture, project setup and design system
- Backend: location search, current, forecast and compare endpoints, AQI engine, caching, rate limits
- Frontend (29 Nov)
  - Landing page with animated atmosphere and scroll reveals
  - Dashboard: animated gauge, pollutant cards, US AQI, loading, error, stale and unavailable states
  - Forecast: hourly and daily Recharts views with table view
  - City explorer: search, up to 4 cities, per-city failures, saved selection
  - Day planner: activities, time window, expandable timeline, ranked **in the browser** from the real forecast
  - Assistant: chat UI and SSE client
  - Shared location, geolocation, preset cities, reduced-motion handling

- Gemini assistant (29 Nov)
  - `google-genai` SDK, streaming SSE, status endpoint
  - Server-fetched context: current, forecast, both AQIs, saved comparison cities
  - Errors for missing key, rejected key, quota, unknown model, timeout, empty reply
  - Separate chat rate limit

## Verified
- Live Open-Meteo smoke test passed on the owner's machine (29 Nov, reported by owner)
- `pytest`: 88 passed (Open-Meteo and Gemini mocked)
- `npm run build` passes
- Real `google-genai` SDK against a local imitation of Google's API: streaming and error mapping
- Browser: chat streaming, two turns, quota error, retry, unconfigured banner

## Not done
- **No call to real Gemini yet** (needs the owner's key and model)
- Answer quality and safety behaviour of the real model not evaluated
- `POST /api/v1/planner` (planner ranks forecast hours in the browser)
- Deployment and GitHub push
- Not tested: stale banner, geolocation, real phone, other browsers, screen reader
- No city detail drawer

## Next
1. Add `GEMINI_API_KEY` and `GEMINI_MODEL`, ask real questions, check answers against the dashboard
2. Deploy (Render, then Vercel)
