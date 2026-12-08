/** Notificaciones flotantes con la vaquita y confeti pixel para celebrar. */
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Vaquita } from "../vaquita/Vaquita";
import { expert } from "./config";

interface Aviso {
  id: number;
  tipo: "ok" | "error" | "info";
  titulo: string;
  texto?: string;
  hash?: string;
}

interface Avisos {
  avisar: (a: Omit<Aviso, "id">) => void;
  celebrar: () => void;
}

const Contexto = createContext<Avisos | null>(null);
const COLORES_CONFETI = ["#1f3bff", "#ffc83d", "#ff9fb8", "#00a540", "#ff8a3d", "#5ec8ff"];

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Aviso[]>([]);
  const [confeti, setConfeti] = useState(0);

  const cerrar = useCallback((id: number) => setLista((l) => l.filter((a) => a.id !== id)), []);

  const avisar = useCallback(
    (a: Omit<Aviso, "id">) => {
      const id = Date.now() + Math.random();
      setLista((l) => [...l.slice(-2), { ...a, id }]);
      window.setTimeout(() => cerrar(id), a.tipo === "error" ? 9000 : 7000);
    },
    [cerrar],
  );

  const celebrar = useCallback(() => {
    setConfeti((c) => c + 1);
    window.setTimeout(() => setConfeti(0), 2600);
  }, []);

  return (
    <Contexto.Provider value={{ avisar, celebrar }}>
      {children}
      {confeti > 0 && (
        <div className="confeti" key={confeti} aria-hidden>
          {Array.from({ length: 70 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${Math.random() * 100}%`,
                background: COLORES_CONFETI[i % COLORES_CONFETI.length],
                animationDelay: `${Math.random() * 0.5}s`,
                animationDuration: `${1.4 + Math.random() * 1.1}s`,
                width: i % 3 ? 8 : 12,
                height: i % 3 ? 8 : 12,
              }}
            />
          ))}
        </div>
      )}
      <div className="avisos" aria-live="polite">
        {lista.map((a) => (
          <div key={a.id} className={`aviso-flotante ${a.tipo}`}>
            <Vaquita
              tamano={46}
              modo={a.tipo === "ok" ? "feliz" : a.tipo === "error" ? "triste" : "quieta"}
              muge={false}
            />
            <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
              <strong>{a.titulo}</strong>
              {a.texto && <span style={{ fontSize: 13 }}>{a.texto}</span>}
              {a.hash && (
                <a href={expert.tx(a.hash)} target="_blank" rel="noreferrer" className="etiqueta">
                  Ver en Stellar Expert ↗
                </a>
              )}
            </div>
            <button className="cerrar" onClick={() => cerrar(a.id)} aria-label="Cerrar">
              ×
            </button>
          </div>
        ))}
      </div>
    </Contexto.Provider>
  );
}

export function useAvisos(): Avisos {
  const c = useContext(Contexto);
  if (!c) throw new Error("useAvisos fuera de ProveedorAvisos");
  return c;
}
