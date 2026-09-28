import { Lock, Activity, CircleSlash, TriangleAlert } from "lucide-react";
import { MiniGauge } from "./MiniGauge";
import { SERVO_LABEL, SERVO_RANGE, type RehabStatus, type ServoKey } from "@/lib/rehab/types";

export function ServoPanel({ status }: { status: RehabStatus | null }) {
  const keys: ServoKey[] = ["pronosup", "aduccion", "flexext"];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {keys.map((key) => {
        const servo = status?.servos?.[key];
        const range = SERVO_RANGE[key];
        const state = !servo?.online
          ? "error"
          : servo.active
            ? "activo"
            : servo.locked
              ? "bloqueado"
              : "inactivo";
        const tone =
          state === "error"
            ? "danger"
            : state === "activo"
              ? "success"
              : state === "bloqueado"
                ? "warning"
                : "muted";
        const Icon =
          state === "error"
            ? TriangleAlert
            : state === "activo"
              ? Activity
              : state === "bloqueado"
                ? Lock
                : CircleSlash;

        return (
          <div
            key={key}
            className={`rounded-2xl border bg-card p-4 shadow-panel transition-all duration-300 ${
              state === "activo" ? "border-success/50 ring-1 ring-success/25" : "border-border"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-sm font-semibold text-foreground">
                  {SERVO_LABEL[key]}
                </div>
                <div className="text-[11px] text-muted-foreground">ID {servo?.id ?? "—"}</div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
                  tone === "success"
                    ? "bg-success/12 text-success"
                    : tone === "warning"
                      ? "bg-warning/15 text-warning"
                      : tone === "danger"
                        ? "bg-danger/12 text-danger"
                        : "bg-muted text-muted-foreground"
                }`}
              >
                <Icon className="h-3 w-3" />
                {state}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <MiniGauge
                 value={servo?.actualDeg ?? range.center}
                 target={servo?.targetDeg ?? range.center}
                min={range.min}
                 center={range.center}
                max={range.max}
                tone={tone as "success" | "warning" | "danger" | "muted"}
              />
              <div className="space-y-1 text-xs tabular-nums">
                <div className="text-muted-foreground">
                  Real <span className="font-semibold text-foreground">{servo?.actualDeg?.toFixed(1) ?? "—"}°</span>
                </div>
                <div className="text-muted-foreground">
                  Objetivo{" "}
                  <span className="font-semibold text-foreground">
                    {servo?.targetDeg?.toFixed(1) ?? "—"}°
                  </span>
                </div>
                <div className="text-muted-foreground">
                  Centro {range.center}°
                </div>
                <div className="text-muted-foreground">
                  Rango {range.min}–{range.max}°
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
