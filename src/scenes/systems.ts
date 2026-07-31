import type { Scene } from "@/oresme/types";

/**
 * Escenas de sistemas. Diseñadas por CARRILES: cada acto tiene su fila y los
 * textos de razonamiento viven en una banda propia. El lienzo acumula, así que
 * el frame que hay que mirar es el último, no el del medio.
 */

const W = 1280;
const H = 720;

export const peticion: Scene = {
  id: "peticion-http",
  title: "Qué pasa cuando tocás un botón",
  description: "El viaje completo de una petición: cliente, API, base de datos y la vuelta.",
  category: "Sistemas",
  w: W,
  h: H,
  steps: [
    { kind: "text", at: [640, 58], text: "Tocás \"Ver precios\". ¿Qué pasa?", size: 34, note: "Arrancamos por lo que ve el usuario." },

    // ── Carril de ida (y ≈ 150-260) ───────────────────────────────────────
    { kind: "box", at: [70, 150], w: 230, h: 110, label: "Navegador", duration: 0.7 },
    { kind: "box", at: [525, 150], w: 230, h: 110, label: "API", duration: 0.7 },
    { kind: "box", at: [980, 150], w: 230, h: 110, label: "Base de datos", duration: 0.7 },
    {
      kind: "arrow",
      from: [305, 190],
      to: [520, 190],
      label: "GET /precios",
      color: "blue",
      duration: 0.7,
      note: "Una petición HTTP: verbo, ruta y token de sesión.",
    },
    { kind: "arrow", from: [760, 190], to: [975, 190], label: "SELECT …", color: "blue", duration: 0.7 },

    // ── Carril de vuelta (y ≈ 300-340) ────────────────────────────────────
    { kind: "arrow", from: [975, 330], to: [760, 330], label: "filas", color: "green", dashed: true, duration: 0.7 },
    {
      kind: "arrow",
      from: [520, 330],
      to: [305, 330],
      label: "200 OK · JSON",
      color: "green",
      dashed: true,
      duration: 0.7,
      note: "La respuesta vuelve por el mismo camino, ya filtrada.",
    },
    { kind: "wait", duration: 0.5 },

    // ── Banda de razonamiento (y ≈ 420-500) ───────────────────────────────
    {
      kind: "highlight",
      at: [505, 130],
      w: 270,
      h: 150,
      color: "accent",
      label: "acá viven las reglas",
      duration: 0.8,
      tag: "foco",
      note: "Validar, autorizar y filtrar pasa siempre del lado del servidor.",
    },
    {
      kind: "text",
      at: [640, 440],
      text: "El navegador nunca habla con la base directamente.",
      size: 26,
      color: "accent",
      chip: true,
    },
    {
      kind: "text",
      at: [640, 486],
      text: "Si lo hiciera, cualquiera podría pedir los datos de otro.",
      size: 21,
      color: "muted",
    },
    { kind: "wait", duration: 0.6 },
    { kind: "clear", tags: ["foco"], duration: 0.4 },

    // ── Cierre: el costo del viaje ────────────────────────────────────────
    { kind: "text", at: [640, 570], text: "Cada flecha cuesta tiempo", size: 26, color: "blue" },
    { kind: "text", at: [300, 618], text: "~40 ms\nred", size: 20, color: "muted", mono: true },
    { kind: "text", at: [640, 618], text: "~8 ms\nlógica", size: 20, color: "muted", mono: true },
    { kind: "text", at: [980, 618], text: "~15 ms\nconsulta", size: 20, color: "muted", mono: true },
    {
      kind: "text",
      at: [640, 700],
      text: "Optimizar es sacar flechas, no correr más rápido.",
      size: 22,
      color: "green",
      note: "Menos viajes gana casi siempre a más CPU.",
    },
  ],
};

export const pubsub: Scene = {
  id: "pub-sub",
  title: "Publicar y suscribirse",
  description: "Cómo un sensor le habla a varias apps sin conocer a ninguna.",
  category: "Sistemas",
  w: W,
  h: H,
  steps: [
    { kind: "text", at: [640, 56], text: "Un sensor, muchos interesados", size: 34 },

    { kind: "box", at: [60, 300], w: 210, h: 100, label: "Sensor", duration: 0.7 },
    { kind: "box", at: [520, 290], w: 240, h: 120, label: "Broker", color: "accent", duration: 0.8 },
    { kind: "box", at: [1010, 170], w: 210, h: 100, label: "App móvil", duration: 0.6 },
    { kind: "box", at: [1010, 430], w: 210, h: 100, label: "Automatización", duration: 0.6 },

    {
      kind: "arrow",
      from: [275, 350],
      to: [515, 350],
      label: "publish 24.1°",
      color: "blue",
      duration: 0.8,
      note: "El sensor publica en un tema. No sabe quién escucha.",
    },
    { kind: "text", at: [395, 296], text: "casa/living/temp", size: 17, mono: true, color: "muted", chip: true },

    { kind: "arrow", from: [765, 320], to: [1005, 225], color: "green", duration: 0.7 },
    {
      kind: "arrow",
      from: [765, 380],
      to: [1005, 475],
      color: "green",
      duration: 0.7,
      note: "El broker reparte la misma copia a cada suscriptor.",
    },
    { kind: "text", at: [890, 262], text: "suscripto", size: 17, mono: true, color: "green", chip: true },
    { kind: "text", at: [890, 452], text: "suscripto", size: 17, mono: true, color: "green", chip: true },
    { kind: "wait", duration: 0.6 },

    {
      kind: "text",
      at: [640, 130],
      text: "Nadie conoce a nadie: todos conocen el tema.",
      size: 25,
      color: "accent",
      chip: true,
      note: "Ese desacople es todo el truco del patrón.",
    },
    { kind: "wait", duration: 0.5 },

    { kind: "arrow", from: [1100, 425], to: [700, 285], ctrl: [900, 350], color: "violet", dashed: true, duration: 0.9, tag: "reaccion" },
    { kind: "text", at: [880, 600], text: "La automatización reacciona y publica una orden", size: 22, color: "violet", chip: true, tag: "reaccion" },
    { kind: "pulse", at: [640, 350], r: 26, color: "violet", duration: 1.6, tag: "reaccion" },
    {
      kind: "text",
      at: [640, 662],
      text: "Sumar un consumidor nuevo no toca al sensor: se suscribe y listo.",
      size: 22,
      color: "green",
      note: "Ahí está la ganancia: crece sin reescribir lo que ya anda.",
    },
  ],
};

export const systemScenes = [peticion, pubsub];
