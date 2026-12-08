import { CUMBRE_M } from "../lib/formato";
import { VaquitaSVG, VISTA_VAQUITA, type Modo } from "./Vaquita";

/** Base y cumbre del sendero que sube la vaquita (coordenadas del SVG). */
const BASE = { x: 30, y: 128 };
const CUMBRE = { x: 318, y: 30 };
const ANCHO_VACA = 50;
const CAMPAMENTOS = [0.25, 0.5, 0.75];

function punto(t: number) {
  return { x: BASE.x + (CUMBRE.x - BASE.x) * t, y: BASE.y + (CUMBRE.y - BASE.y) * t };
}

/** Polígono escalonado (pixel) entre dos puntos. */
function escalera(a: { x: number; y: number }, b: { x: number; y: number }, paso = 8) {
  const pts: string[] = [];
  const n = Math.max(1, Math.round(Math.abs(b.x - a.x) / paso));
  for (let i = 0; i < n; i++) {
    const x0 = a.x + ((b.x - a.x) * i) / n;
    const x1 = a.x + ((b.x - a.x) * (i + 1)) / n;
    const y = Math.round((a.y + ((b.y - a.y) * i) / n) / 4) * 4;
    pts.push(`${x0},${y}`, `${x1},${y}`);
  }
  pts.push(`${b.x},${b.y}`);
  return pts.join(" ");
}

