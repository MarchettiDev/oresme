import type { Scene } from "@/oresme/types";

/** Escena de bienvenida: explica el motor usando el motor. */
export const intro: Scene = {
  id: "que-es-oresme",
  title: "Qué es Oresme",
  description: "Una escena es una lista de pasos. El motor la convierte en tiempo.",
  category: "Empezar",
  w: 1280,
  h: 720,
  steps: [
    { kind: "text", at: [640, 92], text: "Una escena es una lista de pasos", size: 38, note: "Nada de timelines a mano ni keyframes." },
    { kind: "text", at: [640, 146], text: "escribís datos, no animaciones", size: 22, color: "muted" },

    { kind: "box", at: [90, 250], w: 260, h: 130, label: "escena\n(JSON)", color: "blue", duration: 0.8 },
    { kind: "box", at: [510, 250], w: 260, h: 130, label: "render(escena, t)", color: "accent", duration: 0.8 },
    { kind: "box", at: [930, 250], w: 260, h: 130, label: "canvas · SVG\nvideo", color: "green", duration: 0.8 },

    { kind: "arrow", from: [355, 315], to: [505, 315], color: "muted", duration: 0.5 },
    { kind: "arrow", from: [775, 315], to: [925, 315], color: "muted", duration: 0.5 },

    { kind: "wait", duration: 0.4 },
    {
      kind: "text",
      at: [640, 452],
      text: "función pura: mismo t → mismo frame",
      size: 26,
      color: "accent",
      mono: true,
      chip: true,
      note: "De ahí salen gratis el scrub, el replay y la grabación exacta.",
    },
    { kind: "text", at: [640, 506], text: "sin estado escondido, sin frames que se pisen", size: 20, color: "muted" },

    { kind: "wait", duration: 0.5 },
    { kind: "text", at: [280, 580], text: "sliders", size: 22, color: "violet" },
    { kind: "text", at: [640, 580], text: "modo presentación", size: 22, color: "violet" },
    { kind: "text", at: [1000, 580], text: "export a video", size: 22, color: "violet" },
    { kind: "arrow", from: [280, 600], to: [280, 636], color: "violet", duration: 0.3 },
    { kind: "arrow", from: [640, 600], to: [640, 636], color: "violet", duration: 0.3, parallel: true },
    { kind: "arrow", from: [1000, 600], to: [1000, 636], color: "violet", duration: 0.3, parallel: true },
    { kind: "text", at: [640, 684], text: "Elegí una escena de la izquierda para arrancar", size: 24, color: "green" },
  ],
};

/** Plantilla mínima para "escena nueva". */
export const plantilla: Scene = {
  id: "escena-nueva",
  title: "Escena nueva",
  description: "Punto de partida en blanco.",
  category: "Empezar",
  w: 1280,
  h: 720,
  params: [{ name: "a", label: "a", min: -3, max: 3, step: 0.1, value: 1 }],
  frames: {
    g: { at: [190, 130], w: 900, h: 420, x: [-5, 5], y: [-5, 5] },
  },
  steps: [
    { kind: "text", at: [640, 70], text: "Tu título acá", size: 34 },
    { kind: "axes", frame: "g", grid: true, numbers: true, xTick: 1, yTick: 1, xLabel: "x", yLabel: "y" },
    { kind: "plot", frame: "g", fn: "a*x", color: "accent", label: "y = a·x" },
    { kind: "text", at: [640, 620], text: "a = ${a|1}", size: 24, color: "muted", mono: true },
  ],
};
