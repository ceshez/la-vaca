import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Altimetro,
  AvisosWallet,
  Cargando,
  Direccion,
  modoVaca,
  PastillaFase,
  Seccion,
  useCarga,
} from "../components";
import { CONTRATOS, expert } from "../lib/config";
import { aUnidades, fecha, relativo, usdc } from "../lib/formato";
import { allowanceUsdc, aprobarUsdc } from "../lib/stellar";
import {
  aportar,
  aportesDe,
  cancelar,
  ESTADO,
  fase,
  liberar,
  obtenerVaca,
  reembolsable,
  reembolsar,
  type Vaca,
} from "../lib/vaca";
import { useAvisos } from "../lib/avisos";
import { useWallet } from "../lib/wallet";
import { CuentaRegresiva } from "../vaquita/CuentaRegresiva";
import { Cresta } from "../vaquita/Paisaje";
import { Vaquita } from "../vaquita/Vaquita";

export default function Detalle() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const txCreacion = params.get("tx");
  const w = useWallet();
  const [extra, setExtra] = useState(0n);

  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [vaca, aportes, puedeReembolsar] = await Promise.all([
      obtenerVaca(id),
      aportesDe(id),
      reembolsable(id),
    ]);
    return { vaca, aportes, puedeReembolsar };
  }, [id]);

  if (cargando && !datos) {
    return (
      <Seccion>
        <Cargando />
      </Seccion>
    );
  }
  if (error || !datos) {
    return (
      <Seccion>
        <div className="aviso error">No se pudo cargar la vaca #{id}: {error}</div>
      </Seccion>
    );
  }

  const { vaca, aportes, puedeReembolsar } = datos;
  const f = fase(vaca);
  const miAporte = aportes.find((a) => a.cuenta === w.direccion)?.monto ?? 0n;

  return (
    <>
      <section className="heroe">
        <div className="contenedor">
          <div className="heroe-arriba">
            <Link to="/" className="volver">
              ← Volver a la montaña
            </Link>
            <PastillaFase f={f} />
          </div>
          <span className="etiqueta">Expedición {String(vaca.id).padStart(2, "0")}</span>
          <h1>{vaca.titulo}</h1>
          <div className="datos">
            <div className="dato">
              <span className="etiqueta">Meta</span>
              <strong>{usdc(vaca.meta)} USDC</strong>
              <span className="sub">la cumbre</span>
            </div>
            <div className="dato">
              <span className="etiqueta">Recaudado</span>
              <strong>{usdc(vaca.recaudado)} USDC</strong>
              <span className="sub">{aportes.length} aportantes</span>
            </div>
            <div className="dato">
              <span className="etiqueta">Cierra</span>
              <strong>{fecha(vaca.fecha_limite)}</strong>
              <span className="sub">{relativo(vaca.fecha_limite)}</span>
            </div>
            <div className="dato">
              <span className="etiqueta">Organiza</span>
              <strong className="mono" style={{ fontSize: 15 }}>
                {vaca.organizador.slice(0, 4)}…{vaca.organizador.slice(-4)}
              </strong>
              <span className="sub">{vaca.organizador === w.direccion ? "sos vos" : "no toca la plata"}</span>
            </div>
          </div>
          {vaca.estado === ESTADO.Abierta && Date.now() / 1000 < Number(vaca.fecha_limite) && (
            <div style={{ display: "grid", gap: 8, marginTop: 6 }}>
              <span className="etiqueta" style={{ opacity: 0.8 }}>
                Cierra en
              </span>
              <CuentaRegresiva hasta={vaca.fecha_limite} />
            </div>
          )}
        </div>
        <div className="heroe-mascota"><Vaquita tamano={130} modo={modoVaca(f)} /></div>
        <Cresta />
      </section>

      <Seccion>
        {txCreacion && (
          <div className="aviso ok" style={{ marginBottom: 24 }}>
            ¡Vaca creada!{" "}
            <a href={expert.tx(txCreacion)} target="_blank" rel="noreferrer">
              Ver la transacción en Stellar Expert ↗
            </a>
          </div>
        )}

        <div className="cuadricula dos">
          <div className="cuadricula">
            <div className="tarjeta grande">
              <div className="tarjeta-cabeza">
                <span className="etiqueta">Altímetro</span>
                <span className="etiqueta apagado">
                  {vaca.devuelto > 0n ? `${usdc(vaca.devuelto)} USDC devueltos` : " "}
                </span>
              </div>
              <div className="tarjeta-cuerpo">
                <Altimetro vaca={vaca} extra={extra} />
              </div>
            </div>

            <div className="tarjeta">
              <div className="tarjeta-cabeza">
                <span className="etiqueta">Beneficiarios · reparto fijo</span>
                <span className="etiqueta apagado">{f === "liberada" ? "pagado" : "al liberar"}</span>
              </div>
              <div className="tarjeta-cuerpo lista">
                {vaca.beneficiarios.map((b) => (
                  <div className="lista-item azul" key={b.cuenta}>
                    <div className="quien">
                      <strong>{(b.bps / 100).toLocaleString("es-CR")}%</strong>
                      <Direccion id={b.cuenta} n={8} />
                    </div>
                    <span className="monto" title="Lo que recibe al liberar">
                      {usdc(((vaca.recaudado > vaca.meta ? vaca.recaudado : vaca.meta) * BigInt(b.bps)) / 10_000n)} USDC
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="tarjeta">
              <div className="tarjeta-cabeza">
                <span className="etiqueta">Cordada · quién aportó</span>
                <span className="etiqueta apagado">{aportes.length}</span>
              </div>
              <div className="tarjeta-cuerpo lista">
                {aportes.length === 0 && <span className="apagado">Todavía nadie. ¡Sé la primera persona!</span>}
                {aportes.map((a, i) => (
                  <div className="lista-item" key={a.cuenta}>
                    <span className="posicion">{i + 1}</span>
                    <div className="quien" style={{ flex: 1 }}>
                      <strong>{a.cuenta === w.direccion ? "Vos" : "Aportante"}</strong>
                      <Direccion id={a.cuenta} n={8} />
                    </div>
                    <span className="mono" style={{ fontWeight: 600 }}>
                      {a.monto === 0n ? "reembolsado" : `${usdc(a.monto)} USDC`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <PanelAcciones
            vaca={vaca}
            miAporte={miAporte}
            puedeReembolsar={puedeReembolsar}
            alEscribir={setExtra}
            alTerminar={async () => {
              await recargar();
              await w.refrescar();
            }}
          />
        </div>
      </Seccion>
    </>
  );
}

// ---------------------------------------------------------------------------

type Paso = "inicio" | "aprobando" | "aportando";

function PanelAcciones({
  vaca,
  miAporte,
  puedeReembolsar,
  alEscribir,
  alTerminar,
}: {
  vaca: Vaca;
  miAporte: bigint;
  puedeReembolsar: boolean;
  alEscribir: (monto: bigint) => void;
  alTerminar: () => Promise<void>;
}) {
  const w = useWallet();
  const { avisar, celebrar } = useAvisos();
  const [monto, setMonto] = useState("");
  const [paso, setPaso] = useState<Paso>("inicio");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<{ texto: string; hash: string } | null>(null);

  const ahora = Date.now() / 1000;
  const abierta = vaca.estado === ESTADO.Abierta;
  const aceptaAportes = abierta && ahora < Number(vaca.fecha_limite);
  const soyOrganizador = w.direccion === vaca.organizador;
  const f = fase(vaca);

  const falta = vaca.meta > vaca.recaudado ? vaca.meta - vaca.recaudado : 0n;

  function escribir(texto: string) {
    setMonto(texto);
    try {
      alEscribir(texto ? aUnidades(texto) : 0n);
    } catch {
      alEscribir(0n);
    }
  }

  async function correr(accion: () => Promise<{ hash: string }>, texto: string, titulo = "¡Listo!") {
    setError(null);
    setExito(null);
    setOcupado(true);
    try {
      const r = await accion();
      setExito({ texto, hash: r.hash });
      avisar({ tipo: "ok", titulo, texto, hash: r.hash });
      celebrar();
      alEscribir(0n);
      await alTerminar();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      avisar({ tipo: "error", titulo: "Muuu… algo falló", texto: msg });
    } finally {
      setOcupado(false);
      setPaso("inicio");
    }
  }

  async function aportarFlujo() {
    if (!w.direccion) return w.conectar();
    let unidades: bigint;
    try {
      unidades = aUnidades(monto);
      if (unidades <= 0n) throw new Error();
    } catch {
      return setError("Escribí un monto válido.");
    }
    if (unidades > w.usdc) return setError(`Tenés ${usdc(w.usdc)} USDC; no alcanza.`);
    const yo = w.direccion;
    await correr(async () => {
      // Paso 1: approve (solo si la autorización vigente no alcanza).
      const permitido = await allowanceUsdc(yo, CONTRATOS.vaca);
      if (permitido < unidades) {
        setPaso("aprobando");
        await aprobarUsdc(yo, w.firmar, unidades);
      }
      // Paso 2: el contrato cobra con transfer_from.
      setPaso("aportando");
      const r = await aportar(yo, w.firmar, vaca.id, unidades);
      setMonto("");
      return r;
    }, `Aportaste ${monto} USDC y recibiste ${monto} VACA.`, "¡Aporte recibido!");
  }

  return (
    <aside className="cuadricula" style={{ gap: 20 }}>
      <AvisosWallet />

      {aceptaAportes && (
        <div className="tarjeta grande">
          <div className="tarjeta-cabeza">
            <span className="etiqueta">Aportar</span>
            {w.direccion && <span className="etiqueta apagado">Saldo {usdc(w.usdc)} USDC</span>}
          </div>
          <div className="tarjeta-cuerpo formulario" style={{ gap: 14 }}>
            <div className="campo">
              <label htmlFor="monto">Monto en USDC</label>
              <input
                id="monto"
                inputMode="decimal"
                placeholder="10"
                value={monto}
                onChange={(e) => escribir(e.target.value)}
                disabled={ocupado}
              />
            </div>
            <div className="chips">
              {["5", "10", "25"].map((m) => (
                <button key={m} type="button" className={`chip ${monto === m ? "activo" : ""}`} onClick={() => escribir(m)}>
                  {m} USDC
                </button>
              ))}
              {falta > 0n && (
                <button
                  type="button"
                  className="chip"
                  onClick={() => escribir(usdc(falta, 7).replace(/[^\d.]/g, "").replace(/\.?0+$/, ""))}
                  title="Completa la meta"
                >
                  🏔 Lo que falta ({usdc(falta)})
                </button>
              )}
            </div>
            <div className="pasos">
              <div className={`paso ${paso === "aprobando" ? "activo" : paso === "aportando" ? "hecho" : ""}`}>
                <span className="punto">1</span> Autorizar al contrato (<span className="mono">approve</span>)
              </div>
              <div className={`paso ${paso === "aportando" ? "activo" : ""}`}>
                <span className="punto">2</span> El contrato cobra (<span className="mono">transfer_from</span>)
              </div>
            </div>
            <button className="boton ancho" onClick={aportarFlujo} disabled={ocupado}>
              {!w.direccion
                ? "Conectar wallet"
                : paso === "aprobando"
                  ? "Firmá el approve…"
                  : paso === "aportando"
                    ? "Firmá el aporte…"
                    : "Aportar"}
            </button>
          </div>
        </div>
      )}

      {w.direccion && miAporte > 0n && (
        <div className="tarjeta">
          <div className="tarjeta-cuerpo" style={{ display: "grid", gap: 10 }}>
            <span className="etiqueta">Tu aporte</span>
            <strong style={{ fontSize: 24 }}>{usdc(miAporte)} USDC</strong>
            <span className="apagado" style={{ fontSize: 13 }}>
              Tenés {usdc(miAporte)} VACA como recibo.
            </span>
            {puedeReembolsar && (
              <button
                className="boton verde ancho"
                disabled={ocupado}
                onClick={() =>
                  correr(
                    () => reembolsar(w.direccion!, w.firmar, vaca.id),
                    `Te devolvimos ${usdc(miAporte)} USDC.`,
                  )
                }
              >
                Recuperar mi plata
              </button>
            )}
          </div>
        </div>
      )}

      {soyOrganizador && abierta && (
        <div className="tarjeta">
          <div className="tarjeta-cabeza">
            <span className="etiqueta">Panel del organizador</span>
          </div>
          <div className="tarjeta-cuerpo" style={{ display: "grid", gap: 10 }}>
            {f === "cumbre" ? (
              <>
                <span style={{ fontSize: 14 }}>
                  ¡Cumbre alcanzada! Al liberar, el contrato reparte {usdc(vaca.recaudado)} USDC entre
                  los beneficiarios.
                </span>
                <button
                  className="boton verde ancho"
                  disabled={ocupado}
                  onClick={() =>
                    correr(() => liberar(w.direccion!, w.firmar, vaca.id), "Los fondos se repartieron entre los beneficiarios.", "¡Cumbre! Fondos liberados")
                  }
                >
                  Liberar y repartir
                </button>
              </>
            ) : (
              <span className="apagado" style={{ fontSize: 14 }}>
                Vas a poder liberar cuando se llegue a la meta.
              </span>
            )}
            {f !== "abandonada" && (
              <button
                className="boton peligro ancho"
                disabled={ocupado}
                onClick={() => {
                  if (confirm("¿Cancelar la vaca? Se abren los reembolsos y no hay vuelta atrás.")) {
                    correr(() => cancelar(w.direccion!, w.firmar, vaca.id), "Vaca cancelada. Ya se puede reembolsar.");
                  }
                }}
              >
                Cancelar vaca
              </button>
            )}
          </div>
        </div>
      )}

      {!aceptaAportes && f !== "liberada" && miAporte === 0n && (
        <div className="aviso">
          {puedeReembolsar
            ? "Esta vaca está en reembolsos: cada aportante puede recuperar lo suyo."
            : "Esta vaca ya no recibe aportes."}
        </div>
      )}

      {f === "liberada" && (
        <div className="aviso ok">
          Cumbre: {usdc(vaca.recaudado)} USDC repartidos entre los beneficiarios.{" "}
          <Link to="/transparencia">Ver en la bitácora →</Link>
        </div>
      )}

      {error && <div className="aviso error">{error}</div>}
      {exito && (
        <div className="aviso ok">
          {exito.texto}{" "}
          <a href={expert.tx(exito.hash)} target="_blank" rel="noreferrer">
            Ver en Stellar Expert ↗
          </a>
        </div>
      )}
    </aside>
  );
}
