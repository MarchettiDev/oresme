/**
 * Evaluador de expresiones matemáticas.
 *
 * Parser propio (tokenizer + Pratt) en vez de `eval`/`new Function`: las
 * escenas se comparten por URL y se pegan desde el editor, así que una
 * expresión es DATO NO CONFIABLE. Acá lo peor que puede pasar es un error de
 * sintaxis. Además compila a closure y cachea, así muestrear una curva de
 * 400 puntos no re-parsea 400 veces.
 */

type Node = (env: Record<string, number>) => number;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  inf: Infinity,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const FUNCTIONS: Record<string, { arity: number | [number, number]; fn: (...a: number[]) => number }> = {
  sin: { arity: 1, fn: Math.sin },
  cos: { arity: 1, fn: Math.cos },
  tan: { arity: 1, fn: Math.tan },
  asin: { arity: 1, fn: Math.asin },
  acos: { arity: 1, fn: Math.acos },
  atan: { arity: 1, fn: Math.atan },
  sinh: { arity: 1, fn: Math.sinh },
  cosh: { arity: 1, fn: Math.cosh },
  tanh: { arity: 1, fn: Math.tanh },
  sqrt: { arity: 1, fn: Math.sqrt },
  cbrt: { arity: 1, fn: Math.cbrt },
  abs: { arity: 1, fn: Math.abs },
  floor: { arity: 1, fn: Math.floor },
  ceil: { arity: 1, fn: Math.ceil },
  round: { arity: 1, fn: Math.round },
  sign: { arity: 1, fn: Math.sign },
  exp: { arity: 1, fn: Math.exp },
  ln: { arity: 1, fn: Math.log },
  log: { arity: [1, 2], fn: (a, b) => (b === undefined ? Math.log10(a) : Math.log(a) / Math.log(b)) },
  log2: { arity: 1, fn: Math.log2 },
  log10: { arity: 1, fn: Math.log10 },
  min: { arity: [1, 8], fn: (...a) => Math.min(...a) },
  max: { arity: [1, 8], fn: (...a) => Math.max(...a) },
  pow: { arity: 2, fn: Math.pow },
  atan2: { arity: 2, fn: Math.atan2 },
  mod: { arity: 2, fn: (a, b) => ((a % b) + b) % b },
  clamp: { arity: 3, fn: clamp },
  lerp: { arity: 3, fn: (a, b, p) => a + (b - a) * p },
  step: { arity: 2, fn: (edge, v) => (v < edge ? 0 : 1) },
  smoothstep: {
    arity: 3,
    fn: (a, b, v) => {
      const p = clamp((v - a) / (b - a), 0, 1);
      return p * p * (3 - 2 * p);
    },
  },
  if: { arity: 3, fn: (c, a, b) => (c !== 0 ? a : b) },
};

/** Nombres disponibles para autocompletado / ayuda en la UI. */
export const EXPR_FUNCTIONS = Object.keys(FUNCTIONS).sort();
export const EXPR_CONSTANTS = ["pi", "e", "tau"];

type Token =
  | { t: "num"; v: number }
  | { t: "name"; v: string }
  | { t: "op"; v: string }
  | { t: "("; }
  | { t: ")"; }
  | { t: ","; };

export class ExprError extends Error {
  constructor(message: string, readonly source: string) {
    super(message);
    this.name = "ExprError";
  }
}

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\n") {
      i++;
      continue;
    }
    if (c >= "0" && c <= "9") {
      let j = i;
      while (j < src.length && /[0-9._]/.test(src[j])) j++;
      if (src[j] === "e" || src[j] === "E") {
        // Notación científica: 1e-3.
        const k = src[j + 1] === "+" || src[j + 1] === "-" ? j + 2 : j + 1;
        if (/[0-9]/.test(src[k] ?? "")) {
          j = k;
          while (j < src.length && /[0-9]/.test(src[j])) j++;
        }
      }
      const raw = src.slice(i, j).replace(/_/g, "");
      const v = Number(raw);
      if (Number.isNaN(v)) throw new ExprError(`Número inválido: "${raw}"`, src);
      out.push({ t: "num", v });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(c)) {
      let j = i;
      while (j < src.length && /[a-zA-Z0-9_]/.test(src[j])) j++;
      out.push({ t: "name", v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (c === "(") {
      out.push({ t: "(" });
      i++;
      continue;
    }
    if (c === ")") {
      out.push({ t: ")" });
      i++;
      continue;
    }
    if (c === ",") {
      out.push({ t: "," });
      i++;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (["<=", ">=", "==", "!=", "&&", "||"].includes(two)) {
      out.push({ t: "op", v: two });
      i += 2;
      continue;
    }
    if ("+-*/%^<>".includes(c)) {
      out.push({ t: "op", v: c });
      i++;
      continue;
    }
    throw new ExprError(`Carácter inesperado: "${c}"`, src);
  }
  return out;
}

// Precedencias (mayor = liga más fuerte). `^` asocia a derecha.
const BINARY: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "==": 3,
  "!=": 3,
  "<": 4,
  ">": 4,
  "<=": 4,
  ">=": 4,
  "+": 5,
  "-": 5,
  "*": 6,
  "/": 6,
  "%": 6,
  "^": 7,
};

const APPLY: Record<string, (a: number, b: number) => number> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
  "%": (a, b) => ((a % b) + b) % b,
  "^": (a, b) => Math.pow(a, b),
  "<": (a, b) => (a < b ? 1 : 0),
  ">": (a, b) => (a > b ? 1 : 0),
  "<=": (a, b) => (a <= b ? 1 : 0),
  ">=": (a, b) => (a >= b ? 1 : 0),
  "==": (a, b) => (a === b ? 1 : 0),
  "!=": (a, b) => (a !== b ? 1 : 0),
  "&&": (a, b) => (a !== 0 && b !== 0 ? 1 : 0),
  "||": (a, b) => (a !== 0 || b !== 0 ? 1 : 0),
};

