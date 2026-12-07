import { describe, expect, it } from "vitest";
import { disponibilidadSerieVenta, disponibilidadVenta } from "@/lib/venta-rapida";
import { crearEntrada } from "@/lib/fracciones";
import type { Decimo } from "@/lib/store";

const serie: Decimo[] = crearEntrada("12345",1,1,Array.from({length:10},(_,i)=>String(i+1))).map((d,i)=>({...d,id:String(i),estado:"venta"}));
describe("Venta rápida en Administración",()=>{
  it("una serie completa tiene exactamente diez fracciones disponibles",()=>expect(disponibilidadVenta(serie)).toEqual({decimos:10,series:1}));
  it("restar un décimo deja nueve y ya no permite vender una serie completa",()=>expect(disponibilidadVenta(serie.map(d=>({...d,cantidad:d.fraccion==="1"?0:1})))).toEqual({decimos:9,series:0}));
  it("no vende stock de locales",()=>expect(disponibilidadVenta(serie.map(d=>({...d,ubicacion:"cliente"})))).toEqual({decimos:0,series:0}));
  it("no vende décimos en recepción",()=>expect(disponibilidadVenta(serie.map(d=>({...d,estado:"recepcion"})))).toEqual({decimos:0,series:0}));
  it("diez unidades de la misma fracción no forman una serie",()=>expect(disponibilidadVenta(serie.map(d=>({...d,fraccion:"1"})))).toEqual({decimos:10,series:0}));
  it("vender la fracción 1 deja nueve décimos identificados en esa serie",()=>{
    const parcial=serie.map(d=>({...d,cantidad:d.fraccion==="1"?0:1}));
    const detalle=disponibilidadSerieVenta(parcial,"1");
    expect(detalle.decimos).toBe(9);
    expect(detalle.completa).toBe(false);
    expect(detalle.fracciones["1"]).toBe(0);
    expect(detalle.fracciones["10"]).toBe(1);
  });
  it("la serie elegida no mezcla otra serie, recepción ni stock de locales",()=>{
    const mezclado=[...serie,...serie.map((d,i)=>({...d,id:`otra-${i}`,serie:"2"})),...serie.map((d,i)=>({...d,id:`local-${i}`,ubicacion:"cliente"})),...serie.map((d,i)=>({...d,id:`recepcion-${i}`,estado:"recepcion" as const}))];
    expect(disponibilidadSerieVenta(mezclado,"1").decimos).toBe(10);
    expect(disponibilidadSerieVenta(mezclado,"2").decimos).toBe(10);
  });
});