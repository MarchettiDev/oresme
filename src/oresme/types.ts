/**
 * Oresme — formato de escena.
 *
 * Una escena es una lista DECLARATIVA de pasos que se dibujan en secuencia.
 * El motor es una función pura `render(scene, t)`: mismo `t` → mismo frame.
 * De ahí salen gratis el scrub, el replay, la grabación frame-perfect y el
 * export a SVG (no hay estado escondido que dependa del orden de llamadas).
 */

/** Punto en el sistema de coordenadas del lienzo (o de un frame). */
export type Vec = [number, number];

/**
 * Escalar: número literal o expresión evaluada contra los parámetros de la
 * escena (`"2*a + 1"`). Permite escenas paramétricas con sliders.
 */
export type Num = number | string;

/** Punto cuyos componentes admiten expresiones. */
export type Pt = [Num, Num];

/** Curvas de aceleración disponibles por paso. */
export type Ease = "linear" | "inOut" | "out" | "outBack";

/** Roles de color; el tema concreto los resuelve a hex. */
export type ColorRole =
  | "ink"
  | "muted"
  | "accent"
  | "blue"
  | "green"
  | "red"
  | "violet"
  | "bg";

/** Color: un rol del tema o cualquier color CSS literal. */
export type Color = ColorRole | (string & {});

/** Parámetro de escena → un slider en la UI y una variable en las expresiones. */
export interface Param {
  name: string;
  label?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  unit?: string;
}

/**
 * Frame: un rectángulo del lienzo con su propio sistema de coordenadas
 * matemático. Los pasos que declaran `frame` reciben sus coordenadas en
 * unidades del dominio (x ∈ [x0,x1], y ∈ [y0,y1]) en vez de píxeles, con el
 * eje Y apuntando hacia arriba como en matemática.
 */
export interface Frame {
  /** Esquina superior izquierda del rect en píxeles del lienzo. */
  at: Vec;
  w: number;
  h: number;
  /** Dominio horizontal [min, max]. */
  x: [number, number];
  /** Rango vertical [min, max]. */
  y: [number, number];
}

interface StepBase {
  /** Identificador estable (para `note`, auditoría y referencias). */
  id?: string;
  /** Segundos que tarda la animación de entrada. */
  duration?: number;
  /** true → arranca junto con el paso anterior. */
  parallel?: boolean;
  /** Segundos de espera extra antes de arrancar. */
  delay?: number;
  /** Color de trazo/texto. */
  color?: Color;
  /** Etiqueta de grupo: permite borrar un conjunto con `clear`. */
  tag?: string;
  /** Frame de coordenadas al que pertenece el paso. */
  frame?: string;
  /** Curva de entrada. */
  ease?: Ease;
  /** Nota del orador: se ve en modo presentación, nunca en el lienzo. */
  note?: string;
}

/** Ejes de un frame, con ticks, grilla y etiquetas. */
export interface AxesStep extends StepBase {
  kind: "axes";
  frame: string;
  xLabel?: string;
  yLabel?: string;
  /** Separación entre ticks en unidades del dominio. 0 = sin ticks. */
  xTick?: number;
  yTick?: number;
  /** Dibuja la grilla de fondo. */
  grid?: boolean;
  /** Muestra los números de los ticks. */
  numbers?: boolean;
}

/** Curva de una función y = f(x) trazada progresivamente. */
export interface PlotStep extends StepBase {
  kind: "plot";
  frame: string;
  /** Expresión en `x` (y en los parámetros de la escena). */
  fn: string;
  /** Sub-dominio; por defecto, todo el dominio del frame. */
  domain?: [Num, Num];
  samples?: number;
  width?: number;
  dashed?: boolean;
  /** Etiqueta al final de la curva. */
  label?: string;
  /** Ancla la etiqueta en este x del dominio en vez del final de la curva. */
  labelAt?: Num;
}

/** Área bajo una curva (integral definida). */
export interface AreaStep extends StepBase {
  kind: "area";
  frame: string;
  fn: string;
  from: Num;
  to: Num;
  opacity?: number;
  label?: string;
}

