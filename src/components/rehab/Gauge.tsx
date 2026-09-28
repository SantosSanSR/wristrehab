import { useEffect, useRef, useState } from "react";

interface GaugeProps {
  value: number;
  target: number;
  min: number;
  center: number;
  max: number;
  tolerance: number;
  active?: boolean;
  label?: string;
}

const START = 270; // left horizontal
const SWEEP = 180; // semicircle: min on the left, max on the right

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    x: Math.round((cx + r * Math.cos(rad)) * 1000) / 1000,
    y: Math.round((cy + r * Math.sin(rad)) * 1000) / 1000,
  };
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  if (to - from < 0.01) to = from + 0.01;
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${large} 1 ${b.x} ${b.y}`;
}

export function Gauge({ value, target, min, center, max, tolerance, active, label }: GaugeProps) {
  const W = 300;
  const H = 196;
  const cx = W / 2;
  const cy = 170;
  const r = 126;
  const span = Math.max(max - min, 1);
  const clamp = (v: number) => Math.min(Math.max(v, min), max);
  const toAngle = (v: number) => START + ((clamp(v) - min) / span) * SWEEP;

  const err = Math.abs(target - value);
  const inRange = err <= tolerance;
  const cur = toAngle(value);
  const tgt = toAngle(target);
  const dot = polar(cx, cy, r, cur);
  const tIn = polar(cx, cy, r - 16, tgt);
  const tOut = polar(cx, cy, r + 14, tgt);
  const startPt = polar(cx, cy, r, START);
  const endPt = polar(cx, cy, r, START + SWEEP);
  const centerAngle = toAngle(center);
  const neutralPtA = polar(cx, cy, r - 14, centerAngle);
  const neutralPtB = polar(cx, cy, r - 27, centerAngle);

  const ticks = 18;

  // ---- Cycle-return breath: fires once each time the needle comes back home ----
  const prev = useRef<{ pct: number; min: number; max: number } | null>(null);
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    const pct = (clamp(value) - min) / span;
    const p = prev.current;
    prev.current = { pct, min, max };
    // Skip when the range itself changed (servo switch, therapy change…)
    if (p === null || p.min !== min || p.max !== max) return;
    // Poll steps can cover ~10% of the range, so compare against 5% itself,
    // not a high-water mark: fires exactly once on each dip below 5%.
    if (p.pct >= 0.05 && pct < 0.05) setPulse((k) => k + 1);
  }, [value, min, max, span, clamp]);

  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full">
          {/* Breathing halo while the session runs */}
          <circle
            cx={cx}
            cy={cy - 52}
            r={96}
            fill="var(--color-primary)"
            opacity={0.06}
            className={active ? "animate-halo" : ""}
          />

          {/* Ticks along the semicircle */}
          {Array.from({ length: ticks + 1 }).map((_, i) => {
            const a = START + (SWEEP / ticks) * i;
            const major = i % 6 === 0;
            const p1 = polar(cx, cy, r - 16, a);
            const p2 = polar(cx, cy, r - (major ? 27 : 22), a);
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

          {/* Actual neutral position, which need not be the range midpoint */}
          <line
            x1={neutralPtA.x}
            y1={neutralPtA.y}
            x2={neutralPtB.x}
            y2={neutralPtB.y}
            stroke="var(--color-muted-foreground)"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.8}
          />

          <path d={arc(cx, cy, r, START, START + SWEEP)} fill="none" stroke="var(--color-track)" strokeWidth="10" strokeLinecap="round" />

          {/* Tolerance window around the target */}
          <path
            d={arc(cx, cy, r, toAngle(target - tolerance), toAngle(target + tolerance))}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="10"
            opacity="0.28"
          />

          {/* Soft flash across the whole arc when a cycle returns home */}
          {pulse > 0 && (
            <path
              key={`flash-${pulse}`}
              d={arc(cx, cy, r, START, START + SWEEP)}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="14"
              strokeLinecap="round"
              className="animate-arc-flash"
            />
          )}

          {/* Progress: always sweeps from min toward the current angle, no wrap */}
          <path
            d={arc(cx, cy, r, START, cur)}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="10"
            strokeLinecap="round"
            className="transition-all duration-150 ease-out"
          />

          {/* Target marker with its bounce */}
          <g
            key={`tgt-${Math.round(tgt * 10)}`}
            className="animate-marker-bounce"
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
            <line x1={tIn.x} y1={tIn.y} x2={tOut.x} y2={tOut.y} stroke="var(--color-foreground)" strokeWidth="2.5" strokeLinecap="round" />
          </g>

          {/* Expanding ring at the start point when the needle returns home */}
          {pulse > 0 && (
            <circle
              key={`pulse-${pulse}`}
              cx={startPt.x}
              cy={startPt.y}
              r={13}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="3"
              className="animate-cycle-pulse"
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            />
          )}

          <circle cx={dot.x} cy={dot.y} r="9" fill="var(--color-background)" stroke="var(--color-primary)" strokeWidth="4" />

          {/* Range labels at the ends, below the arc */}
          <text x={startPt.x - 2} y={startPt.y + 16} textAnchor="end" className="fill-muted-foreground text-[10px] font-medium tabular-nums">
            {min}°
          </text>
          <text x={endPt.x + 2} y={endPt.y + 16} textAnchor="start" className="fill-muted-foreground text-[10px] font-medium tabular-nums">
            {max}°
          </text>
        </svg>

        {/* Center readout – kept within the inner area, no geometry crosses it */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-4 text-center">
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
          {pulse > 0 && (
            <span key={`chip-${pulse}`} className="animate-cycle-chip mt-2 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
              Ciclo completo
            </span>
          )}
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
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Centro</div>
          <div className="font-display text-base font-semibold tabular-nums">
            {center}°
          </div>
        </div>
      </div>
    </div>
  );
}
