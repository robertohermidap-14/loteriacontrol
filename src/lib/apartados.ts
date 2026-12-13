/** Lotería apartada: sigue en Administración (ubicacion central) pero marcada para un local. */
export type ConApartado = { numero: string; serie: string; cantidad: number; ubicacion: string; apartadoPara?: string };
export type ResumenApartado = { localId: string; decimos: number; series: string[] };
const porSerie = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export function resumenApartados(items: ConApartado[]): ResumenApartado[] {
  const m = new Map<string, { decimos: number; series: Set<string> }>();
  for (const d of items) {
    if (d.ubicacion !== "central" || !d.apartadoPara || d.cantidad <= 0) continue;
    const r = m.get(d.apartadoPara) ?? { decimos: 0, series: new Set<string>() };
    r.decimos += d.cantidad;
    r.series.add(d.serie);
    m.set(d.apartadoPara, r);
  }
  return [...m].map(([localId, r]) => ({ localId, decimos: r.decimos, series: [...r.series].sort(porSerie) }));
}
export const decimosLibres = (items: ConApartado[]) => items.filter(d => d.ubicacion === "central" && !d.apartadoPara).reduce((s, d) => s + Math.max(0, d.cantidad), 0);

/** Por número: lo que el local tiene físicamente y lo que tiene apartado en Administración. */
export function loteriaDeLocal(items: ConApartado[], localId: string) {
  const m = new Map<string, { enLocal: number; apartado: number }>();
  for (const d of items) {
    if (d.cantidad <= 0) continue;
    const enLocal = d.ubicacion === localId, apartado = d.ubicacion === "central" && d.apartadoPara === localId;
    if (!enLocal && !apartado) continue;
    const r = m.get(d.numero) ?? { enLocal: 0, apartado: 0 };
    if (enLocal) r.enLocal += d.cantidad; else r.apartado += d.cantidad;
    m.set(d.numero, r);
  }
  return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([numero, r]) => ({ numero, ...r }));
}
