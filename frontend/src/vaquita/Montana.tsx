import { useEffect, useRef, useState } from "react";
import { CUMBRE_M } from "../lib/formato";
import { VaquitaSVG, VISTA_VAQUITA, type Modo } from "./Vaquita";

/*
 * La montaña se arma con una lista de escalones. Todo lo demás (la vaquita,
 * el sendero dorado, las banderas, la nieve y la cumbre) se calcula de esos
 * mismos escalones, así que siempre coinciden.
 */

const SUELO = 134;
const INICIO_X = 16;
const ANCHO_ESCALON = 24;
const ALTO_ESCALON = 8;
const ESCALONES = 11;
const ANCHO_CUMBRE = 48;

interface Escalon {
  x0: number;
  x1: number;
  y: number;
}

/** Subida: 11 escalones y después la meseta de la cumbre. */
const SUBIDA: Escalon[] = Array.from({ length: ESCALONES }, (_, i) => ({
  x0: INICIO_X + i * ANCHO_ESCALON,
  x1: INICIO_X + (i + 1) * ANCHO_ESCALON,
  y: SUELO - (i + 1) * ALTO_ESCALON,
}));
const CUMBRE: Escalon = {
  x0: INICIO_X + ESCALONES * ANCHO_ESCALON,
  x1: INICIO_X + ESCALONES * ANCHO_ESCALON + ANCHO_CUMBRE,
  y: SUELO - (ESCALONES + 2) * ALTO_ESCALON,
};
/** Bajada por el otro lado, hasta el borde. */
const BAJADA: Escalon[] = Array.from({ length: 4 }, (_, i) => ({
  x0: CUMBRE.x1 + i * 18,
  x1: CUMBRE.x1 + (i + 1) * 18,
  y: CUMBRE.y + (i + 1) * 12,
}));
const CAMINO = [...SUBIDA, CUMBRE];

const POLIGONO = [
  `0,${SUELO}`,
  `${INICIO_X},${SUELO}`,
  ...[...CAMINO, ...BAJADA].flatMap((e) => [`${e.x0},${e.y}`, `${e.x1},${e.y}`]),
  `400,${BAJADA[BAJADA.length - 1].y}`,
  `400,${SUELO}`,
].join(" ");

/** Recorrido horizontal de la vaquita: del primer escalón al centro de la cumbre. */
const X_INICIO = SUBIDA[0].x0 + 8;
const X_CUMBRE = (CUMBRE.x0 + CUMBRE.x1) / 2 - 6;

function techoEn(x: number): number {
  if (x < SUBIDA[0].x0) return SUELO;
  for (const e of CAMINO) if (x < e.x1) return e.y;
  return CUMBRE.y;
}

function posicion(t: number) {
  const x = X_INICIO + (X_CUMBRE - X_INICIO) * Math.max(0, Math.min(1, t));
  return { x, y: techoEn(x) };
}

/** Sendero dorado pegado a cada escalón, hasta donde llegó la vaquita. */
function sendero(t: number): string {
  const fin = posicion(t);
  const pts = [`${X_INICIO},${techoEn(X_INICIO)}`];
  for (const e of CAMINO) {
    if (e.x0 > X_INICIO) {
      if (e.x0 > fin.x) break;
      pts.push(`${e.x0},${e.y + ALTO_ESCALON}`, `${e.x0},${e.y}`);
    }
    if (e.x1 >= fin.x) break;
    pts.push(`${e.x1},${e.y}`);
  }
  pts.push(`${fin.x},${fin.y}`);
  return pts.join(" ");
}

const ANCHO_VACA = 40;
const ESCALA = ANCHO_VACA / VISTA_VAQUITA.w;
const CAMPAMENTOS = [0.25, 0.5, 0.75];

