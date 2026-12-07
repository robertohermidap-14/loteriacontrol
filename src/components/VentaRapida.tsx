import { useRef, useState } from "react";
import { Loader2, Minus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { actions, type Decimo } from "@/lib/store";
import { disponibilidadVenta } from "@/lib/venta-rapida";

export function VentaRapida({ numero, items }: { numero: string; items: Decimo[] }) {
  const [busy, setBusy] = useState<1 | 10 | null>(null);
  const lock = useRef(false);
  const solicitud = useRef<{ cantidad: 1 | 10; id: string } | null>(null);
  const disponible = disponibilidadVenta(items);
  async function vender(cantidad: 1 | 10) {
    if (lock.current) return;
    lock.current = true;
    setBusy(cantidad);
    if (solicitud.current?.cantidad !== cantidad) solicitud.current = { cantidad, id: crypto.randomUUID() };
    try {
      await actions.venderRapido(numero, cantidad, solicitud.current.id);
      solicitud.current = null;
      toast.success(`${numero}: ${cantidad === 1 ? "1 décimo vendido" : "Serie vendida · 10 décimos"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo vender");
    } finally { lock.current = false; setBusy(null); }
  }
  return <div className="flex flex-wrap gap-2 px-3 pb-3">
    <Button variant="outline" disabled={busy !== null || disponible.decimos < 1} onClick={() => void vender(1)} aria-label={`Vender un décimo de ${numero}`}>
      {busy === 1 ? <Loader2 className="motion-safe:animate-spin" /> : <Minus />}1 décimo
    </Button>
    <Button variant="outline" disabled={busy !== null || disponible.series < 1} onClick={() => void vender(10)} aria-label={`Vender una serie de ${numero}`}>
      {busy === 10 ? <Loader2 className="motion-safe:animate-spin" /> : <Minus />}1 serie · 10
    </Button>
  </div>;
}