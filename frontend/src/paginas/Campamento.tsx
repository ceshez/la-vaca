import { addToken } from "@stellar/freighter-api";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Seccion } from "../components";
import { CONTRATOS, RED, USDC } from "../lib/config";
import { usdc } from "../lib/formato";
import { agregarTrustline, fondearConFriendbot } from "../lib/stellar";
import { useWallet } from "../lib/wallet";
import { Cresta } from "../vaquita/Paisaje";
import { Vaquita } from "../vaquita/Vaquita";

export default function Campamento() {
  const w = useWallet();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  async function hacer(clave: string, fn: () => Promise<unknown>, ok: string) {
    setOcupado(clave);
    setMensaje(null);
    try {
      await fn();
      await w.refrescar();
      setMensaje({ ok: true, texto: ok });
    } catch (e) {
      setMensaje({ ok: false, texto: e instanceof Error ? e.message : String(e) });
    } finally {
      setOcupado(null);
    }
  }

  const conectada = !!w.direccion;
  const existe = !!w.cuenta?.existe;
  const trustline = !!w.cuenta?.tieneTrustline;
  const conUsdc = w.usdc > 0n;

  return (
    <>
      <section className="heroe">
        <div className="contenedor">
          <Link to="/" className="volver">
            ← Volver a la montaña
          </Link>
          <h1>Campamento base</h1>
          <p>
            Antes de subir, preparás tu equipo: una wallet en Testnet, un poco de XLM para las
            comisiones y USDC de prueba para aportar. Son 2 minutos.
          </p>
        </div>
        <div className="heroe-mascota"><Vaquita tamano={120} modo="camina" /></div>
        <Cresta />
      </section>

      <Seccion>
        <div className="cuadricula dos">
          <div className="cuadricula" style={{ gap: 16 }}>
            <Etapa n={1} hecho={conectada} titulo="Conectá tu wallet en Testnet">
              Sirve cualquier wallet de Stellar: <a href="https://www.freighter.app/">Freighter</a>,{" "}
              <a href="https://xbull.app/">xBull</a>, <a href="https://lobstr.co/">Lobstr</a>,{" "}
              <a href="https://albedo.link/">Albedo</a>, Rabet, Hana… Si tu wallet tiene selector de
              red, elegí <strong>Testnet</strong>.
              <Accion>
                {conectada ? (
                  <span className="mono">
                    {w.nombre ? `${w.nombre} · ` : ""}
                    {w.direccion}
                  </span>
                ) : (
                  <button className="boton" onClick={w.conectar}>
                    Conectar wallet
                  </button>
                )}
              </Accion>
              {w.redIncorrecta && (
                <div className="aviso error" style={{ marginTop: 12 }}>
                  Tu wallet no está en Testnet.
                </div>
              )}
            </Etapa>

            <Etapa n={2} hecho={existe} titulo="Fondeá la cuenta con XLM (Friendbot)">
              La cuenta necesita existir en la red y tener XLM para pagar comisiones.
              <Accion>
                {existe ? (
                  <span className="mono">{Number(w.cuenta?.xlm ?? 0).toLocaleString("es-CR")} XLM</span>
                ) : (
                  <button
                    className="boton"
                    disabled={!conectada || ocupado === "fb"}
                    onClick={() => hacer("fb", () => fondearConFriendbot(w.direccion!), "Cuenta fondeada con 10 000 XLM de prueba.")}
                  >
                    {ocupado === "fb" ? "Fondeando…" : "Pedir XLM a Friendbot"}
                  </button>
                )}
              </Accion>
            </Etapa>

            <Etapa n={3} hecho={trustline} titulo="Activá USDC en tu cuenta (trustline)">
              En Stellar, para recibir un activo primero lo aceptás. Esto firma una operación{" "}
              <span className="mono">changeTrust</span> hacia USDC de Circle.
              <Accion>
                {trustline ? (
                  <span className="etiqueta" style={{ color: "var(--verde)" }}>
                    ✓ USDC activado
                  </span>
                ) : (
                  <button
                    className="boton"
                    disabled={!existe || ocupado === "tl"}
                    onClick={() => hacer("tl", () => agregarTrustline(w.direccion!, w.firmar), "Trustline a USDC creada.")}
                  >
                    {ocupado === "tl" ? "Firmando…" : "Activar USDC"}
                  </button>
                )}
              </Accion>
            </Etapa>

            <Etapa n={4} hecho={conUsdc} titulo="Pedí USDC de prueba al faucet de Circle">
              Entrá al faucet, elegí <strong>Stellar</strong> como red, pegá tu dirección y pedí
              USDC. Después volvé y tocá “Actualizar”.
              <Accion>
                <a className="boton" href={USDC.faucet} target="_blank" rel="noreferrer">
                  Abrir faucet de Circle ↗
                </a>
                <button className="boton secundario" disabled={!conectada} onClick={() => w.refrescar()}>
                  Actualizar · {usdc(w.usdc)} USDC
                </button>
                {conectada && (
                  <button
                    className="boton secundario"
                    onClick={() => navigator.clipboard.writeText(w.direccion!)}
                  >
                    Copiar mi dirección
                  </button>
                )}
              </Accion>
            </Etapa>

            <Etapa n={5} hecho={false} titulo="(Opcional) Mostrá tus recibos VACA en tu wallet">
              Agregá el token VACA para ver tus recibos de aporte. En Freighter es un clic; en otras
              wallets, agregalo como token personalizado con este contrato:{" "}
              <span className="mono" style={{ wordBreak: "break-all" }}>{CONTRATOS.recibo}</span>
              <Accion>
                <button className="boton secundario" onClick={() => navigator.clipboard.writeText(CONTRATOS.recibo)}>
                  Copiar contrato VACA
                </button>
                <button
                  className="boton secundario"
                  disabled={!conectada || ocupado === "tk" || !/freighter|varial/i.test(w.nombre ?? "")}
                  onClick={() =>
                    hacer(
                      "tk",
                      async () => {
                        const r = await addToken({ contractId: CONTRATOS.recibo, networkPassphrase: RED.passphrase });
                        if (r.error) throw new Error(r.error.message);
                      },
                      "Token VACA agregado a Freighter.",
                    )
                  }
                >
                  Agregar VACA a Freighter
                </button>
              </Accion>
            </Etapa>

            {mensaje && <div className={`aviso ${mensaje.ok ? "ok" : "error"}`}>{mensaje.texto}</div>}
          </div>

          <aside className="tarjeta" style={{ padding: 20, display: "grid", gap: 12 }}>
            <span className="etiqueta" style={{ color: "var(--azul)" }}>
              Listo para subir
            </span>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>
              Con la cuenta fondeada, USDC activado y algo de saldo ya podés{" "}
              <Link to="/">aportar a una vaca</Link> o <Link to="/crear">crear la tuya</Link>.
            </p>
            <p className="apagado" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
              Todo esto es Testnet: el dinero es de prueba y no tiene valor real.
            </p>
          </aside>
        </div>
      </Seccion>
    </>
  );
}

function Etapa({ n, hecho, titulo, children }: { n: number; hecho: boolean; titulo: string; children: ReactNode }) {
  return (
    <div className="tarjeta" style={{ padding: 20, display: "grid", gap: 10 }}>
      <div className="fila izq" style={{ gap: 12 }}>
        <span className={`paso ${hecho ? "hecho" : "activo"}`}>
          <span className="punto">{hecho ? "✓" : n}</span>
        </span>
        <strong style={{ fontSize: 17 }}>{titulo}</strong>
      </div>
      <div style={{ fontSize: 14, lineHeight: 1.55 }}>{children}</div>
    </div>
  );
}

function Accion({ children }: { children: ReactNode }) {
  return (
    <div className="fila izq" style={{ flexWrap: "wrap", gap: 10, wordBreak: "break-all", marginTop: 12 }}>
      {children}
    </div>
  );
}
