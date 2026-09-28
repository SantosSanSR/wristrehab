import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  loadConfig,
  loadSettings,
  rehabApi,
  saveConfig,
  saveSettings,
  type ConnectionSettings,
} from "./api";
import {
  DEFAULT_CONFIG,
  type ConnectionState,
  type LogEvent,
  type RehabStatus,
  type SessionConfig,
} from "./types";

let logSeq = 0;

export function useRehab() {
  const [settings, setSettings] = useState<ConnectionSettings>(() => loadSettings());
  const [config, setConfig] = useState<SessionConfig>(DEFAULT_CONFIG);
  const [status, setStatus] = useState<RehabStatus | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const lastState = useRef<string | null>(null);

  const log = useCallback((message: string, kind: LogEvent["kind"] = "info") => {
    setEvents((prev) =>
      [{ id: `e${++logSeq}`, at: Date.now(), kind, message }, ...prev].slice(0, 40),
    );
  }, []);

  useEffect(() => {
    setSettings(loadSettings());
    setConfig(loadConfig());
    setHydrated(true);
  }, []);

  // Polling de estado
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = async () => {
      try {
        const next = await rehabApi.getStatus(settings);
        if (cancelled) return;
        setStatus(next);
        setConnection("online");
        setErrorMessage(null);
        if (lastState.current && lastState.current !== next.state) {
          if (next.state === "finished") log("Sesión finalizada", "success");
          if (next.state === "emergency") log("Paro de emergencia activo", "error");
        }
        lastState.current = next.state;
      } catch (err) {
        if (cancelled) return;
        const apiErr = err as ApiError;
        setConnection(apiErr.kind === "network" ? "offline" : "error");
        setErrorMessage(apiErr.message);
      } finally {
        if (!cancelled) timer = setTimeout(tick, settings.pollMs);
      }
    };

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [settings, hydrated, log]);

  const updateSettings = useCallback(
    (next: ConnectionSettings) => {
      setSettings(next);
      saveSettings(next);
      setConnection("connecting");
      log(
        next.simulate
          ? "Modo simulación activado"
          : `Conectando con ${next.baseUrl}`,
        "info",
      );
    },
    [log],
  );

  const persistConfig = useCallback(
    async (next: SessionConfig) => {
      setConfig(next);
      saveConfig(next);
      try {
        await rehabApi.sendConfig(settings, next);
        log("Configuración guardada en el equipo", "success");
      } catch (err) {
        log(`No se pudo guardar la configuración: ${(err as Error).message}`, "error");
      }
    },
    [settings, log],
  );

  const pullConfig = useCallback(async () => {
    try {
      const remote = await rehabApi.fetchConfig(settings);
      setConfig(remote);
      saveConfig(remote);
      log("Configuración cargada desde el equipo", "success");
    } catch (err) {
      log(`No se pudo leer la configuración: ${(err as Error).message}`, "error");
    }
  }, [settings, log]);

  const command = useCallback(
    async (cmd: "start" | "pause" | "stop" | "home") => {
      const labels = {
        start: "Terapia iniciada",
        pause: "Terapia pausada",
        stop: "Terapia detenida",
        home: "Regresando a posición neutra",
      } as const;
      try {
        await rehabApi.command(settings, cmd);
        log(labels[cmd], cmd === "stop" ? "warn" : "info");
      } catch (err) {
        log(`Comando "${cmd}" falló: ${(err as Error).message}`, "error");
      }
    },
    [settings, log],
  );

  return {
    settings,
    updateSettings,
    config,
    setConfigDraft: setConfig,
    persistConfig,
    pullConfig,
    status,
    connection,
    errorMessage,
    events,
    command,
  };
}
