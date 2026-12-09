import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { formatNombre } from "../utils/dates";

export const CHART_PALETTE = [
  "#8b5cf6", // Violet lumineux
  "#3b82f6", // Cobalt électrique
  "#10b981", // Émeraude
  "#f97316", // Cuivre / Ambre
  "#6366f1", // Indigo
  "#06b6d4", // Cyan lagon
  "#ec4899", // Rose magenta
  "#84cc16", // Vert lime
];

export function ChartGradients() {
  return (
    <defs>
      <linearGradient id="barViolet" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.95} />
        <stop offset="100%" stopColor="#6d28d9" stopOpacity={0.78} />
      </linearGradient>
      <linearGradient id="barCobalt" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.95} />
        <stop offset="100%" stopColor="#2563eb" stopOpacity={0.78} />
      </linearGradient>
      <linearGradient id="barEmerald" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#34d399" stopOpacity={0.95} />
        <stop offset="100%" stopColor="#059669" stopOpacity={0.78} />
      </linearGradient>
      <linearGradient id="barCopper" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fb923c" stopOpacity={0.95} />
        <stop offset="100%" stopColor="#ea580c" stopOpacity={0.78} />
      </linearGradient>
      <linearGradient id="barIndigo" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#818cf8" stopOpacity={0.95} />
        <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.78} />
      </linearGradient>
      <linearGradient id="areaViolet" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.42} />
        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.02} />
      </linearGradient>
    </defs>
  );
}

export function GlassChartTooltip({ active, payload, label, labelFormatter, unit = "" }) {
  if (!active || !payload?.length) return null;
  const title = labelFormatter ? labelFormatter(label ?? payload[0]?.name) : (label ?? payload[0]?.name);

  return (
    <div className="rounded-xl border border-slate-900/12 dark:border-white/[0.12] bg-white/95 dark:bg-[#0b0a18]/95 backdrop-blur-2xl px-3 py-2 text-xs shadow-[0_14px_34px_rgba(0,0,0,0.45)] min-w-[140px]">
      {title ? (
        <div className="mb-1.5 font-semibold text-foreground border-b border-slate-900/8 dark:border-white/[0.08] pb-1">
          {title}
        </div>
      ) : null}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const color = entry.color || entry.payload?.fill || "#8b5cf6";
          const val = formatNombre(entry.value);
          return (
            <div key={idx} className="flex items-center justify-between gap-3 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ background: color }}
                />
                <span className="truncate max-w-[150px]">{entry.name}</span>
              </span>
              <span className="font-bold text-foreground">
                {val}{unit ? ` ${unit}` : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CompactChartCard({ titre, badge, hauteur = 220, className = "", children }) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2 pt-4 px-4 sm:px-5">
        <CardTitle className="text-sm font-semibold tracking-tight">{titre}</CardTitle>
        {badge ? (
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums whitespace-nowrap">
            {badge}
          </span>
        ) : null}
      </CardHeader>
      <CardContent className="px-3 pb-3.5 pt-1 sm:px-4">
        <div style={{ height: hauteur }} className="w-full">
          {children}
        </div>
      </CardContent>
    </Card>
  );
}

export function formatAxisCompact(v) {
  const n = Number(v || 0);
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",")} M`;
  if (Math.abs(n) >= 10_000) return `${Math.round(n / 1000)} k`;
  return formatNombre(n);
}