function Bandera({ x, y, alcanzado, grande = false }: { x: number; y: number; alcanzado: boolean; grande?: boolean }) {
  const alto = grande ? 26 : 14;
  const tela = grande ? 16 : 9;
  return (
    <g className={alcanzado ? "bandera alcanzada" : "bandera"}>
      <rect x={x - 1} y={y - alto} width={2} height={alto} fill="#0a1a4a" />
      <polygon
        points={`${x + 1},${y - alto} ${x + 1 + tela},${y - alto + tela / 2.4} ${x + 1},${y - alto + tela / 1.2}`}
        fill={alcanzado ? (grande ? "#00a540" : "#ffc83d") : "#ffffff"}
        stroke="#0a1a4a"
        strokeWidth={1.5}
        strokeLinejoin="miter"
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

/**
 * Barra de progreso en forma de montaña: la vaquita sube por el sendero
 * según lo recaudado; los campamentos marcan el 25/50/75 % y la bandera de
 * la cumbre es la meta. `previa` dibuja una vaquita fantasma donde quedaría
 * con el aporte que se está escribiendo.
 */
export function Montana({
  progreso,
  previa,
  modo = "camina",
  compacta = false,
  etiqueta,
  metros: metrosExactos,
}: {
  progreso: number;
  previa?: number;
  modo?: Modo;
  compacta?: boolean;
  etiqueta?: string;
  /** Altitud a mostrar; si no se pasa, se calcula del progreso. */
  metros?: number;
}) {
  const t = Math.max(0, Math.min(1, progreso));
  const tp = previa !== undefined ? Math.max(0, Math.min(1, previa)) : undefined;
  const escala = ANCHO_VACA / VISTA_VAQUITA.w;
  const posVaca = (tt: number) => {
    const p = punto(tt);
    // Pies de la vaquita (fila 15 del sprite) sobre el sendero.
    return `translate(${p.x - ANCHO_VACA / 2}px, ${p.y - (15 - VISTA_VAQUITA.y) * escala}px)`;
  };
  const metros = metrosExactos ?? Math.round(t * CUMBRE_M);

  return (
    <svg
      className={`montana ${compacta ? "compacta" : ""}`}
      viewBox={compacta ? "0 8 400 142" : "0 0 400 150"}
      role="img"
      aria-label={`Progreso ${Math.round(t * 100)}%`}
      shapeRendering="crispEdges"
    >
      <rect x={0} y={0} width={400} height={150} fill="var(--cielo-claro)" />
      {!compacta && (
        <>
          <rect x={352} y={12} width={18} height={18} fill="#ffd95e" />
          <rect x={356} y={8} width={10} height={26} fill="#ffd95e" />
          <rect x={348} y={16} width={26} height={10} fill="#ffd95e" />
          <Nube x={40} y={18} clase="nube lenta" />
          <Nube x={200} y={8} clase="nube" />
        </>
      )}

      {/* Cordillera de fondo */}
      <polygon
        points={`0,134 ${escalera({ x: 0, y: 96 }, { x: 120, y: 60 })} ${escalera({ x: 120, y: 60 }, { x: 210, y: 92 })} 210,134`}
        fill="#c9d6f7"
      />
      {/* Montaña principal */}
      <polygon
        points={`0,134 ${BASE.x - 30},134 ${escalera({ x: BASE.x - 30, y: 132 }, CUMBRE)} ${escalera(CUMBRE, { x: 400, y: 104 })} 400,134`}
        fill="#8ea2ea"
        stroke="#0a1a4a"
        strokeWidth={2}
        strokeLinejoin="miter"
      />
      {/* Nieve */}
      <polygon
        points={`${CUMBRE.x - 26},${CUMBRE.y + 18} ${escalera({ x: CUMBRE.x - 26, y: CUMBRE.y + 10 }, CUMBRE, 6)} ${escalera(CUMBRE, { x: CUMBRE.x + 24, y: CUMBRE.y + 10 }, 6)} ${CUMBRE.x + 24},${CUMBRE.y + 18}`}
        fill="var(--nieve)"
      />
      {/* Pasto */}
      <rect x={0} y={134} width={400} height={16} fill="var(--pasto)" />
      <rect x={0} y={134} width={400} height={2} fill="var(--pasto-oscuro)" />

      {/* Sendero recorrido y por recorrer */}
      <line x1={BASE.x} y1={BASE.y} x2={CUMBRE.x} y2={CUMBRE.y} stroke="#0a1a4a" strokeWidth={1.5} strokeDasharray="2 4" opacity={0.5} />
      <line
        x1={BASE.x}
        y1={BASE.y}
        x2={punto(t).x}
        y2={punto(t).y}
        stroke="var(--oro)"
        strokeWidth={3}
        className="sendero"
      />

      {CAMPAMENTOS.map((c) => {
        const p = punto(c);
        return (
          <g key={c}>
            <Bandera x={p.x} y={p.y} alcanzado={t >= c} />
            {!compacta && (
              <text x={p.x + 4} y={p.y + 12} className="montana-texto chico">
                {Math.round(c * 100)}%
              </text>
            )}
          </g>
        );
      })}
      <Bandera x={CUMBRE.x} y={CUMBRE.y} alcanzado={t >= 1} grande />

      {tp !== undefined && tp > t && (
        <g className="vaca-fantasma" style={{ transform: posVaca(tp) }}>
          <g transform={`scale(${escala}) translate(${-VISTA_VAQUITA.x} ${-VISTA_VAQUITA.y})`}>
            <VaquitaSVG modo="quieta" />
          </g>
        </g>
      )}

      <g className="vaca-escaladora" style={{ transform: posVaca(t) }}>
        <g transform={`scale(${escala}) translate(${-VISTA_VAQUITA.x} ${-VISTA_VAQUITA.y})`}>
          <VaquitaSVG modo={modo} />
        </g>
      </g>

      {!compacta && (
        <>
          <text x={12} y={24} className="montana-texto grande">
            {metros.toLocaleString("es-CR")} m
          </text>
          {etiqueta && (
            <text x={12} y={38} className="montana-texto chico">
              {etiqueta}
            </text>
          )}
          <text x={CUMBRE.x - 30} y={CUMBRE.y - 34} className="montana-texto chico">
            META {CUMBRE_M.toLocaleString("es-CR")} m
          </text>
        </>
      )}
    </svg>
  );
}
