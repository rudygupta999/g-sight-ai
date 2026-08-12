import { queryOptions } from "@tanstack/react-query";
import { getAnomalies, getCell, getCells, getDashboard } from "./network.functions";

export const dashboardQuery = () =>
  queryOptions({ queryKey: ["dashboard"], queryFn: () => getDashboard() });

export const cellsQuery = () => queryOptions({ queryKey: ["cells"], queryFn: () => getCells() });

export const cellQuery = (id: string) =>
  queryOptions({ queryKey: ["cell", id], queryFn: () => getCell({ data: { id } }) });

export const anomaliesQuery = () =>
  queryOptions({ queryKey: ["anomalies"], queryFn: () => getAnomalies() });
