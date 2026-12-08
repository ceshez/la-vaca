import { useState } from "react";
import { Link } from "react-router-dom";
import { Cargando, Direccion, Seccion, useCarga } from "../components";
import { CONTRATOS, expert } from "../lib/config";
import { corta, fechaHora, usdc } from "../lib/formato";
import { leer, saldoUsdc } from "../lib/stellar";
import { custodia, listarVacas, movimientos, type TipoMovimiento } from "../lib/vaca";
import { Cresta } from "../vaquita/Paisaje";
import { Vaquita } from "../vaquita/Vaquita";

const NOMBRE: Record<TipoMovimiento, { texto: string; color: string; signo: string }> = {
  vaca_creada: { texto: "Vaca creada", color: "var(--apagado)", signo: "meta" },
  aporte: { texto: "Aporte", color: "var(--azul)", signo: "+" },
  pago: { texto: "Pago a beneficiario", color: "var(--verde)", signo: "−" },
  liberada: { texto: "Vaca liberada", color: "var(--verde)", signo: "total" },
  cancelada: { texto: "Vaca cancelada", color: "var(--rojo)", signo: "" },
  reembolso: { texto: "Reembolso", color: "#c25300", signo: "−" },
};

type Filtro = "todos" | "dinero";

export default function Transparencia() {
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [saldo, declarada, vacas, recibos, bitacora] = await Promise.all([
      saldoUsdc(CONTRATOS.vaca),
      custodia(),
      listarVacas(),
      leer<bigint>(CONTRATOS.recibo, "total_supply"),
      movimientos(),
    ]);
    const suma = (f: (v: (typeof vacas)[number]) => bigint) => vacas.reduce((s, v) => s + f(v), 0n);
    return {
      saldo,
      declarada,
      recibos,
      bitacora,
      aportado: suma((v) => v.recaudado),
      devuelto: suma((v) => v.devuelto),
      repartido: suma((v) => (v.estado === 1 ? v.recaudado - v.devuelto : 0n)),
      vacas: vacas.length,
    };
  });

  const cuadra = datos ? datos.saldo === datos.declarada : null;
  const filas =
    datos?.bitacora.lista.filter((m) =>
      filtro === "todos" ? true : ["aporte", "pago", "reembolso"].includes(m.tipo),
    ) ?? [];

  return (
    <>
      <section className="heroe">
        <div className="contenedor">
          <div className="heroe-arriba">
            <span className="pastilla">Transparencia</span>
            <a className="boton secundario chico" href={expert.contrato(CONTRATOS.vaca)} target="_blank" rel="noreferrer">
              Contrato en Stellar Expert ↗
            </a>
          </div>
          <h1>Bitácora de la expedición</h1>
          <p>
            Cada USDC que entra o sale del contrato, con el enlace a su transacción en Stellar
            Expert. No hace falta confiar en nosotros: comparalo vos.
          </p>
        </div>
        <div className="heroe-mascota"><Vaquita tamano={120} modo="feliz" /></div>
        <Cresta />
      </section>

      <Seccion>
        {cargando && !datos && <Cargando />}
        {error && <div className="aviso error">No se pudo leer la cadena: {error}</div>}

        {datos && (
          <div className="cuadricula" style={{ gap: 32 }}>
            <div className="tarjeta grande">
              <div className="tarjeta-cabeza">
                <span className="etiqueta">Saldo del contrato</span>
                <span className={`sello ${cuadra ? "ok" : "mal"}`}>
                  {cuadra ? "✓ Cuadra" : "✗ No cuadra"}
                </span>
              </div>
              <div className="cifras">
                <div className="cifra">
                  <span className="etiqueta">Saldo real USDC</span>
                  <strong>{usdc(datos.saldo)}</strong>
                  <span className="apagado" style={{ fontSize: 13 }}>
                    <code>balance()</code> del contrato USDC
                  </span>
                </div>
                <div className="cifra">
                  <span className="etiqueta">Custodia declarada</span>
                  <strong>{usdc(datos.declarada)}</strong>
                  <span className="apagado" style={{ fontSize: 13 }}>
                    <code>custodia()</code> de La Vaca
                  </span>
                </div>
                <div className="cifra">
                  <span className="etiqueta">Recibos VACA vivos</span>
                  <strong>{usdc(datos.recibos)}</strong>
                  <span className="apagado" style={{ fontSize: 13 }}>
                    aportes no devueltos
                  </span>
                </div>
              </div>
            </div>

            <div className="cifras">
              <Cifra titulo="Aportado histórico" valor={`${usdc(datos.aportado)} USDC`} sub={`en ${datos.vacas} vacas`} />
              <Cifra titulo="Repartido a beneficiarios" valor={`${usdc(datos.repartido)} USDC`} sub="vacas liberadas" />
              <Cifra titulo="Devuelto a aportantes" valor={`${usdc(datos.devuelto)} USDC`} sub="reembolsos" />
            </div>

            <div className="tarjeta">
              <div className="tarjeta-cabeza">
                <span className="etiqueta">Contratos</span>
              </div>
              <div className="tarjeta-cuerpo lista">
                <ContratoFila nombre="La Vaca" detalle="Custodia y reparte" id={CONTRATOS.vaca} />
                <ContratoFila nombre="Token VACA" detalle="Recibos · solo La Vaca acuña" id={CONTRATOS.recibo} />
                <ContratoFila nombre="USDC (Circle, testnet)" detalle="Stellar Asset Contract" id={CONTRATOS.usdc} />
              </div>
            </div>

            <div className="tarjeta grande">
              <div className="tarjeta-cabeza">
                <span className="etiqueta">Movimientos · {filas.length}</span>
                <div className="fila" style={{ gap: 6 }}>
                  <button
                    className={`boton chico ${filtro === "todos" ? "" : "secundario"}`}
                    onClick={() => setFiltro("todos")}
                  >
                    Todos
                  </button>
                  <button
                    className={`boton chico ${filtro === "dinero" ? "" : "secundario"}`}
                    onClick={() => setFiltro("dinero")}
                  >
                    Solo dinero
                  </button>
                  <button className="boton secundario chico" onClick={recargar} disabled={cargando}>
                    ↻
                  </button>
                </div>
              </div>
              <div className="tabla-scroll">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Movimiento</th>
                      <th>Vaca</th>
                      <th>Cuenta</th>
                      <th style={{ textAlign: "right" }}>USDC</th>
                      <th>Transacción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.length === 0 && (
                      <tr>
                        <td colSpan={6} className="apagado">
                          Todavía no hay movimientos.
                        </td>
                      </tr>
                    )}
                    {filas.map((m) => {
                      const n = NOMBRE[m.tipo] ?? { texto: m.tipo, color: "var(--tinta)", signo: "" };
                      return (
                        <tr key={m.clave}>
                          <td className="mono">{fechaHora(m.fecha)}</td>
                          <td>
                            <strong style={{ color: n.color }}>{n.texto}</strong>
                          </td>
                          <td>
                            <Link to={`/vaca/${m.vaca}`} className="mono">
                              #{String(m.vaca).padStart(2, "0")}
                            </Link>
                          </td>
                          <td>{m.cuenta ? <Direccion id={m.cuenta} /> : <span className="apagado">—</span>}</td>
                          <td className="mono" style={{ textAlign: "right", fontWeight: 600 }}>
                            {m.monto !== undefined
                              ? `${n.signo === "+" || n.signo === "−" ? n.signo : ""}${usdc(m.monto)}`
                              : "—"}
                            {n.signo === "meta" && <span className="apagado"> meta</span>}
                          </td>
                          <td>
                            <a className="mono" href={expert.tx(m.hash)} target="_blank" rel="noreferrer">
                              {corta(m.hash, 6)} ↗
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="tarjeta-cuerpo apagado" style={{ fontSize: 13, borderTop: "1px solid var(--linea)" }}>
                Los eventos se leen del RPC de Soroban (guarda ~7 días, desde el ledger{" "}
                <span className="mono">{datos.bitacora.desdeLedger.toLocaleString("es-CR")}</span>). El
                historial completo siempre está en{" "}
                <a href={expert.contrato(CONTRATOS.vaca)} target="_blank" rel="noreferrer">
                  Stellar Expert
                </a>
                .
              </div>
            </div>
          </div>
        )}
      </Seccion>
    </>
  );
}

function Cifra({ titulo, valor, sub }: { titulo: string; valor: string; sub: string }) {
  return (
    <div className="tarjeta cifra">
      <span className="etiqueta">{titulo}</span>
      <strong style={{ fontSize: 24 }}>{valor}</strong>
      <span className="apagado" style={{ fontSize: 13 }}>
        {sub}
      </span>
    </div>
  );
}

function ContratoFila({ nombre, detalle, id }: { nombre: string; detalle: string; id: string }) {
  return (
    <div className="lista-item azul">
      <div className="quien">
        <strong>{nombre}</strong>
        <span>{detalle}</span>
      </div>
      <a className="mono" href={expert.contrato(id)} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>
        {corta(id, 6)} ↗
      </a>
    </div>
  );
}
