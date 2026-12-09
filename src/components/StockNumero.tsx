import { useState } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeleccionSeries } from "@/components/SeleccionSeries";
import { EntregaStock } from "@/components/EntregaStock";
import { VentaRapida } from "@/components/VentaRapida";
import { useSesion } from "@/lib/sesion";
import { actions, CENTRAL, nombreUbicacion, type Decimo, type Local } from "@/lib/store";
import { aplicarRangos, type RangoStock } from "@/lib/seleccion-stock";

type Modo = "activar" | "asignar" | "vender";

export function StockNumero({ numero, items, locales }: { numero: string; items: Decimo[]; locales: Local[] }) {
  const sesion = useSesion();
  const [ubicacion, setUbicacion] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>("vender");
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

  return <div className="space-y-3 border-t border-border p-3">
    {ubicaciones.map(id => {
      const lista = items.filter(d => d.ubicacion === id && d.cantidad > 0);
      const open = ubicacion === id;
      return <section key={id}>
        <Button variant="secondary" className="h-auto min-h-14 w-full flex-wrap justify-start gap-2 whitespace-normal text-left" aria-expanded={open} onClick={() => setUbicacion(open ? null : id)}>
          <span className="flex-1 font-semibold">{nombreUbicacion(id, locales)}</span>
          <span>{lista.reduce((s, d) => s + d.cantidad, 0)} décimos · {new Set(lista.map(d => d.serie)).size} series</span>
          <ChevronDown className={open ? "rotate-180" : ""} />
        </Button>
        {open && <div className="space-y-4 py-4">
          {id === CENTRAL ? <>
            <div className="grid grid-cols-3 gap-2">
              <Button variant={modo === "vender" ? "default" : "outline"} disabled={busy || rangos.length > 0} onClick={() => setModo("vender")}>Restar / Sumar</Button>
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
              </> : <EntregaStock local={local} cant={cant} onCancelar={() => setLocalId("")} />}</>}
            </>}
          </> : <SeleccionSeries items={lista} soloLectura />}
        </div>}
      </section>;
    })}
  </div>;
}
