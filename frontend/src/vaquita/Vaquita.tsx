import { useEffect, useRef, useState } from "react";
import {
  CABEZA,
  CAMPANA,
  COLA,
  CORAZON,
  CUERPO,
  LAGRIMA,
  OJO,
  OREJA,
  PATAS_A,
  PATAS_B,
  rectangulos,
  type Pieza,
} from "./sprite";

export type Modo = "quieta" | "camina" | "feliz" | "triste" | "fiesta";

const MUUS = ["¡Muuu!", "¡Muuuu!", "Mu.", "¡Pura vida!", "¡Aportá!", "¡Muuuuuu!"];

/** viewBox de la vaquita completa (con margen arriba para los corazones). */
export const VISTA_VAQUITA = { x: -1, y: -7, w: 24, h: 22 };

function Pixeles({ piezas, className }: { piezas: Pieza | Pieza[]; className?: string }) {
  const lista = Array.isArray(piezas) ? piezas : [piezas];
  return (
    <g className={className}>
      {lista.flatMap(rectangulos).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </g>
  );
}

/** Los pixeles de la vaquita como grupo SVG, para meterla dentro de otras escenas. */
export function VaquitaSVG({ modo = "quieta", soloCabeza = false }: { modo?: Modo; soloCabeza?: boolean }) {
  return (
    <g className={`vq-todo modo-${modo}`}>
      {!soloCabeza && (
        <>
          <Pixeles piezas={COLA} className="vq-cola" />
          <Pixeles piezas={PATAS_B} className="vq-patas-b" />
          <Pixeles piezas={PATAS_A} className="vq-patas-a" />
          <g className="vq-cuerpo">
            <Pixeles piezas={CUERPO} />
          </g>
        </>
      )}
      <g className="vq-cabeza">
        <Pixeles piezas={OREJA} />
        <Pixeles piezas={CABEZA} />
        <Pixeles piezas={OJO} className="vq-ojo" />
        <Pixeles piezas={CAMPANA} className="vq-campana" />
        {modo === "triste" && <Pixeles piezas={LAGRIMA} className="vq-lagrima" />}
      </g>
      {modo === "fiesta" && (
        <g className="vq-gorro">
          <rect x={16} y={-4} width={1} height={1} fill="#ffc83d" />
          <rect x={15.5} y={-3} width={2} height={1} fill="#ff4d6d" />
          <rect x={15} y={-2} width={3} height={1} fill="#1f3bff" />
          <rect x={14.5} y={-1} width={4} height={1} fill="#ff4d6d" />
          <rect x={14} y={0} width={5} height={1} fill="#ffc83d" />
        </g>
      )}
      {(modo === "feliz" || modo === "fiesta") && !soloCabeza && (
        <g>
          <g transform="translate(14 -7) scale(0.6)">
            <Pixeles piezas={CORAZON} className="vq-corazon" />
          </g>
          <g transform="translate(5 -5) scale(0.45)">
            <Pixeles piezas={CORAZON} className="vq-corazon dos" />
          </g>
        </g>
      )}
    </g>
  );
}

/**
 * La vaquita, mascota de La Vaca. Pixel art animado:
 * respira, mueve la cola, parpadea, camina, salta de alegría o llora.
 * Si se le hace clic, muge.
 */
export function Vaquita({
  tamano = 120,
  modo = "quieta",
  izquierda = false,
  soloCabeza = false,
  muge = true,
  className = "",
}: {
  tamano?: number;
  modo?: Modo;
  izquierda?: boolean;
  soloCabeza?: boolean;
  muge?: boolean;
  className?: string;
}) {
  const [muu, setMuu] = useState<string | null>(null);
  const [salto, setSalto] = useState(0);
  const reloj = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(reloj.current), []);

  function mugir() {
    if (!muge) return;
    setMuu(MUUS[Math.floor(Math.random() * MUUS.length)]);
    setSalto((s) => s + 1);
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => setMuu(null), 1400);
  }

  const v = VISTA_VAQUITA;
  const vista = soloCabeza ? "10.5 -0.5 11 13.5" : `${v.x} ${v.y} ${v.w} ${v.h}`;
  const alto = soloCabeza ? tamano * (13.5 / 11) : tamano * (v.h / v.w);

  return (
    <span
      className={`vaquita ${muge ? "clicable" : ""} ${className}`}
      style={{ width: tamano, height: alto }}
      onClick={mugir}
      role={muge ? "button" : undefined}
      aria-label="Vaquita"
    >
      {muu && (
        <span className="muu" key={salto}>
          {muu}
        </span>
      )}
      <svg
        viewBox={vista}
        width={tamano}
        height={alto}
        shapeRendering="crispEdges"
        style={izquierda ? { transform: "scaleX(-1)" } : undefined}
      >
        <g className={salto ? "vq-brinco" : ""} key={salto}>
          <VaquitaSVG modo={modo} soloCabeza={soloCabeza} />
        </g>
      </svg>
    </span>
  );
}
