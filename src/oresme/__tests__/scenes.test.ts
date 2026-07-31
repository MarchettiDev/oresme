import { describe, expect, it } from "vitest";
import { builtinScenes } from "@/scenes";
import { auditScene } from "../layout";
import { renderScene, defaultParams } from "../renderer";
import { RecordingSurface, SvgSurface } from "../surface";
import { buildTimeline } from "../timeline";
import { validateScene } from "../validate";

/**
 * Estas pruebas son el contrato de calidad de la galería: una escena que se
 * sale del lienzo o que pisa un texto con otro NO entra al repo. Es la regla
 * cara de aprender, convertida en test.
 */
describe("escenas incluidas", () => {
  it.each(builtinScenes.map((s) => [s.id, s] as const))("%s valida", (_id, scene) => {
    expect(validateScene(scene)).toEqual([]);
  });

  it.each(builtinScenes.map((s) => [s.id, s] as const))("%s no tiene choques serios", (_id, scene) => {
    const errors = auditScene(scene).filter((f) => f.level === "error");
    expect(errors.map((e) => `${e.steps.join(" ↔ ")}: ${e.message}`)).toEqual([]);
  });

  it.each(builtinScenes.map((s) => [s.id, s] as const))("%s dibuja en todo su recorrido", (_id, scene) => {
    const total = buildTimeline(scene).total;
    for (let i = 0; i <= 12; i++) {
      const surface = new RecordingSurface();
      expect(() => renderScene(surface, scene, (total * i) / 12, { params: defaultParams(scene) })).not.toThrow();
    }
  });

  it("el mismo t produce el mismo frame", () => {
    const scene = builtinScenes[1];
    const run = () => {
      const s = new RecordingSurface();
      renderScene(s, scene, 1.4, { params: defaultParams(scene) });
      return JSON.stringify(s.ink);
    };
    expect(run()).toBe(run());
  });

  it("exporta SVG bien formado", () => {
    const scene = builtinScenes[0];
    const surface = new SvgSurface(scene.w, scene.h, { sans: "Inter", mono: "monospace" });
    renderScene(surface, scene, 3, {});
    const svg = surface.toString();
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
    expect(svg).toContain("<text");
  });
});
