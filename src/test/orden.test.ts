import { describe, expect, it } from "vitest";
import { ordenarPorTerminacion } from "@/lib/orden";

describe("orden por terminación", () => {
  it("ordena por decena y después por centena: 09, 19, 29…", () => {
    expect(ordenarPorTerminacion(["12329", "00119", "45609", "00209", "99999", "00019"])).toEqual([
      "00209", "45609", "00019", "00119", "12329", "99999",
    ]);
  });
});
