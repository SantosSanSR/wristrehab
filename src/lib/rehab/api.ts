import { RehabSimulator } from "./simulator";
import { DEFAULT_CONFIG, type RehabStatus, type SessionConfig } from "./types";

import { API_BASE_URL } from "@/config";

export const DEFAULT_BASE_URL = API_BASE_URL;
const STORAGE_KEY = "rehab.connection.v1";
const CONFIG_KEY = "rehab.config.v1";

export interface ConnectionSettings {
  baseUrl: string;
  simulate: boolean;
  pollMs: number;
}

export const DEFAULT_SETTINGS: ConnectionSettings = {
  baseUrl: DEFAULT_BASE_URL,
  simulate: true,
  pollMs: 200,
};

export function loadSettings(): ConnectionSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<ConnectionSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ConnectionSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* almacenamiento opcional */
  }
}

export function loadConfig(): SessionConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<SessionConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: SessionConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    /* almacenamiento opcional */
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public kind: "timeout" | "network" | "invalid" | "http",
  ) {
    super(message);
  }
}

const simulator = new RehabSimulator();

function normalizeBase(baseUrl: string) {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (!trimmed) return DEFAULT_BASE_URL;
  return /^https?:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`;
}

async function request<T>(
  settings: ConnectionSettings,
  path: string,
  init?: RequestInit,
  timeoutMs = 2500,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${normalizeBase(settings.baseUrl)}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    if (!res.ok) throw new ApiError(`El equipo respondió ${res.status}`, "http");
    const text = await res.text();
    if (!text) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Respuesta no válida del equipo", "invalid");
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === "AbortError")
      throw new ApiError("El equipo no respondió a tiempo", "timeout");
    throw new ApiError("No se pudo contactar al equipo", "network");
  } finally {
    clearTimeout(timer);
  }
}

function validateStatus(data: unknown): RehabStatus {
  const s = data as Partial<RehabStatus>;
  if (!s || typeof s !== "object" || typeof s.state !== "string" || !s.servos) {
    throw new ApiError("Respuesta no válida del equipo", "invalid");
  }
  return s as RehabStatus;
}

export const rehabApi = {
  async getStatus(settings: ConnectionSettings): Promise<RehabStatus> {
    if (settings.simulate) return simulator.status();
    return validateStatus(await request<unknown>(settings, "/api/status", { method: "GET" }, 1500));
  },
  async sendConfig(settings: ConnectionSettings, config: SessionConfig) {
    if (settings.simulate) {
      simulator.setConfig(config);
      return;
    }
    await request(settings, "/api/config", {
      method: "POST",
      body: JSON.stringify({
        arm: config.arm,
        therapy: config.therapy,
        repetitions: config.repetitions,
        speed: config.speed,
        toleranceDeg: config.toleranceDeg,
        reducedRange: config.reducedRange,
      }),
    });
  },
  async fetchConfig(settings: ConnectionSettings): Promise<SessionConfig> {
    if (settings.simulate) return simulator.getConfig();
    const data = await request<Partial<SessionConfig>>(settings, "/api/config", { method: "GET" });
    return { ...DEFAULT_CONFIG, ...data };
  },
  async command(settings: ConnectionSettings, cmd: "start" | "pause" | "stop" | "home") {
    if (settings.simulate) {
      if (cmd === "start") simulator.start();
      if (cmd === "pause") simulator.pause();
      if (cmd === "stop") simulator.stop();
      if (cmd === "home") simulator.home();
      return;
    }
    await request(settings, `/api/${cmd}`, { method: "POST" });
  },
};

/** Funciones individuales del servicio API (equivalentes a rehabApi). */
export const getStatus = (s: ConnectionSettings) => rehabApi.getStatus(s);
export const postConfig = (s: ConnectionSettings, c: SessionConfig) => rehabApi.sendConfig(s, c);
export const startTherapy = (s: ConnectionSettings) => rehabApi.command(s, "start");
export const pauseTherapy = (s: ConnectionSettings) => rehabApi.command(s, "pause");
export const stopTherapy = (s: ConnectionSettings) => rehabApi.command(s, "stop");
export const goHome = (s: ConnectionSettings) => rehabApi.command(s, "home");
