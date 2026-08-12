import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";

import { StatusBadge } from "@/components/noc/StatusBadge";
import { cellsQuery } from "@/lib/queries";

const NetworkMap = lazy(() => import("@/components/noc/NetworkMap"));

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Network Map — 5G NOC" },
      {
        name: "description",
        content:
          "Geographic view of simulated 5G cell sites colour-coded by health: green healthy, yellow warning, red critical.",
      },
      { property: "og:title", content: "Network Map — 5G NOC" },
      {
        property: "og:description",
        content: "Geographic 5G cell map colour-coded by cell health status.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(cellsQuery()),
  component: MapPage,
});

function MapPage() {
  const { data: cells } = useSuspenseQuery(cellsQuery());
  const [selected, setSelected] = useState<string | null>(null);
  const cell = cells.find((c) => c.id === selected) ?? null;

  return (
    <main className="flex-1 px-5 py-6 md:px-8">
      <h1 className="text-2xl font-semibold md:text-3xl">Network Map</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Cell sites on OpenStreetMap — green healthy, yellow warning, red critical. Click a marker
        for KPIs.
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="panel h-[560px] overflow-hidden p-1">
          <ClientOnly
            fallback={
              <div className="grid h-full place-items-center text-sm text-muted-foreground">
                Loading map…
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="grid h-full place-items-center text-sm text-muted-foreground">
                  Loading map…
                </div>
              }
            >
              <NetworkMap cells={cells} onSelect={setSelected} />
            </Suspense>
          </ClientOnly>
        </div>

        <div className="panel p-4">
          <h2 className="text-sm font-semibold">{cell ? cell.id : "Site legend"}</h2>
          {cell ? (
            <div className="mt-3 space-y-2 text-sm">
              <StatusBadge status={cell.health} />
              <p className="text-muted-foreground">
                {cell.site} · {cell.band}
              </p>
              <ul className="space-y-1 font-mono text-xs text-muted-foreground">
                <li>RSRP {cell.rsrp} dBm</li>
                <li>SINR {cell.sinr} dB</li>
                <li>Throughput {cell.throughput} Mbps</li>
                <li>Latency {cell.latency} ms</li>
                <li>PRB {cell.utilization}%</li>
              </ul>
              <Link
                to="/cells/$cellId"
                params={{ cellId: cell.id }}
                className="inline-block text-xs text-primary hover:underline"
              >
                Open cell details →
              </Link>
            </div>
          ) : (
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-healthy" /> Healthy
              </li>
              <li className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-warning" /> Warning
              </li>
              <li className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-critical" /> Critical
              </li>
              <li className="pt-2 text-xs">Select a marker to inspect a site.</li>
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
