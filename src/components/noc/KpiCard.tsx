import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  unit,
  icon: Icon,
  tone = "default",
  hint,
}: {
  label: string;
  value: string | number;
  unit?: string;
  icon?: LucideIcon;
  tone?: "default" | "healthy" | "warning" | "critical" | "info";
  hint?: string;
}) {
  const toneClass = {
    default: "text-primary",
    healthy: "text-healthy",
    warning: "text-warning",
    critical: "text-critical",
    info: "text-info",
  }[tone];

  return (
    <div className="panel relative overflow-hidden p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
            {label}
          </p>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums">
            {value}
            {unit ? (
              <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>
            ) : null}
          </p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className={cn("rounded-md bg-secondary p-2", toneClass)}>
            <Icon className="size-4" />
          </span>
        ) : null}
      </div>
    </div>
  );
}
