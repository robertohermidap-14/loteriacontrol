import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { VentaRapida } from "@/components/VentaRapida";
import { crearEntrada } from "@/lib/fracciones";

const { venderSeleccion, sumarCentral } = vi.hoisted(() => ({ venderSeleccion: vi.fn(), sumarCentral: vi.fn() }));
vi.mock("@/lib/store", () => ({ actions: { venderSeleccion, sumarCentral } }));
vi.mock("@/components/ListaVirtual", () => ({
  ListaVirtual: <T,>({ items, render, getKey }: { items: T[]; render: (item: T) => ReactNode; getKey: (item: T) => string }) => <div>{items.map(item => <div key={getKey(item)}>{render(item)}</div>)}</div>,
}));

const serie = crearEntrada("12345", 1, 2, Array.from({ length: 10 }, (_, i) => String(i + 1))).map((d, i) => ({ ...d, id: String(i), estado: "venta" as const }));

describe("Venta eligiendo serie y fracción", () => {
  beforeEach(() => {
    venderSeleccion.mockReset();
    venderSeleccion.mockResolvedValue({ numero: "12345", serie: "1", fraccion: "2", cantidad: 1, restantes: 9 });
  });

  it("vende exactamente la fracción 2 de la serie 1", async () => {
    render(<VentaRapida numero="12345" items={serie} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir serie 1" }));
    fireEvent.click(await screen.findByRole("button", { name: "Restar fracción 2 de la serie 1" }));
    await waitFor(() => expect(venderSeleccion).toHaveBeenCalledWith("12345", "1", "2", expect.any(String)));
  });

  it("vende las diez fracciones solamente de la serie 2", async () => {
    venderSeleccion.mockResolvedValue({ numero: "12345", serie: "2", fraccion: null, cantidad: 10, restantes: 0 });
    render(<VentaRapida numero="12345" items={serie} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir serie 2" }));
    fireEvent.click(await screen.findByRole("button", { name: /Restar serie completa/ }));
    await waitFor(() => expect(venderSeleccion).toHaveBeenCalledWith("12345", "2", "", expect.any(String)));
    expect(venderSeleccion).toHaveBeenCalledTimes(1);
  });

  it("solo el administrador puede sumar un décimo que falta en la serie", async () => {
    sumarCentral.mockReset();
    sumarCentral.mockResolvedValue({ numero: "12345", serie: "1", fraccion: "2", cantidad: 1, restantes: 10 });
    const incompleta = serie.filter(d => !(d.serie === "1" && d.fraccion === "2"));
    const { unmount } = render(<VentaRapida numero="12345" items={incompleta} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir serie 1" }));
    expect(await screen.findByRole("button", { name: "Sumar fracción 2 de la serie 1" })).toBeDisabled();
    unmount();
    render(<VentaRapida numero="12345" items={incompleta} esAdmin />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir serie 1" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sumar fracción 2 de la serie 1" }));
    await waitFor(() => expect(sumarCentral).toHaveBeenCalledWith("12345", "1", "2", expect.any(String)));
    expect(venderSeleccion).not.toHaveBeenCalled();
  });
});
