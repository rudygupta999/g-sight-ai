import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";

import { StatusBadge } from "@/components/noc/StatusBadge";
import { Input } from "@/components/ui/input";
import { SCENARIO_LABEL, type Health } from "@/lib/simulator";
import { cellsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cells/")({
  head: () => ({
    meta: [
      { title: "Cell Monitoring — 5G NOC" },
      {
        name: "description",
        content:
          "Table of all monitored 5G cells with RSRP, RSRQ, SINR, throughput, latency, users and PRB utilization.",
      },
      { property: "og:title", content: "Cell Monitoring — 5G NOC" },
      {
        property: "og:description",
        content: "Browse every monitored 5G cell and open detailed KPI history.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(cellsQuery()),
  component: CellsPage,
});

const FILTERS = ["all", "healthy", "warning", "critical"] as const;

function CellsPage() {
  const { data: cells } = useSuspenseQuery(cellsQuery());
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const rows = useMemo(
    () =>
      cells.filter(
        (c) =>
          (filter === "all" || c.health === (filter as Health)) &&
          (c.id.toLowerCase().includes(q.toLowerCase()) ||
            c.site.toLowerCase().includes(q.toLowerCase())),
      ),
    [cells, q, filter],
  );

  return (
    <main className="flex-1 px-5 py-6 md:px-8">
      <h1 className="text-2xl font-semibold md:text-3xl">Cell Monitoring</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {cells.length} cells · click any row for detailed KPIs, history and AI fault analysis.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search cell or site…"
            className="pl-9"
          />
        </div>
        <div className="flex gap-1 rounded-md border border-border bg-card p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded px-3 py-1 text-xs capitalize transition-colors",
                filter === f
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="panel mt-4 overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-3">Cell</th>
              <th className="px-4 py-3">Site / band</th>
              <th className="px-4 py-3">Scenario</th>
              <th className="px-4 py-3 text-right">RSRP</th>
              <th className="px-4 py-3 text-right">RSRQ</th>
              <th className="px-4 py-3 text-right">SINR</th>
              <th className="px-4 py-3 text-right">Mbps</th>
              <th className="px-4 py-3 text-right">Latency</th>
              <th className="px-4 py-3 text-right">Users</th>
              <th className="px-4 py-3 text-right">PRB</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-b border-border/60 last:border-0 hover:bg-accent/40">
                <td className="px-4 py-3 font-mono text-xs">{c.id}</td>
                <td className="px-4 py-3">
                  <div>{c.site}</div>
                  <div className="text-xs text-muted-foreground">{c.band}</div>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {SCENARIO_LABEL[c.scenario]}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs">{c.rsrp}</td>
                <td className="px-4 py-3 text-right font-mono text-xs">{c.rsrq}</td>
                <td className="px-4 py-3 text-right font-mono text-xs">{c.sinr}</td>
                <td className="px-4 py-3 text-right font-mono text-xs">{c.throughput}</td>
                <td className="px-4 py-3 text-right font-mono text-xs">{c.latency}</td>
                <td className="px-4 py-3 text-right font-mono text-xs">{c.users}</td>
                <td className="px-4 py-3 text-right font-mono text-xs">{c.utilization}%</td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.health} />
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to="/cells/$cellId"
                    params={{ cellId: c.id }}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    Details <ArrowUpRight className="size-3" />
                  </Link>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No cells match this filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}
