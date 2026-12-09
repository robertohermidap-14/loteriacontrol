import { useMemo, useRef, useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { ListaVirtual } from "@/components/ListaVirtual";
import { actions, type Decimo } from "@/lib/store";
import { FRACCIONES } from "@/lib/fracciones";
import { agruparSeries } from "@/lib/seleccion-stock";
import { disponibilidadSerieVenta } from "@/lib/venta-rapida";

/** Restar (vender) o sumar décimos y series directamente en el stock de Administración. */
export function VentaRapida({ numero, items, esAdmin = false }: { numero: string; items: Decimo[]; esAdmin?: boolean }) {
  const disponibles = useMemo(() => items.filter(d => d.ubicacion === "central" && d.estado === "venta" && d.cantidad > 0), [items]);
  const grupos = useMemo(() => agruparSeries(disponibles), [disponibles]);
  const filas = useMemo(() => Array.from({ length: Math.ceil(grupos.length / 5) }, (_, i) => ({ id: String(i), series: grupos.slice(i * 5, i * 5 + 5) })), [grupos]);
  const [serie, setSerie] = useState<string | null>(null);
  const [nueva, setNueva] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  const solicitudes = useRef(new Map<string, string>());
  const actual = grupos.find(g => g.serie === serie);
  const detalle = disponibilidadSerieVenta(disponibles, serie ?? "");
  const faltan = FRACCIONES.length - FRACCIONES.filter(f => (detalle.fracciones[f] ?? 0) > 0).length;
  const serieNueva = /^[1-9][0-9]{0,3}$/.test(nueva.trim()) ? nueva.trim() : "";

  async function mover(tipo: "restar" | "sumar", serieElegida: string, fraccion = "") {
    if (lock.current) return;
    lock.current = true;
    const clave = `${tipo}:${serieElegida}:${fraccion || "serie"}`;
    setBusy(clave);
    let solicitud = solicitudes.current.get(clave);
    if (!solicitud) {
      solicitud = crypto.randomUUID();
      solicitudes.current.set(clave, solicitud);
    }
    try {
      const resultado = tipo === "restar"
        ? await actions.venderSeleccion(numero, serieElegida, fraccion, solicitud)
        : await actions.sumarCentral(numero, serieElegida, fraccion, solicitud);
      solicitudes.current.delete(clave);
      const que = fraccion ? `serie ${serieElegida}, fracción ${fraccion}` : `serie ${serieElegida}`;
      toast.success(tipo === "restar"
        ? `${numero} · ${que} restada. Quedan ${resultado.restantes} décimos.`
        : `${numero} · ${que}: +${resultado.cantidad}. Hay ${resultado.restantes} décimos.`);
      if (tipo === "restar" && !fraccion) setSerie(null);
      if (tipo === "sumar" && !fraccion) setNueva("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar el stock");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  return <div className="space-y-3">
    {grupos.length
      ? <p className="text-sm text-muted-foreground">Toca una serie para restar{esAdmin ? " o sumar" : ""} décimos en Administración.</p>
      : <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">No hay décimos en venta en Administración.</p>}
    {grupos.length > 0 && <ListaVirtual compact items={filas} getKey={f => f.id} render={fila => <div className="grid grid-cols-[repeat(5,48px)] gap-2">
      {fila.series.map(g => {
        const estado = disponibilidadSerieVenta(g.items, g.serie);
        return <Button key={g.serie} size="icon" aria-label={`Abrir serie ${g.serie}`} variant={estado.completa ? "secondary" : "outline"} className="h-14 w-12 min-w-12 flex-col gap-0 px-1" onClick={() => setSerie(g.serie)}>
          <span className="font-mono text-lg font-bold">{g.serie}</span>
          <span className="text-[10px]">{estado.decimos} disp.</span>
        </Button>;
      })}
    </div>} />}
    {esAdmin && <form className="flex items-center gap-2 border-t border-border pt-3" onSubmit={e => { e.preventDefault(); if (serieNueva) void mover("sumar", serieNueva); }}>
      <Input aria-label="Número de serie a sumar" className="h-12 w-28" type="number" inputMode="numeric" min={1} max={9999} placeholder="Serie" value={nueva} onChange={e => setNueva(e.target.value)} />
      <Button type="submit" className="h-12 flex-1" disabled={!serieNueva || busy !== null}>
        {busy === `sumar:${serieNueva}:serie` ? <Loader2 className="motion-safe:animate-spin" /> : <Plus />}
        Sumar serie · 10 décimos
      </Button>
    </form>}
    <Drawer open={serie !== null} onOpenChange={open => { if (!open && busy === null) setSerie(null); }}>
      <DrawerContent className="mx-auto max-h-[85dvh] max-w-md">
        <DrawerHeader>
          <DrawerTitle>{numero} · Serie {serie}</DrawerTitle>
          <DrawerDescription>{detalle.decimos} décimos disponibles en esta serie</DrawerDescription>
        </DrawerHeader>
        <div className="space-y-4 overflow-y-auto px-4 pb-5">
          <Button className="h-14 w-full" disabled={!detalle.completa || busy !== null} onClick={() => { if (serie) void mover("restar", serie); }}>
            {busy === `restar:${serie}:serie` ? <Loader2 className="motion-safe:animate-spin" /> : <Minus />}
            {detalle.completa ? "Restar serie completa · 10 décimos" : "La serie ya no está completa"}
          </Button>
          {esAdmin && faltan > 0 && <Button variant="outline" className="h-14 w-full" disabled={busy !== null} onClick={() => { if (serie) void mover("sumar", serie); }}>
            {busy === `sumar:${serie}:serie` ? <Loader2 className="motion-safe:animate-spin" /> : <Plus />}
            Sumar los {faltan} décimos que faltan
          </Button>}
          <div>
            <p className="mb-2 text-sm font-semibold">Décimo a décimo</p>
            <div className="grid grid-cols-5 gap-2">
              {FRACCIONES.map(f => {
                const cantidad = detalle.fracciones[f] ?? 0;
                const tipo = cantidad > 0 ? "restar" : "sumar";
                const puede = cantidad > 0 || esAdmin;
                return <Button key={f} size="icon" variant={cantidad > 0 ? "secondary" : esAdmin ? "outline" : "ghost"} disabled={!puede || busy !== null} className="h-14 w-12 min-w-12 flex-col gap-0 px-0" aria-label={`${cantidad > 0 ? "Restar" : "Sumar"} fracción ${f} de la serie ${serie}`} onClick={() => { if (serie) void mover(tipo, serie, f); }}>
                  {busy === `${tipo}:${serie}:${f}` ? <Loader2 className="motion-safe:animate-spin" /> : <span className="text-lg font-bold">{f}</span>}
                  <span className="text-[10px]">{cantidad > 0 ? "− Restar" : esAdmin ? "+ Sumar" : "Vendida"}</span>
                </Button>;
              })}
            </div>
          </div>
          {actual?.items.some(d => !d.fraccion) && <p className="text-sm text-muted-foreground">Esta serie tiene stock antiguo sin fracción detallada; actívalo por fracciones antes de restarlo aquí.</p>}
          <Button variant="outline" className="w-full" disabled={busy !== null} onClick={() => setSerie(null)}>Continuar</Button>
        </div>
      </DrawerContent>
    </Drawer>
  </div>;
}
