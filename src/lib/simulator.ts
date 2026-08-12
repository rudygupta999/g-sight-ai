/**
 * 5G network simulator (pure, deterministic given a seed).
 * Shared between server functions and the client for typing.
 */

export type Health = "healthy" | "warning" | "critical";

export interface CellMetrics {
  rsrp: number; // dBm
  rsrq: number; // dB
  sinr: number; // dB
  snr: number; // dB
  throughput: number; // Mbps
  latency: number; // ms
  users: number;
  utilization: number; // %
  interference: number; // dBm
}

export interface Cell extends CellMetrics {
  id: string;
  name: string;
  band: string;
  site: string;
  lat: number;
  lon: number;
  scenario: Scenario;
  health: Health;
  score: number; // 0-100
  updatedAt: string;
}

export interface HistoryPoint extends CellMetrics {
  t: string; // "HH:mm"
}

export interface Anomaly {
  id: string;
  cellId: string;
  cellName: string;
  type: string;
  severity: "warning" | "critical";
  metric: string;
  value: number;
  threshold: number;
  description: string;
}

export type Scenario =
  | "normal"
  | "high_interference"
  | "congestion"
  | "poor_coverage"
  | "high_latency";

export const SCENARIO_LABEL: Record<Scenario, string> = {
  normal: "Nominal",
  high_interference: "High interference",
  congestion: "Congestion",
  poor_coverage: "Poor coverage",
  high_latency: "High latency",
};

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const BANDS = ["n78 (3.5 GHz)", "n258 (26 GHz)", "n41 (2.6 GHz)", "n28 (700 MHz)"];
const SITES = ["Central", "Riverside", "Industrial Park", "Airport", "Northgate", "Harbour"];

/** Base coordinates (city-scale cluster) for the map. */
const BASE_LAT = 12.9716;
const BASE_LON = 77.5946;

function scenarioFor(r: () => number): Scenario {
  const x = r();
  if (x < 0.58) return "normal";
  if (x < 0.69) return "high_interference";
  if (x < 0.8) return "congestion";
  if (x < 0.9) return "poor_coverage";
  return "high_latency";
}

function metricsFor(scenario: Scenario, r: () => number): CellMetrics {
  let rsrp = -85 + r() * 15; // -85..-70
  let sinr = 15 + r() * 10; // 15..25
  let interference = -110 + r() * 8;
  let utilization = 25 + r() * 35;
  let latency = 8 + r() * 8;
  let users = Math.round(60 + r() * 120);

  switch (scenario) {
    case "high_interference":
      interference = -92 + r() * 8;
      sinr = 0 + r() * 5;
      break;
    case "congestion":
      utilization = 88 + r() * 11;
      users = Math.round(420 + r() * 260);
      latency = 35 + r() * 25;
      sinr = 6 + r() * 4;
      break;
    case "poor_coverage":
      rsrp = -118 + r() * 8;
      sinr = 2 + r() * 4;
      break;
    case "high_latency":
      latency = 70 + r() * 60;
      utilization = 60 + r() * 20;
      break;
    default:
      break;
  }

  const rsrq = clamp(-10 + (sinr - 10) * 0.35 + r() * 1.5, -19.5, -3);
  const snr = sinr + (r() * 2 - 1);
  const spectral = clamp((sinr + 5) / 30, 0.03, 1);
  const headroom = clamp(1 - utilization / 120, 0.15, 1);
  const throughput = clamp(950 * spectral * headroom + r() * 20, 1, 1100);

  return {
    rsrp: round(rsrp),
    rsrq: round(rsrq),
    sinr: round(sinr),
    snr: round(snr),
    throughput: round(throughput),
    latency: round(latency),
    users,
    utilization: round(utilization),
    interference: round(interference),
  };
}

/** Per-metric scoring used for cell health and the network health score. */
export function scoreMetrics(m: CellMetrics): number {
  const s = [
    clamp((m.sinr + 5) / 25, 0, 1), // sinr -5..20
    clamp((m.rsrp + 120) / 45, 0, 1), // rsrp -120..-75
    clamp(1 - m.utilization / 100, 0, 1),
    clamp(1 - (m.latency - 5) / 95, 0, 1),
    clamp(1 - (m.interference + 115) / 30, 0, 1),
  ];
  return Math.round((s.reduce((a, b) => a + b, 0) / s.length) * 100);
}

export function healthFrom(m: CellMetrics): Health {
  const critical =
    m.sinr < 5 || m.rsrp < -110 || m.utilization > 90 || m.latency > 60 || m.interference > -95;
  const warning =
    m.sinr < 10 || m.rsrp < -100 || m.utilization > 75 || m.latency > 30 || m.interference > -102;
  return critical ? "critical" : warning ? "warning" : "healthy";
}

export function generateCells(seed: number, count = 16): Cell[] {
  const r = rng(seed);
  const cells: Cell[] = [];
  for (let i = 0; i < count; i++) {
    const scenario = scenarioFor(r);
    const m = metricsFor(scenario, r);
    const id = `CELL-${String(i + 1).padStart(3, "0")}`;
    cells.push({
      id,
      name: id,
      band: BANDS[Math.floor(r() * BANDS.length)] ?? BANDS[0]!,
      site: `${SITES[Math.floor(r() * SITES.length)] ?? SITES[0]!} gNB-${100 + i}`,
      lat: round(BASE_LAT + (r() - 0.5) * 0.12, 5),
      lon: round(BASE_LON + (r() - 0.5) * 0.12, 5),
      scenario,
      health: healthFrom(m),
      score: scoreMetrics(m),
      updatedAt: new Date().toISOString(),
      ...m,
    });
  }
  return cells;
}

