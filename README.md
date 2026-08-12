# AI-Powered 5G Network Monitoring and Fault Analysis Dashboard

A portfolio-grade NOC (Network Operations Center) dashboard that simulates a 5G radio network,
detects faults with rule-based anomaly detection, and explains them with a Generative AI model
that is grounded strictly in the measured KPIs.

## Features

- **5G network simulator** — 16 cells (configurable 5–30) with RSRP, RSRQ, SINR, SNR, throughput,
  latency, connected users, PRB utilization and interference. Injected fault scenarios: high
  interference, congestion, poor coverage, high latency.
- **Dashboard** — total / healthy / warning / critical cells, average SINR, throughput, latency,
  PRB utilization, connected users, a 0–100 network health score and interactive Recharts charts.
- **Cell monitoring** — searchable, filterable table of all cells plus a cell details page with
  current KPIs and 24-hour history charts.
- **Anomaly detection** — rule-based detection of low SINR, poor RSRP, high utilization, high
  latency and high interference, with severity, affected cell and the exact evidence.
- **Generative AI analysis** — "Analyze with AI" per cell. The server sends the cell's real
  measurements to the model, which returns: overall condition, likely problem, evidence, possible
  cause and recommended engineering actions. The prompt forbids inventing measurements.
- **AI chat** — ask questions such as "Why is CELL-005 performing poorly?" or "How can I improve
  its SINR?". The live snapshot of every cell + detected anomalies is passed as grounding context.
- **Network map** — Leaflet / OpenStreetMap markers colour-coded green (healthy), yellow (warning),
  red (critical), with KPI popups.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Leaflet |
| Routing | TanStack Router (file-based) + TanStack Query |
| Backend | TanStack Start server functions (Node/edge runtime) + server routes |
| AI | OpenAI-compatible chat completions API via the AI gateway, key from an env var |
| Container | Docker + docker-compose |

> Note: the backend runs as typed server endpoints inside the same app instead of a separate
> Python/FastAPI service, because this deployment target runs a single JavaScript server. The API
> surface, request/response shapes and separation of concerns match the FastAPI design one to one,
> and the simulator/detection logic lives in isolated modules (`src/lib/simulator.ts`,
> `src/lib/network.server.ts`) that could be ported to FastAPI without touching the UI.

## API surface

Server functions in `src/lib/network.functions.ts` (called as RPC from the UI):

| Endpoint | Method | Description |
| --- | --- | --- |
| `getHealth` | GET | Service health |
| `getCells` | GET | All simulated cells with current metrics |
| `getCell({ id })` | GET | One cell + 24 h metric history + its anomalies |
| `getDashboard` | GET | Aggregated dashboard statistics + health score |
| `getAnomalies` | GET | All rule-based anomalies |
| `analyzeCell({ id })` | POST | AI fault analysis for a single cell |
| `chatWithNetwork({ messages })` | POST | AI chat grounded in the live snapshot |
| `runSimulation({ seed?, count? })` | POST | Regenerate the network snapshot |

Plus a plain HTTP health check: `GET /api/public/health`.

## Local setup

```bash
bun install          # or: npm install
cp .env.example .env # add your AI key
bun run dev          # http://localhost:8080
```

Build and preview a production bundle:

```bash
bun run build
bun run preview
```

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `LOVABLE_API_KEY` | yes (for AI features) | Server-side key for AI analysis and chat |
| `PORT` | no | Production server port (default 3000) |

Secrets are only read server-side (inside request handlers) and are never bundled into the client.
Never commit a real `.env`.

## Docker

```bash
docker compose up --build
# app: http://localhost:3000
# health: http://localhost:3000/api/public/health
```

Or with plain Docker:

```bash
docker build -t 5g-noc-dashboard .
docker run -p 3000:3000 --env-file .env 5g-noc-dashboard
```

## Cloud deployment

- **Render / Railway** — create a Web Service from this repo, choose the Dockerfile, set
  `LOVABLE_API_KEY` in the service environment, expose port `3000`, and use
  `/api/public/health` as the health check path.
- **Vercel / Netlify** — deploy the repo directly; the build command is `bun run build` (or
  `npm run build`) and environment variables are configured in the project settings.

## Project structure

```
src/
  lib/
    simulator.ts          # pure 5G simulator, scoring, anomaly rules
    network.server.ts     # in-memory network state, AI prompts, gateway client
    network.functions.ts  # server endpoints (RPC)
    queries.ts            # TanStack Query options
  components/noc/         # KPI cards, status badges, Leaflet map
  routes/
    index.tsx             # dashboard
    cells.index.tsx       # cell table
    cells.$cellId.tsx     # cell details + AI analysis
    anomalies.tsx         # anomaly list + rules
    map.tsx               # network map
    chat.tsx              # AI assistant
    api/public/health.ts  # HTTP health check
```

## Notes on AI grounding

Both AI endpoints prepend a system prompt that forbids inventing measurements and instructs the
model to state explicitly when something cannot be determined from the provided KPIs. The chat
endpoint additionally injects a formatted snapshot of every cell and every detected anomaly, so
answers always reference real values from the current simulation.
