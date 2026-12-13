import { describe, expect, it } from "vitest";
import { decimosLibres, loteriaDeLocal, resumenApartados } from "@/lib/apartados";

const d = (numero: string, serie: string, cantidad: number, ubicacion: string, apartadoPara?: string) => ({ numero, serie, cantidad, ubicacion, ...(apartadoPara ? { apartadoPara } : {}) });
const stock = [
  d("77483", "131", 10, "central", "L1"), d("77483", "133", 10, "central", "L1"),
  d("77483", "140", 10, "central"), d("77483", "2", 4, "central", "L2"),
  d("77483", "9", 10, "L1"), d("77483", "134", 0, "central", "L1"),
];

describe("lotería apartada para un local", () => {
  it("lo apartado sigue en Administración y se separa de lo libre", () => {
    expect(decimosLibres(stock)).toBe(10);
    expect(resumenApartados(stock)).toEqual([
      { localId: "L1", decimos: 20, series: ["131", "133"] },
      { localId: "L2", decimos: 4, series: ["2"] },
    ]);
  });
  it("lo vendido en Administración deja de contar como apartado", () => {
    const vendido = stock.map(x => x.serie === "131" ? { ...x, cantidad: 3 } : x);
    expect(resumenApartados(vendido)[0]).toEqual({ localId: "L1", decimos: 13, series: ["131", "133"] });
  });
  it("la ficha del local distingue lo que tiene físicamente de lo apartado", () => {
    expect(loteriaDeLocal(stock, "L1")).toEqual([{ numero: "77483", enLocal: 10, apartado: 20 }]);
    expect(loteriaDeLocal(stock, "L2")).toEqual([{ numero: "77483", enLocal: 0, apartado: 4 }]);
  });
});
