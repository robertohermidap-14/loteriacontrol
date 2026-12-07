import { useMemo, useRef, useState } from "react";
import { Loader2, Minus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { ListaVirtual } from "@/components/ListaVirtual";
import { actions, type Decimo } from "@/lib/store";
import { FRACCIONES } from "@/lib/fracciones";
import { agruparSeries } from "@/lib/seleccion-stock";
import { disponibilidadSerieVenta } from "@/lib/venta-rapida";

export function VentaRapida({ numero, items }: { numero: string; items: Decimo[] }) {
  const disponibles = useMemo(() => items.filter(d => d.ubicacion === "central" && d.estado === "venta" && d.cantidad > 0), [items]);
  const grupos = useMemo(() => agruparSeries(disponibles), [disponibles]);
  const filas = useMemo(() => Array.from({ length: Math.ceil(grupos.length / 5) }, (_, i) => ({ id: String(i), series: grupos.slice(i * 5, i * 5 + 5) })), [grupos]);
  const [serie, setSerie] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  const solicitudes = useRef(new Map<string, string>());
  const actual = grupos.find(g => g.serie === serie);
  const detalle = disponibilidadSerieVenta(disponibles, serie ?? "");

  async function vender(serieElegida: string, fraccion = "") {
    if (lock.current) return;
    lock.current = true;
    const clave = `${serieElegida}:${fraccion || "serie"}`;
    setBusy(clave);
    let solicitud = solicitudes.current.get(clave);
    if (!solicitud) {
      solicitud = crypto.randomUUID();
      solicitudes.current.set(clave, solicitud);
    }
    try {
      const resultado = await actions.venderSeleccion(numero, serieElegida, fraccion, solicitud);
      solicitudes.current.delete(clave);
      toast.success(fraccion
        ? `${numero} · serie ${serieElegida}, fracción ${fraccion} vendida. Quedan ${resultado.restantes} décimos.`
        : `${numero} · serie ${serieElegida} vendida. Quedan ${resultado.restantes} décimos.`);
      if (!fraccion) setSerie(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo vender");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  if (!grupos.length) return <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">No hay décimos en venta. Activa primero una serie o una fracción.</p>;

  return <div className="space-y-3">
    <p className="text-sm text-muted-foreground">Elige una serie para venderla completa o seleccionar el décimo exacto.</p>
    <ListaVirtual compact items={filas} getKey={f => f.id} render={fila => <div className="grid grid-cols-[repeat(5,48px)] gap-2">
      {fila.series.map(g => {
        const estado = disponibilidadSerieVenta(g.items, g.serie);
        return <Button key={g.serie} size="icon" aria-label={`Vender de la serie ${g.serie}`} variant={estado.completa ? "secondary" : "outline"} className="h-14 w-12 min-w-12 flex-col gap-0 px-1" onClick={() => setSerie(g.serie)}>
          <span className="font-mono text-lg font-bold">{g.serie}</span>
          <span className="text-[10px]">{estado.decimos} disp.</span>
        </Button>;
      })}
    </div>} />
    <Drawer open={serie !== null} onOpenChange={open => { if (!open && busy === null) setSerie(null); }}>
      <DrawerContent className="mx-auto max-h-[85dvh] max-w-md">
        <DrawerHeader>
          <DrawerTitle>{numero} · Serie {serie}</DrawerTitle>
          <DrawerDescription>{detalle.decimos} décimos disponibles en esta serie</DrawerDescription>
        </DrawerHeader>
        <div className="space-y-4 overflow-y-auto px-4 pb-5">
          <Button className="h-14 w-full" disabled={!detalle.completa || busy !== null} onClick={() => { if (serie) void vender(serie); }}>
            {busy === `${serie}:serie` ? <Loader2 className="motion-safe:animate-spin" /> : <Minus />}
            {detalle.completa ? "Vender serie completa · 10 décimos" : "La serie ya no está completa"}
          </Button>
          <div>
            <p className="mb-2 text-sm font-semibold">Vender un décimo</p>
            <div className="grid grid-cols-5 gap-2">
              {FRACCIONES.map(f => {
                const cantidad = detalle.fracciones[f] ?? 0;
                const clave = `${serie}:${f}`;
                return <Button key={f} size="icon" variant={cantidad > 0 ? "secondary" : "ghost"} disabled={!cantidad || busy !== null} className="h-14 w-12 min-w-12 flex-col gap-0 px-0" aria-label={`Vender fracción ${f} de la serie ${serie}`} onClick={() => { if (serie) void vender(serie, f); }}>
                  {busy === clave ? <Loader2 className="motion-safe:animate-spin" /> : <span className="text-lg font-bold">{f}</span>}
                  <span className="text-[10px]">{cantidad > 0 ? "Vender" : "Vendida"}</span>
                </Button>;
              })}
            </div>
          </div>
          {actual?.items.some(d => !d.fraccion) && <p className="text-sm text-muted-foreground">Esta serie tiene stock antiguo sin fracción detallada; actívalo por fracciones antes de venderlo aquí.</p>}
          <Button variant="outline" className="w-full" disabled={busy !== null} onClick={() => setSerie(null)}>Continuar</Button>
        </div>
      </DrawerContent>
    </Drawer>
  </div>;
}
