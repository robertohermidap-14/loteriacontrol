import type { Tables, Json } from "@/integrations/supabase/types";
import type { PagoCaja, MetodoPago } from "@/lib/contabilidad";
import { useSyncExternalStore, useMemo } from "react";
import { deLoteria, useLoteria, loteriaActual, type Loteria } from "@/lib/loteria";
import { supabase } from "@/integrations/supabase/client";

export const CENTRAL = "central";
export const PRECIO_DECIMO = 20;

export type Decimo = { id: string; numero: string; serie: string; fraccion: string; cantidad: number; ubicacion: string; estado: "recepcion" | "venta"; loteria?: Loteria; apartadoPara?: string };
export type Local = { id: string; nombre: string; direccion: string; telefono: string; persona?: string; dni?: string; email?: string; codigoCliente?: number };
export type Linea = { numero: string; serie: string; fraccion: string; cantidad: number; devueltos: number; pagados: number };
export type Albaran = { id: string; localId: string; fecha: string; lineas: Linea[]; estado: "pendiente" | "parcial" | "pagado"; total: number; fechaPago?: string | undefined; tipo: "entrega" | "deposito"; receptorNombre: string; receptorDni: string; firma: string; cobradoPor: string; firmaCobro: string; entregadoPor?: string; loteria?: Loteria };
export type Cobro = { cobradoPor: string; firmaCobro: string; importe: number; metodo: MetodoPago; solicitud: string };
export type Deposito = { tipo: "entrega" | "deposito"; receptorNombre: string; receptorDni: string; firma: string };
type State = { decimos: Decimo[]; locales: Local[]; albaranes: Albaran[]; pagos: PagoCaja[]; cierres: Tables<"cierres_loteria">[]; cargado: boolean };

const empty: State = { decimos: [], locales: [], albaranes: [], pagos: [], cierres: [], cargado: false };
let state: State = empty;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function leerStockCompleto() {
  const rows: Tables<"decimos">[]=[];
  for(let offset=0;;offset+=1000){
    const {data,error}=await supabase.from("decimos").select("*").gt("cantidad",0).order("id").range(offset,offset+999);
    if(error)return {data:null,error};
    rows.push(...(data ?? []));
    if((data?.length ?? 0)<1000)return {data:rows,error:null};
  }
}
export async function recargar() {
  const [d, l, a, p, c] = await Promise.all([
    leerStockCompleto(),
    supabase.from("locales").select("*").order("nombre"),
    supabase.from("albaranes").select("*").order("fecha", { ascending: false }),
    supabase.from("pagos").select("*").order("fecha", {ascending:false}),
    supabase.from("cierres_loteria").select("*").order("dia", {ascending:false}),
  ]);
  for (const result of [d,l,a,p,c]) if(result.error) throw new Error(result.error.message);
  state = {
    pagos: (p.data ?? []).map(x=>({...x,importe:Number(x.importe)})),
    cierres: c.data ?? [],
    cargado: true,
    decimos: (d.data ?? []).map((x) => ({ id: x.id, numero: x.numero, serie: x.serie, fraccion: x.fraccion, cantidad: x.cantidad, ubicacion: x.ubicacion, estado: (x.estado as Decimo["estado"]) ?? "venta", loteria:x.loteria as Loteria, ...(x.apartado_para ? { apartadoPara: x.apartado_para } : {}) })),
    locales: (l.data ?? []).map((x) => ({ id: x.id, nombre: x.nombre, direccion: x.direccion, telefono: x.telefono, persona:x.persona,dni:x.dni,email:x.email,codigoCliente: x.codigo_cliente })),
    albaranes: (a.data ?? []).map((x) => ({ id: x.id, localId: x.local_id, fecha: x.fecha, lineas: x.lineas as unknown as Linea[], estado: x.estado as Albaran["estado"], total: Number(x.total), fechaPago: x.fecha_pago ?? undefined, tipo: (x.tipo as Albaran["tipo"]) ?? "entrega", receptorNombre: x.receptor_nombre, receptorDni: x.receptor_dni, firma: x.firma, cobradoPor: x.cobrado_por, firmaCobro: x.firma_cobro, entregadoPor:x.entregado_por, loteria:x.loteria as Loteria })),
  };
  emit();
}

