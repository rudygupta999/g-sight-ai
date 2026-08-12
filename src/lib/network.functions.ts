import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  anomalies,
  callGateway,
  cellDetail,
  dashboard,
  describeCell,
  findCell,
  listCells,
  resimulate,
  snapshotForChat,
  ANALYSIS_SYSTEM_PROMPT,
  CHAT_SYSTEM_PROMPT,
} from "./network.server";

export const getHealth = createServerFn({ method: "GET" }).handler(async () => ({
  status: "ok" as const,
  service: "5g-monitoring-api",
  time: new Date().toISOString(),
}));

export const getCells = createServerFn({ method: "GET" }).handler(async () => listCells());

export const getCell = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string() }).parse(d))
  .handler(async ({ data }) => cellDetail(data.id));

export const getDashboard = createServerFn({ method: "GET" }).handler(async () => dashboard());

export const getAnomalies = createServerFn({ method: "GET" }).handler(async () => anomalies());

export const runSimulation = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({ seed: z.number().optional(), count: z.number().min(5).max(30).optional() })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const s = resimulate(data.seed, data.count);
    return { seed: s.seed, count: s.cells.length, generatedAt: s.generatedAt };
  });

export const analyzeCell = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const cell = findCell(data.id);
    if (!cell) throw new Error(`Cell ${data.id} not found.`);
    const analysis = await callGateway([
      { role: "system", content: ANALYSIS_SYSTEM_PROMPT },
      { role: "user", content: `Analyze this cell.\n\n${describeCell(cell)}` },
    ]);
    return { cellId: cell.id, analysis, generatedAt: new Date().toISOString() };
  });

export const chatWithNetwork = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        messages: z
          .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1) }))
          .min(1)
          .max(20),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const reply = await callGateway([
      { role: "system", content: CHAT_SYSTEM_PROMPT },
      { role: "system", content: snapshotForChat() },
      ...data.messages,
    ]);
    return { reply };
  });
