interface GaugeProps {
  value: number;
  target: number;
  min: number;
  max: number;
  tolerance: number;
  active?: boolean;
  label?: string;
}

const START = 135;
const SWEEP = 270;

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${large} 1 ${b.x} ${b.y}`;
}

export function Gauge({ value, target, min, max, tolerance, active, label }: GaugeProps) {
  const size = 280;
  const c = size / 2;
  const r = 112;
  const span = Math.max(max - min, 1);
  const toAngle = (v: number) => START + ((Math.min(Math.max(v, min), max) - min) / span) * SWEEP;

  const err = Math.abs(target - value);
  const tone = err <= tolerance ? "success" : err <= tolerance * 2.5 ? "warning" : "danger";
  const toneColor = `var(--color-${tone})`;

  const okFrom = toAngle(target - tolerance);
  const okTo = toAngle(target + tolerance);
  const midFrom = toAngle(target - tolerance * 2.5);
  const midTo = toAngle(target + tolerance * 2.5);
  const needle = toAngle(value);
  const tip = polar(c, c, r - 14, needle);
  const tail = polar(c, c, 18, needle + 180);

  return (
    <div className="relative mx-auto w-full max-w-[320px]">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full">
        <path
          d={arc(c, c, r, START, START + SWEEP)}
          fill="none"
          stroke="var(--color-track)"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d={arc(c, c, r, midFrom, midTo)}
          fill="none"
          stroke="var(--color-warning)"
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.35"
        />
        <path
          d={arc(c, c, r, okFrom, okTo)}
          fill="none"
          stroke="var(--color-success)"
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.75"
        />
        {Array.from({ length: 10 }).map((_, i) => {
          const a = START + (SWEEP / 9) * i;
          const p1 = polar(c, c, r - 16, a);
          const p2 = polar(c, c, r - 24, a);
          return (
            <line
              key={i}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="var(--color-muted-foreground)"
              strokeWidth="1.5"
              opacity="0.45"
            />
          );
        })}
        <line
          x1={polar(c, c, r + 12, toAngle(target)).x}
          y1={polar(c, c, r + 12, toAngle(target)).y}
          x2={polar(c, c, r - 26, toAngle(target)).x}
          y2={polar(c, c, r - 26, toAngle(target)).y}
          stroke="var(--color-primary)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1={tail.x}
          y1={tail.y}
          x2={tip.x}
          y2={tip.y}
          stroke={toneColor}
          strokeWidth="5"
          strokeLinecap="round"
          className="transition-all duration-150 ease-out"
        />
        <circle cx={c} cy={c} r="13" fill="var(--color-card)" stroke={toneColor} strokeWidth="4" />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-6">
        <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
          {label ?? "Ángulo real"}
        </span>
        <span
          className={`font-display text-5xl font-semibold tabular-nums text-foreground ${
            active ? "animate-breathe" : ""
          }`}
        >
          {value.toFixed(1)}°
        </span>
        <div className="mt-1 flex items-center gap-3 text-sm tabular-nums">
          <span className="text-muted-foreground">
            Obj. <span className="font-semibold text-foreground">{target.toFixed(1)}°</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
              tone === "success"
                ? "bg-success/12 text-success"
                : tone === "warning"
                  ? "bg-warning/15 text-warning"
                  : "bg-danger/12 text-danger"
            }`}
          >
            ±{err.toFixed(1)}°
          </span>
        </div>
      </div>
    </div>
  );
}
