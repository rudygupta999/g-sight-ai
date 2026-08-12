import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Activity,
  Gauge,
  RefreshCw,
  Signal,
  Timer,
  TriangleAlert,
  Users,
  Waves,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell as RCell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { KpiCard } from "@/components/noc/KpiCard";
import { StatusBadge } from "@/components/noc/StatusBadge";
import { Button } from "@/components/ui/button";
import { anomaliesQuery, cellsQuery, dashboardQuery } from "@/lib/queries";
import { runSimulation } from "@/lib/network.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "5G NOC Dashboard — Live Network Health" },
      {
        name: "description",
        content:
          "Live 5G RAN KPIs: health score, SINR, throughput, latency and anomaly counts across all monitored cells.",
      },
      { property: "og:title", content: "5G NOC Dashboard — Live Network Health" },
      {
        property: "og:description",
        content: "Live 5G RAN KPIs, anomalies and AI-assisted fault analysis.",
      },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(dashboardQuery()),
      context.queryClient.ensureQueryData(cellsQuery()),
      context.queryClient.ensureQueryData(anomaliesQuery()),
    ]);
  },
  component: Dashboard,
});

const CHART_AXIS = {
  stroke: "var(--color-muted-foreground)",
  fontSize: 11,
} as const;

const tooltipStyle = {
  backgroundColor: "var(--color-popover)",
  border: "1px solid var(--color-border)",
  borderRadius: "8px",
  color: "var(--color-popover-foreground)",
  fontSize: "12px",
};

function Dashboard() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(dashboardQuery());
  const { data: cells } = useSuspenseQuery(cellsQuery());
  const { data: anomalies } = useSuspenseQuery(anomaliesQuery());
  const stats = data.stats;

  const simulate = useMutation({
    mutationFn: () => runSimulation({ data: {} }),
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("New network snapshot generated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pieColors = ["var(--color-healthy)", "var(--color-warning)", "var(--color-critical)"];
  const healthPie = [
    { name: "Healthy", value: stats.healthy },
    { name: "Warning", value: stats.warning },
    { name: "Critical", value: stats.critical },
  ];

  const worst = [...cells].sort((a, b) => a.score - b.score).slice(0, 5);

  return (
    <main className="flex-1 px-5 py-6 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
            Network operations center
          </p>
          <h1 className="mt-1 text-2xl font-semibold md:text-3xl">5G Radio Network Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Snapshot generated {new Date(data.generatedAt).toLocaleString()} · {stats.total} cells
            monitored
          </p>
        </div>
        <Button
          onClick={() => simulate.mutate()}
          disabled={simulate.isPending}
          className="gap-2"
        >
          <RefreshCw className={simulate.isPending ? "size-4 animate-spin" : "size-4"} />
          Run simulation
        </Button>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Network health score"
          value={stats.healthScore}
          unit="/100"
          icon={Gauge}
          tone={stats.healthScore > 70 ? "healthy" : stats.healthScore > 45 ? "warning" : "critical"}
          hint={`${stats.healthy} healthy · ${stats.warning} warning · ${stats.critical} critical`}
        />
        <KpiCard label="Average SINR" value={stats.avgSinr} unit="dB" icon={Signal} tone="info" />
        <KpiCard
          label="Average throughput"
          value={stats.avgThroughput}
          unit="Mbps"
          icon={Waves}
          tone="default"
        />
        <KpiCard
          label="Average latency"
          value={stats.avgLatency}
          unit="ms"
          icon={Timer}
          tone={stats.avgLatency > 30 ? "critical" : "healthy"}
        />
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Cells monitored" value={stats.total} icon={Activity} />
        <KpiCard label="Connected users" value={stats.totalUsers.toLocaleString()} icon={Users} />
        <KpiCard
          label="Average PRB utilization"
          value={stats.avgUtilization}
          unit="%"
          icon={Gauge}
          tone={stats.avgUtilization > 75 ? "warning" : "healthy"}
        />
        <KpiCard
          label="Active anomalies"
          value={stats.anomalyCount}
          icon={TriangleAlert}
          tone={stats.anomalyCount ? "critical" : "healthy"}
          hint={`${anomalies.filter((a) => a.severity === "critical").length} critical`}
        />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="panel p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold">Throughput vs latency per cell</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.throughputByCell}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="cell" {...CHART_AXIS} />
                <YAxis yAxisId="left" {...CHART_AXIS} />
                <YAxis yAxisId="right" orientation="right" {...CHART_AXIS} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-secondary)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  yAxisId="left"
                  dataKey="throughput"
                  name="Throughput (Mbps)"
                  fill="var(--color-chart-1)"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="latency"
                  name="Latency (ms)"
                  stroke="var(--color-chart-4)"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Cell status distribution</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={healthPie}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={3}
                >
                  {healthPie.map((entry, i) => (
                    <RCell key={entry.name} fill={pieColors[i]} stroke="var(--color-panel)" />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="panel p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold">SINR and PRB utilization per cell</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.sinrByCell}>
                <defs>
                  <linearGradient id="sinrFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="cell" {...CHART_AXIS} />
                <YAxis {...CHART_AXIS} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="sinr"
                  name="SINR (dB)"
                  stroke="var(--color-chart-2)"
                  fill="url(#sinrFill)"
                />
                <Line
                  type="monotone"
                  dataKey="utilization"
                  name="PRB utilization (%)"
                  stroke="var(--color-chart-3)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Worst performing cells</h2>
          <ul className="mt-3 space-y-2">
            {worst.map((c) => (
              <li key={c.id}>
                <Link
                  to="/cells/$cellId"
                  params={{ cellId: c.id }}
                  className="flex items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-sm transition-colors hover:bg-accent"
                >
                  <span>
                    <span className="font-mono text-xs">{c.id}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{c.site}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{c.score}/100</span>
                    <StatusBadge status={c.health} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
