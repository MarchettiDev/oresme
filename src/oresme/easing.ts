import type { Ease } from "./types";

export const linear = (p: number) => p;

export const easeInOut = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

export const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

export const easeOutBack = (p: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};

const TABLE: Record<Ease, (p: number) => number> = {
  linear,
  inOut: easeInOut,
  out: easeOut,
  outBack: easeOutBack,
};

export function ease(name: Ease | undefined, p: number): number {
  return (TABLE[name ?? "inOut"] ?? easeInOut)(clamp01(p));
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
