import { boundsOf, inflate, overlapArea, type Box } from "./geometry";
import { renderScene, defaultParams } from "./renderer";
import { bestMeasurer, RecordingSurface, type Ink, type Measurer } from "./surface";
import { buildTimeline } from "./timeline";
import type { Env, Scene } from "./types";

/**
 * Auditoría de layout.
 *
 * El lienzo ACUMULA: lo que se dibujó sigue ahí salvo que un `clear` lo saque.
 * Por eso el frame que hay que juzgar no es el bonito del medio, sino el final
 * de cada bloque, donde se juntan todos los trazos. Un preview chico disimula
 * choques de 10-20 px que en pantalla completa rompen la lámina, así que esto
 * mide geometría real en vez de confiar en el ojo.
 */

export type FindingLevel = "error" | "warn";

export interface Finding {
  level: FindingLevel;
  /** Momento (en segundos) donde se detectó. */
  at: number;
  steps: string[];
  message: string;
  box: Box;
}

export interface AuditOptions {
  params?: Env;
  /** Margen de respeto alrededor del texto, en px de escena. */
  padding?: number;
  /** Área mínima de solapamiento para reportar (px²). */
  minArea?: number;
  /** Por defecto, métricas reales de fuente en el navegador. */
  measurer?: Measurer;
}

/** Pasos cuyo texto se dibuja con chip de fondo: no colisionan con trazos. */
function chippedSteps(scene: Scene): Set<string> {
  const ids = new Set<string>();
  scene.steps.forEach((step, i) => {
    const id = step.id ?? `${step.kind}-${i}`;
    const auto =
      step.kind === "arrow" ||
      step.kind === "dot" ||
      step.kind === "plot" ||
      step.kind === "area" ||
      step.kind === "riemann" ||
      step.kind === "tangent" ||
      step.kind === "highlight" ||
      step.kind === "bracket";
    if (auto || (step.kind === "text" && step.chip)) ids.add(id);
  });
  return ids;
}

/** Pasos que son decorado del gráfico (números de la grilla, ticks). */
function decorSteps(scene: Scene): Set<string> {
  const ids = new Set<string>();
  scene.steps.forEach((step, i) => {
    if (step.kind === "axes") ids.add(step.id ?? `${step.kind}-${i}`);
  });
  return ids;
}

function inkBox(ink: Ink): Box | null {
  return boundsOf(ink.points);
}

export function auditScene(scene: Scene, options: AuditOptions = {}): Finding[] {
  const timeline = buildTimeline(scene);
  const params = { ...defaultParams(scene), ...(options.params ?? {}) };
  const padding = options.padding ?? 3;
  const minArea = options.minArea ?? 90;
  const chips = chippedSteps(scene);
  const decor = decorSteps(scene);
  const measurer = options.measurer ?? bestMeasurer();
  const findings: Finding[] = [];
  const seen = new Set<string>();

  // Se audita el final de cada bloque narrativo: ahí es donde se acumula todo.
  const times = timeline.slides.map((s) => Math.max(0, s - 0.01));

  for (const t of times) {
    const surface = new RecordingSurface(measurer);
    renderScene(surface, scene, t, { params, timeline, reducedMotion: true });

    const texts = surface.ink.filter((i) => i.kind === "text" && i.text?.trim());
    for (const a of texts) {
      const boxA = inkBox(a);
      if (!boxA) continue;
      const paddedA = inflate(boxA, padding);

      // Fuera del lienzo → se corta en pantalla.
      if (boxA.x < 0 || boxA.y < 0 || boxA.x + boxA.w > scene.w || boxA.y + boxA.h > scene.h) {
        push(findings, seen, {
          level: "error",
          at: t,
          steps: [a.step ?? "?"],
          message: `El texto "${short(a.text)}" se sale del lienzo.`,
          box: boxA,
        });
      }

      for (const b of surface.ink) {
        if (b === a || b.step === a.step) continue;
        if (b.kind !== "text" && chips.has(a.step ?? "")) continue;
        const boxB = inkBox(b);
        if (!boxB) continue;
        const area = overlapArea(paddedA, b.kind === "text" ? inflate(boxB, padding) : boxB);
        if (area < minArea) continue;
        // Un texto con chip tapa a propósito lo que tiene detrás; que cubra un
        // número de la grilla es una decisión, no un choque de contenido.
        const overGrid =
          (chips.has(a.step ?? "") && decor.has(b.step ?? "")) ||
          (decor.has(a.step ?? "") && chips.has(b.step ?? ""));
        push(findings, seen, {
          level: b.kind === "text" && !overGrid ? "error" : "warn",
          at: t,
          steps: [a.step ?? "?", b.step ?? "?"].sort(),
          message:
            b.kind === "text"
              ? `"${short(a.text)}" se solapa con "${short(b.text)}".`
              : `"${short(a.text)}" queda encima de un trazo (usá chip, movelo o cambiá de carril).`,
          box: boxB,
        });
      }
    }
  }

  return findings.sort((a, b) => (a.level === b.level ? a.at - b.at : a.level === "error" ? -1 : 1));
}

function push(list: Finding[], seen: Set<string>, f: Finding): void {
  const key = `${f.level}|${f.steps.join("~")}|${f.message}`;
  if (seen.has(key)) return;
  seen.add(key);
  list.push(f);
}

function short(text: string | undefined): string {
  const s = (text ?? "").trim();
  return s.length > 28 ? `${s.slice(0, 27)}…` : s;
}

/** Cajas de toda la tinta de un instante: alimenta el overlay del inspector. */
export function inspect(scene: Scene, t: number, params?: Env): { step: string; box: Box; kind: Ink["kind"] }[] {
  const surface = new RecordingSurface(bestMeasurer());
  renderScene(surface, scene, t, { params: { ...defaultParams(scene), ...(params ?? {}) }, reducedMotion: true });
  const out: { step: string; box: Box; kind: Ink["kind"] }[] = [];
  for (const ink of surface.ink) {
    const box = inkBox(ink);
    if (box) out.push({ step: ink.step ?? "?", box, kind: ink.kind });
  }
  return out;
}
