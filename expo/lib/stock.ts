// Reglas del stock de la app de Android. Sin dependencias: se prueba desde src/test.

export const PRECIO_DECIMO = 20;
export const FRACCIONES_SERIE = 10;

/** número → serie → fracciones disponibles (1 a 10). */
export type Stock = Record<string, Record<string, number[]>>;

export type Venta = { id: string; numero: string; serie: string; fracciones: number[]; fecha: string };

/** Número del décimo: 5 dígitos a partir de la posición 12 del código (contando desde 1). */
export function extraerNumero(codigo: string): string | null {
  const digitos = codigo.replace(/\D/g, "");
  if (digitos.length < 16) return null;
  return digitos.substring(11, 16);
}

/** Acepta un número de 5 cifras escrito a mano o un código de barras completo. */
export function leerNumero(texto: string): string | null {
  const digitos = texto.replace(/\D/g, "");
  if (digitos.length === 5) return digitos;
  return extraerNumero(texto);
}

export function decimosSerie(stock: Stock, numero: string, serie: string): number {
  return stock[numero]?.[serie]?.length ?? 0;
}

export function decimosNumero(stock: Stock, numero: string): number {
  return Object.values(stock[numero] ?? {}).reduce((s, f) => s + f.length, 0);
}

export function totalDecimos(stock: Stock): number {
  return Object.keys(stock).reduce((s, n) => s + decimosNumero(stock, n), 0);
}

/** Series con décimos, de menor a mayor. */
export function seriesDe(stock: Stock, numero: string): string[] {
  return Object.keys(stock[numero] ?? {})
    .filter((s) => decimosSerie(stock, numero, s) > 0)
    .sort((a, b) => Number(a) - Number(b));
}

/** Números con décimos, ordenados. */
export function numerosDe(stock: Stock): string[] {
  return Object.keys(stock)
    .filter((n) => decimosNumero(stock, n) > 0)
    .sort();
}

/** Da de alta series completas (10 fracciones cada una). */
export function altaSeries(stock: Stock, numero: string, desde: number, hasta: number): Stock {
  if (!/^\d{5}$/.test(numero)) throw new Error("El número debe tener 5 cifras.");
  if (!Number.isInteger(desde) || !Number.isInteger(hasta) || desde < 1 || hasta < desde) throw new Error("Revisa las series.");
  if (hasta - desde >= 500) throw new Error("Máximo 500 series de una vez.");
  const series = { ...(stock[numero] ?? {}) };
  for (let s = desde; s <= hasta; s++) series[String(s)] = Array.from({ length: FRACCIONES_SERIE }, (_, i) => i + 1);
  return { ...stock, [numero]: series };
}

/** Vende un décimo (la fracción más baja) o la serie completa; devuelve el stock nuevo y las fracciones vendidas. */
export function vender(stock: Stock, numero: string, serie: string, serieCompleta: boolean): { stock: Stock; fracciones: number[] } {
  const disponibles = [...(stock[numero]?.[serie] ?? [])].sort((a, b) => a - b);
  if (!disponibles.length) throw new Error("No quedan décimos de esta serie.");
  if (serieCompleta && disponibles.length < FRACCIONES_SERIE) throw new Error("La serie ya no está completa.");
  const fracciones = serieCompleta ? disponibles : disponibles.slice(0, 1);
  const quedan = disponibles.filter((f) => !fracciones.includes(f));
  return { stock: { ...stock, [numero]: { ...(stock[numero] ?? {}), [serie]: quedan } }, fracciones };
}

/** Devuelve al stock las fracciones de una venta deshecha. */
export function reponer(stock: Stock, numero: string, serie: string, fracciones: number[]): Stock {
  const actuales = stock[numero]?.[serie] ?? [];
  const juntas = [...new Set([...actuales, ...fracciones])].sort((a, b) => a - b);
  return { ...stock, [numero]: { ...(stock[numero] ?? {}), [serie]: juntas } };
}

export function eliminarNumero(stock: Stock, numero: string): Stock {
  const copia = { ...stock };
  delete copia[numero];
  return copia;
}

/** Importe vendido en el día local de `ahora`. */
export function vendidoHoy(ventas: Venta[], ahora: Date): number {
  const dia = ahora.toDateString();
  return ventas.filter((v) => new Date(v.fecha).toDateString() === dia).reduce((s, v) => s + v.fracciones.length * PRECIO_DECIMO, 0);
}
