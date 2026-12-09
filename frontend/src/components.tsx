import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { CONTRATOS, expert } from "./lib/config";
import { altitud, corta, CUMBRE_M, porcentaje, relativo, usdc } from "./lib/formato";
import { CLASE_FASE, fase, TEXTO_FASE, type Fase, type Vaca } from "./lib/vaca";
import { useWallet } from "./lib/wallet";
import { Montana } from "./vaquita/Montana";
import { Vaquita, type Modo } from "./vaquita/Vaquita";

/** Carga asíncrona con recarga manual. */
export function useCarga<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cargar = useCallback(fn, deps);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      setDatos(await cargar());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, [cargar]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { datos, error, cargando, recargar };
}

// ---------------------------------------------------------------------------

export function Encabezado() {
  const w = useWallet();
  return (
    <header className="barra">
      <div className="contenedor">
        <Link to="/" className="marca">
          <Logo />
          <span className="marca-nombre">La Vaca</span>
          <span className="marca-sep oculto-movil" />
          <span className="etiqueta oculto-movil">Vaquitas on-chain</span>
        </Link>
        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "activo" : "")}>
            Expediciones
          </NavLink>
          <NavLink to="/crear" className={({ isActive }) => (isActive ? "activo" : "")}>
            Crear
          </NavLink>
          <NavLink to="/transparencia" className={({ isActive }) => (isActive ? "activo" : "")}>
            Transparencia
          </NavLink>
          <NavLink to="/campamento" className={({ isActive }) => (isActive ? "activo" : "")}>
            Campamento base
          </NavLink>
        </nav>
        {w.direccion ? (
          <button className="boton secundario chico" onClick={w.desconectar} title="Desconectar">
            <span className="mono">{corta(w.direccion)}</span>
            <span className="apagado">· {usdc(w.usdc)} USDC</span>
          </button>
        ) : (
          <button className="boton" onClick={w.conectar} disabled={w.conectando}>
            <IconoWallet /> {w.conectando ? "Conectando…" : "Conectar wallet"}
          </button>
        )}
      </div>
    </header>
  );
}

export function Pie() {
  return (
    <footer className="pie">
      <div className="contenedor">
        <span>
          <strong>La Vaca</strong> · crowdfunding todo-o-nada en Stellar Testnet
        </span>
        <span className="mono apagado">
          Contrato{" "}
          <a href={expert.contrato(CONTRATOS.vaca)} target="_blank" rel="noreferrer">
            {corta(CONTRATOS.vaca, 6)}
          </a>
        </span>
      </div>
    </footer>
  );
}

export function AvisosWallet() {
  const w = useWallet();
  if (!w.instalada) {
    return (
      <div className="aviso naranja">
        Necesitás la extensión <a href="https://www.freighter.app/">Freighter</a> para firmar.
        Podés ver todo sin ella.
      </div>
    );
  }
  if (w.direccion && w.redIncorrecta) {
    return <div className="aviso error">Tu Freighter no está en Testnet. Cambiá la red en la extensión.</div>;
  }
  if (w.direccion && w.cuenta && (!w.cuenta.existe || !w.cuenta.tieneTrustline)) {
    return (
      <div className="aviso naranja">
        Tu cuenta todavía no está lista para usar USDC. Pasá por el{" "}
        <Link to="/campamento">Campamento base</Link> (2 minutos).
      </div>
    );
  }
  return null;
}

// ---------------------------------------------------------------------------

/** Cómo se siente la vaquita según la fase de la vaca. */
export function modoVaca(f: Fase): Modo {
  if (f === "cumbre" || f === "liberada") return "feliz";
  if (f === "cancelada" || f === "vencida" || f === "abandonada") return "triste";
  return "camina";
}

export function Altimetro({
  vaca,
  compacta = false,
  extra = 0n,
}: {
  vaca: Vaca;
  compacta?: boolean;
  /** Aporte que se está escribiendo: dibuja una vaquita fantasma más arriba. */
  extra?: bigint;
}) {
  const f = fase(vaca);
  const neto = vaca.recaudado - vaca.devuelto;
  const pct = porcentaje(vaca.recaudado, vaca.meta);
  const pctPrevia = extra > 0n ? porcentaje(vaca.recaudado + extra, vaca.meta) : undefined;
  return (
    <div className="altimetro">
      <Montana
        progreso={pct / 100}
        previa={pctPrevia !== undefined ? pctPrevia / 100 : undefined}
        modo={modoVaca(f)}
        compacta={compacta}
        metros={altitud(vaca.recaudado, vaca.meta)}
        etiqueta={compacta ? undefined : `${Math.round(pct)}% de la meta`}
      />
      <div className="altimetro-pie">
        <span>
          {altitud(vaca.recaudado, vaca.meta).toLocaleString("es-CR")} m / {CUMBRE_M.toLocaleString("es-CR")} m
          {pct > 100 && (
            <strong style={{ color: "var(--pasto-oscuro)" }}> · ¡{Math.round(pct)}% de la meta!</strong>
          )}
          {pctPrevia !== undefined && (
            <strong style={{ color: "var(--azul)" }}>
              {" "}
              → {altitud(vaca.recaudado + extra, vaca.meta).toLocaleString("es-CR")} m con tu aporte
            </strong>
          )}
        </span>
        <span>
          {usdc(f === "liberada" ? vaca.recaudado : neto)} / {usdc(vaca.meta, 0)} USDC
        </span>
      </div>
    </div>
  );
}

export function PastillaFase({ f }: { f: Fase }) {
  return <span className={`pastilla ${CLASE_FASE[f]}`}>{TEXTO_FASE[f]}</span>;
}

export function TarjetaVaca({ vaca }: { vaca: Vaca }) {
  const f = fase(vaca);
  return (
    <Link to={`/vaca/${vaca.id}`} className="tarjeta vaca-tarjeta">
      <div className="fila">
        <span className="etiqueta apagado">Expedición {String(vaca.id).padStart(2, "0")}</span>
        <PastillaFase f={f} />
      </div>
      <h3>{vaca.titulo}</h3>
      <Altimetro vaca={vaca} compacta />
      <div className="fila">
        <span className="etiqueta apagado">
          {f === "abierta" || f === "cumbre" ? `Cierra ${relativo(vaca.fecha_limite)}` : `Cerró ${relativo(vaca.fecha_limite)}`}
        </span>
        <span className="etiqueta apagado">{vaca.beneficiarios.length} beneficiario(s)</span>
      </div>
    </Link>
  );
}

export function Direccion({ id, n = 6 }: { id: string; n?: number }) {
  return (
    <a className="mono" href={expert.cuenta(id)} target="_blank" rel="noreferrer" title={id}>
      {corta(id, n)}
    </a>
  );
}

export function Cargando({ texto = "Leyendo la cadena…" }: { texto?: string }) {
  return <p className="etiqueta apagado carga">{texto}</p>;
}

export function Seccion({ children }: { children: ReactNode }) {
  return (
    <section className="seccion">
      <div className="contenedor">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------------------

export function Logo() {
  return <Vaquita soloCabeza tamano={26} muge={false} />;
}

function IconoWallet() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="1.5" y="3.5" width="13" height="10" />
      <path d="M10 8.5h4.5" />
    </svg>
  );
}
