interface GaugeProps {
  value: number;
  target: number;
  min: number;
  max: number;
  tolerance: number;
  active?: boolean;
  label?: string;
}

const START = 225; // bottom-left
const SWEEP = 270;

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  if (to - from < 0.01) to = from + 0.01;
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${large} 1 ${b.x} ${b.y}`;
}

export function Gauge({ value, target, min, max, tolerance, active, label }: GaugeProps) {
  const size = 300;
  const c = size / 2;
  const r = 128;
  const span = Math.max(max - min, 1);
  const clamp = (v: number) => Math.min(Math.max(v, min), max);
  const toAngle = (v: number) => START + ((clamp(v) - min) / span) * SWEEP;

  const err = Math.abs(target - value);
  const inRange = err <= tolerance;
  const zero = toAngle(Math.min(Math.max(0, min), max));
  const cur = toAngle(value);
  const tgt = toAngle(target);
  const dot = polar(c, c, r, cur);
  const tIn = polar(c, c, r - 16, tgt);
  const tOut = polar(c, c, r + 16, tgt);

  const ticks = 28;

  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="relative">
        <svg viewBox={`0 0 ${size} ${size}`} className="block w-full">
          {Array.from({ length: ticks + 1 }).map((_, i) => {
            const a = START + (SWEEP / ticks) * i;
            const major = i % 7 === 0;
            const p1 = polar(c, c, r - 18, a);
            const p2 = polar(c, c, r - (major ? 28 : 23), a);
            return (
              <line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="var(--color-muted-foreground)"
                strokeWidth={major ? 1.6 : 1}
                opacity={major ? 0.7 : 0.35}
              />
            );
          })}
          <path d={arc(c, c, r, START, START + SWEEP)} fill="none" stroke="var(--color-track)" strokeWidth="10" strokeLinecap="round" />
          <path
            d={arc(c, c, r, toAngle(target - tolerance), toAngle(target + tolerance))}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="10"
            opacity="0.28"
          />
          <path
            d={arc(c, c, r, Math.min(zero, cur), Math.max(zero, cur))}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="10"
            strokeLinecap="round"
            className="transition-all duration-150 ease-out"
          />
          <line x1={tIn.x} y1={tIn.y} x2={tOut.x} y2={tOut.y} stroke="var(--color-foreground)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx={dot.x} cy={dot.y} r="9" fill="var(--color-background)" stroke="var(--color-primary)" strokeWidth="4" />
        </svg>

        {/* Center readout – kept within the inner circle, no geometry crosses it */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center text-center">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              {label ?? "Ángulo real"}
            </span>
            <span
              className={`mt-1 font-display text-5xl font-semibold leading-none tabular-nums text-foreground ${
                active ? "animate-breathe" : ""
              }`}
            >
              {value.toFixed(1)}
              <span className="text-2xl text-muted-foreground">°</span>
            </span>
          </div>
        </div>
      </div>

      {/* Secondary data below the dial, never overlapping it */}
      <div className="mt-2 grid grid-cols-3 divide-x divide-border rounded-lg border border-border text-center">
        <div className="px-2 py-2">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Objetivo</div>
          <div className="font-display text-base font-semibold tabular-nums">{target.toFixed(1)}°</div>
        </div>
        <div className="px-2 py-2">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Error</div>
          <div className={`font-display text-base font-semibold tabular-nums ${inRange ? "text-primary" : "text-foreground"}`}>
            {err.toFixed(1)}°
          </div>
        </div>
        <div className="px-2 py-2">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Rango</div>
          <div className="font-display text-base font-semibold tabular-nums">
            {min}° / {max}°
          </div>
        </div>
      </div>
    </div>
  );
}
