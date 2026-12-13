import { useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeleccionSeries } from "@/components/SeleccionSeries";
import { EntregaStock } from "@/components/EntregaStock";
import { VentaRapida } from "@/components/VentaRapida";
import { useSesion } from "@/lib/sesion";
import { actions, CENTRAL, nombreUbicacion, type Decimo, type Local } from "@/lib/store";
import { aplicarRangos, type RangoStock } from "@/lib/seleccion-stock";
import { decimosLibres, resumenApartados } from "@/lib/apartados";

type Modo = "activar" | "asignar" | "vender";

export function StockNumero({ numero, items, locales }: { numero: string; items: Decimo[]; locales: Local[] }) {
  const sesion = useSesion();
  const [ubicacion, setUbicacion] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>("activar");
  const [rangos, setRangos] = useState<RangoStock[]>([]);
  const [busy, setBusy] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [cant, setCant] = useState<Record<string, number>>({});
  const [busca, setBusca] = useState("");
  const [localId, setLocalId] = useState("");
  const ubicaciones = [CENTRAL, ...new Set(items.filter(d => d.ubicacion !== CENTRAL && d.cantidad > 0).map(d => d.ubicacion))];
  const centrales = items.filter(d => d.ubicacion === CENTRAL && d.cantidad > 0);
  const seleccion = aplicarRangos(centrales, rangos);
  const local = locales.find(l => l.id === localId);
  const [rapido, setRapido] = useState<"restar" | "sumar" | null>(null);
  const ocupado = useRef(false);
  const pendientes = useRef<{ restar?: string; sumar?: string }>({});
  const enVenta = centrales.some(d => d.estado === "venta");
  const apartados = resumenApartados(centrales);
  const elegidos = centrales.filter(d => (cant[d.id] ?? 0) > 0);
  async function apartar(ids: string[], destino: string | null, mensaje: string) {
    if (busy || !ids.length) return;
    setBusy(true);
    try {
      await actions.apartar(ids, destino);
      setCant({});
      setLocalId("");
      toast.success(mensaje);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  }

  async function ajustar(tipo: "restar" | "sumar") {
    if (ocupado.current) return;
    ocupado.current = true;
    setRapido(tipo);
    const solicitud = pendientes.current[tipo] ?? crypto.randomUUID();
    pendientes.current[tipo] = solicitud;
    try {
      if (tipo === "restar") {
        const r = await actions.venderRapido(numero, 1, solicitud);
        const d = r.detalle?.[0];
        toast.success(d ? `${numero}: −1 décimo · serie ${d.serie}, fracción ${d.fraccion}` : `${numero}: −1 décimo`);
      } else {
        const r = await actions.sumarRapido(numero, solicitud);
        toast.success(`${numero}: +1 décimo · serie ${r.serie}, fracción ${r.fraccion}`);
      }
      delete pendientes.current[tipo];
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar el stock");
    } finally {
      ocupado.current = false;
      setRapido(null);
    }
  }

  return <div className="space-y-3 border-t border-border p-3">
    {ubicaciones.map(id => {
      const lista = items.filter(d => d.ubicacion === id && d.cantidad > 0);
      const open = ubicacion === id;
      return <section key={id}>
        <div className="flex items-stretch gap-2">
        <Button variant="secondary" className="h-auto min-h-14 min-w-0 flex-1 flex-wrap justify-start gap-2 whitespace-normal text-left" aria-expanded={open} onClick={() => setUbicacion(open ? null : id)}>
          <span className="flex-1 font-semibold">{nombreUbicacion(id, locales)}</span>
          <span>{lista.reduce((s, d) => s + d.cantidad, 0)} décimos · {new Set(lista.map(d => d.serie)).size} series</span>
          <ChevronDown className={open ? "rotate-180" : ""} />
        </Button>
        {id === CENTRAL && <>
          <Button size="icon" variant="outline" className="h-auto min-h-14 w-14 shrink-0" aria-label={`Restar un décimo de ${numero} en Administración`} disabled={rapido !== null || !enVenta} onClick={() => void ajustar("restar")}>
            {rapido === "restar" ? <Loader2 className="motion-safe:animate-spin" /> : <Minus />}
          </Button>
          {sesion.esAdmin && <Button size="icon" className="h-auto min-h-14 w-14 shrink-0" aria-label={`Sumar un décimo de ${numero} en Administración`} disabled={rapido !== null} onClick={() => void ajustar("sumar")}>
            {rapido === "sumar" ? <Loader2 className="motion-safe:animate-spin" /> : <Plus />}
          </Button>}
        </>}
        </div>
        {id === CENTRAL && apartados.length > 0 && <div className="mt-2 space-y-2 rounded-md border border-dashed border-border p-3 text-sm">
          <p><b>Libre:</b> {decimosLibres(centrales)} décimos</p>
          {apartados.map(a => <div key={a.localId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <p className="min-w-0"><b>Apartado para {nombreUbicacion(a.localId, locales)}:</b> {a.decimos} décimos · series {a.series.join(", ")}</p>
            <Button variant="outline" className="min-h-12 shrink-0" disabled={busy} onClick={() => void apartar(centrales.filter(d => d.apartadoPara === a.localId).map(d => d.id), null, "Lotería liberada: vuelve a estar libre en Administración")}>Liberar</Button>
          </div>)}
        </div>}
        {open && <div className="space-y-4 py-4">
          {id === CENTRAL ? <>
            <div className="grid grid-cols-3 gap-2">
              <Button variant={modo === "vender" ? "default" : "outline"} disabled={busy || rangos.length > 0} onClick={() => setModo("vender")}>Por serie</Button>
              <Button variant={modo === "activar" ? "default" : "outline"} disabled={busy} onClick={() => setModo("activar")}>Activar series</Button>
              <Button variant={modo === "asignar" ? "default" : "outline"} disabled={busy || rangos.length > 0} onClick={() => setModo("asignar")}>Asignar</Button>
            </div>
            {modo === "vender" ? <VentaRapida numero={numero} items={centrales} esAdmin={sesion.esAdmin} /> : <>
              <SeleccionSeries
                key={modo}
                items={modo === "asignar" ? centrales : seleccion}
                cantidades={modo === "asignar" ? cant : undefined}
                onEstado={modo === "asignar" ? undefined : (desde, hasta, fracciones, estado) => {
                  if (busy) return;
                  setRangos(r => [...r, { desde, hasta, fracciones, estado }]);
                  setGuardado(false);
                }}
                onSeleccion={modo === "asignar" ? (d, v) => setCant(c => ({ ...c, ...Object.fromEntries(d.map(x => [x.id, v ? x.cantidad : 0])) })) : undefined}
              />
              {modo === "activar" && <div className="flex flex-wrap gap-2">
                <Button disabled={busy || !rangos.length} className="flex-1" onClick={async () => {
                  setBusy(true);
                  try {
                    await actions.guardarRangos(numero, rangos);
                    setRangos([]);
                    setGuardado(true);
                    toast.success("Cambios guardados");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "No se pudo guardar");
                  } finally {
                    setBusy(false);
                  }
                }}>
                  {busy ? <Loader2 className="motion-safe:animate-spin" /> : guardado ? <Check /> : null}
                  {busy ? "Guardando…" : guardado ? "Guardado" : "Guardar cambios"}
                </Button>
                <Button disabled={busy || !rangos.length} variant="outline" onClick={() => setRangos([])}>Descartar</Button>
              </div>}
              {modo === "asignar" && <>{!local ? <>
                <Input className="h-12" placeholder="Buscar cliente…" value={busca} onChange={e => setBusca(e.target.value)} />
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {locales.filter(l => `${l.nombre} ${l.codigoCliente}`.toLowerCase().includes(busca.toLowerCase())).map(l => <Button key={l.id} variant="outline" className="w-full justify-start" onClick={() => setLocalId(l.id)}>{l.nombre}</Button>)}
                </div>
              </> : <>
                <Button variant="secondary" className="h-auto min-h-14 w-full whitespace-normal" disabled={busy || !elegidos.length} onClick={() => void apartar(elegidos.map(d => d.id), local.id, `Apartado para ${local.nombre}; sigue en Administración`)}>
                  {busy && <Loader2 className="motion-safe:animate-spin" />}Apartar en Administración para {local.nombre} · {elegidos.reduce((s, d) => s + d.cantidad, 0)} décimos
                </Button>
                <p className="text-sm text-muted-foreground">O bien entrégalo ahora y pasa al local:</p>
                <EntregaStock local={local} cant={cant} onCancelar={() => setLocalId("")} />
              </>}</>}
            </>}
          </> : <SeleccionSeries items={lista} soloLectura />}
        </div>}
      </section>;
    })}
  </div>;
}
