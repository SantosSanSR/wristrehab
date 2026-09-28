import {
  DEFAULT_CONFIG,
  SERVO_RANGE,
  type RehabStatus,
  type ServoKey,
  type SessionConfig,
  type SessionState,
} from "./types";

/**
 * Timing mirrors the Arduino firmware: 1° every TIEMPO_PASO_MS (35 ms ≈ 28.6°/s at
 * "medium"), PAUSA_EXTREMO_MS (300 ms) after each leg and PAUSA_ENTRE_TERAPIAS_MS
 * (1500 ms) between therapies. Each therapy: center → first extreme → center →
 * second extreme → center (aducción goes to max first, the others to min first).
 */
const STEP_MS = 35;
const SPEED_FACTOR = { low: 0.6, medium: 1, high: 1.5 } as const;
const PAUSE_EXTREME_MS = 300;
const PAUSE_BETWEEN_MS = 1500;
const FIRMWARE_ORDER: ServoKey[] = ["aduccion", "pronosup", "flexext"];
const MAX_FIRST: Record<ServoKey, boolean> = { aduccion: true, pronosup: false, flexext: false };

type Phase = "idle" | "toward_max" | "toward_min" | "homing" | "done";
interface Segment { servo: ServoKey; from: number; to: number; start: number; dur: number; phase: Phase; cycle: number }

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
  private elapsed = 0;
  private lastTick = Date.now();
  private phase: Phase = "idle";
  private homingServo: ServoKey = "aduccion";
  private timeline: Segment[] = [];
  private total = 0;
  private actual: Record<ServoKey, number> = {
    pronosup: SERVO_RANGE.pronosup.center,
    aduccion: SERVO_RANGE.aduccion.center,
    flexext: SERVO_RANGE.flexext.center,
  };

  private sequence(): ServoKey[] {
    if (this.config.therapy === "integral") return FIRMWARE_ORDER;
    return [this.config.therapy as ServoKey];
  }

  private range(servo: ServoKey) {
    const base = SERVO_RANGE[servo];
    if (!this.config.reducedRange) return base;
    return {
      min: base.center - (base.center - base.min) * 0.6,
      max: base.center + (base.max - base.center) * 0.6,
    };
  }

  private msPerDeg() {
    return STEP_MS / SPEED_FACTOR[this.config.speed];
  }

  private buildTimeline() {
    const pos = { ...this.actual };
    const segs: Segment[] = [];
    let t = 0;
    const push = (servo: ServoKey, to: number, phase: Phase, cycle: number) => {
      const from = pos[servo];
      const dur = Math.abs(to - from) * this.msPerDeg();
      segs.push({ servo, from, to, start: t, dur, phase, cycle });
      t += dur;
      pos[servo] = to;
    };
    const pause = (servo: ServoKey, ms: number, phase: Phase, cycle: number) => {
      segs.push({ servo, from: pos[servo], to: pos[servo], start: t, dur: ms, phase, cycle });
      t += ms;
    };
    const seq = this.sequence();
    for (let c = 1; c <= this.config.repetitions; c++) {
      seq.forEach((servo, i) => {
        if (c > 1 || i > 0) pause(servo, PAUSE_BETWEEN_MS, "homing", c);
        const r = this.range(servo);
        const center = SERVO_RANGE[servo].center;
        const first = MAX_FIRST[servo] ? r.max : r.min;
        const second = MAX_FIRST[servo] ? r.min : r.max;
        const toward = (v: number): Phase => (v === r.max ? "toward_max" : "toward_min");
        push(servo, center, "homing", c);
        pause(servo, PAUSE_EXTREME_MS, toward(first), c);
        push(servo, first, toward(first), c);
        pause(servo, PAUSE_EXTREME_MS, "homing", c);
        push(servo, center, "homing", c);
        pause(servo, PAUSE_EXTREME_MS, toward(second), c);
        push(servo, second, toward(second), c);
        pause(servo, PAUSE_EXTREME_MS, "homing", c);
        push(servo, center, "homing", c);
      });
    }
    this.timeline = segs;
    this.total = t;
  }

  private currentSegment(): Segment | undefined {
    return this.timeline.find((s) => this.elapsed < s.start + s.dur) ?? this.timeline[this.timeline.length - 1];
  }

  setConfig(config: SessionConfig) {
    this.config = { ...config };
  }

  getConfig(): SessionConfig {
    return { ...this.config };
  }

  start() {
    if (this.state !== "paused") {
      this.elapsed = 0;
      this.buildTimeline();
    }
    this.state = "running";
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
    this.homingServo = this.currentSegment()?.servo ?? this.sequence()[0] ?? "aduccion";
    this.state = "idle";
    this.emergency = false;
    this.phase = "homing";
    this.elapsed = 0;
  }

  status(): RehabStatus {
    const now = Date.now();
    const dt = Math.max(0, now - this.lastTick);
    this.lastTick = now;

    let servo: ServoKey = this.homingServo;
    let target = SERVO_RANGE[servo].center;
    let cycle = 1;

    if (this.state === "running" || this.state === "paused") {
      if (this.state === "running") this.elapsed = Math.min(this.total, this.elapsed + dt);
      const seg = this.currentSegment();
      if (seg) {
        servo = seg.servo;
        cycle = seg.cycle;
        this.phase = seg.phase;
        target = seg.phase === "toward_max" ? this.range(servo).max
          : seg.phase === "toward_min" ? this.range(servo).min
          : SERVO_RANGE[servo].center;
        const k = seg.dur > 0 ? Math.min(1, (this.elapsed - seg.start) / seg.dur) : 1;
        const noise = this.state === "running" && seg.from !== seg.to ? (Math.random() - 0.5) * 0.35 : 0;
        this.actual[servo] = seg.from + (seg.to - seg.from) * k + noise;
      }
      if (this.state === "running" && this.elapsed >= this.total) {
        this.state = "finished";
        this.phase = "done";
      }
    } else if (this.phase === "homing") {
      const diff = target - this.actual[servo];
      const step = dt / this.msPerDeg();
      this.actual[servo] += Math.sign(diff) * Math.min(Math.abs(diff), step);
      if (Math.abs(diff) < 0.6) this.phase = "idle";
    } else if (this.state === "finished") {
      cycle = this.config.repetitions;
      servo = this.timeline[this.timeline.length - 1]?.servo ?? servo;
      target = SERVO_RANGE[servo].center;
    }

    const actual = this.actual[servo];
    const progress = this.state === "finished" ? 1
      : (this.state === "running" || this.state === "paused") && this.total > 0 ? this.elapsed / this.total : 0;
    const remaining = this.state === "running" || this.state === "paused" ? this.total - this.elapsed : 0;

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
      cycleCurrent: cycle,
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
      estimatedRemainingMs: Math.round(Math.max(0, remaining)),
      emergencyStop: this.emergency,
      servos,
    };
  }
}
