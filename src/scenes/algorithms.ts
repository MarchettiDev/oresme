import type { Scene, Step } from "@/oresme/types";

const W = 1280;
const H = 720;

/** Fila de celdas del array: se genera con código y se pega como pasos. */
function celdas(values: number[], y: number): Step[] {
  const w = 68;
  const gap = 8;
  const totalW = values.length * w + (values.length - 1) * gap;
  const x0 = (W - totalW) / 2;
  return values.map((v, i) => ({
    kind: "box" as const,
    at: [x0 + i * (w + gap), y] as [number, number],
    w,
    h: 62,
    radius: 8,
    label: String(v),
    color: "muted",
    duration: 0.18,
    parallel: i > 0,
    tag: "array",
  }));
}

const VALUES = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
const CELL_W = 68;
const GAP = 8;
const TOTAL_W = VALUES.length * CELL_W + (VALUES.length - 1) * GAP;
const X0 = (W - TOTAL_W) / 2;
const cx = (i: number) => X0 + i * (CELL_W + GAP) + CELL_W / 2;

export const busquedaBinaria: Scene = {
  id: "busqueda-binaria",
  title: "Búsqueda binaria",
  description: "Encontrar un número entre diez mirando solo tres. Cada ronda tira medio problema.",
  category: "Algoritmos",
  w: W,
  h: H,
  steps: [
    { kind: "text", at: [640, 60], text: "Buscar el 72 en una lista ordenada", size: 32 },
    ...celdas(VALUES, 150),
    { kind: "text", at: [640, 258], text: "Mirar de a uno serían 9 pasos. Se puede en 3.", size: 22, color: "muted", duration: 0.6 },
    { kind: "wait", duration: 0.5 },

    // ── Ronda 1 ───────────────────────────────────────────────────────────
    { kind: "highlight", at: [X0 - 6, 144], w: TOTAL_W + 12, h: 74, color: "blue", label: "rango vivo", duration: 0.6, tag: "r1" },
    { kind: "arrow", from: [cx(4), 300], to: [cx(4), 224], color: "accent", duration: 0.5, tag: "r1" },
    { kind: "text", at: [cx(4), 336], text: "medio = 16", size: 20, mono: true, color: "accent", chip: true, tag: "r1" },
    {
      kind: "text",
      at: [640, 400],
      text: "16 < 72 → todo lo de la izquierda sobra",
      size: 24,
      color: "accent",
      chip: true,
      tag: "r1",
      note: "Con una sola comparación descartás la mitad.",
    },
    { kind: "wait", duration: 0.9 },
    { kind: "clear", tags: ["r1"], duration: 0.35 },

    // ── Ronda 2 ───────────────────────────────────────────────────────────
    { kind: "highlight", at: [cx(5) - CELL_W / 2 - 6, 144], w: 5 * (CELL_W + GAP), h: 74, color: "blue", label: "rango vivo", duration: 0.5, tag: "r2" },
    { kind: "arrow", from: [cx(7), 300], to: [cx(7), 224], color: "accent", duration: 0.45, tag: "r2" },
    { kind: "text", at: [cx(7), 336], text: "medio = 56", size: 20, mono: true, color: "accent", chip: true, tag: "r2" },
    { kind: "text", at: [640, 400], text: "56 < 72 → otra mitad afuera", size: 24, color: "accent", chip: true, tag: "r2" },
    { kind: "wait", duration: 0.9 },
    { kind: "clear", tags: ["r2"], duration: 0.35 },

    // ── Ronda 3 ───────────────────────────────────────────────────────────
    { kind: "highlight", at: [cx(8) - CELL_W / 2 - 6, 144], w: 2 * (CELL_W + GAP), h: 74, color: "blue", label: "rango vivo", duration: 0.5, tag: "r3" },
    { kind: "arrow", from: [cx(8), 300], to: [cx(8), 224], color: "green", duration: 0.45, tag: "r3" },
    { kind: "pulse", at: [cx(8), 181], r: 34, color: "green", duration: 1.6, tag: "r3" },
    { kind: "text", at: [cx(8), 336], text: "72 ✓", size: 22, mono: true, color: "green", chip: true, tag: "r3" },
    { kind: "text", at: [640, 400], text: "Encontrado en 3 comparaciones", size: 26, color: "green", chip: true, tag: "r3" },
    { kind: "wait", duration: 0.6 },

    { kind: "text", at: [640, 520], text: "Cada ronda parte el problema al medio", size: 26, color: "blue" },
    {
      kind: "text",
      at: [640, 574],
      text: "10 elementos → 4 pasos · 1.000 → 10 · 1.000.000 → 20",
      size: 22,
      color: "muted",
      mono: true,
      note: "Duplicar los datos cuesta UN paso más. Eso es log₂(n).",
    },
    { kind: "text", at: [640, 640], text: "Requisito: la lista tiene que estar ordenada.", size: 21, color: "accent", chip: true },
  ],
};

export const complejidad: Scene = {
  id: "complejidad",
  title: "Cómo escala tu algoritmo",
  description: "La misma máquina, cuatro curvas de crecimiento. Mové n y mirá quién se dispara.",
  category: "Algoritmos",
  w: W,
  h: H,
  params: [{ name: "n", label: "tamaño de entrada (n)", min: 5, max: 32, step: 1, value: 22 }],
  frames: {
    g: { at: [160, 110], w: 960, h: 430, x: [0, 60], y: [0, 700] },
  },
  steps: [
    { kind: "text", at: [640, 56], text: "Operaciones según el tamaño de la entrada", size: 32 },
    { kind: "axes", frame: "g", grid: true, numbers: true, xTick: 10, yTick: 100, xLabel: "n", yLabel: "ops", duration: 0.9 },
    { kind: "plot", frame: "g", fn: "log(x, 2)*10", color: "green", duration: 0.9, label: "O(log n)", labelAt: 40 },
    { kind: "plot", frame: "g", fn: "x", color: "blue", duration: 0.9, label: "O(n)" },
    { kind: "plot", frame: "g", fn: "x*log(x, 2)", color: "violet", duration: 1, label: "O(n log n)", labelAt: 46 },
    {
      kind: "plot",
      frame: "g",
      fn: "x^2",
      color: "red",
      duration: 1.1,
      label: "O(n²)",
      labelAt: 24,
      note: "La cuadrática se va del gráfico enseguida: ese es el punto.",
    },
    { kind: "dot", frame: "g", at: ["n", "n^2"], r: 9, color: "red", guides: true, label: "${n^2|0} ops" },
    { kind: "dot", frame: "g", at: ["n", "n*log(n,2)"], r: 8, color: "violet", label: "${n*log(n,2)|0}" },
    { kind: "dot", frame: "g", at: ["n", "n"], r: 8, color: "blue", label: "${n|0}" },
    {
      kind: "text",
      at: [640, 624],
      text: "Con n = ${n|0}: la cuadrática hace ${n^2/(n*log(n,2))|1}× más trabajo que n log n",
      size: 24,
      color: "accent",
      chip: true,
    },
    {
      kind: "text",
      at: [640, 674],
      text: "Con datos chicos da igual. El problema aparece cuando crecen.",
      size: 20,
      color: "muted",
    },
  ],
};

export const algorithmScenes = [busquedaBinaria, complejidad];
