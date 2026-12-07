import { describe, expect, it } from "vitest";
import { altaSeries, decimosNumero, decimosSerie, leerNumero, reponer, vender, vendidoHoy, PRECIO_DECIMO } from "../../expo/lib/stock";

describe("stock de la app de Android", () => {
  it("lee 5 dígitos desde la posición 12 del código de barras", () => {
    expect(leerNumero("5102607204>0964580011")).toBe("96458");
    expect(leerNumero("96458")).toBe("96458");
    expect(leerNumero("1234")).toBeNull();
  });
  it("cada serie dada de alta tiene 10 fracciones", () => {
    const s = altaSeries({}, "96458", 1, 3);
    expect(decimosNumero(s, "96458")).toBe(30);
  });
  it("vender un décimo deja 9 en la serie y la serie completa exige 10", () => {
    const s = altaSeries({}, "96458", 1, 2);
    const uno = vender(s, "96458", "1", false);
    expect(decimosSerie(uno.stock, "96458", "1")).toBe(9);
    expect(() => vender(uno.stock, "96458", "1", true)).toThrow();
    expect(decimosSerie(vender(uno.stock, "96458", "2", true).stock, "96458", "2")).toBe(0);
    expect(decimosSerie(reponer(uno.stock, "96458", "1", uno.fracciones), "96458", "1")).toBe(10);
  });
  it("el décimo vale 20 € en el importe del día", () => {
    expect(PRECIO_DECIMO).toBe(20);
    const hoy = new Date("2026-12-07T12:00:00");
    expect(vendidoHoy([{ id: "a", numero: "96458", serie: "1", fracciones: [1, 2, 3], fecha: hoy.toISOString() }, { id: "b", numero: "96458", serie: "1", fracciones: [4], fecha: "2026-12-01T12:00:00" }], hoy)).toBe(60);
  });
});
