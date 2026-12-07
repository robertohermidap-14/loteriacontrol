import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSesion } from "@/lib/sesion";
import { StockNumero } from "@/components/StockNumero";
import { PageTitle } from "@/components/AppShell";
import { EntradaForm } from "@/components/EntradaForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { actions, CENTRAL, useStore, type Decimo } from "@/lib/store";

export const Route = createFileRoute("/inventario")({
  head: () => ({
    meta: [
      { title: "Gestionar lotería · Lotería Control" },
      { name: "description", content: "Altas y eliminación de lotería para administración." },
      { property: "og:title", content: "Gestionar lotería · Lotería Control" },
      { property: "og:description", content: "Altas y eliminación de lotería para administración." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inventario,
});

const suma = (l: Decimo[]) => l.reduce((s, d) => s + d.cantidad, 0);

function Inventario() {
  const sesion = useSesion();
  const { decimos, locales } = useStore();
  const [nuevo, setNuevo] = useState("");
  const [alta, setAlta] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState<string | null>(null);

  const grupos = new Map<string, Decimo[]>();
  for (const d of decimos) if (d.numero.includes(q)) grupos.set(d.numero, [...(grupos.get(d.numero) ?? []), d]);
  const numeros = [...grupos.keys()].sort();

  if(sesion.cargando) return <p>Cargando…</p>;
  if(!sesion.esAdmin) return <PageTitle>Acceso exclusivo de administración</PageTitle>;

  return (
    <>
      <PageTitle sub={`${suma(decimos)} décimos en total · ${suma(decimos.filter((d) => d.estado === "recepcion"))} en recepción`}>Gestionar lotería</PageTitle>
      <form className="mb-6 flex flex-wrap gap-2 border-y border-border py-4"
        onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(nuevo)) { setAlta(nuevo); setNuevo(""); } }}>
        <Input className="h-12 min-w-0 flex-1" placeholder="Número (5 dígitos)" maxLength={5} inputMode="numeric" value={nuevo} onChange={(e) => setNuevo(e.target.value.replace(/\D/g, ""))} />
        <Button>Añadir entrada</Button>
      </form>
      <Input className="mb-4" placeholder="Buscar número…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="space-y-2">
        {numeros.map((num) => {
          const items = grupos.get(num) ?? [];
          const central = items.filter((d) => d.ubicacion === CENTRAL);
          const open = abierto === num;
          return (
            <div key={num} className="rounded-xl border border-border bg-card">
              <Button variant="ghost" aria-expanded={open} className="h-auto w-full flex-wrap justify-start gap-3 whitespace-normal p-3 text-left" onClick={() => setAbierto(open ? null : num)}>
                <span className="font-mono text-2xl font-bold text-primary">{num}</span>
                <span className="flex-1 text-sm text-muted-foreground">Admin: {suma(central)} · Locales: {suma(items) - suma(central)}</span>
                <span className="text-xl font-bold">{suma(items)}</span>
                <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} />
              </Button>
              <div className="flex justify-end px-3 pb-3"><Button variant="destructive" disabled={eliminando!==null} onClick={async()=>{
                if(!window.confirm(`¿Eliminar todo el stock de ${num} en esta lotería, tanto en Administración como en locales? Se conservarán los albaranes históricos.`)) return;
                setEliminando(num);
                try{await actions.eliminarNumero(num);toast.success(`${num}: stock eliminado`);}catch(e){toast.error(e instanceof Error?e.message:"No se pudo eliminar");}finally{setEliminando(null);}
              }}>{eliminando===num?<Loader2 className="motion-safe:animate-spin"/>:<Trash2/>}Eliminar número</Button></div>
              {open && (
                <><StockNumero numero={num} items={items} locales={locales}/><Button variant="secondary" className="w-full" onClick={() => setAlta(num)}>Añadir más series de {num}</Button></>
              )}
            </div>
          );
        })}
        {!numeros.length && <p className="text-muted-foreground">Sin décimos.</p>}
      </div>
      {alta && <EntradaForm numero={alta} onClose={() => setAlta(null)} />}
    </>
  );
}
