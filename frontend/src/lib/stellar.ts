/**
 * Cliente mínimo de Soroban: simula lecturas, arma/firma/envía escrituras
 * y lee los eventos del contrato para la bitácora de transparencia.
 */
import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Horizon,
  Asset,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { CONTRATOS, RED, USDC } from "./config";

export const servidor = new rpc.Server(RED.rpc);
const horizon = new Horizon.Server(RED.horizon);

/** Cuenta ficticia para simular lecturas sin wallet conectada. */
const LECTOR = "GDODZBAXAGGZRWGLJM5FILCJDCPHGTNJPUHRMV3YW66ZZGTMMJZWJ73P";

export type Firmador = (xdrTx: string) => Promise<string>;

// ---------------------------------------------------------------------------
// Conversión de argumentos
// ---------------------------------------------------------------------------

export const arg = {
  direccion: (a: string) => new Address(a).toScVal(),
  u32: (n: number) => nativeToScVal(n, { type: "u32" }),
  u64: (n: number | bigint) => nativeToScVal(BigInt(n), { type: "u64" }),
  i128: (n: bigint) => nativeToScVal(n, { type: "i128" }),
  texto: (s: string) => nativeToScVal(s, { type: "string" }),
  beneficiarios: (lista: { cuenta: string; bps: number }[]) =>
    xdr.ScVal.scvVec(
      lista.map((b) =>
        // Los structs de Soroban se codifican como mapas con claves ordenadas.
        xdr.ScVal.scvMap([
          new xdr.ScMapEntry({
            key: xdr.ScVal.scvSymbol("bps"),
            val: nativeToScVal(b.bps, { type: "u32" }),
          }),
          new xdr.ScMapEntry({
            key: xdr.ScVal.scvSymbol("cuenta"),
            val: new Address(b.cuenta).toScVal(),
          }),
        ]),
      ),
    ),
};

// ---------------------------------------------------------------------------
// Lecturas (simulación, sin firmar ni pagar)
// ---------------------------------------------------------------------------

export async function leer<T = unknown>(
  contrato: string,
  metodo: string,
  args: xdr.ScVal[] = [],
): Promise<T> {
  const tx = new TransactionBuilder(new Account(LECTOR, "0"), {
    fee: BASE_FEE,
    networkPassphrase: RED.passphrase,
  })
    .addOperation(new Contract(contrato).call(metodo, ...args))
    .setTimeout(30)
    .build();
  const sim = await servidor.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(traducirError(sim.error));
  }
  const retval = sim.result?.retval;
  return (retval ? scValToNative(retval) : undefined) as T;
}

// ---------------------------------------------------------------------------
// Escrituras: preparar → firmar con la wallet → enviar → esperar
// ---------------------------------------------------------------------------

export interface Resultado<T = unknown> {
  hash: string;
  valor: T;
}

export async function invocar<T = unknown>(
  fuente: string,
  firmar: Firmador,
  contrato: string,
  metodo: string,
  args: xdr.ScVal[] = [],
): Promise<Resultado<T>> {
  const cuenta = await servidor.getAccount(fuente);
  const tx = new TransactionBuilder(cuenta, {
    fee: BASE_FEE,
    networkPassphrase: RED.passphrase,
  })
    .addOperation(new Contract(contrato).call(metodo, ...args))
    .setTimeout(120)
    .build();

  let preparada;
  try {
    preparada = await servidor.prepareTransaction(tx);
  } catch (e) {
    throw new Error(traducirError(String(e)));
  }
  return enviar<T>(await firmar(preparada.toXDR()));
}

async function enviar<T>(xdrFirmado: string): Promise<Resultado<T>> {
  const firmada = TransactionBuilder.fromXDR(xdrFirmado, RED.passphrase);
  const envio = await servidor.sendTransaction(firmada);
  if (envio.status === "ERROR") {
    throw new Error("La red rechazó la transacción.");
  }
  const final = await servidor.pollTransaction(envio.hash, { attempts: 30 });
  if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`La transacción falló (${final.status}). Hash: ${envio.hash}`);
  }
  const retval = (final as rpc.Api.GetSuccessfulTransactionResponse).returnValue;
  return { hash: envio.hash, valor: (retval ? scValToNative(retval) : undefined) as T };
}

// ---------------------------------------------------------------------------
// USDC: saldo, allowance, approve y trustline
// ---------------------------------------------------------------------------

