import {
  computeStats,
  detectAnomalies,
  generateCells,
  generateHistory,
  SCENARIO_LABEL,
  type Cell,
} from "./simulator";

/**
 * In-memory network state (the "database" of the simulator).
 * Regenerated on demand through the /simulate endpoint.
 */
interface NetworkState {
  seed: number;
  cells: Cell[];
  generatedAt: string;
}

let state: NetworkState | null = null;

export function getState(): NetworkState {
  if (!state) state = buildState(20260812);
  return state;
}

function buildState(seed: number, count = 16): NetworkState {
  return { seed, cells: generateCells(seed, count), generatedAt: new Date().toISOString() };
}

export function resimulate(seed: number | undefined, count: number | undefined) {
  state = buildState(seed ?? Math.floor(Math.random() * 1_000_000), count ?? 16);
  return state;
}

export function listCells() {
  return getState().cells;
}

export function findCell(id: string) {
  return getState().cells.find((c) => c.id.toLowerCase() === id.toLowerCase()) ?? null;
}

export function cellDetail(id: string) {
  const cell = findCell(id);
  if (!cell) return null;
  const anomalies = detectAnomalies([cell]);
  return { cell, history: generateHistory(cell), anomalies };
}

export function anomalies() {
  return detectAnomalies(getState().cells);
}

export function dashboard() {
  const cells = getState().cells;
  return {
    stats: computeStats(cells, detectAnomalies(cells)),
    generatedAt: getState().generatedAt,
  };
}

/** Formats real measurements so the model can only reason over given values. */
export function describeCell(cell: Cell) {
  return [
    `Cell ID: ${cell.id}`,
    `Site: ${cell.site}`,
    `Band: ${cell.band}`,
    `Injected scenario label: ${SCENARIO_LABEL[cell.scenario]}`,
    `RSRP: ${cell.rsrp} dBm`,
    `RSRQ: ${cell.rsrq} dB`,
    `SINR: ${cell.sinr} dB`,
    `SNR: ${cell.snr} dB`,
    `Downlink throughput: ${cell.throughput} Mbps`,
    `Latency: ${cell.latency} ms`,
    `Connected users: ${cell.users}`,
    `PRB utilization: ${cell.utilization} %`,
    `Interference level: ${cell.interference} dBm`,
    `Rule-based health: ${cell.health} (score ${cell.score}/100)`,
  ].join("\n");
}

export const AI_MODEL = "google/gemini-2.5-flash";

export const ANALYSIS_SYSTEM_PROMPT = `You are a senior 5G RAN performance engineer supporting a NOC dashboard.
You will be given the measured KPIs of a single 5G cell.

Strict rules:
- Use ONLY the numbers provided. NEVER invent, estimate or assume measurements that were not given.
- If something cannot be determined from the provided KPIs, say so explicitly.
- Be concise and practical. Plain markdown, no code blocks.

Answer with these markdown sections, in this order:
### Overall condition
### Likely problem
### Evidence from the metrics
### Possible cause
### Recommended actions
(3-5 concrete engineering actions as a bullet list)`;

export const CHAT_SYSTEM_PROMPT = `You are a 5G RAN assistant embedded in a network monitoring dashboard.
You are given a live snapshot of every monitored cell and the currently detected anomalies.

Strict rules:
- Answer only from the snapshot provided. NEVER invent measurements, cells, sites or counters.
- If a cell or metric is not in the snapshot, say it is not available.
- Keep answers short, technical and actionable. Reference cell IDs and exact values.`;

export function snapshotForChat() {
  const cells = getState().cells;
  const lines = cells.map(
    (c) =>
      `${c.id} | ${c.site} | ${c.band} | RSRP ${c.rsrp} dBm | RSRQ ${c.rsrq} dB | SINR ${c.sinr} dB | SNR ${c.snr} dB | ` +
      `TP ${c.throughput} Mbps | Lat ${c.latency} ms | Users ${c.users} | PRB ${c.utilization}% | Interf ${c.interference} dBm | ${c.health}`,
  );
  const anoms = detectAnomalies(cells).map(
    (a) => `${a.cellId}: ${a.type} (${a.severity}) ${a.metric}=${a.value} threshold ${a.threshold}`,
  );
  return `LIVE CELL SNAPSHOT (${cells.length} cells):\n${lines.join("\n")}\n\nDETECTED ANOMALIES:\n${
    anoms.length ? anoms.join("\n") : "none"
  }`;
}

export async function callGateway(messages: { role: string; content: string }[]) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI is not configured: LOVABLE_API_KEY is missing.");

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({ model: AI_MODEL, messages }),
  });

  if (res.status === 429) throw new Error("AI rate limit reached. Please retry in a moment.");
  if (res.status === 402) throw new Error("AI credits exhausted for this workspace.");
  if (!res.ok) throw new Error(`AI request failed (${res.status}): ${await res.text()}`);

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("The AI returned an empty response.");
  return text;
}
