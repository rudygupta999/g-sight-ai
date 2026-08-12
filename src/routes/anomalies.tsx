import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, ShieldCheck, TriangleAlert } from "lucide-react";

import { KpiCard } from "@/components/noc/KpiCard";
import { StatusBadge } from "@/components/noc/StatusBadge";
import { anomaliesQuery } from "@/lib/queries";
import { RULES } from "@/lib/simulator";

export const Route = createFileRoute("/anomalies")({
  head: () => ({
    meta: [
      { title: "Anomaly Detection — 5G NOC" },
      {
        name: "description",
        content:
          "Rule-based 5G anomaly detection for low SINR, poor RSRP, high utilization, high latency and interference.",
      },
      { property: "og:title", content: "Anomaly Detection — 5G NOC" },
      {
        property: "og:description",
        content: "All detected 5G RAN anomalies with severity and affected cell.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(anomaliesQuery()),
  component: AnomaliesPage,
});

function AnomaliesPage() {
  const { data: anomalies } = useSuspenseQuery(anomaliesQuery());
  const critical = anomalies.filter((a) => a.severity === "critical").length;
  const affected = new Set(anomalies.map((a) => a.cellId)).size;

  return (
    <main className="flex-1 px-5 py-6 md:px-8">
      <h1 className="text-2xl font-semibold md:text-3xl">Anomaly Detection</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Rule-based detection over the live snapshot — each breach lists the metric, value and
        threshold.
      </p>

      <section className="mt-5 grid gap-4 sm:grid-cols-3">
        <KpiCard
          label="Total anomalies"
          value={anomalies.length}
          icon={TriangleAlert}
          tone={anomalies.length ? "warning" : "healthy"}
        />
        <KpiCard
          label="Critical"
          value={critical}
          icon={TriangleAlert}
          tone={critical ? "critical" : "healthy"}
        />
        <KpiCard label="Affected cells" value={affected} icon={ShieldCheck} tone="info" />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="panel overflow-x-auto lg:col-span-2">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Cell</th>
                <th className="px-4 py-3">Anomaly</th>
                <th className="px-4 py-3">Evidence</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {anomalies.map((a) => (
                <tr key={a.id} className="border-b border-border/60 last:border-0 hover:bg-accent/40">
                  <td className="px-4 py-3 font-mono text-xs">{a.cellId}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{a.type}</div>
                    <div className="text-xs text-muted-foreground">{a.description}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {a.metric} {a.value} / thr {a.threshold}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.severity} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to="/cells/$cellId"
                      params={{ cellId: a.cellId }}
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      Inspect <ArrowUpRight className="size-3" />
                    </Link>
                  </td>
                </tr>
              ))}
              {anomalies.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    No anomalies detected in the current snapshot.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Detection rules</h2>
          <ul className="mt-3 space-y-2">
            {RULES.map((r) => (
              <li key={r.type} className="rounded-md border border-border bg-card px-3 py-2">
                <p className="text-sm font-medium">{r.type}</p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  warning: {r.label} {r.direction} {r.threshold} · critical: {r.direction}{" "}
                  {r.critical}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