function parse(src: string): Node {
  const tokens = tokenize(src);
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr(minPrec: number): Node {
    let left = parseUnary();
    for (;;) {
      const tk = peek();
      if (!tk || tk.t !== "op") break;
      const prec = BINARY[tk.v];
      if (prec === undefined || prec < minPrec) break;
      next();
      // `^` es asociativo a derecha: 2^3^2 = 2^(3^2).
      const right = parseExpr(tk.v === "^" ? prec : prec + 1);
      const apply = APPLY[tk.v];
      const l = left;
      left = (env) => apply(l(env), right(env));
    }
    return left;
  }

  function parseUnary(): Node {
    const tk = peek();
    if (tk && tk.t === "op" && (tk.v === "-" || tk.v === "+")) {
      next();
      const operand = parseUnary();
      return tk.v === "-" ? (env) => -operand(env) : operand;
    }
    return parsePower();
  }

  // Permite `-x^2` = -(x^2) pero `2^-1` también.
  function parsePower(): Node {
    const base = parseAtom();
    const tk = peek();
    if (tk && tk.t === "op" && tk.v === "^") {
      next();
      const exp = parseUnary();
      return (env) => Math.pow(base(env), exp(env));
    }
    return base;
  }

  function parseAtom(): Node {
    const tk = next();
    if (!tk) throw new ExprError("Expresión incompleta", src);
    if (tk.t === "num") {
      const v = tk.v;
      return () => v;
    }
    if (tk.t === "(") {
      const inner = parseExpr(0);
      const close = next();
      if (!close || close.t !== ")") throw new ExprError("Falta cerrar un paréntesis", src);
      return inner;
    }
    if (tk.t === "name") {
      const name = tk.v;
      if (peek()?.t === "(") {
        next();
        const args: Node[] = [];
        if (peek()?.t !== ")") {
          for (;;) {
            args.push(parseExpr(0));
            const sep = peek();
            if (sep && sep.t === ",") {
              next();
              continue;
            }
            break;
          }
        }
        const close = next();
        if (!close || close.t !== ")") throw new ExprError(`Falta cerrar "${name}("`, src);
        const def = FUNCTIONS[name];
        if (!def) throw new ExprError(`Función desconocida: "${name}"`, src);
        const [lo, hi] = Array.isArray(def.arity) ? def.arity : [def.arity, def.arity];
        if (args.length < lo || args.length > hi) {
          throw new ExprError(`"${name}" espera ${lo === hi ? lo : `${lo}-${hi}`} argumento(s)`, src);
        }
        return (env) => def.fn(...args.map((a) => a(env)));
      }
      if (name in CONSTANTS) {
        const v = CONSTANTS[name];
        return () => v;
      }
      return (env) => {
        const v = env[name];
        return v === undefined ? NaN : v;
      };
    }
    throw new ExprError(`Token inesperado`, src);
  }

  const node = parseExpr(0);
  if (pos < tokens.length) throw new ExprError("Sobra texto al final de la expresión", src);
  return node;
}

const cache = new Map<string, Node>();

/** Compila (con caché) una expresión a una función `(env) => number`. */
export function compile(src: string): (env: Record<string, number>) => number {
  const hit = cache.get(src);
  if (hit) return hit;
  const node = parse(src);
  if (cache.size > 500) cache.clear();
  cache.set(src, node);
  return node;
}

/** Evalúa una expresión suelta. Devuelve NaN si la variable no existe. */
export function evaluate(src: string, env: Record<string, number> = {}): number {
  return compile(src)(env);
}

/** Resuelve un `Num` (número literal o expresión). */
export function num(value: number | string | undefined, env: Record<string, number>, fallback = 0): number {
  if (value === undefined) return fallback;
  if (typeof value === "number") return value;
  const v = compile(value)(env);
  return Number.isFinite(v) ? v : fallback;
}

/** Devuelve el error de sintaxis de una expresión, o null si compila. */
export function checkExpr(src: string): string | null {
  try {
    compile(src);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

/**
 * Interpola `${expr}` dentro de un texto. Los números se formatean con la
 * precisión mínima que los distinga (2 decimales, sin ceros de relleno).
 */
export function interpolate(text: string, env: Record<string, number>): string {
  if (!text.includes("${")) return text;
  return text.replace(/\$\{([^}]*)\}/g, (_, raw: string) => {
    // Solo un `|dígitos` al FINAL cuenta como precisión: así el operador `||`
    // sigue siendo utilizable dentro de la expresión.
    const suffix = /^([\s\S]*?)\|\s*(\d+)\s*$/.exec(raw);
    const exprSrc = suffix ? suffix[1] : raw;
    const digits = suffix ? Number(suffix[2]) : undefined;
    try {
      const v = compile(exprSrc.trim())(env);
      if (!Number.isFinite(v)) return "—";
      if (digits !== undefined) return v.toFixed(Math.min(20, digits));
      return formatNumber(v);
    } catch {
      return "?";
    }
  });
}

/** Formato corto y estable para etiquetas de ejes y valores. */
export function formatNumber(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-3 && v !== 0)) return v.toExponential(1);
  const r = Math.round(v * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r);
}