let channel: ReturnType<typeof supabase.channel> | null = null;
export function conectar() {
  if (channel) return;
  recargar();
  let t: ReturnType<typeof setTimeout> | undefined;
  const debounce = () => { clearTimeout(t); t = setTimeout(recargar, 200); };
  channel = supabase.channel("loteria")
    .on("postgres_changes", { event: "*", schema: "public", table: "decimos" }, debounce)
    .on("postgres_changes", { event: "*", schema: "public", table: "locales" }, debounce)
    .on("postgres_changes", { event: "*", schema: "public", table: "albaranes" }, debounce)
    .on("postgres_changes", { event: "*", schema: "public", table: "pagos" }, debounce)
    .on("postgres_changes", { event: "*", schema: "public", table: "cierres_loteria" }, debounce)
    .subscribe();
}
export function desconectar() {
  if (channel) supabase.removeChannel(channel);
  channel = null;
  state = empty;
  emit();
}

export function useStore(): State {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => empty);
  const loteria=useLoteria() ?? "navidad";
  return useMemo(()=>({...s,decimos:deLoteria(s.decimos,loteria),albaranes:deLoteria(s.albaranes,loteria),pagos:deLoteria(s.pagos,loteria),cierres:deLoteria(s.cierres,loteria)}),[s,loteria]);
}
export const getState = () => ({...state,decimos:deLoteria(state.decimos,loteriaActual()),albaranes:deLoteria(state.albaranes,loteriaActual()),pagos:deLoteria(state.pagos,loteriaActual()),cierres:deLoteria(state.cierres,loteriaActual())});
export const uid = () => Math.random().toString(36).slice(2, 10).toUpperCase();

async function addStock(d: Omit<Decimo, "id">) {
  d={...d,loteria:d.loteria ?? loteriaActual()};
  const { data } = await supabase.from("decimos").select("id,cantidad").match({ numero: d.numero, serie: d.serie, fraccion: d.fraccion, ubicacion: d.ubicacion, estado: d.estado,loteria:d.loteria }).maybeSingle();
  if (data) await supabase.from("decimos").update({ cantidad: data.cantidad + d.cantidad }).eq("id", data.id);
  else { const { apartadoPara: _a, ...fila } = d; void _a; await supabase.from("decimos").insert({ ...fila, id: uid() }); }
}
async function subStock(id: string, n: number) {
  const { data } = await supabase.from("decimos").select("cantidad").eq("id", id).maybeSingle();
  if (!data) return;
  const c = data.cantidad - n;
  if (c > 0) await supabase.from("decimos").update({ cantidad: c }).eq("id", id);
  else await supabase.from("decimos").delete().eq("id", id);
}
const done = async <T,>(p: PromiseLike<T>) => { const r = await p; await recargar(); return r; };

