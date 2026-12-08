/**
 * Sprite pixel art de la vaquita, dibujado a mano en una grilla de 21×15.
 * Cada pieza es una lista de filas; cada carácter es un pixel:
 *
 *   .  transparente     K  contorno        W  blanco
 *   B  mancha           P  rosado          H  cuerno
 *   Y  campana          R  corazón         C  lágrima
 *
 * Las piezas van separadas para poder animarlas (cola, patas, ojo…).
 */

export const COLORES: Record<string, string> = {
  K: "#0a1a4a",
  W: "#ffffff",
  B: "#1d2a52",
  P: "#ff9fb8",
  H: "#f4dca0",
  Y: "#ffc83d",
  R: "#ff4d6d",
  C: "#5ec8ff",
  G: "#2e9e4f",
};

export interface Pieza {
  x: number;
  y: number;
  filas: string[];
}

export const COLA: Pieza = { x: 0, y: 5, filas: ["K", "K", "K", "K"] };

export const CUERPO: Pieza = {
  x: 1,
  y: 4,
  filas: [
    ".KKKKKKKKKKKKK.",
    "KWWWBBWWWWWWWWK",
    "KWWBBBBWWWWBBWK",
    "KWWWBBWWWWBBBWK",
    "KWWWWWWWWWWBBWK",
    "KWWWWWWWWWWWWWK",
    "KWWWWWWWWWWWWWK",
    ".KKKKKKKKKKKKK.",
  ],
};

const PATA = ["KWK", "KWK", "KKK"];
/** Patas en diagonal: cuando camina, un par sube mientras el otro baja. */
export const PATAS_A: Pieza[] = [
  { x: 2, y: 12, filas: PATA },
  { x: 12, y: 12, filas: PATA },
];
export const PATAS_B: Pieza[] = [
  { x: 6, y: 12, filas: PATA },
  { x: 9, y: 12, filas: PATA },
];

export const OREJA: Pieza = { x: 11, y: 2, filas: ["KK", "KP"] };

export const CABEZA: Pieza = {
  x: 13,
  y: 0,
  filas: [
    ".KK..KK.",
    ".KHKKHK.",
    "KWWWWWWK",
    "KWBBWWWK",
    "KWBWWWWK",
    "KWWWWWWK",
    "KPPPPPPK",
    "KPKPPKPK",
    "KPPPPPPK",
    ".KKKKKK.",
  ],
};

export const OJO: Pieza = { x: 18, y: 3, filas: ["K", "K"] };

export const CAMPANA: Pieza = { x: 15, y: 10, filas: ["KYK", "KYK", ".K."] };

export const CORAZON: Pieza = {
  x: 0,
  y: 0,
  filas: [".RR.RR.", "RRRRRRR", "RRRRRRR", ".RRRRR.", "..RRR..", "...R..."],
};

export const LAGRIMA: Pieza = { x: 20, y: 5, filas: ["C", "C"] };

/** Convierte una pieza en rectángulos, uniendo pixeles seguidos del mismo color. */
export function rectangulos(p: Pieza) {
  const out: { x: number; y: number; w: number; c: string }[] = [];
  p.filas.forEach((fila, dy) => {
    let i = 0;
    while (i < fila.length) {
      const ch = fila[i];
      if (ch === ".") {
        i++;
        continue;
      }
      let j = i;
      while (j < fila.length && fila[j] === ch) j++;
      out.push({ x: p.x + i, y: p.y + dy, w: j - i, c: COLORES[ch] ?? ch });
      i = j;
    }
  });
  return out;
}
