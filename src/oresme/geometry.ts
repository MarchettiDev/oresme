import type { Vec } from "./types";

export const dist = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Muestrea una Bézier cuadrática. */
export function sampleQuad(from: Vec, ctrl: Vec, to: Vec, n = 36): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i <= n; i++) {
    const q = i / n;
    const k = 1 - q;
    pts.push([
      k * k * from[0] + 2 * k * q * ctrl[0] + q * q * to[0],
      k * k * from[1] + 2 * k * q * ctrl[1] + q * q * to[1],
    ]);
  }
  return pts;
}

/** Spline Catmull-Rom → polilínea suave que pasa por todos los puntos. */
export function smoothPath(points: Vec[], perSegment = 12): Vec[] {
  if (points.length < 3) return points;
  const out: Vec[] = [];
  const pt = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = pt(i - 1);
    const p1 = pt(i);
    const p2 = pt(i + 1);
    const p3 = pt(i + 2);
    for (let j = 0; j < perSegment; j++) {
      const q = j / perSegment;
      const q2 = q * q;
      const q3 = q2 * q;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * q + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * q2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * q3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * q + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * q2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * q3),
      ]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Recorta una polilínea a la fracción `f` de su longitud total. */
export function partial(points: Vec[], f: number): Vec[] {
  if (points.length < 2 || f <= 0) return [];
  if (f >= 1) return points;
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = dist(points[i - 1], points[i]);
    lens.push(d);
    total += d;
  }
  let remaining = total * f;
  const out: Vec[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const seg = lens[i - 1];
    if (remaining >= seg) {
      out.push(points[i]);
      remaining -= seg;
    } else {
      const q = seg === 0 ? 0 : remaining / seg;
      out.push([
        points[i - 1][0] + (points[i][0] - points[i - 1][0]) * q,
        points[i - 1][1] + (points[i][1] - points[i - 1][1]) * q,
      ]);
      break;
    }
  }
  return out;
}

/** Contorno poligonal de un rectángulo redondeado (arranca arriba-izquierda). */
export function roundedRect(x: number, y: number, w: number, h: number, r: number): Vec[] {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  const pts: Vec[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2);
      pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
    }
  };
  pts.push([x + rad, y]);
  pts.push([x + w - rad, y]);
  corner(x + w - rad, y + rad, -Math.PI / 2);
  pts.push([x + w, y + h - rad]);
  corner(x + w - rad, y + h - rad, 0);
  pts.push([x + rad, y + h]);
  corner(x + rad, y + h - rad, Math.PI / 2);
  pts.push([x, y + rad]);
  corner(x + rad, y + rad, Math.PI);
  pts.push([x + rad, y]);
  return pts;
}

/** Triángulo de la punta de flecha, orientado de `prev` hacia `tip`. */
export function arrowHead(prev: Vec, tip: Vec, size = 12): Vec[] {
  const angle = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
  return [
    tip,
    [tip[0] - size * Math.cos(angle - 0.45), tip[1] - size * Math.sin(angle - 0.45)],
    [tip[0] - size * Math.cos(angle + 0.45), tip[1] - size * Math.sin(angle + 0.45)],
  ];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function boundsOf(points: Vec[]): Box | null {
  if (!points.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  if (x0 === Infinity) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function boxUnion(a: Box | null, b: Box | null): Box | null {
  if (!a) return b;
  if (!b) return a;
  const x0 = Math.min(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const x1 = Math.max(a.x + a.w, b.x + b.w);
  const y1 = Math.max(a.y + a.h, b.y + b.h);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Área de solapamiento entre dos cajas (0 si no se tocan). */
export function overlapArea(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export function inflate(b: Box, by: number): Box {
  return { x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 };
}
