import type { Decimo } from "@/lib/store";
import { FRACCIONES } from "@/lib/fracciones";
import { agruparSeries } from "@/lib/seleccion-stock";

export function disponibilidadVenta(items: Decimo[]) {
  const disponibles = items.filter(d => d.ubicacion === "central" && d.estado === "venta" && d.cantidad > 0);
  return {
    decimos: disponibles.reduce((s, d) => s + d.cantidad, 0),
    series: agruparSeries(disponibles).filter(g => FRACCIONES.every(f => g.items.some(d => d.fraccion === f))).length,
  };
}

export function disponibilidadSerieVenta(items: Decimo[], serie: string) {
  const disponibles = items.filter(d => d.serie === serie && d.ubicacion === "central" && d.estado === "venta" && d.cantidad > 0);
  const fracciones = Object.fromEntries(FRACCIONES.map(f => [f, disponibles.filter(d => d.fraccion === f).reduce((s, d) => s + d.cantidad, 0)]));
  return {
    decimos: disponibles.reduce((s, d) => s + d.cantidad, 0),
    fracciones,
    completa: FRACCIONES.every(f => (fracciones[f] ?? 0) > 0),
  };
}