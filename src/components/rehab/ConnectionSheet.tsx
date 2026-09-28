import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ActionButton, Field } from "./ui";
import type { ConnectionSettings } from "@/lib/rehab/api";

export function ConnectionSheet({
  open,
  settings,
  onClose,
  onSave,
}: {
  open: boolean;
  settings: ConnectionSettings;
  onClose: () => void;
  onSave: (s: ConnectionSettings) => void;
}) {
  const [draft, setDraft] = useState(settings);
  useEffect(() => setDraft(settings), [settings, open]);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/35 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="w-full max-w-md animate-fade-in rounded-t-2xl border border-border bg-card p-6 shadow-panel sm:rounded-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Ajustes de conexión
            </h2>
            <p className="text-sm text-muted-foreground">
              Define la dirección del equipo en la red local.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Dirección IP / URL base">
            <input
              value={draft.baseUrl}
              onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
              placeholder="http://192.168.4.1"
              inputMode="url"
              className="min-h-12 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </Field>

          <Field label={`Frecuencia de lectura: ${draft.pollMs} ms`}>
            <input
              type="range"
              min={150}
              max={300}
              step={10}
              value={draft.pollMs}
              onChange={(e) => setDraft({ ...draft, pollMs: Number(e.target.value) })}
              className="w-full accent-[var(--color-primary)]"
            />
          </Field>

          <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-foreground">Modo simulación</div>
              <div className="text-xs text-muted-foreground">
                Prueba la app sin el equipo conectado.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.simulate}
              onClick={() => setDraft({ ...draft, simulate: !draft.simulate })}
              className={`relative h-7 w-12 rounded-full transition-colors ${
                draft.simulate ? "bg-primary" : "bg-border"
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-card shadow transition-all ${
                  draft.simulate ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <ActionButton variant="ghost" onClick={onClose} className="flex-1">
            Cancelar
          </ActionButton>
          <ActionButton
            variant="primary"
            className="flex-1"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            Guardar
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
