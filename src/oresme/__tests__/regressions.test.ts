import { describe, expect, it } from "vitest";
import { interpolate } from "../expr";
import { renderScene } from "../renderer";
import { exportSVG } from "../export";
import { RecordingSurface, approxMeasure, bestMeasurer } from "../surface";
import type { Scene } from "../types";

const scene = (steps: Scene["steps"]): Scene => ({ id: "r", title: "r", w: 800, h: 400, steps });

const finite = (surface: RecordingSurface) =>
  surface.ink.every((i) => i.points.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])));

describe("regresiones", () => {
  it("bracket con offset 0 no produce coordenadas NaN", () => {
    for (const offset of [0, 18, -26]) {
      const surface = new RecordingSurface();
      renderScene(surface, scene([{ kind: "bracket", from: [100, 200], to: [400, 200], label: "x", offset }]), 5, {});
      expect(finite(surface), `offset ${offset}`).toBe(true);
    }
  });

  it("las marcas de la llave miden lo mismo sea cual sea el offset", () => {
    const tickWidth = (offset: number) => {
      const surface = new RecordingSurface();
      renderScene(surface, scene([{ kind: "bracket", from: [100, 200], to: [400, 200], offset }]), 5, {});
      // La primera marca es la polilínea corta perpendicular al segmento.
      const mark = surface.ink[1];
      return Math.abs(mark.points[1][1] - mark.points[0][1]);
    };
    expect(tickWidth(40)).toBeCloseTo(tickWidth(10));
  });

  it("la interpolación no confunde el operador || con la precisión", () => {
    expect(interpolate("${a || b}", { a: 0, b: 7 })).toBe("1");
    expect(interpolate("${a || b|3}", { a: 0, b: 7 })).toBe("1.000");
    expect(interpolate("${m|2}", { m: 1.5 })).toBe("1.50");
    expect(interpolate("${m}", { m: 1.5 })).toBe("1.5");
  });

  it("bestMeasurer cae en la aproximación cuando no hay DOM", () => {
    // En Node no hay `document`: tiene que devolver la heurística, no romperse.
    const measure = bestMeasurer();
    expect(measure("hola", { size: 20 })).toBe(approxMeasure("hola", { size: 20 }));
  });

  it("el SVG transparente omite el fondo pero conserva los chips", () => {
    const svg = exportSVG({
      scene: scene([{ kind: "arrow", from: [100, 200], to: [400, 200], label: "dato" }]),
      t: 5,
      width: 800,
      height: 400,
      transparent: true,
    });
    // Sin rectángulo de fondo…
    expect(svg).not.toMatch(/<rect width="800" height="400"/);
    // …pero el chip detrás del texto sigue pintado con un color real.
    expect(svg).not.toMatch(/<path[^>]*fill="none"[^>]*opacity[^>]*\/>\s*<text/);
    expect(svg).toMatch(/<path[^>]*fill="#[0-9A-Fa-f]{6}"[^>]*opacity[^>]*\/>\s*<text/);
  });
});
