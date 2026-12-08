import { Link } from "react-router-dom";
import { AvisosWallet, Cargando, Seccion, TarjetaVaca, useCarga } from "../components";
import { usdc } from "../lib/formato";
import { custodia, fase, listarVacas } from "../lib/vaca";

export default function Inicio() {
  const { datos, error, cargando } = useCarga(async () => {
    const [vacas, enCustodia] = await Promise.all([listarVacas(), custodia()]);
    return { vacas, enCustodia };
  });

  const vacas = datos?.vacas ?? [];
  const activas = vacas.filter((v) => ["abierta", "cumbre"].includes(fase(v)));
  const cerradas = vacas.filter((v) => !["abierta", "cumbre"].includes(fase(v)));
  const cumbres = vacas.filter((v) => fase(v) === "liberada").length;

  return (
    <>
      <section className="heroe">
        <div className="contenedor">
          <div className="heroe-arriba">
            <span className="pastilla">Stellar Testnet · USDC</span>
            <Link to="/transparencia" className="boton secundario chico">
              Ver bitácora pública →
            </Link>
          </div>
          <span className="etiqueta">Campamento base · La Vaca</span>
          <h1>Hacer una vaca sin tener que confiarle la plata a nadie</h1>
          <p>
            Juntá plata para el paseo, el regalo o la cuota del equipo. El dinero queda en un
            contrato, solo puede ir a los beneficiarios que se fijaron al inicio y, si no se llega a
            la meta, cada quien recupera exactamente lo suyo.
          </p>
          <div className="datos">
            <div className="dato">
              <span className="etiqueta">Expediciones</span>
              <strong>{datos ? vacas.length : "—"}</strong>
              <span className="sub">{activas.length} activas</span>
            </div>
            <div className="dato">
              <span className="etiqueta">En custodia</span>
              <strong>{datos ? usdc(datos.enCustodia) : "—"} USDC</strong>
              <span className="sub">dentro del contrato</span>
            </div>
            <div className="dato">
              <span className="etiqueta">Cumbres</span>
              <strong>{datos ? cumbres : "—"}</strong>
              <span className="sub">vacas liberadas</span>
            </div>
          </div>
        </div>
      </section>

      <Seccion>
        <div style={{ display: "grid", gap: 16, marginBottom: 24 }}>
          <AvisosWallet />
        </div>

        <div className="titulo-seccion">
          <h2>Expediciones activas</h2>
          <Link to="/crear" className="boton">
            + Nueva vaca
          </Link>
        </div>

        {cargando && <Cargando />}
        {error && <div className="aviso error">No se pudo leer el contrato: {error}</div>}

        {datos && activas.length === 0 && (
          <div className="tarjeta vacio">
            <span className="etiqueta apagado">Sin expediciones activas</span>
            <p>Todavía nadie salió a la montaña. Armá la primera vaca.</p>
            <Link to="/crear" className="boton">
              Crear vaca
            </Link>
          </div>
        )}

        <div className="cuadricula tarjetas">
          {activas.map((v) => (
            <TarjetaVaca key={v.id} vaca={v} />
          ))}
        </div>

        {cerradas.length > 0 && (
          <>
            <div className="titulo-seccion" style={{ marginTop: 48 }}>
              <h2>Expediciones cerradas</h2>
            </div>
            <div className="cuadricula tarjetas">
              {cerradas.map((v) => (
                <TarjetaVaca key={v.id} vaca={v} />
              ))}
            </div>
          </>
        )}

        <div className="cuadricula tarjetas" style={{ marginTop: 56 }}>
          <Regla n="01" titulo="Approve + cobro">
            Autorizás al contrato con <code>approve</code> y él cobra con <code>transfer_from</code>.
            Nadie puede usar tu autorización sin tu firma.
          </Regla>
          <Regla n="02" titulo="Solo a los beneficiarios">
            Al liberar, el contrato reparte por porcentaje a las cuentas fijadas al crear. El
            organizador no puede ser beneficiario.
          </Regla>
          <Regla n="03" titulo="Si no se llega, se devuelve">
            Vence sin meta, se cancela o el organizador no libera en 7 días: cada quien reclama lo
            suyo.
          </Regla>
          <Regla n="04" titulo="Recibo VACA">
            Cada aporte acuña tokens VACA 1:1. Solo el contrato puede acuñarlos y se queman al
            devolverte la plata.
          </Regla>
        </div>
      </Seccion>
    </>
  );
}

function Regla({ n, titulo, children }: { n: string; titulo: string; children: React.ReactNode }) {
  return (
    <div className="tarjeta" style={{ padding: 20, display: "grid", gap: 8 }}>
      <span className="etiqueta" style={{ color: "var(--azul)" }}>
        Regla {n}
      </span>
      <strong style={{ fontSize: 17 }}>{titulo}</strong>
      <p className="apagado" style={{ margin: 0, lineHeight: 1.55, fontSize: 14 }}>
        {children}
      </p>
    </div>
  );
}
