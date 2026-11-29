# Breathe it: project status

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

- Quality pass (30 Nov): ruff, mypy, ESLint, Vitest, CI, security headers, skip link, page titles
- Deployed to Vercel and Render by the owner

## Verified (30 Nov)
- Backend: `pytest` 90 passed (Open-Meteo and Gemini mocked), ruff and mypy clean
- Frontend: 15 tests passed, ESLint clean, production build passes

## Known limitations
- Planner ranks forecast hours in the browser; there is no planner endpoint
- Free hosting shares outbound IP addresses, so the data provider may rate-limit requests
- Real Gemini answer quality has not been systematically evaluated
- Not tested: screen readers, browsers other than Chromium
