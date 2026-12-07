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