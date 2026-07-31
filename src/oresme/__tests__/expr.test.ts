import { describe, expect, it } from "vitest";
import { checkExpr, evaluate, formatNumber, interpolate } from "../expr";

describe("expresiones", () => {
  it("respeta la precedencia y la asociatividad", () => {
    expect(evaluate("2 + 3 * 4")).toBe(14);
    expect(evaluate("(2 + 3) * 4")).toBe(20);
    expect(evaluate("2 ^ 3 ^ 2")).toBe(512);
    expect(evaluate("-2 ^ 2")).toBe(-4);
    expect(evaluate("10 / 4")).toBe(2.5);
  });

  it("lee variables del entorno", () => {
    expect(evaluate("m*x + b", { m: 2, x: 3, b: 1 })).toBe(7);
    expect(Number.isNaN(evaluate("desconocida"))).toBe(true);
  });

  it("soporta funciones y constantes", () => {
    expect(evaluate("sqrt(16)")).toBe(4);
    expect(evaluate("log(8, 2)")).toBeCloseTo(3);
    expect(evaluate("log(100)")).toBeCloseTo(2);
    expect(evaluate("max(1, 5, 3)")).toBe(5);
    expect(evaluate("clamp(9, 0, 4)")).toBe(4);
    expect(evaluate("sin(pi/2)")).toBeCloseTo(1);
    expect(evaluate("if(1 > 2, 10, 20)")).toBe(20);
  });

  it("no ejecuta código: solo entiende matemática", () => {
    expect(checkExpr("alert(1)")).toMatch(/desconocida/i);
    expect(checkExpr("globalThis")).toBeNull(); // se trata como variable vacía
    expect(Number.isNaN(evaluate("globalThis"))).toBe(true);
    expect(checkExpr("2 +")).not.toBeNull();
    expect(checkExpr("(1 + 2")).not.toBeNull();
    expect(checkExpr("1 @ 2")).not.toBeNull();
  });

  it("interpola valores dentro de textos", () => {
    expect(interpolate("m = ${m}", { m: 2.5 })).toBe("m = 2.5");
    expect(interpolate("m = ${m|3}", { m: 2 })).toBe("m = 2.000");
    expect(interpolate("sin llaves", {})).toBe("sin llaves");
    expect(interpolate("${1/0}", {})).toBe("—");
  });

  it("formatea números para etiquetas", () => {
    expect(formatNumber(3.14159)).toBe("3.14");
    expect(formatNumber(-0)).toBe("0");
    expect(formatNumber(2e7)).toBe("2.0e+7");
  });
});
