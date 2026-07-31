import { checkExpr } from "./expr";
import type { Scene, StepKind } from "./types";

/**
 * Validación del formato de escena.
 *
 * El editor acepta JSON pegado desde cualquier lado, así que los errores tienen
 * que decir QUÉ paso y QUÉ campo — un "unexpected token" no ayuda a nadie.
 */

export interface ValidationIssue {
  path: string;
  message: string;
}

const REQUIRED: Record<StepKind, string[]> = {
  axes: ["frame"],
  plot: ["frame", "fn"],
  area: ["frame", "fn", "from", "to"],
  riemann: ["frame", "fn", "from", "to", "n"],
  tangent: ["frame", "fn", "at"],
  path: ["points"],
  arrow: ["from", "to"],
  text: ["at", "text"],
  dot: ["at"],
  pulse: ["at"],
  box: ["at", "w", "h"],
  highlight: ["at", "w", "h"],
  bracket: ["from", "to"],
  wait: [],
  clear: [],
};

const KINDS = Object.keys(REQUIRED) as StepKind[];

const isPoint = (v: unknown) =>
  Array.isArray(v) && v.length === 2 && v.every((c) => typeof c === "number" || typeof c === "string");

export function validateScene(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  if (!input || typeof input !== "object") {
    add("escena", "La escena debe ser un objeto JSON.");
    return issues;
  }
  const scene = input as Partial<Scene>;
  if (typeof scene.id !== "string" || !scene.id.trim()) add("id", "Falta el id de la escena.");
  if (typeof scene.title !== "string" || !scene.title.trim()) add("title", "Falta el título.");
  if (typeof scene.w !== "number" || scene.w <= 0) add("w", "El ancho debe ser un número mayor a 0.");
  if (typeof scene.h !== "number" || scene.h <= 0) add("h", "El alto debe ser un número mayor a 0.");
  if (!Array.isArray(scene.steps)) {
    add("steps", "`steps` debe ser un array de pasos.");
    return issues;
  }

  const paramNames = new Set<string>();
  (scene.params ?? []).forEach((p, i) => {
    const at = `params[${i}]`;
    if (!p || typeof p.name !== "string" || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(p.name)) {
      add(at, "`name` debe ser un identificador válido (letras, números, _).");
      return;
    }
    if (paramNames.has(p.name)) add(at, `Parámetro duplicado: "${p.name}".`);
    paramNames.add(p.name);
    if (typeof p.min !== "number" || typeof p.max !== "number" || p.min >= p.max)
      add(at, "`min` debe ser menor que `max`.");
    if (typeof p.value !== "number") add(at, "`value` debe ser numérico.");
  });

  const frames = new Set(Object.keys(scene.frames ?? {}));
  for (const [name, f] of Object.entries(scene.frames ?? {})) {
    const at = `frames.${name}`;
    if (!f || !isPoint(f.at)) add(at, "`at` debe ser [x, y].");
    if (typeof f.w !== "number" || typeof f.h !== "number") add(at, "`w` y `h` deben ser números.");
    if (!Array.isArray(f.x) || f.x.length !== 2 || f.x[0] >= f.x[1]) add(at, "`x` debe ser [min, max].");
    if (!Array.isArray(f.y) || f.y.length !== 2 || f.y[0] >= f.y[1]) add(at, "`y` debe ser [min, max].");
  }

  const ids = new Set<string>();
  scene.steps.forEach((step, i) => {
    const at = `steps[${i}]`;
    if (!step || typeof step !== "object") {
      add(at, "Cada paso debe ser un objeto.");
      return;
    }
    const kind = (step as { kind?: string }).kind as StepKind;
    if (!KINDS.includes(kind)) {
      add(at, `Tipo de paso desconocido: "${kind}". Disponibles: ${KINDS.join(", ")}.`);
      return;
    }
    const anyStep = step as unknown as Record<string, unknown>;
    if (typeof anyStep.id === "string") {
      if (ids.has(anyStep.id)) add(at, `id duplicado: "${anyStep.id}".`);
      ids.add(anyStep.id);
    }
    for (const field of REQUIRED[kind]) {
      if (anyStep[field] === undefined) add(`${at}.${field}`, `\`${field}\` es obligatorio en "${kind}".`);
    }
    if (typeof anyStep.frame === "string" && !frames.has(anyStep.frame))
      add(`${at}.frame`, `No existe el frame "${anyStep.frame}".`);
    for (const field of ["at", "from", "to", "ctrl"]) {
      const v = anyStep[field];
      if (v !== undefined && (field === "at" || field === "from" || field === "to" || field === "ctrl")) {
        const needsPoint = !(kind === "area" || kind === "riemann" || kind === "tangent");
        if (needsPoint && !isPoint(v) && !(typeof v === "number" || typeof v === "string"))
          add(`${at}.${field}`, "Debe ser un punto [x, y].");
      }
    }
    if (typeof anyStep.fn === "string") {
      const err = checkExpr(anyStep.fn);
      if (err) add(`${at}.fn`, err);
    }
    if (Array.isArray(anyStep.points) && anyStep.points.some((p) => !isPoint(p)))
      add(`${at}.points`, "Todos los puntos deben ser [x, y].");
    if (typeof anyStep.duration === "number" && anyStep.duration < 0)
      add(`${at}.duration`, "La duración no puede ser negativa.");
  });

  return issues;
}

export interface ParseResult {
  scene: Scene | null;
  issues: ValidationIssue[];
}

/** Parsea + valida el texto del editor en un solo paso. */
export function parseScene(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { scene: null, issues: [{ path: "JSON", message }] };
  }
  const issues = validateScene(data);
  return { scene: issues.length ? null : (data as Scene), issues };
}