export const actions = {
  guardarRangos: (numero: string, rangos: import("@/lib/seleccion-stock").RangoStock[]) => done((async()=>{
    const {error}=await supabase.rpc("guardar_rangos_stock",{p_numero:numero,p_loteria:loteriaActual(),p_rangos:rangos as unknown as Json});
    if(error)throw new Error(error.message);
  })()),
  venderNumero: (numero: string, solicitud: string) => done((async () => {
    const {data,error}=await supabase.rpc("vender_decimo",{p_numero:numero,p_loteria:loteriaActual(),p_solicitud:solicitud});
    if(error) throw new Error(error.message);
    return data as {numero:string;serie:string;fraccion:string};
  })()),
  venderRapido: (numero: string, cantidad: 1 | 10, solicitud: string) => done((async () => {
    const {data,error} = await supabase.rpc("vender_stock_rapido", {p_numero:numero,p_loteria:loteriaActual(),p_cantidad:cantidad,p_solicitud:solicitud});
    if(error) throw new Error(error.message);
    return data as {detalle?:{serie:string;fraccion:string}[]};
  })()),
  sumarRapido: (numero: string, solicitud: string) => done((async () => {
    const {data,error} = await supabase.rpc("sumar_stock_rapido", {p_numero:numero,p_loteria:loteriaActual(),p_solicitud:solicitud});
    if(error) throw new Error(error.message);
    return data as {serie:string;fraccion:string};
  })()),
  venderSeleccion: (numero: string, serie: string, fraccion: string, solicitud: string) => done((async () => {
    const {data,error} = await supabase.rpc("vender_stock_seleccion", {p_numero:numero,p_loteria:loteriaActual(),p_serie:serie,p_fraccion:fraccion,p_solicitud:solicitud});
    if(error) throw new Error(error.message);
    return data as {numero:string;serie:string;fraccion:string|null;cantidad:number;restantes:number};
  })()),
  sumarCentral: (numero: string, serie: string, fraccion: string, solicitud: string) => done((async () => {
    const {data,error} = await supabase.rpc("sumar_stock_central", {p_numero:numero,p_loteria:loteriaActual(),p_serie:serie,p_fraccion:fraccion,p_solicitud:solicitud});
    if(error) throw new Error(error.message);
    return data as {numero:string;serie:string;fraccion:string|null;cantidad:number;restantes:number};
  })()),
  /** Marca décimos de Administración como apartados para un local (o los libera con null); no los mueve. */
  apartar: (ids: string[], localId: string | null) => done((async () => {
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await supabase.from("decimos").update({ apartado_para: localId }).in("id", ids.slice(i, i + 100)).eq("ubicacion", CENTRAL);
      if (error) throw new Error(error.message);
    }
  })()),
  eliminarNumero: (numero: string) => done((async () => {
    const {error} = await supabase.rpc("gestionar_stock_admin", {p_numero:numero,p_loteria:loteriaActual(),p_items:[],p_eliminar:true});
    if(error) throw new Error(error.message);
  })()),
  altaDecimo: (d: Omit<Decimo, "id">) => actions.altaBloque([d]),
  altaBloque: (items: Omit<Decimo, "id">[]) => done((async () => {
    const numero=items[0]?.numero;
    if(!numero || items.some(d=>d.numero!==numero)) throw new Error("Selecciona un único número");
    const {error}=await supabase.rpc("gestionar_stock_admin",{p_numero:numero,p_loteria:loteriaActual(),p_items:items as unknown as Json,p_eliminar:false});
    if(error) throw new Error(error.message);
  })()),
  ponerEnVenta: (id: string, cantidad?: number) => done((async () => {
    const d = state.decimos.find((x) => x.id === id);
    if (!d || d.estado === "venta") return;
    const n = Math.min(d.cantidad, cantidad ?? d.cantidad);
    if (!Number.isInteger(n) || n<=0) throw new Error("Cantidad no válida");
    await subStock(id,n);
    const { id: _x, ...rest } = d; void _x;
    await addStock({ ...rest, cantidad:n, estado: "venta" });
  })()),
  sumar: (id: string, n: number) => done((async () => {
    const { data } = await supabase.from("decimos").select("cantidad").eq("id", id).maybeSingle();
    if (data) await supabase.from("decimos").update({ cantidad: data.cantidad + n }).eq("id", id);
  })()),
  restar: (id: string, n: number) => done(subStock(id, n)),
  eliminarDecimo: (id: string) => done(supabase.from("decimos").delete().eq("id", id).then(() => {})),
  guardarLocal: (l: Local) => done(supabase.from("locales").upsert({id:l.id,nombre:l.nombre,direccion:l.direccion,telefono:l.telefono,persona:l.persona ?? "",dni:l.dni ?? "",email:l.email ?? ""}).then(({error}) => {if(error)throw new Error(error.message);})),
  eliminarLocal: (id: string) => done(supabase.from("locales").delete().eq("id", id).then(() => {})),
  crearAlbaran: async (localId: string, items: { decimoId: string; cantidad: number }[], dep: Deposito = { tipo: "entrega", receptorNombre: "", receptorDni: "", firma: "" }, solicitud: string = crypto.randomUUID()): Promise<string> => {
    const {data: creado,error} = await supabase.rpc("entregar_stock",{p_local:localId,p_loteria:loteriaActual(),p_items:items.filter(it=>it.cantidad>0) as unknown as Json,p_deposito:dep as unknown as Json,p_solicitud:solicitud});
    if(error || !creado) throw new Error(error?.message ?? "No se pudo crear el albarán");
    await recargar();
    return creado;
  },
  liquidar: (id: string, lineas: Linea[], cobro: Cobro) => done((async () => {
    const {error} = await supabase.rpc("registrar_cobro",{p_id:id,p_lineas:lineas as unknown as Json,p_importe:cobro.importe,p_metodo:cobro.metodo,p_firma:cobro.firmaCobro,p_solicitud:cobro.solicitud});
    if(error) throw new Error(error.message);
  })()),
};

export function nombreUbicacion(ub: string, locales: Local[]) {
  return ub === CENTRAL ? "Administración Central" : locales.find((l) => l.id === ub)?.nombre ?? "Local desconocido";
}
export const euros = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
