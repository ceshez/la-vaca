const ESCALA = 10_000_000n;

/** 123450000n → "12.35" */
export function usdc(monto: bigint | number, decimales = 2): string {
  const m = BigInt(monto);
  const negativo = m < 0n;
  const abs = negativo ? -m : m;
  const entero = abs / ESCALA;
  const fraccion = Number(abs % ESCALA) / Number(ESCALA);
  const txt =
    Number(entero).toLocaleString("es-CR") +
    (decimales > 0 ? "." + fraccion.toFixed(decimales).slice(2) : "");
  return (negativo ? "-" : "") + txt;
}

/** "12.5" → 125000000n */
export function aUnidades(texto: string): bigint {
  const limpio = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d{0,7})?$/.test(limpio)) throw new Error("Monto inválido");
  const [ent, frac = ""] = limpio.split(".");
  return BigInt(ent) * ESCALA + BigInt(frac.padEnd(7, "0"));
}

export function corta(direccion: string, n = 4): string {
  if (!direccion) return "";
  return `${direccion.slice(0, n)}…${direccion.slice(-n)}`;
}

export function fecha(segundos: bigint | number): string {
  return new Date(Number(segundos) * 1000).toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function fechaHora(iso: string | number | bigint): string {
  const d = typeof iso === "string" ? new Date(iso) : new Date(Number(iso) * 1000);
  return d.toLocaleString("es-CR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "en 3 días", "hace 2 h" */
export function relativo(segundos: bigint | number): string {
  const diff = Number(segundos) * 1000 - Date.now();
  const abs = Math.abs(diff);
  const h = Math.round(abs / 3_600_000);
  const d = Math.round(abs / 86_400_000);
  const txt = abs < 3_600_000 ? `${Math.max(1, Math.round(abs / 60_000))} min` : h < 48 ? `${h} h` : `${d} días`;
  return diff >= 0 ? `en ${txt}` : `hace ${txt}`;
}

/** Metros de "altitud" para el altímetro: la meta es la cumbre de 3 400 m. */
export const CUMBRE_M = 3400;
export function altitud(recaudado: bigint, meta: bigint): number {
  if (meta <= 0n) return 0;
  const r = Number((recaudado * 10_000n) / meta) / 10_000;
  return Math.round(Math.min(r, 1) * CUMBRE_M);
}

export function porcentaje(recaudado: bigint, meta: bigint): number {
  if (meta <= 0n) return 0;
  // Sin tope: la meta se puede sobrepasar (120 %, 150 %...).
  return Number((recaudado * 1000n) / meta) / 10;
}
