import { StrKey } from "@stellar/stellar-sdk";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AvisosWallet, Seccion } from "../components";
import { aUnidades } from "../lib/formato";
import { estadoCuenta } from "../lib/stellar";
import { crearVaca } from "../lib/vaca";
import { useWallet } from "../lib/wallet";
import { Cresta } from "../vaquita/Paisaje";
import { Vaquita } from "../vaquita/Vaquita";

interface Fila {
  cuenta: string;
  porcentaje: string;
}

function enUnaSemana(): string {
  const d = new Date(Date.now() + 7 * 86_400_000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function Crear() {
  const w = useWallet();
  const ir = useNavigate();
  const [titulo, setTitulo] = useState("");
  const [meta, setMeta] = useState("");
  const [limite, setLimite] = useState(enUnaSemana());
  const [filas, setFilas] = useState<Fila[]>([{ cuenta: "", porcentaje: "100" }]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suma = filas.reduce((s, f) => s + (Number(f.porcentaje) || 0), 0);

  function cambiar(i: number, campo: keyof Fila, valor: string) {
    setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));
  }

  function validar(): string | null {
    if (!titulo.trim() || titulo.length > 64) return "El título debe tener entre 1 y 64 caracteres.";
    try {
      if (aUnidades(meta) <= 0n) return "La meta tiene que ser mayor a 0.";
    } catch {
      return "La meta no es un número válido.";
    }
    if (new Date(limite).getTime() <= Date.now()) return "La fecha límite tiene que ser futura.";
    const vistas = new Set<string>();
    for (const f of filas) {
      const c = f.cuenta.trim();
      if (!StrKey.isValidEd25519PublicKey(c) && !StrKey.isValidContract(c)) {
        return `"${c || "(vacía)"}" no es una dirección Stellar válida.`;
      }
      if (c === w.direccion) return "El organizador no puede ser beneficiario: la plata nunca pasa por vos.";
      if (vistas.has(c)) return "Hay un beneficiario repetido.";
      vistas.add(c);
      if (!(Number(f.porcentaje) > 0)) return "Cada beneficiario necesita un porcentaje mayor a 0.";
    }
    if (Math.abs(suma - 100) > 1e-9) return `Los porcentajes suman ${suma}%, tienen que sumar 100%.`;
    return null;
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!w.direccion) return w.conectar();
    const problema = validar();
    if (problema) return setError(problema);

    // Un beneficiario sin trustline a USDC no puede recibir el pago y
    // `liberar` fallaría. Lo avisamos antes de crear la vaca.
    setEnviando(true);
    for (const f of filas) {
      const c = f.cuenta.trim();
      if (c.startsWith("G") && !(await estadoCuenta(c)).tieneTrustline) {
        setEnviando(false);
        return setError(
          `El beneficiario ${c.slice(0, 6)}… no tiene USDC activado (trustline), así que no podría recibir el pago. Pedile que pase por el Campamento base.`,
        );
      }
    }

    // Convertimos porcentajes a puntos básicos; el último absorbe el redondeo.
    let acumulado = 0;
    const beneficiarios = filas.map((f, i) => {
      const bps =
        i === filas.length - 1 ? 10_000 - acumulado : Math.round(Number(f.porcentaje) * 100);
      acumulado += bps;
      return { cuenta: f.cuenta.trim(), bps };
    });

    try {
      const r = await crearVaca(w.direccion, w.firmar, {
        titulo: titulo.trim(),
        meta: aUnidades(meta),
        fechaLimite: Math.floor(new Date(limite).getTime() / 1000),
        beneficiarios,
      });
      ir(`/vaca/${r.valor}?tx=${r.hash}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <section className="heroe">
        <div className="contenedor">
          <Link to="/" className="volver">
            ← Volver a la montaña
          </Link>
          <h1>Nueva expedición</h1>
          <p>
            Definí la cumbre (meta), hasta cuándo se puede aportar y a quién va la plata. Estas
            reglas quedan grabadas en el contrato y <strong>no se pueden cambiar después</strong>.
          </p>
        </div>
        <div className="heroe-mascota"><Vaquita tamano={120} /></div>
        <Cresta />
      </section>

      <Seccion>
        <div className="cuadricula dos">
          <form className="tarjeta grande tarjeta-cuerpo formulario" onSubmit={enviar}>
            <AvisosWallet />

            <div className="campo">
              <label htmlFor="titulo">Nombre de la vaca</label>
              <input
                id="titulo"
                placeholder="Paseo a Monteverde"
                maxLength={64}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
              />
            </div>

            <div className="cuadricula" style={{ gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div className="campo">
                <label htmlFor="meta">Meta (USDC)</label>
                <input
                  id="meta"
                  inputMode="decimal"
                  placeholder="300"
                  value={meta}
                  onChange={(e) => setMeta(e.target.value)}
                />
              </div>
              <div className="campo">
                <label htmlFor="limite">Fecha límite</label>
                <input
                  id="limite"
                  type="datetime-local"
                  value={limite}
                  onChange={(e) => setLimite(e.target.value)}
                />
              </div>
            </div>

            <div className="campo">
              <label>Beneficiarios · reparto al liberar</label>
              <span className="ayuda">
                Cuentas que reciben la plata cuando se llega a la meta (hotel, buseta, la persona
                del regalo…). Máximo 5. Los porcentajes deben sumar 100%.
              </span>
              <div className="lista" style={{ marginTop: 6 }}>
                {filas.map((f, i) => (
                  <div className="beneficiario" key={i}>
                    <input
                      className="mono"
                      placeholder="G… dirección del beneficiario"
                      value={f.cuenta}
                      onChange={(e) => cambiar(i, "cuenta", e.target.value)}
                    />
                    <input
                      inputMode="decimal"
                      value={f.porcentaje}
                      onChange={(e) => cambiar(i, "porcentaje", e.target.value)}
                      aria-label="Porcentaje"
                    />
                    <button
                      type="button"
                      className="boton secundario chico"
                      disabled={filas.length === 1}
                      onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))}
                      aria-label="Quitar"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="fila" style={{ marginTop: 4 }}>
                <button
                  type="button"
                  className="boton secundario chico"
                  disabled={filas.length >= 5}
                  onClick={() => setFilas((fs) => [...fs, { cuenta: "", porcentaje: "0" }])}
                >
                  + Agregar beneficiario
                </button>
                <span className={`etiqueta ${suma === 100 ? "" : "apagado"}`} style={suma === 100 ? { color: "var(--verde)" } : {}}>
                  Total {suma}%
                </span>
              </div>
            </div>

            {error && <div className="aviso error">{error}</div>}

            <button className="boton ancho" disabled={enviando}>
              {!w.direccion ? "Conectar wallet para crear" : enviando ? "Firmando y enviando…" : "Crear vaca en Stellar"}
            </button>
          </form>

          <aside className="tarjeta" style={{ padding: 20, display: "grid", gap: 14 }}>
            <span className="etiqueta" style={{ color: "var(--azul)" }}>
              Lo que el contrato garantiza
            </span>
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, fontSize: 14 }}>
              <li>Nadie puede cambiar la meta, la fecha ni los beneficiarios.</li>
              <li>Vos (organizador) solo podés liberar si se llegó a la meta.</li>
              <li>Al liberar, la plata va directo a los beneficiarios, nunca a vos.</li>
              <li>Si no se llega a la meta o cancelás, cada quien recupera lo suyo.</li>
              <li>Si no liberás en 7 días tras la fecha límite, se abren los reembolsos.</li>
            </ul>
            <span className="apagado" style={{ fontSize: 13, lineHeight: 1.5 }}>
              ¿Necesitás una cuenta de prueba para el beneficiario? Creá una en el{" "}
              <a href="https://lab.stellar.org/account/create?$=network$id=testnet" target="_blank" rel="noreferrer">
                Stellar Lab
              </a>
              .
            </span>
          </aside>
        </div>
      </Seccion>
    </>
  );
}