export const saldoUsdc = (cuenta: string) =>
  leer<bigint>(CONTRATOS.usdc, "balance", [arg.direccion(cuenta)]).catch(() => 0n);

export const allowanceUsdc = (de: string, para: string) =>
  leer<bigint>(CONTRATOS.usdc, "allowance", [arg.direccion(de), arg.direccion(para)]).catch(
    () => 0n,
  );

/** `approve` sobre el contrato USDC a favor de La Vaca, válido ~1 día. */
export async function aprobarUsdc(fuente: string, firmar: Firmador, monto: bigint) {
  const ultimo = await servidor.getLatestLedger();
  return invocar(fuente, firmar, CONTRATOS.usdc, "approve", [
    arg.direccion(fuente),
    arg.direccion(CONTRATOS.vaca),
    arg.i128(monto),
    arg.u32(ultimo.sequence + 17_280),
  ]);
}

export interface EstadoCuenta {
  existe: boolean;
  xlm: string;
  tieneTrustline: boolean;
}

export async function estadoCuenta(cuenta: string): Promise<EstadoCuenta> {
  try {
    const c = await horizon.loadAccount(cuenta);
    const xlm = c.balances.find((b) => b.asset_type === "native")?.balance ?? "0";
    const tieneTrustline = c.balances.some(
      (b) =>
        "asset_code" in b && b.asset_code === USDC.codigo && b.asset_issuer === USDC.emisor,
    );
    return { existe: true, xlm, tieneTrustline };
  } catch {
    return { existe: false, xlm: "0", tieneTrustline: false };
  }
}

export async function fondearConFriendbot(cuenta: string) {
  const r = await fetch(`${RED.friendbot}?addr=${encodeURIComponent(cuenta)}`);
  if (!r.ok) throw new Error("Friendbot no pudo fondear la cuenta.");
}

/** Agrega la trustline a USDC (necesaria para recibir USDC del faucet). */
export async function agregarTrustline(fuente: string, firmar: Firmador) {
  const cuenta = await horizon.loadAccount(fuente);
  const tx = new TransactionBuilder(cuenta, {
    fee: BASE_FEE,
    networkPassphrase: RED.passphrase,
  })
    .addOperation(Operation.changeTrust({ asset: new Asset(USDC.codigo, USDC.emisor) }))
    .setTimeout(120)
    .build();
  const firmada = TransactionBuilder.fromXDR(await firmar(tx.toXDR()), RED.passphrase);
  const r = await horizon.submitTransaction(firmada);
  return r.hash;
}

// ---------------------------------------------------------------------------
// Errores legibles
// ---------------------------------------------------------------------------

const ERRORES_VACA: Record<number, string> = {
  101: "La meta tiene que ser mayor a 0.",
  102: "La fecha límite tiene que ser futura (máximo 1 año).",
  103: "Beneficiarios inválidos: deben sumar 100%, no repetirse y no incluir al organizador.",
  104: "El título debe tener entre 1 y 64 caracteres.",
  105: "Esa vaca no existe.",
  106: "La vaca ya no está abierta.",
  107: "Fuera de plazo.",
  108: "El monto tiene que ser mayor a 0.",
  109: "Todavía no se llegó a la meta.",
  110: "No tenés aporte para reclamar en esta vaca.",
  111: "Esta vaca todavía no permite reembolsos.",
  112: "La vaca llegó al máximo de aportantes.",
};

/** Errores del contrato USDC (Stellar Asset Contract). */
const ERRORES_USDC: Record<number, string> = {
  9: "El contrato no tiene autorización (approve) suficiente para cobrarte.",
  10: "Saldo insuficiente de USDC.",
  13: "Tu cuenta no tiene trustline a USDC. Agregala desde el Campamento base.",
};

export function traducirError(msg: string): string {
  const m = msg.match(/Error\(Contract, #(\d+)\)/);
  if (m) {
    const n = Number(m[1]);
    return (n > 100 ? ERRORES_VACA[n] : ERRORES_USDC[n]) ?? `Error del contrato #${n}`;
  }
  if (msg.includes("Error(Auth")) return "Falta una firma autorizada para esta acción.";
  if (msg.includes("Account not found")) {
    return "Tu cuenta no existe en testnet todavía. Fondeala con Friendbot desde el Campamento base.";
  }
  return msg.length > 220 ? msg.slice(0, 220) + "…" : msg;
}
