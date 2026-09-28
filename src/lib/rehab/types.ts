export type Arm = "left" | "right";
export type TherapyKey = "pronosup" | "flexext" | "aduccion" | "integral";
export type ServoKey = "pronosup" | "aduccion" | "flexext";
export type Speed = "low" | "medium" | "high";
export type SessionState =
  | "idle"
  | "running"
  | "paused"
  | "finished"
  | "error"
  | "emergency";

export interface ServoStatus {
  id: number;
  targetDeg: number;
  actualDeg: number;
  locked: boolean;
  active: boolean;
  online: boolean;
}

export interface RehabStatus {
  connected: boolean;
  state: SessionState;
  arm: Arm;
  therapy: TherapyKey;
  cycleCurrent: number;
  cycleTotal: number;
  progress: number;
  sessionCompletePercent: number;
  activeServo: ServoKey;
  phase: string;
  targetDeg: number;
  actualDeg: number;
  errorDeg: number;
  toleranceDeg: number;
  elapsedMs: number;
  estimatedRemainingMs: number;
  emergencyStop: boolean;
  servos: Record<ServoKey, ServoStatus>;
}

export interface SessionConfig {
  arm: Arm;
  therapy: TherapyKey;
  repetitions: number;
  speed: Speed;
  toleranceDeg: number;
  reducedRange: boolean;
}

export type ConnectionState = "connecting" | "online" | "offline" | "error";

export interface LogEvent {
  id: string;
  at: number;
  kind: "info" | "success" | "warn" | "error";
  message: string;
}

/** Límites y posición neutra (grados absolutos del servo) por articulación. */
export const SERVO_RANGE: Record<ServoKey, { min: number; center: number; max: number }> = {
  pronosup: { min: 120, center: 180, max: 240 },
  aduccion: { min: 70, center: 90, max: 110 },
  flexext: { min: 140, center: 190, max: 210 },
};

export const SERVO_LABEL: Record<ServoKey, string> = {
  pronosup: "Pronosupinación",
  aduccion: "Aducción-abducción",
  flexext: "Flexión-extensión",
};

export const THERAPY_LABEL: Record<TherapyKey, string> = {
  pronosup: "Pronosupinación",
  flexext: "Flexión-extensión",
  aduccion: "Aducción-abducción",
  integral: "Terapia integral",
};

export const SPEED_LABEL: Record<Speed, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
};

export const STATE_LABEL: Record<SessionState, string> = {
  idle: "Listo",
  running: "Ejecutando",
  paused: "Pausado",
  finished: "Finalizado",
  error: "Error",
  emergency: "Paro de emergencia",
};

export const PHASE_LABEL: Record<string, string> = {
  idle: "En espera",
  toward_max: "Hacia máximo",
  toward_min: "Hacia mínimo",
  homing: "Regresando a neutro",
  done: "Completado",
};

export const DEFAULT_CONFIG: SessionConfig = {
  arm: "right",
  therapy: "pronosup",
  repetitions: 5,
  speed: "medium",
  toleranceDeg: 3,
  reducedRange: false,
};