/** Anima un número hacia su objetivo, para que la vaquita suba escalón por escalón. */
function useAnimado(objetivo: number, ms = 1600) {
  const [valor, setValor] = useState(0);
  const actual = useRef(0);
  const [moviendo, setMoviendo] = useState(false);

  useEffect(() => {
    const origen = actual.current;
    if (Math.abs(objetivo - origen) < 0.0005) return;
    const inicio = performance.now();
    let cuadro = 0;
    setMoviendo(true);
    const paso = (ahora: number) => {
      const k = Math.min(1, (ahora - inicio) / ms);
      const v = origen + (objetivo - origen) * (1 - Math.pow(1 - k, 3));
      actual.current = v;
      setValor(v);
      if (k < 1) cuadro = requestAnimationFrame(paso);
      else setMoviendo(false);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [objetivo, ms]);

  return { valor, moviendo };
}

function Bandera({ x, y, alcanzada, grande = false }: { x: number; y: number; alcanzada: boolean; grande?: boolean }) {
  const alto = grande ? 26 : 14;
  const tela = grande ? 16 : 9;
  return (
    <g className={alcanzada ? "bandera alcanzada" : "bandera"}>
      <rect x={x - 1} y={y - alto} width={2} height={alto} fill="#0a1a4a" />
      <polygon
        points={`${x + 1},${y - alto} ${x + 1 + tela},${y - alto + tela / 2.4} ${x + 1},${y - alto + tela / 1.2}`}
        fill={alcanzada ? (grande ? "#00a540" : "#ffc83d") : "#ffffff"}
        stroke="#0a1a4a"
        strokeWidth={1.5}
      />
    </g>
  );
}

function Nube({ x, y, clase }: { x: number; y: number; clase: string }) {
  return (
    <g className={clase} transform={`translate(${x} ${y})`}>
      <rect x={6} y={0} width={14} height={4} fill="#fff" />
      <rect x={0} y={4} width={30} height={6} fill="#fff" />
      <rect x={22} y={2} width={6} height={2} fill="#fff" />
    </g>
  );
}

const COLORES_FUEGO = ["#ff4d6d", "#ffc83d", "#1f3bff", "#00a540", "#ff8a3d", "#5ec8ff"];

/** Fuegos artificiales pixel alrededor de la cumbre (cuando se pasa la meta). */
function Fuegos() {
  const centros = [
    { x: CUMBRE.x0 - 34, y: 30, d: 0 },
    { x: CUMBRE.x1 + 22, y: 18, d: 0.45 },
    { x: (CUMBRE.x0 + CUMBRE.x1) / 2, y: 6, d: 0.9 },
    { x: 200, y: 26, d: 1.3 },
  ];
  return (
    <g>
      {centros.map((c, i) => (
        <g key={i} className="fuego" style={{ animationDelay: `${c.d}s`, transformOrigin: `${c.x}px ${c.y}px` }}>
          {Array.from({ length: 8 }, (_, k) => {
            const a = (k / 8) * Math.PI * 2;
            return (
              <rect
                key={k}
                x={Math.round(c.x + Math.cos(a) * 9) - 1.5}
                y={Math.round(c.y + Math.sin(a) * 9) - 1.5}
                width={3}
                height={3}
                fill={COLORES_FUEGO[(i + k) % COLORES_FUEGO.length]}
              />
            );
          })}
        </g>
      ))}
    </g>
  );
}

/**
 * Barra de progreso en forma de montaña: la vaquita sube escalón por escalón
 * según lo recaudado; los campamentos marcan el 25/50/75 % y la bandera de la
 * cumbre es la meta. `progreso` puede pasar de 1 (la meta se puede
 * sobrepasar): ahí la vaquita hace fiesta en la cumbre con fuegos artificiales.
 * `previa` dibuja una vaquita fantasma donde quedaría con el aporte que se
 * está escribiendo.
 */
export function Montana({
  progreso,
  previa,
  modo = "camina",
  compacta = false,
  etiqueta,
  metros,
}: {
  progreso: number;
  previa?: number;
  modo?: Modo;
  compacta?: boolean;
  etiqueta?: string;
  /** Altitud a mostrar; si no se pasa, se calcula del progreso. */
  metros?: number;
}) {
  const { valor: t, moviendo } = useAnimado(Math.max(0, Math.min(1, progreso)));
  const exceso = Math.max(0, progreso - 1);
  const enCumbre = t >= 0.999;
  const festeja = exceso > 0 && enCumbre;
  const modoVaca: Modo = festeja ? "fiesta" : moviendo ? "camina" : modo;

  const ubicar = (tt: number) => {
    const p = posicion(tt);
    // Pies de la vaquita (fila 15 del sprite) sobre el escalón.
    return `translate(${p.x - ANCHO_VACA / 2} ${p.y - (15 - VISTA_VAQUITA.y) * ESCALA}) scale(${ESCALA}) translate(${-VISTA_VAQUITA.x} ${-VISTA_VAQUITA.y})`;
  };

  const tPrevia = previa !== undefined ? Math.max(0, Math.min(1, previa)) : undefined;
  const altura = metros ?? Math.round(Math.min(1, progreso) * CUMBRE_M);

  return (
    <svg
      className={`montana ${compacta ? "compacta" : ""} ${festeja ? "en-fiesta" : ""}`}
      viewBox={compacta ? "0 8 400 142" : "0 0 400 150"}
      role="img"
      aria-label={`Progreso ${Math.round(progreso * 100)}%`}
      shapeRendering="crispEdges"
    >
      <rect x={0} y={0} width={400} height={150} fill="var(--cielo-claro)" />
      {!compacta && (
        <>
          <g transform="translate(360 10)">
            <rect x={4} y={0} width={14} height={22} fill="#ffd95e" />
            <rect x={0} y={4} width={22} height={14} fill="#ffd95e" />
          </g>
          <Nube x={40} y={18} clase="nube lenta" />
          <Nube x={200} y={8} clase="nube" />
        </>
      )}

      {/* Cordillera de fondo */}
      <polygon
        points={`0,${SUELO} 0,100 36,100 36,88 72,88 72,76 108,76 108,66 140,66 140,78 176,78 176,92 210,92 210,${SUELO}`}
        fill="#c9d6f7"
      />

      {/* Montaña: relleno, nieve pegada a los escalones de arriba y contorno encima */}
      <polygon points={POLIGONO} fill="#8ea2ea" />
      {[SUBIDA[ESCALONES - 2], SUBIDA[ESCALONES - 1], CUMBRE, BAJADA[0]].map((e, i) => (
        <rect key={i} x={e.x0} y={e.y} width={e.x1 - e.x0} height={i === 2 ? 8 : 5} fill="var(--nieve)" />
      ))}
      <polygon points={POLIGONO} fill="none" stroke="#0a1a4a" strokeWidth={2} />

      {/* Pasto */}
      <rect x={0} y={SUELO} width={400} height={16} fill="var(--pasto)" />
      <rect x={0} y={SUELO} width={400} height={2} fill="var(--pasto-oscuro)" />

      {/* Sendero recorrido, escalón por escalón */}
      {t > 0.001 && <polyline points={sendero(t)} fill="none" stroke="var(--oro)" strokeWidth={3} />}

      {CAMPAMENTOS.map((c) => {
        const p = posicion(c);
        const e = SUBIDA.find((s) => p.x < s.x1) ?? CUMBRE;
        return (
          <g key={c}>
            <Bandera x={e.x1 - 3} y={e.y} alcanzada={t >= c} />
            {!compacta && (
              <text x={e.x1 + 1} y={e.y + 13} className="montana-texto chico">
                {Math.round(c * 100)}%
              </text>
            )}
          </g>
        );
      })}
      <Bandera x={CUMBRE.x1 - 6} y={CUMBRE.y} alcanzada={enCumbre} grande />

      {festeja && <Fuegos />}

      {tPrevia !== undefined && tPrevia > t + 0.001 && (
        <g className="vaca-fantasma" transform={ubicar(tPrevia)}>
          <VaquitaSVG modo="quieta" />
        </g>
      )}

      <g transform={ubicar(t)}>
        <VaquitaSVG modo={modoVaca} />
      </g>

      {!compacta && (
        <>
          <text x={12} y={24} className="montana-texto grande">
            {altura.toLocaleString("es-CR")} m
          </text>
          {etiqueta && (
            <text x={12} y={38} className="montana-texto chico">
              {etiqueta}
            </text>
          )}
          <text x={CUMBRE.x1 + 4} y={CUMBRE.y + 7} className="montana-texto chico">
            META {CUMBRE_M.toLocaleString("es-CR")} m
          </text>
        </>
      )}
      {exceso > 0 && (
        <g className="cartel-exceso">
          <rect
            x={compacta ? 8 : 12}
            y={compacta ? 14 : 46}
            width={compacta ? 104 : 120}
            height={18}
            fill="var(--oro)"
            stroke="#0a1a4a"
            strokeWidth={2}
          />
          <text x={compacta ? 14 : 19} y={compacta ? 27 : 59} className="montana-texto medio">
            ¡+{Math.round(exceso * 100)}% sobre la meta!
          </text>
        </g>
      )}
    </svg>
  );
}
