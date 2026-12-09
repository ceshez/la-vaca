"""Genera los íconos de la vaquita (favicon SVG y PNG) desde el mismo sprite del frontend."""
import re
import sys
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SPRITE = (RAIZ / "frontend/src/vaquita/sprite.ts").read_text(encoding="utf-8")
PUBLICO = RAIZ / "frontend/public"

COLORES = dict(re.findall(r'^\s+([A-Z]): "(#[0-9a-f]{6})"', SPRITE, re.M))


def pieza(nombre):
    m = re.search(rf"export const {nombre}: Pieza = \{{\s*x: (\d+),\s*y: (\d+),\s*filas: \[(.*?)\]", SPRITE, re.S)
    x, y, filas = int(m[1]), int(m[2]), re.findall(r'"([^"]*)"', m[3])
    return x, y, filas


# Cabeza de la vaquita: oreja, cabeza, ojo y campana, centrada en 16×16.
PIEZAS = ["OREJA", "CABEZA", "OJO", "CAMPANA"]
DX, DY, LADO = -8, 2, 16
FONDO = "#cfe8ff"

pixeles = {}
for nombre in PIEZAS:
    x, y, filas = pieza(nombre)
    for fy, fila in enumerate(filas):
        for fx, c in enumerate(fila):
            if c != ".":
                pixeles[(x + fx + DX, y + fy + DY)] = COLORES[c]

# SVG
rects = "".join(f'<rect x="{x}" y="{y}" width="1" height="1" fill="{c}"/>' for (x, y), c in sorted(pixeles.items()))
svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {LADO} {LADO}" shape-rendering="crispEdges">'
    f'<rect width="{LADO}" height="{LADO}" rx="2" fill="{FONDO}"/>{rects}</svg>\n'
)
(PUBLICO / "favicon.svg").write_text(svg, encoding="utf-8")

# PNG (sin suavizado, pixel perfecto)
base = Image.new("RGBA", (LADO, LADO), FONDO)
for (x, y), c in pixeles.items():
    base.putpixel((x, y), tuple(int(c[i : i + 2], 16) for i in (1, 3, 5)) + (255,))
for tam, archivo in [(256, "vaca-icono.png"), (180, "apple-touch-icon.png"), (32, "favicon-32.png")]:
    base.resize((tam, tam), Image.NEAREST).save(PUBLICO / archivo)

print("Íconos generados en", PUBLICO, file=sys.stderr)
