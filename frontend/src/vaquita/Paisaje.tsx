import type { ReactNode } from "react";
import { Vaquita } from "./Vaquita";

/** Cordillera escalonada (pixel) a partir de una lista de alturas. */
function cordillera(alturas: number[], ancho: number, base: number, paso: number) {
  const tramo = ancho / alturas.length;
  const pts: string[] = [`0,${base}`];
  alturas.forEach((h, i) => {
    const y = Math.round(h / paso) * paso;
    pts.push(`${i * tramo},${y}`, `${(i + 1) * tramo},${y}`);
  });
  pts.push(`${ancho},${base}`);
  return pts.join(" ");
}

const LEJANA = [300, 280, 250, 220, 200, 215, 240, 210, 180, 160, 175, 200, 230, 250, 235, 210, 190, 205, 230, 260, 280, 290, 300, 310];
const CERCANA = [330, 320, 310, 300, 290, 300, 310, 300, 280, 250, 220, 190, 160, 130, 110, 120, 145, 170, 200, 230, 260, 280, 300, 315];

function NubePixel({ x, y, s = 1, clase }: { x: number; y: number; s?: number; clase: string }) {
  return (
    <g className={clase}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect x={16} y={0} width={32} height={8} fill="#fff" />
        <rect x={8} y={8} width={56} height={8} fill="#fff" />
        <rect x={0} y={16} width={80} height={10} fill="#fff" />
        <rect x={0} y={26} width={80} height={2} fill="#bcd6f5" />
      </g>
    </g>
  );
}

/** Escena de portada: cielo, nubes, cordillera, pasto y la vaquita paseando. */
export function Paisaje({ children }: { children: ReactNode }) {
  return (
    <section className="paisaje">
      <svg
        className="paisaje-fondo"
        viewBox="0 0 1200 440"
        preserveAspectRatio="xMidYMax slice"
        shapeRendering="crispEdges"
        aria-hidden
      >
        <rect width={1200} height={440} fill="var(--cielo)" />
        <rect y={200} width={1200} height={240} fill="#dbeeff" />
        <rect y={260} width={1200} height={180} fill="#e8f4ff" />

        {/* Sol */}
        <g transform="translate(1040 50)">
          <rect x={8} y={0} width={32} height={48} fill="#ffd95e" />
          <rect x={0} y={8} width={48} height={32} fill="#ffd95e" />
          <rect x={16} y={8} width={8} height={8} fill="#ffeaa0" />
        </g>

        <NubePixel x={80} y={60} clase="nube-hero" />
        <NubePixel x={520} y={30} s={0.7} clase="nube-hero lenta" />
        <NubePixel x={840} y={120} s={1.2} clase="nube-hero" />

        <polygon points={cordillera(LEJANA, 1200, 380, 10)} fill="#c3d2f6" />
        <polygon points={cordillera(CERCANA, 1200, 380, 10)} fill="#8ea2ea" stroke="#0a1a4a" strokeWidth={3} />
        {/* Nieve en la cumbre principal */}
        <rect x={650} y={110} width={50} height={20} fill="#f7fbff" />
        <rect x={625} y={130} width={25} height={10} fill="#f7fbff" />
        <rect x={700} y={120} width={25} height={10} fill="#f7fbff" />
        {/* Bandera de la cumbre */}
        <rect x={672} y={62} width={4} height={48} fill="#0a1a4a" />
        <polygon points="676,62 708,74 676,86" fill="#00a540" stroke="#0a1a4a" strokeWidth={3} className="bandera-hero" />

        {/* Pasto con matitas y flores */}
        <rect y={370} width={1200} height={70} fill="var(--pasto)" />
        <rect y={370} width={1200} height={6} fill="var(--pasto-oscuro)" />
        {Array.from({ length: 30 }, (_, i) => (
          <g key={i} transform={`translate(${i * 41 + (i % 3) * 7} ${392 + (i % 4) * 10})`}>
            <rect width={4} height={8} fill="var(--pasto-oscuro)" />
            <rect x={6} y={-4} width={4} height={12} fill="var(--pasto-oscuro)" />
            {i % 5 === 0 && <rect x={14} y={-2} width={6} height={6} fill={i % 2 ? "#ff9fb8" : "#ffc83d"} />}
          </g>
        ))}
        {/* Cerca */}
        {Array.from({ length: 6 }, (_, i) => (
          <rect key={i} x={40 + i * 36} y={346} width={8} height={30} fill="#a0662f" />
        ))}
        <rect x={36} y={352} width={196} height={6} fill="#c88a4a" />
        <rect x={36} y={364} width={196} height={6} fill="#c88a4a" />
      </svg>

      <div className="contenedor paisaje-contenido">{children}</div>

      <div className="paseo" aria-hidden={false}>
        <div className="paseo-giro">
          <Vaquita tamano={112} modo="camina" />
        </div>
      </div>
    </section>
  );
}

/** Cresta pixel para el pie de los encabezados de las páginas internas. */
export function Cresta() {
  return (
    <svg className="cresta" viewBox="0 0 1200 40" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden>
      <polygon
        points={cordillera(
          [30, 26, 22, 18, 14, 18, 24, 20, 12, 6, 10, 16, 22, 26, 20, 14, 10, 16, 24, 28, 30, 26, 30, 32],
          1200,
          40,
          4,
        )}
        fill="var(--hielo)"
      />
    </svg>
  );
}
