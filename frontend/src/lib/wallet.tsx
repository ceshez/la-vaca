/**
 * Conexión con cualquier wallet de Stellar (Freighter/Varial, xBull, Lobstr,
 * Albedo, Rabet, Hana…) vía Stellar Wallets Kit, y estado de la cuenta
 * (XLM, trustline, USDC).
 */
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { Networks, SwkAppLightTheme } from "@creit.tech/stellar-wallets-kit/types";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { RED } from "./config";
import { estadoCuenta, saldoUsdc, type EstadoCuenta, type Firmador } from "./stellar";

interface Wallet {
  direccion: string | null;
  /** Nombre de la wallet elegida ("Freighter", "xBull"…). */
  nombre: string | null;
  conectando: boolean;
  redIncorrecta: boolean;
  cuenta: EstadoCuenta | null;
  usdc: bigint;
  conectar: () => Promise<void>;
  desconectar: () => void;
  refrescar: () => Promise<void>;
  firmar: Firmador;
}

const Contexto = createContext<Wallet | null>(null);

// El kit se inicia una sola vez, con los colores de La Vaca.
StellarWalletsKit.init({
  modules: defaultModules(),
  network: Networks.TESTNET,
  theme: {
    ...SwkAppLightTheme,
    background: "#f7fbff",
    "background-secondary": "#e8f4ff",
    "foreground-strong": "#0a1a4a",
    foreground: "#0a1a4a",
    "foreground-secondary": "#46557f",
    primary: "#1f3bff",
    "primary-foreground": "#ffffff",
    border: "#0a1a4a",
    shadow: "6px 6px 0 #0a1a4a",
    "border-radius": "0",
    "font-family": "'Geist Variable', system-ui, sans-serif",
  },
  authModal: { showInstallLabel: true, hideUnsupportedWallets: false },
});

function nombreActual(): string | null {
  try {
    return StellarWalletsKit.selectedModule?.productName ?? null;
  } catch {
    return null;
  }
}

export function ProveedorWallet({ children }: { children: ReactNode }) {
  const [direccion, setDireccion] = useState<string | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const [redIncorrecta, setRedIncorrecta] = useState(false);
  const [cuenta, setCuenta] = useState<EstadoCuenta | null>(null);
  const [usdc, setUsdc] = useState(0n);

  const revisarRed = useCallback(async () => {
    try {
      const red = await StellarWalletsKit.getNetwork();
      setRedIncorrecta(!!red.networkPassphrase && red.networkPassphrase !== RED.passphrase);
    } catch {
      // Algunas wallets (Albedo, Lobstr) no informan la red: firmamos siempre para Testnet.
      setRedIncorrecta(false);
    }
  }, []);

  const refrescar = useCallback(async () => {
    if (!direccion) return;
    const [c, s] = await Promise.all([estadoCuenta(direccion), saldoUsdc(direccion)]);
    setCuenta(c);
    setUsdc(s);
    revisarRed().catch(() => {});
  }, [direccion, revisarRed]);

  // El kit recuerda la última wallet usada: reconectar en silencio.
  useEffect(() => {
    StellarWalletsKit.getAddress()
      .then(({ address }) => {
        setDireccion(address);
        setNombre(nombreActual());
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refrescar().catch(() => {});
  }, [refrescar]);

  const conectar = useCallback(async () => {
    setConectando(true);
    try {
      const { address } = await StellarWalletsKit.authModal();
      setDireccion(address);
      setNombre(nombreActual());
    } finally {
      setConectando(false);
    }
  }, []);

  const desconectar = useCallback(() => {
    StellarWalletsKit.disconnect().catch(() => {});
    setDireccion(null);
    setNombre(null);
    setCuenta(null);
    setUsdc(0n);
  }, []);

  const firmar = useCallback<Firmador>(
    async (xdrTx) => {
      const r = await StellarWalletsKit.signTransaction(xdrTx, {
        networkPassphrase: RED.passphrase,
        address: direccion ?? undefined,
      });
      return r.signedTxXdr;
    },
    [direccion],
  );

  return (
    <Contexto.Provider
      value={{
        direccion,
        nombre,
        conectando,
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
