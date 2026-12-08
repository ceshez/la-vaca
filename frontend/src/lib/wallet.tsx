/** Conexión con Freighter y estado de la cuenta (XLM, trustline, USDC). */
import {
  getAddress,
  getNetworkDetails,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { RED } from "./config";
import { estadoCuenta, saldoUsdc, type EstadoCuenta, type Firmador } from "./stellar";

interface Wallet {
  direccion: string | null;
  conectando: boolean;
  instalada: boolean;
  redIncorrecta: boolean;
  cuenta: EstadoCuenta | null;
  usdc: bigint;
  conectar: () => Promise<void>;
  desconectar: () => void;
  refrescar: () => Promise<void>;
  firmar: Firmador;
}

const Contexto = createContext<Wallet | null>(null);
const CLAVE = "la-vaca:conectada";

export function ProveedorWallet({ children }: { children: ReactNode }) {
  const [direccion, setDireccion] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const [instalada, setInstalada] = useState(true);
  const [redIncorrecta, setRedIncorrecta] = useState(false);
  const [cuenta, setCuenta] = useState<EstadoCuenta | null>(null);
  const [usdc, setUsdc] = useState(0n);

  const revisarRed = useCallback(async () => {
    const red = await getNetworkDetails();
    setRedIncorrecta(!red.error && red.networkPassphrase !== RED.passphrase);
  }, []);

  const refrescar = useCallback(async () => {
    if (!direccion) return;
    const [c, s] = await Promise.all([estadoCuenta(direccion), saldoUsdc(direccion)]);
    setCuenta(c);
    setUsdc(s);
    revisarRed().catch(() => {});
  }, [direccion, revisarRed]);

  // Reconectar en silencio si ya se había dado permiso.
  useEffect(() => {
    (async () => {
      const c = await isConnected();
      if (!c.isConnected) {
        setInstalada(false);
        return;
      }
      if (localStorage.getItem(CLAVE)) {
        const a = await getAddress();
        if (a.address) setDireccion(a.address);
      }
    })().catch(() => setInstalada(false));
  }, []);

  useEffect(() => {
    refrescar().catch(() => {});
  }, [refrescar]);

  const conectar = useCallback(async () => {
    setConectando(true);
    try {
      const c = await isConnected();
      if (!c.isConnected) {
        setInstalada(false);
        window.open("https://www.freighter.app/", "_blank");
        return;
      }
      const r = await requestAccess();
      if (r.error) throw new Error(r.error.message);
      localStorage.setItem(CLAVE, "1");
      setDireccion(r.address);
    } finally {
      setConectando(false);
    }
  }, []);

  const desconectar = useCallback(() => {
    localStorage.removeItem(CLAVE);
    setDireccion(null);
    setCuenta(null);
    setUsdc(0n);
  }, []);

  const firmar = useCallback<Firmador>(
    async (xdrTx) => {
      const r = await signTransaction(xdrTx, {
        networkPassphrase: RED.passphrase,
        address: direccion ?? undefined,
      });
      if (r.error) throw new Error(r.error.message ?? "Firma rechazada");
      return r.signedTxXdr;
    },
    [direccion],
  );

  return (
    <Contexto.Provider
      value={{
        direccion,
        conectando,
        instalada,
        redIncorrecta,
        cuenta,
        usdc,
        conectar,
        desconectar,
        refrescar,
        firmar,
      }}
    >
      {children}
    </Contexto.Provider>
  );
}

export function useWallet(): Wallet {
  const w = useContext(Contexto);
  if (!w) throw new Error("useWallet fuera de ProveedorWallet");
  return w;
}
