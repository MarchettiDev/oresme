import type { Scene, Step } from "./types";

export const DEFAULT_DURATION = 0.8;
/** Aire al final para que el último trazo respire antes del loop. */
export const TAIL = 0.6;

export interface TimedStep {
  index: number;
  id: string;
  step: Step;
  start: number;
  duration: number;
  end: number;
  /** Instante en que empieza a desvanecerse (por un `clear` posterior). */
  exitAt: number | null;
  exitDuration: number;
}

export interface Timeline {
  steps: TimedStep[];
  total: number;
  /** Fin de cada grupo de pasos: los cortes del modo presentación. */
  slides: number[];
}

export function stepId(step: Step, index: number): string {
  return step.id ?? `${step.kind}-${index}`;
}

/**
 * Reparte los pasos sobre la línea de tiempo. Secuencial salvo `parallel`,
 * que engancha al arranque del paso anterior. Un `clear` marca la salida de
 * todo lo dibujado antes (o solo de los `tag` indicados).
 */
export function buildTimeline(scene: Scene): Timeline {
  const steps: TimedStep[] = [];
  let cursor = 0;
  let prevStart = 0;

  scene.steps.forEach((step, index) => {
    const duration = Math.max(0, step.duration ?? DEFAULT_DURATION);
    const delay = Math.max(0, step.delay ?? 0);
    const start = (step.parallel ? prevStart : cursor) + delay;
    const timed: TimedStep = {
      index,
      id: stepId(step, index),
      step,
      start,
      duration,
      end: start + duration,
      exitAt: null,
      exitDuration: 0.4,
    };
    steps.push(timed);
    prevStart = start;
    cursor = Math.max(cursor, start + duration);

    if (step.kind === "clear") {
      const tags = step.tags;
      for (const prev of steps) {
        if (prev === timed || prev.exitAt !== null) continue;
        if (prev.step.kind === "clear" || prev.step.kind === "wait") continue;
        if (tags && tags.length && !tags.includes(prev.step.tag ?? "")) continue;
        prev.exitAt = start;
        prev.exitDuration = duration || 0.4;
      }
    }
  });

  const slides: number[] = [];
  let groupEnd = 0;
  steps.forEach((s, i) => {
    if (i > 0 && !s.step.parallel) slides.push(groupEnd);
    groupEnd = Math.max(groupEnd, s.end);
  });
  const total = cursor + TAIL;
  slides.push(total);

  return { steps, total, slides };
}

export function sceneDuration(scene: Scene): number {
  return buildTimeline(scene).total;
}

export interface Visibility {
  /** Progreso de entrada 0..1. */
  p: number;
  /** Opacidad global (entrada completa - salida por `clear`). */
  alpha: number;
  /** Segundos transcurridos desde el inicio del paso (animaciones cíclicas). */
  local: number;
}

/** Estado visible de un paso en el instante `t`, o null si no se dibuja. */
export function visibilityAt(ts: TimedStep, t: number): Visibility | null {
  if (t < ts.start) return null;
  const p = ts.duration <= 0 ? 1 : Math.min(1, (t - ts.start) / ts.duration);
  let alpha = 1;
  if (ts.exitAt !== null) {
    if (t >= ts.exitAt + ts.exitDuration) return null;
    if (t > ts.exitAt) alpha = 1 - (t - ts.exitAt) / ts.exitDuration;
  }
  return { p, alpha, local: t - ts.start };
}

/** Notas del orador agrupadas por slide (modo presentación). */
export function slideNotes(scene: Scene): string[][] {
  const { steps, slides } = buildTimeline(scene);
  return slides.map((bound, i) => {
    const lower = i === 0 ? -Infinity : slides[i - 1];
    return steps
      .filter((s) => s.start > lower - 1e-6 && s.start <= bound + 1e-6 && s.step.note)
      .map((s) => s.step.note as string);
  });
}
