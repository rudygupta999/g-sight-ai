import type { Health } from "@/lib/simulator";
import { cn } from "@/lib/utils";

const styles: Record<Health | "warning" | "critical", string> = {
  healthy: "bg-healthy/12 text-healthy border-healthy/35",
  warning: "bg-warning/12 text-warning border-warning/35",
  critical: "bg-critical/14 text-critical border-critical/40",
};

export function StatusBadge({
  status,
  className,
}: {
  status: Health | "warning" | "critical";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        styles[status],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
