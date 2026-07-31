import { describe, expect, it } from "vitest";
import { buildTimeline, visibilityAt } from "../timeline";
import type { Scene } from "../types";

const scene = (steps: Scene["steps"]): Scene => ({ id: "t", title: "t", w: 100, h: 100, steps });

describe("línea de tiempo", () => {
  it("encadena los pasos y engancha los paralelos", () => {
    const { steps, total } = buildTimeline(
      scene([
        { kind: "wait", duration: 1 },
        { kind: "wait", duration: 2 },
        { kind: "wait", duration: 0.5, parallel: true },
      ]),
    );
    expect(steps.map((s) => s.start)).toEqual([0, 1, 1]);
    expect(total).toBeCloseTo(3.6); // 3 s + la cola de aire
  });

  it("aplica el retraso sin mover al resto", () => {
    const { steps } = buildTimeline(
      scene([
        { kind: "wait", duration: 1 },
        { kind: "wait", duration: 1, delay: 0.5 },
      ]),
    );
    expect(steps[1].start).toBe(1.5);
  });

  it("un clear marca la salida de lo dibujado antes", () => {
    const { steps } = buildTimeline(
      scene([
        { kind: "text", at: [0, 0], text: "a", tag: "uno", duration: 1 },
        { kind: "text", at: [0, 0], text: "b", tag: "dos", duration: 1 },
        { kind: "clear", tags: ["uno"], duration: 0.4 },
      ]),
    );
    expect(steps[0].exitAt).toBe(2);
    expect(steps[1].exitAt).toBeNull();
  });

  it("un clear sin tags limpia todo", () => {
    const { steps } = buildTimeline(
      scene([
        { kind: "text", at: [0, 0], text: "a", duration: 1 },
        { kind: "clear", duration: 0.5 },
      ]),
    );
    expect(steps[0].exitAt).toBe(1);
  });

  it("calcula visibilidad, progreso y desvanecido", () => {
    const { steps } = buildTimeline(
      scene([
        { kind: "text", at: [0, 0], text: "a", duration: 2 },
        { kind: "clear", duration: 1 },
      ]),
    );
    const ts = steps[0];
    expect(visibilityAt(ts, -1)).toBeNull();
    expect(visibilityAt(ts, 1)?.p).toBe(0.5);
    expect(visibilityAt(ts, 2.5)?.alpha).toBeCloseTo(0.5);
    expect(visibilityAt(ts, 3.5)).toBeNull();
  });

  it("los cortes de bloque son el fin de cada grupo", () => {
    const { slides } = buildTimeline(
      scene([
        { kind: "wait", duration: 1 },
        { kind: "wait", duration: 1, parallel: true },
        { kind: "wait", duration: 1 },
      ]),
    );
    expect(slides).toEqual([1, 2.6]);
  });
});
