/** Clave de orden por terminación: unidad, decena, centena, millar… */
const clave = (numero: string) => [...numero].reverse().join("");

/** Ordena números por su terminación: …09, …19, …29; dentro de cada decena, por centena, etc. */
export function ordenarPorTerminacion(numeros: string[]): string[] {
  return [...numeros].sort((a, b) => clave(a).localeCompare(clave(b)) || a.localeCompare(b));
}
