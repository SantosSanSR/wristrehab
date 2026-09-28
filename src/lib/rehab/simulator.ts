import {
  DEFAULT_CONFIG,
  SERVO_RANGE,
  type RehabStatus,
  type ServoKey,
  type SessionConfig,
  type SessionState,
} from "./types";

const SPEED_DEG_PER_SEC = { low: 18, medium: 34, high: 58 } as const;

const SERVO_IDS: Record<ServoKey, number> = {
  pronosup: 1,
  aduccion: 100,
  flexext: 120,
};

/** Simulador local del firmware del Arduino, para trabajar sin el equipo. */
export class RehabSimulator {
  private config: SessionConfig = { ...DEFAULT_CONFIG };
  private state: SessionState = "idle";
  private emergency = false;
  private cycle = 1;
  private elapsed = 0;
  private lastTick = Date.now();
  private phase: "idle" | "toward_max" | "toward_min" | "homing" | "done" = "idle";
  private seqIndex = 0;
  private actual: Record<ServoKey, number> = {
    pronosup: SERVO_RANGE.pronosup.center,
    aduccion: SERVO_RANGE.aduccion.center,
    flexext: SERVO_RANGE.flexext.center,
  };
  private startPosition: Record<ServoKey, number> = { ...this.actual };

  private sequence(): ServoKey[] {
    if (this.config.therapy === "integral") return ["pronosup", "aduccion", "flexext"];
    return [this.config.therapy as ServoKey];
  }

  private activeServo(): ServoKey {
    const seq = this.sequence();
    return seq[this.seqIndex % seq.length] ?? "pronosup";
  }

  private range(servo: ServoKey) {
    const base = SERVO_RANGE[servo];
    if (!this.config.reducedRange) return base;
    return {
      min: base.center - (base.center - base.min) * 0.6,
      max: base.center + (base.max - base.center) * 0.6,
    };
  }

  private target(): number {
    const servo = this.activeServo();
    const r = this.range(servo);
    if (this.phase === "toward_max") return r.max;
    if (this.phase === "toward_min") return r.min;
    return SERVO_RANGE[servo].center;
  }

  setConfig(config: SessionConfig) {
    this.config = { ...config };
  }

  getConfig(): SessionConfig {
    return { ...this.config };
  }

  start() {
    if (this.state === "paused") {
      this.state = "running";
    } else {
      this.state = "running";
      this.cycle = 1;
      this.elapsed = 0;
      this.seqIndex = 0;
      this.phase = "toward_max";
      this.startPosition = { ...this.actual };
    }
    this.emergency = false;
    this.lastTick = Date.now();
  }

  pause() {
    if (this.state === "running") this.state = "paused";
  }

  stop() {
    this.state = "emergency";
    this.emergency = true;
    this.phase = "idle";
  }

  home() {
    this.state = "idle";
    this.emergency = false;
    this.phase = "homing";
    this.cycle = 1;
    this.elapsed = 0;
    this.seqIndex = 0;
  }

  status(): RehabStatus {
    const now = Date.now();
    const dt = Math.max(0, (now - this.lastTick) / 1000);
    this.lastTick = now;

    const servo = this.activeServo();
    const step = SPEED_DEG_PER_SEC[this.config.speed] * dt;

    if (this.state === "running") {
      this.elapsed += dt * 1000;
      const target = this.target();
      const diff = target - this.actual[servo];
      const move = Math.sign(diff) * Math.min(Math.abs(diff), step);
      this.actual[servo] += move + (Math.random() - 0.5) * 0.35;

      if (Math.abs(target - this.actual[servo]) < 1.2) {
        if (this.phase === "toward_max") {
          this.phase = "toward_min";
        } else if (this.phase === "toward_min") {
          const seq = this.sequence();
          if (this.seqIndex + 1 < seq.length) {
            this.seqIndex += 1;
            this.phase = "toward_max";
          } else {
            this.seqIndex = 0;
            if (this.cycle >= this.config.repetitions) {
              this.state = "finished";
              this.phase = "done";
            } else {
              this.cycle += 1;
              this.phase = "toward_max";
            }
          }
        }
      }
    } else if (this.phase === "homing") {
      const diff = SERVO_RANGE[servo].center - this.actual[servo];
      this.actual[servo] += Math.sign(diff) * Math.min(Math.abs(diff), step);
      if (Math.abs(diff) < 0.6) this.phase = "idle";
    }

    const target = this.target();
    const actual = this.actual[servo];
    // Count angular travel from the actual starting position, including restarts
    // from a previous session's endpoint and asymmetric neutral positions.
    const sequence = this.sequence();
    const span = (key: ServoKey) => {
      const r = this.range(key);
      return r.max - r.min;
    };
    const firstCycleDistance = sequence.reduce((sum, key) => {
      const r = this.range(key);
      return sum + Math.abs(r.max - this.startPosition[key]) + span(key);
    }, 0);
    const fullCycleDistance = sequence.reduce((sum, key) => sum + 2 * span(key), 0);
    const totalDistance = firstCycleDistance + (this.config.repetitions - 1) * fullCycleDistance;
    const priorCycles = this.cycle > 1
      ? firstCycleDistance + (this.cycle - 2) * fullCycleDistance
      : 0;
    const priorServos = sequence.slice(0, this.seqIndex).reduce((sum, key) => {
      const r = this.range(key);
      return sum + (this.cycle === 1 ? Math.abs(r.max - this.startPosition[key]) : span(key)) + span(key);
    }, 0);
    const r = this.range(servo);
    const outwardStart = this.cycle === 1 ? this.startPosition[servo] : r.min;
    const outwardDistance = Math.abs(r.max - outwardStart);
    const currentDistance = this.phase === "toward_max"
      ? Math.max(0, Math.min(outwardDistance, outwardDistance - Math.abs(r.max - actual)))
      : this.phase === "toward_min"
        ? outwardDistance + Math.max(0, Math.min(span(servo), r.max - actual))
        : 0;
    const progress = this.state === "finished" ? 1 :
      this.state === "running" || this.state === "paused"
        ? Math.max(0, Math.min((priorCycles + priorServos + currentDistance) / totalDistance, 1))
        : 0;
    const remaining = this.state === "running" || this.state === "paused"
      ? Math.max(0, (totalDistance * (1 - progress) / SPEED_DEG_PER_SEC[this.config.speed]) * 1000)
      : 0;

    const servos = (Object.keys(SERVO_IDS) as ServoKey[]).reduce(
      (acc, key) => {
        acc[key] = {
          id: SERVO_IDS[key],
          targetDeg: key === servo ? target : SERVO_RANGE[key].center,
          actualDeg: Number(this.actual[key].toFixed(1)),
          locked: key !== servo && this.state === "running",
          active: key === servo,
          online: true,
        };
        return acc;
      },
      {} as RehabStatus["servos"],
    );

    return {
      connected: true,
      state: this.state,
      arm: this.config.arm,
      therapy: this.config.therapy,
      cycleCurrent: Math.min(this.cycle, this.config.repetitions),
      cycleTotal: this.config.repetitions,
      progress,
      sessionCompletePercent: Math.round(progress * 100),
      activeServo: servo,
      phase: this.phase,
      targetDeg: Number(target.toFixed(1)),
      actualDeg: Number(actual.toFixed(1)),
      errorDeg: Number(Math.abs(target - actual).toFixed(1)),
      toleranceDeg: this.config.toleranceDeg,
      elapsedMs: Math.round(this.elapsed),
      estimatedRemainingMs: Math.round(remaining),
      emergencyStop: this.emergency,
      servos,
    };
  }
}
