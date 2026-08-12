import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () =>
        new Response(
          JSON.stringify({
            status: "ok",
            service: "5g-monitoring-api",
            time: new Date().toISOString(),
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    },
  },
});