/** 24 hourly history points ending "now", drifting around the current metrics. */
export function generateHistory(cell: Cell, points = 24): HistoryPoint[] {
  const r = rng(
    cell.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0) * 7919 + Math.round(cell.sinr * 10),
  );
  const out: HistoryPoint[] = [];
  for (let i = points - 1; i >= 0; i--) {
    const wobble = (scale: number) => (r() - 0.5) * scale * (i / points + 0.35);
    const sinr = round(clamp(cell.sinr + wobble(8), -5, 30));
    const utilization = round(clamp(cell.utilization + wobble(25), 1, 100));
    const latency = round(clamp(cell.latency + wobble(cell.latency * 0.8), 3, 220));
    const spectral = clamp((sinr + 5) / 30, 0.03, 1);
    out.push({
      t: `${String((new Date().getHours() - i + 24) % 24).padStart(2, "0")}:00`,
      rsrp: round(clamp(cell.rsrp + wobble(8), -125, -60)),
      rsrq: round(clamp(cell.rsrq + wobble(3), -19.5, -3)),
      sinr,
      snr: round(sinr + (r() - 0.5)),
      throughput: round(clamp(950 * spectral * clamp(1 - utilization / 120, 0.15, 1), 1, 1100)),
      latency,
      users: Math.round(clamp(cell.users + wobble(cell.users * 0.5), 0, 900)),
      utilization,
      interference: round(clamp(cell.interference + wobble(8), -118, -85)),
    });
  }
  return out;
}

interface Rule {
  type: string;
  metric: keyof CellMetrics;
  label: string;
  threshold: number;
  critical: number;
  direction: "below" | "above";
  describe: (v: number) => string;
}

export const RULES: Rule[] = [
  {
    type: "Low SINR",
    metric: "sinr",
    label: "SINR",
    threshold: 10,
    critical: 5,
    direction: "below",
    describe: (v) => `SINR of ${v} dB limits achievable MCS and cell-edge throughput.`,
  },
  {
    type: "Poor coverage (RSRP)",
    metric: "rsrp",
    label: "RSRP",
    threshold: -100,
    critical: -110,
    direction: "below",
    describe: (v) => `RSRP of ${v} dBm indicates weak downlink coverage in the served area.`,
  },
  {
    type: "High utilization",
    metric: "utilization",
    label: "PRB utilization",
    threshold: 75,
    critical: 90,
    direction: "above",
    describe: (v) => `PRB utilization at ${v}% means the cell is close to capacity.`,
  },
  {
    type: "High latency",
    metric: "latency",
    label: "Latency",
    threshold: 30,
    critical: 60,
    direction: "above",
    describe: (v) => `Round-trip latency of ${v} ms breaches the low-latency service target.`,
  },
  {
    type: "High interference",
    metric: "interference",
    label: "Interference",
    threshold: -102,
    critical: -95,
    direction: "above",
    describe: (v) => `Measured interference of ${v} dBm raises the noise floor for this cell.`,
  },
];

export function detectAnomalies(cells: Cell[]): Anomaly[] {
  const out: Anomaly[] = [];
  for (const cell of cells) {
    for (const rule of RULES) {
      const value = cell[rule.metric] as number;
      const breached =
        rule.direction === "below" ? value < rule.threshold : value > rule.threshold;
      if (!breached) continue;
      const isCritical =
        rule.direction === "below" ? value < rule.critical : value > rule.critical;
      out.push({
        id: `${cell.id}-${rule.metric}`,
        cellId: cell.id,
        cellName: cell.name,
        type: rule.type,
        severity: isCritical ? "critical" : "warning",
        metric: rule.label,
        value,
        threshold: rule.threshold,
        description: rule.describe(value),
      });
    }
  }
  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "critical" ? -1 : 1));
}

export interface DashboardStats {
  total: number;
  healthy: number;
  warning: number;
  critical: number;
  avgSinr: number;
  avgThroughput: number;
  avgLatency: number;
  avgUtilization: number;
  totalUsers: number;
  healthScore: number;
  anomalyCount: number;
  scenarioBreakdown: { scenario: string; count: number }[];
  throughputByCell: { cell: string; throughput: number; latency: number }[];
  sinrByCell: { cell: string; sinr: number; utilization: number }[];
}

export function computeStats(cells: Cell[], anomalies: Anomaly[]): DashboardStats {
  const avg = (fn: (c: Cell) => number) =>
    round(cells.reduce((a, c) => a + fn(c), 0) / Math.max(cells.length, 1));
  const counts = new Map<string, number>();
  for (const c of cells) {
    const label = SCENARIO_LABEL[c.scenario];
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return {
    total: cells.length,
    healthy: cells.filter((c) => c.health === "healthy").length,
    warning: cells.filter((c) => c.health === "warning").length,
    critical: cells.filter((c) => c.health === "critical").length,
    avgSinr: avg((c) => c.sinr),
    avgThroughput: avg((c) => c.throughput),
    avgLatency: avg((c) => c.latency),
    avgUtilization: avg((c) => c.utilization),
    totalUsers: cells.reduce((a, c) => a + c.users, 0),
    healthScore: Math.round(cells.reduce((a, c) => a + c.score, 0) / Math.max(cells.length, 1)),
    anomalyCount: anomalies.length,
    scenarioBreakdown: [...counts].map(([scenario, count]) => ({ scenario, count })),
    throughputByCell: cells.map((c) => ({
      cell: c.id.replace("CELL-", "C"),
      throughput: c.throughput,
      latency: c.latency,
    })),
    sinrByCell: cells.map((c) => ({
      cell: c.id.replace("CELL-", "C"),
      sinr: c.sinr,
      utilization: c.utilization,
    })),
  };
}
