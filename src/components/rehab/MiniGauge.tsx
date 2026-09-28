interface MiniGaugeProps {
  value: number;
  target: number;
  min: number;
  center: number;
  max: number;
  tone: "success" | "warning" | "danger" | "muted";
}

export function MiniGauge({ value, target, min, center, max, tone }: MiniGaugeProps) {
  const size = 72;
  const c = size / 2;
  const r = 30;
  const span = Math.max(max - min, 1);
  const pct = (Math.min(Math.max(value, min), max) - min) / span;
  const tpct = (Math.min(Math.max(target, min), max) - min) / span;
  const cpct = (center - min) / span;
  const circ = 2 * Math.PI * r * 0.75;
  const color =
    tone === "muted" ? "var(--color-muted-foreground)" : "var(--color-primary)";

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-[72px] w-[72px]">
      <g transform={`rotate(135 ${c} ${c})`}>
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="var(--color-track)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${circ} 999`}
        />
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${circ * pct} 999`}
          className="transition-all duration-200"
        />
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="var(--color-muted-foreground)"
          strokeWidth="9"
          strokeDasharray="2 999"
          strokeDashoffset={-circ * cpct}
        />
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="var(--color-foreground)"
          strokeWidth="9"
          strokeDasharray={`2 999`}
          strokeDashoffset={-circ * tpct}
        />
      </g>
      <text
        x={c}
        y={c + 5}
        textAnchor="middle"
        className="fill-foreground text-[13px] font-semibold tabular-nums"
      >
        {value.toFixed(0)}°
      </text>
    </svg>
  );
}
