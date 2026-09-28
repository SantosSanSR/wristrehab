import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  CheckCircle2,
  CloudOff,
  Cog,
  Home,
  Pause,
  Play,
  RefreshCw,
  Square,
  TriangleAlert,
  Wifi,
} from "lucide-react";
import { Gauge } from "@/components/rehab/Gauge";
import { ServoPanel } from "@/components/rehab/ServoPanel";
import { EventLog } from "@/components/rehab/EventLog";
import { ConnectionSheet } from "@/components/rehab/ConnectionSheet";
import { ActionButton, Badge, Field, Panel, SegmentedControl, Stat } from "@/components/rehab/ui";
import { useRehab } from "@/lib/rehab/useRehab";
import {
  PHASE_LABEL,
  SERVO_LABEL,
  SERVO_RANGE,
  SPEED_LABEL,
  STATE_LABEL,
  THERAPY_LABEL,
  type Arm,
  type Speed,
  type TherapyKey,
} from "@/lib/rehab/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rehabilitador de Muñeca — Panel de control terapéutico" },
      {
        name: "description",
        content:
          "Panel clínico para configurar, ejecutar y monitorear en tiempo real sesiones de rehabilitación de muñeca con servos Dynamixel.",
      },
      { property: "og:title", content: "Rehabilitador de Muñeca — Panel de control" },
      {
        property: "og:description",
        content:
          "Control de sesión, gauge angular en vivo, telemetría y estado de servos para el rehabilitador de muñeca.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function fmtTime(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function Dashboard() {
  const {
    settings,
    updateSettings,
    config,
    setConfigDraft,
    persistConfig,
    pullConfig,
    status,
    connection,
    errorMessage,
    events,
    command,
  } = useRehab();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [finishFlash, setFinishFlash] = useState(0);

  const online = connection === "online";
  const state = status?.state ?? "idle";
  const running = state === "running";
  const previousState = useRef<string | null>(null);
  useEffect(() => {
    if (state === "finished" && previousState.current && previousState.current !== "finished") {
      setFinishFlash((count) => count + 1);
    }
    previousState.current = state;
  }, [state]);
  const activeServo = status?.activeServo ?? "pronosup";
  const range = SERVO_RANGE[activeServo];
  const err = status?.errorDeg ?? 0;
  const tol = status?.toleranceDeg ?? config.toleranceDeg;

  const stateTone = useMemo(() => {
    if (!online) return "danger" as const;
    if (state === "running") return "primary" as const;
    if (state === "finished") return "success" as const;
    if (state === "paused") return "warning" as const;
    if (state === "error" || state === "emergency") return "danger" as const;
    return "muted" as const;
  }, [state, online]);

  const disabled = !online;

  return (
    <div className="min-h-screen bg-background">
      {finishFlash > 0 && (
        <div key={finishFlash} aria-hidden="true" className="animate-therapy-finish pointer-events-none fixed inset-0 z-50" />
      )}
      <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-base font-semibold leading-tight text-foreground">
                Rehabilitador de Muñeca
              </h1>
              <p className="text-[11px] tabular-nums text-muted-foreground">
                {settings.simulate ? "Modo simulación" : settings.baseUrl}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={online ? "success" : connection === "error" ? "warning" : "danger"} pulse={online}>
              {online ? "Conectado" : connection === "error" ? "Error de red" : "Desconectado"}
            </Badge>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Ajustes de conexión"
              className="rounded-xl border border-border p-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Cog className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {!online && (
        <div className="mx-auto max-w-6xl px-4 pt-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger/30 bg-danger/8 px-4 py-3">
            <CloudOff className="h-5 w-5 text-danger" />
            <div className="flex-1 text-sm">
              <div className="font-semibold text-foreground">Sin comunicación con el equipo</div>
              <div className="text-muted-foreground">
                {errorMessage ?? "Buscando el dispositivo en la red local…"} Los controles críticos
                están bloqueados.
              </div>
            </div>
            <ActionButton variant="secondary" onClick={() => updateSettings({ ...settings })}>
              <RefreshCw className="h-4 w-4" /> Reintentar
            </ActionButton>
          </div>
        </div>
      )}

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-4 lg:grid-cols-[1.35fr_1fr] lg:py-6">
        {/* Monitoreo principal */}
        <Panel className="animate-sweep-in relative isolate overflow-hidden lg:col-span-2">
          {running && (
            <div
              aria-hidden="true"
              data-therapy-breath="active"
              className="therapy-breath-edges pointer-events-none absolute inset-0 z-0 rounded-2xl"
            />
          )}
          <div className="relative z-10 mb-2 flex flex-wrap items-center justify-between gap-2">
            <Badge tone={stateTone} pulse={running}>
              {STATE_LABEL[state]}
            </Badge>
            <span className="text-xs font-medium text-muted-foreground">
              {SERVO_LABEL[activeServo]} · {PHASE_LABEL[status?.phase ?? "idle"] ?? status?.phase}
            </span>
          </div>

          <div className="relative z-10 grid gap-3 md:grid-cols-3">
            {(["aduccion", "pronosup", "flexext"] as const).map((key) => {
              const r = SERVO_RANGE[key];
              const isActive = key === activeServo;
              const servo = status?.servos?.[key];
              return (
                <div
                  key={key}
                  className={`rounded-xl border p-3 transition-all duration-500 ${
                    isActive
                      ? "border-primary/50 bg-primary/5 opacity-100 shadow-sm"
                      : "border-border opacity-45 grayscale"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-foreground">{SERVO_LABEL[key]}</span>
                    <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wider ${isActive ? "text-primary" : "text-muted-foreground"}`}>
                      {isActive ? (running ? "Activo" : "Seleccionado") : "En espera"}
                    </span>
                  </div>
                  <Gauge
                    value={servo?.actualDeg ?? r.center}
                    target={isActive ? (status?.targetDeg ?? r.center) : (servo?.targetDeg ?? r.center)}
                    min={r.min}
                    center={r.center}
                    max={r.max}
                    tolerance={tol}
                    active={running && isActive}
                  />
                </div>
              );
            })}
          </div>

          <div className="relative z-10 mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>
                Repetición{" "}
                <span className="font-semibold tabular-nums text-foreground">
                  {status?.cycleCurrent ?? 0}/{status?.cycleTotal ?? config.repetitions}
                </span>
              </span>
              <span className="tabular-nums">{status?.sessionCompletePercent ?? 0}% completado</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-track">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  state === "finished" ? "bg-success" : "bg-primary"
                }`}
                style={{ width: `${Math.round((status?.progress ?? 0) * 100)}%` }}
              />
            </div>
          </div>

          {state === "finished" && (
            <div className="relative z-10 mt-4 flex items-center gap-3 rounded-xl border border-success/30 bg-success/8 px-4 py-3 animate-fade-in">
              <CheckCircle2 className="h-5 w-5 text-success" />
              <div className="text-sm">
                <div className="font-semibold text-foreground">Sesión completada</div>
                <div className="text-muted-foreground">
                  {status?.cycleTotal} repeticiones en {fmtTime(status?.elapsedMs ?? 0)}.
                </div>
              </div>
            </div>
          )}

          {status?.emergencyStop && (
            <div className="relative z-10 mt-4 flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/8 px-4 py-3">
              <TriangleAlert className="h-5 w-5 text-danger" />
              <div className="text-sm font-semibold text-foreground">
                Paro de emergencia activo — regresa a posición neutra para continuar.
              </div>
            </div>
          )}
        </Panel>

        {/* Control de sesión */}
        <Panel title="Control de sesión" className="animate-sweep-in">
          <div className="grid grid-cols-2 gap-2">
            <ActionButton
              variant="primary"
              disabled={disabled || running}
              onClick={() => command("start")}
              className="col-span-2"
            >
              <Play className="h-4 w-4" /> {state === "paused" ? "Reanudar terapia" : "Iniciar terapia"}
            </ActionButton>
            <ActionButton variant="secondary" disabled={disabled || !running} onClick={() => command("pause")}>
              <Pause className="h-4 w-4" /> Pausar
            </ActionButton>
            <ActionButton variant="secondary" disabled={disabled || running} onClick={() => command("home")}>
              <Home className="h-4 w-4" /> Posición neutra
            </ActionButton>
            <ActionButton
              variant="danger"
              disabled={disabled}
              onClick={() => command("stop")}
              className="col-span-2 min-h-14 text-base uppercase tracking-wide"
            >
              <Square className="h-5 w-5" /> Detener terapia
            </ActionButton>
          </div>
        </Panel>

        {/* Telemetría */}
        <Panel title="Telemetría" className="animate-sweep-in">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="Ángulo objetivo" value={`${(status?.targetDeg ?? 0).toFixed(1)}°`} tone="primary" />
            <Stat label="Ángulo real" value={`${(status?.actualDeg ?? 0).toFixed(1)}°`} />
            <Stat
              label="Error angular"
              value={`${err.toFixed(1)}°`}
              tone={err <= tol ? "success" : err <= tol * 2.5 ? "warning" : "danger"}
              hint={`Tolerancia ±${tol}°`}
            />
            <Stat label="Servo activo" value={SERVO_LABEL[activeServo]} />
            <Stat label="Brazo" value={(status?.arm ?? config.arm) === "left" ? "Izquierdo" : "Derecho"} />
            <Stat label="Terapia" value={THERAPY_LABEL[status?.therapy ?? config.therapy]} />
            <Stat label="Repeticiones" value={`${status?.cycleCurrent ?? 0} / ${status?.cycleTotal ?? config.repetitions}`} />
            <Stat label="Transcurrido" value={status ? fmtTime(status.elapsedMs) : "—"} />
            <Stat label="Restante estimado" value={status && (running || state === "paused") ? fmtTime(Math.ceil(status.estimatedRemainingMs / 1000) * 1000) : "—"} />
          </div>
        </Panel>

        {/* Configuración */}
        <Panel
          title="Configuración de sesión"
          className="animate-sweep-in"
          action={
            <button
              type="button"
              onClick={pullConfig}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-opacity hover:opacity-80 disabled:opacity-40"
            >
              <Wifi className="h-3.5 w-3.5" /> Cargar del equipo
            </button>
          }
        >
          <div className="space-y-4">
            <Field label="Brazo">
              <SegmentedControl<Arm>
                value={config.arm}
                onChange={(arm) => setConfigDraft({ ...config, arm })}
                options={[
                  { value: "left", label: "Izquierdo" },
                  { value: "right", label: "Derecho" },
                ]}
              />
            </Field>

            <Field label="Tipo de terapia">
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(THERAPY_LABEL) as TherapyKey[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setConfigDraft({ ...config, therapy: t })}
                    className={`min-h-12 rounded-xl border px-3 text-sm font-medium transition-all duration-200 ${
                      config.therapy === t
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {THERAPY_LABEL[t]}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={`Repeticiones: ${config.repetitions}`}>
              <input
                type="range"
                min={1}
                max={30}
                value={config.repetitions}
                onChange={(e) => setConfigDraft({ ...config, repetitions: Number(e.target.value) })}
                className="w-full accent-[var(--color-primary)]"
              />
            </Field>

            <Field label="Velocidad">
              <SegmentedControl<Speed>
                value={config.speed}
                onChange={(speed) => setConfigDraft({ ...config, speed })}
                options={(["low", "medium", "high"] as Speed[]).map((s) => ({
                  value: s,
                  label: SPEED_LABEL[s],
                }))}
              />
            </Field>

            <Field label="Tolerancia angular">
              <SegmentedControl<string>
                value={String(config.toleranceDeg)}
                onChange={(v) => setConfigDraft({ ...config, toleranceDeg: Number(v) })}
                options={[
                  { value: "2", label: "2°" },
                  { value: "3", label: "3°" },
                  { value: "5", label: "5°" },
                ]}
              />
            </Field>

            <Field label="Rango de movimiento">
              <SegmentedControl<string>
                value={config.reducedRange ? "reduced" : "full"}
                onChange={(v) => setConfigDraft({ ...config, reducedRange: v === "reduced" })}
                options={[
                  { value: "full", label: "Completo" },
                  { value: "reduced", label: "Reducido" },
                ]}
              />
            </Field>

            <ActionButton
              variant="primary"
              className="w-full"
              disabled={disabled || running}
              onClick={() => persistConfig(config)}
            >
              Guardar configuración
            </ActionButton>
          </div>
        </Panel>

        {/* Servos */}
        <Panel title="Articulaciones y servos" className="animate-sweep-in lg:col-span-2">
          <ServoPanel status={status} />
          <p className="mt-3 text-xs text-muted-foreground">
            Los servos bloqueados dan rigidez al mecanismo mientras la articulación activa se mueve.
          </p>
        </Panel>

        {/* Log */}
        <Panel title="Historial de la sesión" className="animate-sweep-in lg:col-span-2">
          <EventLog events={events} />
        </Panel>
      </main>

      <ConnectionSheet
        open={sheetOpen}
        settings={settings}
        onClose={() => setSheetOpen(false)}
        onSave={updateSettings}
      />
    </div>
  );
}
