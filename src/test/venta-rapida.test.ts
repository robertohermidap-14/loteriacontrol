import { describe, expect, it } from "vitest";
import { disponibilidadVenta } from "@/lib/venta-rapida";
import { crearEntrada } from "@/lib/fracciones";
import type { Decimo } from "@/lib/store";

const serie: Decimo[] = crearEntrada("12345",1,1,Array.from({length:10},(_,i)=>String(i+1))).map((d,i)=>({...d,id:String(i),estado:"venta"}));
describe("Venta rápida en Administración",()=>{
  it("una serie completa tiene exactamente diez fracciones disponibles",()=>expect(disponibilidadVenta(serie)).toEqual({decimos:10,series:1}));
  it("restar un décimo deja nueve y ya no permite vender una serie completa",()=>expect(disponibilidadVenta(serie.map(d=>({...d,cantidad:d.fraccion==="1"?0:1})))).toEqual({decimos:9,series:0}));
  it("no vende stock de locales",()=>expect(disponibilidadVenta(serie.map(d=>({...d,ubicacion:"cliente"})))).toEqual({decimos:0,series:0}));
  it("no vende décimos en recepción",()=>expect(disponibilidadVenta(serie.map(d=>({...d,estado:"recepcion"})))).toEqual({decimos:0,series:0}));
  it("diez unidades de la misma fracción no forman una serie",()=>expect(disponibilidadVenta(serie.map(d=>({...d,fraccion:"1"})))).toEqual({decimos:10,series:0}));
});