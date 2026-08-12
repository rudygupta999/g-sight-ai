import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Sparkles } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { StatusBadge } from "@/components/noc/StatusBadge";
import { Button } from "@/components/ui/button";
import { cellQuery } from "@/lib/queries";
import { analyzeCell } from "@/lib/network.functions";
import { SCENARIO_LABEL, type HistoryPoint } from "@/lib/simulator";

export const Route = createFileRoute("/cells/$cellId")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.cellId} — Cell Details | 5G NOC` },
      {
        name: "description",
        content: `Live KPIs, 24-hour history and AI fault analysis for 5G cell ${params.cellId}.`,
      },
      { property: "og:title", content: `${params.cellId} — Cell Details | 5G NOC` },
      {
        property: "og:description",
        content: `Live KPIs, 24-hour history and AI fault analysis for cell ${params.cellId}.`,
      },
    ],
  }),
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(cellQuery(params.cellId));
    if (!data) throw notFound();
  },
  component: CellDetail,
});

const AXIS = { stroke: "var(--color-muted-foreground)", fontSize: 11 } as const;
const tooltipStyle = {
  backgroundColor: "var(--color-popover)",
  border: "1px solid var(--color-border)",
  borderRadius: "8px",
  color: "var(--color-popover-foreground)",
  fontSize: "12px",
};

function Metric({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-lg tabular-nums">
        {value}
        <span className="ml-1 text-xs text-muted-foreground">{unit}</span>
      </p>
    </div>
  );
}

function HistoryChart({
  title,
  data,
  series,
}: {
  title: string;
  data: HistoryPoint[];
  series: { key: string; name: string; color: string }[];
}) {
  return (
    <div className="panel p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stroke={s.color}
                dot={false}
                strokeWidth={2}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function renderAnalysis(text: string) {
  return text.split("\n").map((line, i) => {
    const t = line.trim();
    if (!t) return <div key={i} className="h-2" />;
    if (t.startsWith("###"))
      return (
        <h3 key={i} className="mt-4 text-sm font-semibold text-primary">
          {t.replace(/^#+\s*/, "")}
        </h3>
      );
    if (t.startsWith("-") || t.startsWith("*"))
      return (
        <li key={i} className="ml-4 list-disc text-sm text-foreground/90">
          {t.replace(/^[-*]\s*/, "").replace(/\*\*/g, "")}
        </li>
      );
    return (
      <p key={i} className="text-sm text-foreground/90">
        {t.replace(/\*\*/g, "")}
      </p>
    );
  });
}

function CellDetail() {
  const { cellId } = Route.useParams();
  const { data } = useSuspenseQuery(cellQuery(cellId));

  const analyze = useMutation({
    mutationFn: () => analyzeCell({ data: { id: cellId } }),
    onError: (e: Error) => toast.error(e.message),
  });

  if (!data) return null;
  const { cell, history, anomalies } = data;

  return (
    <main className="flex-1 px-5 py-6 md:px-8">
      <Link to="/cells" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Back to cells
      </Link>

      <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-mono text-2xl font-semibold md:text-3xl">{cell.id}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {cell.site} · {cell.band} · scenario: {SCENARIO_LABEL[cell.scenario]}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={cell.health} />
          <span className="font-mono text-xs text-muted-foreground">score {cell.score}/100</span>
          <Button onClick={() => analyze.mutate()} disabled={analyze.isPending} className="gap-2">
            <Sparkles className={analyze.isPending ? "size-4 animate-pulse" : "size-4"} />
            {analyze.isPending ? "Analyzing…" : "Analyze with AI"}
          </Button>
        </div>
      </header>

      <section className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Metric label="RSRP" value={cell.rsrp} unit="dBm" />
        <Metric label="RSRQ" value={cell.rsrq} unit="dB" />
        <Metric label="SINR" value={cell.sinr} unit="dB" />
        <Metric label="SNR" value={cell.snr} unit="dB" />
        <Metric label="Interference" value={cell.interference} unit="dBm" />
        <Metric label="Throughput" value={cell.throughput} unit="Mbps" />
        <Metric label="Latency" value={cell.latency} unit="ms" />
        <Metric label="Connected users" value={cell.users} unit="" />
        <Metric label="PRB utilization" value={cell.utilization} unit="%" />
        <Metric label="Health score" value={cell.score} unit="/100" />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <HistoryChart
          title="Signal quality (24 h)"
          data={history}
          series={[
            { key: "sinr", name: "SINR (dB)", color: "var(--color-chart-2)" },
            { key: "rsrq", name: "RSRQ (dB)", color: "var(--color-chart-3)" },
          ]}
        />
        <HistoryChart
          title="Coverage & interference (24 h)"
          data={history}
          series={[
            { key: "rsrp", name: "RSRP (dBm)", color: "var(--color-chart-1)" },
            { key: "interference", name: "Interference (dBm)", color: "var(--color-chart-4)" },
          ]}
        />
        <HistoryChart
          title="Throughput & latency (24 h)"
          data={history}
          series={[
            { key: "throughput", name: "Throughput (Mbps)", color: "var(--color-chart-1)" },
            { key: "latency", name: "Latency (ms)", color: "var(--color-chart-4)" },
          ]}
        />
        <HistoryChart
          title="Load (24 h)"
          data={history}
          series={[
            { key: "users", name: "Connected users", color: "var(--color-chart-5)" },
            { key: "utilization", name: "PRB utilization (%)", color: "var(--color-chart-3)" },
          ]}
        />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Rule-based anomalies</h2>
          {anomalies.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No thresholds breached for this cell.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {anomalies.map((a) => (
                <li key={a.id} className="rounded-md border border-border bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{a.type}</span>
                    <StatusBadge status={a.severity} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{a.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {a.metric}: {a.value} (threshold {a.threshold})
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" /> AI fault analysis
          </h2>
          {analyze.data ? (
            <div className="mt-2 space-y-1">{renderAnalysis(analyze.data.analysis)}</div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              {analyze.isPending
                ? "Sending measured KPIs to the model…"
                : "Run “Analyze with AI” to get a condition summary, likely problem, evidence, probable cause and recommended actions — grounded only in this cell's measured KPIs."}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
