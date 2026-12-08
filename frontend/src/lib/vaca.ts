/** Acceso tipado al contrato La Vaca. */
import { scValToNative } from "@stellar/stellar-sdk";
import { CONTRATOS } from "./config";
import { arg, invocar, leer, servidor, type Firmador } from "./stellar";

export const ESTADO = { Abierta: 0, Liberada: 1, Cancelada: 2 } as const;
export const PLAZO_LIBERACION = 7 * 24 * 60 * 60;

export interface Beneficiario {
  cuenta: string;
  bps: number;
}

export interface Vaca {
  id: number;
  organizador: string;
  titulo: string;
  meta: bigint;
  fecha_limite: bigint;
  beneficiarios: Beneficiario[];
  recaudado: bigint;
  devuelto: bigint;
  estado: number;
  creada: bigint;
}

/** Estado "visible" que combina el estado guardado con el reloj. */
export type Fase = "abierta" | "cumbre" | "liberada" | "cancelada" | "vencida" | "abandonada";

export function fase(v: Vaca, ahora = Date.now() / 1000): Fase {
  if (v.estado === ESTADO.Liberada) return "liberada";
  if (v.estado === ESTADO.Cancelada) return "cancelada";
  const limite = Number(v.fecha_limite);
  const llego = v.recaudado >= v.meta;
  if (ahora >= limite + PLAZO_LIBERACION) return "abandonada";
  if (llego) return "cumbre";
  if (ahora >= limite) return "vencida";
  return "abierta";
}

export const TEXTO_FASE: Record<Fase, string> = {
  abierta: "Abierta",
  cumbre: "Cumbre alcanzada",
  liberada: "Liberada",
  cancelada: "Cancelada",
  vencida: "No llegó · reembolsos",
  abandonada: "Sin liberar · reembolsos",
};

export const CLASE_FASE: Record<Fase, string> = {
  abierta: "abierta",
  cumbre: "liberada",
  liberada: "liberada",
  cancelada: "cancelada",
  vencida: "vencida",
  abandonada: "reembolso",
};

// ---------------------------------------------------------------------------
// Lecturas
// ---------------------------------------------------------------------------

const V = CONTRATOS.vaca;

export const totalVacas = () => leer<number>(V, "total_vacas");
export const obtenerVaca = (id: number) => leer<Vaca>(V, "vaca", [arg.u32(id)]);
export const aportantes = (id: number) => leer<string[]>(V, "aportantes", [arg.u32(id)]);
export const custodia = () => leer<bigint>(V, "custodia");
export const reembolsable = (id: number) => leer<boolean>(V, "reembolsable", [arg.u32(id)]);
export const aporteDe = (id: number, cuenta: string) =>
  leer<bigint>(V, "aporte", [arg.u32(id), arg.direccion(cuenta)]);

export async function listarVacas(): Promise<Vaca[]> {
  const total = await totalVacas();
  const todas: Vaca[] = [];
  for (let desde = 0; desde < total; desde += 20) {
    todas.push(...(await leer<Vaca[]>(V, "vacas", [arg.u32(desde), arg.u32(20)])));
  }
  return todas;
}

export async function aportesDe(id: number): Promise<{ cuenta: string; monto: bigint }[]> {
  const lista = await aportantes(id);
  const montos = await Promise.all(lista.map((c) => aporteDe(id, c)));
  return lista
    .map((cuenta, i) => ({ cuenta, monto: montos[i] }))
    .sort((a, b) => (b.monto > a.monto ? 1 : b.monto < a.monto ? -1 : 0));
}

// ---------------------------------------------------------------------------
// Escrituras
// ---------------------------------------------------------------------------

export function crearVaca(
  fuente: string,
  firmar: Firmador,
  datos: { titulo: string; meta: bigint; fechaLimite: number; beneficiarios: Beneficiario[] },
) {
  return invocar<number>(fuente, firmar, V, "crear", [
    arg.direccion(fuente),
    arg.texto(datos.titulo),
    arg.i128(datos.meta),
    arg.u64(datos.fechaLimite),
    arg.beneficiarios(datos.beneficiarios),
  ]);
}

export const aportar = (fuente: string, firmar: Firmador, id: number, monto: bigint) =>
  invocar(fuente, firmar, V, "aportar", [arg.u32(id), arg.direccion(fuente), arg.i128(monto)]);

export const liberar = (fuente: string, firmar: Firmador, id: number) =>
  invocar(fuente, firmar, V, "liberar", [arg.u32(id)]);

export const cancelar = (fuente: string, firmar: Firmador, id: number) =>
  invocar(fuente, firmar, V, "cancelar", [arg.u32(id)]);

export const reembolsar = (fuente: string, firmar: Firmador, id: number) =>
  invocar<bigint>(fuente, firmar, V, "reembolsar", [arg.u32(id), arg.direccion(fuente)]);

// ---------------------------------------------------------------------------
// Bitácora: eventos del contrato leídos desde el RPC
// ---------------------------------------------------------------------------

export type TipoMovimiento = "vaca_creada" | "aporte" | "pago" | "liberada" | "cancelada" | "reembolso";

export interface Movimiento {
  clave: string;
  tipo: TipoMovimiento;
  vaca: number;
  cuenta?: string;
  monto?: bigint;
  hash: string;
  ledger: number;
  fecha: string;
}

export async function movimientos(): Promise<{ lista: Movimiento[]; desdeLedger: number }> {
  const salud = await servidor.getHealth();
  const desdeLedger = Math.max(CONTRATOS.ledgerDespliegue, salud.oldestLedger);
  const lista: Movimiento[] = [];
  let cursor: string | undefined;

  for (let pagina = 0; pagina < 20; pagina++) {
    const filtros = [{ type: "contract" as const, contractIds: [V] }];
    const r = cursor
      ? await servidor.getEvents({ cursor, filters: filtros, limit: 200 })
      : await servidor.getEvents({ startLedger: desdeLedger, filters: filtros, limit: 200 });

    for (const e of r.events) {
      const topicos = e.topic.map((t) => scValToNative(t));
      const tipo = String(topicos[0]) as TipoMovimiento;
      const datos = scValToNative(e.value) as Record<string, unknown> | undefined;
      lista.push({
        clave: e.id,
        tipo,
        vaca: Number(topicos[1]),
        cuenta: typeof topicos[2] === "string" ? topicos[2] : undefined,
        monto:
          datos && typeof datos === "object" && "monto" in datos
            ? BigInt(datos.monto as bigint)
            : datos && typeof datos === "object" && "meta" in datos
              ? BigInt(datos.meta as bigint)
              : undefined,
        hash: e.txHash,
        ledger: e.ledger,
        fecha: e.ledgerClosedAt,
      });
    }
    if (r.events.length < 200) break;
    cursor = r.cursor;
  }
  return { lista: lista.reverse(), desdeLedger };
}
