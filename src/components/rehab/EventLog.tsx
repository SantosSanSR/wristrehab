import type { LogEvent } from "@/lib/rehab/types";

export function EventLog({ events }: { events: LogEvent[] }) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Los eventos de la sesión aparecerán aquí.
      </p>
    );
  }
  const tones = {
    info: "bg-primary",
    success: "bg-success",
    warn: "bg-warning",
    error: "bg-danger",
  } as const;

  return (
    <ol className="space-y-3">
      {events.slice(0, 12).map((e) => (
        <li key={e.id} className="flex gap-3">
          <span className="mt-1.5 flex flex-col items-center">
            <span className={`h-2 w-2 shrink-0 rounded-full ${tones[e.kind]}`} />
            <span className="mt-1 w-px flex-1 bg-border" />
          </span>
          <div className="pb-1">
            <div className="text-sm text-foreground">{e.message}</div>
            <div className="text-[11px] tabular-nums text-muted-foreground">
              {new Date(e.at).toLocaleTimeString("es-MX")}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