/** Sumas de Riemann: barras bajo la curva. */
export interface RiemannStep extends StepBase {
  kind: "riemann";
  frame: string;
  fn: string;
  from: Num;
  to: Num;
  n: Num;
  mode?: "left" | "right" | "mid";
  label?: string;
}

/** Recta tangente a una función en un punto (derivada). */
export interface TangentStep extends StepBase {
  kind: "tangent";
  frame: string;
  fn: string;
  at: Num;
  /** Semilongitud de la recta, en unidades del dominio. */
  len?: Num;
  /** Muestra la pendiente calculada como etiqueta. */
  showSlope?: boolean;
  /** Dibuja el triángulo Δx/Δy. */
  triangle?: boolean;
}

/** Polilínea trazada progresivamente. */
export interface PathStep extends StepBase {
  kind: "path";
  points: Pt[];
  width?: number;
  dashed?: boolean;
  /** Suaviza la polilínea con una spline Catmull-Rom. */
  smooth?: boolean;
  /** Cierra el contorno. */
  closed?: boolean;
  fill?: Color;
}

/** Flecha recta o curvada (cuadrática vía `ctrl`). */
export interface ArrowStep extends StepBase {
  kind: "arrow";
  from: Pt;
  to: Pt;
  ctrl?: Pt;
  label?: string;
  dashed?: boolean;
  width?: number;
  /** Cabeza también en el origen. */
  both?: boolean;
}

/** Texto con fade + leve subida; admite interpolación `${expr}`. */
export interface TextStep extends StepBase {
  kind: "text";
  at: Pt;
  text: string;
  size?: number;
  align?: "left" | "center" | "right";
  mono?: boolean;
  weight?: number;
  /** Ancho máximo en píxeles: corta el texto en varias líneas. */
  maxWidth?: number;
  /** Chip de fondo: garantiza legibilidad sobre trazos ya dibujados. */
  chip?: boolean;
}

/** Punto que "pop-ea". */
export interface DotStep extends StepBase {
  kind: "dot";
  at: Pt;
  r?: number;
  label?: string;
  /** Marca guías punteadas hasta los ejes del frame. */
  guides?: boolean;
}

/** Anillo que pulsa para resaltar algo ya dibujado. */
export interface PulseStep extends StepBase {
  kind: "pulse";
  at: Pt;
  r?: number;
}

/** Caja con borde redondeado y label centrado (diagramas de bloques). */
export interface BoxStep extends StepBase {
  kind: "box";
  at: Pt;
  w: Num;
  h: Num;
  label?: string;
  fill?: Color;
  radius?: number;
}

/** Rectángulo de resalte, suave, detrás de lo ya dibujado. */
export interface HighlightStep extends StepBase {
  kind: "highlight";
  at: Pt;
  w: Num;
  h: Num;
  label?: string;
}

/** Llave de medida entre dos puntos, con etiqueta. */
export interface BracketStep extends StepBase {
  kind: "bracket";
  from: Pt;
  to: Pt;
  label?: string;
  /** Desplazamiento perpendicular en píxeles. */
  offset?: number;
}

/** Pausa sin dibujar (respiro narrativo). */
export interface WaitStep extends StepBase {
  kind: "wait";
}

/**
 * Desvanece lo dibujado antes. Sin `tags`, limpia todo el lienzo; con `tags`,
 * solo los pasos de esos grupos. Es la única forma de sacar tinta del lienzo.
 */
export interface ClearStep extends StepBase {
  kind: "clear";
  tags?: string[];
}

export type Step =
  | AxesStep
  | PlotStep
  | AreaStep
  | RiemannStep
  | TangentStep
  | PathStep
  | ArrowStep
  | TextStep
  | DotStep
  | PulseStep
  | BoxStep
  | HighlightStep
  | BracketStep
  | WaitStep
  | ClearStep;

export type StepKind = Step["kind"];

export interface Scene {
  id: string;
  title: string;
  description?: string;
  /** Categoría para la galería. */
  category?: string;
  /** Tamaño lógico del lienzo; se escala con política "contain". */
  w: number;
  h: number;
  theme?: string;
  params?: Param[];
  frames?: Record<string, Frame>;
  steps: Step[];
}

/** Entorno de evaluación de expresiones: parámetros + `t` (tiempo). */
export type Env = Record<string, number>;
