import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { altaSeries, eliminarNumero, reponer, vender, type Stock, type Venta } from "./stock";

// Todo se guarda en este teléfono: la app no comparte datos con la web.
const CLAVE = "loteria-equipo/v1";

type Estado = { stock: Stock; ventas: Venta[]; cargado: boolean };

let estado: Estado = { stock: {}, ventas: [], cargado: false };
const oyentes = new Set<() => void>();

function poner(siguiente: Pick<Estado, "stock" | "ventas">) {
  estado = { ...siguiente, cargado: true };
  AsyncStorage.setItem(CLAVE, JSON.stringify(siguiente)).catch(() => {});
  oyentes.forEach((o) => o());
}

AsyncStorage.getItem(CLAVE)
  .then((texto) => {
    const guardado = texto ? (JSON.parse(texto) as Partial<Estado>) : {};
    estado = { stock: guardado.stock ?? {}, ventas: guardado.ventas ?? [], cargado: true };
  })
  .catch(() => {
    estado = { ...estado, cargado: true };
  })
  .finally(() => oyentes.forEach((o) => o()));

const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => {
    oyentes.delete(o);
  };
};
const leer = () => estado;

export function useAlmacen(): Estado {
  return useSyncExternalStore(suscribir, leer, leer);
}

export function darDeAlta(numero: string, desde: number, hasta: number) {
  poner({ stock: altaSeries(estado.stock, numero, desde, hasta), ventas: estado.ventas });
}

/** Vende y devuelve la venta, para poder deshacerla. */
export function registrarVenta(numero: string, serie: string, serieCompleta: boolean): Venta {
  const r = vender(estado.stock, numero, serie, serieCompleta);
  const venta: Venta = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, numero, serie, fracciones: r.fracciones, fecha: new Date().toISOString() };
  poner({ stock: r.stock, ventas: [...estado.ventas, venta].slice(-500) });
  return venta;
}

export function deshacerVenta(venta: Venta) {
  if (!estado.ventas.some((v) => v.id === venta.id)) return;
  poner({ stock: reponer(estado.stock, venta.numero, venta.serie, venta.fracciones), ventas: estado.ventas.filter((v) => v.id !== venta.id) });
}

/** Quita un número y devuelve cómo restaurarlo. */
export function quitarNumero(numero: string): () => void {
  const series = estado.stock[numero];
  poner({ stock: eliminarNumero(estado.stock, numero), ventas: estado.ventas });
  return () => {
    if (series) poner({ stock: { ...estado.stock, [numero]: series }, ventas: estado.ventas });
  };
}
