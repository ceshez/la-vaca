"""Genera los GIF pixel art de la vaquita para el README, desde el mismo sprite del frontend.

    python scripts/vaquita_gif.py   ->  docs/vaquita-paseo.gif y docs/vaquita-animos.gif
"""
import random
import re
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
SPRITE = (RAIZ / "frontend/src/vaquita/sprite.ts").read_text(encoding="utf-8")
DOCS = RAIZ / "docs"
COLORES = dict(re.findall(r'^\s+([A-Z]): "(#[0-9a-f]{6})"', SPRITE, re.M))


def piezas(nombre):
    """Devuelve una o varias piezas (x, y, filas) del sprite."""
    m = re.search(rf"export const {nombre}: Pieza(\[\])? = (.*?);\n", SPRITE, re.S)
    cuerpo = m[2]
    if "filas: PATA" in cuerpo:
        pata = re.findall(r'"([^"]*)"', re.search(r"const PATA = \[(.*?)\]", SPRITE)[1])
        return [(int(x), int(y), pata) for x, y in re.findall(r"x: (\d+), y: (\d+)", cuerpo)]
    x, y = re.search(r"x: (\d+),\s*y: (\d+)", cuerpo).groups()
    return [(int(x), int(y), re.findall(r'"([^"]*)"', cuerpo.split("filas:")[1]))]


P = {n: piezas(n) for n in ["COLA", "CUERPO", "PATAS_A", "PATAS_B", "OREJA", "CABEZA", "OJO", "CAMPANA", "CORAZON", "LAGRIMA"]}
GORRO = [(16, -5, ["Y"]), (15, -4, ["RRR"]), (15, -3, ["BBB"]), (14, -2, ["RRRRR"]), (14, -1, ["YYYYY"])]
COLOR_GORRO = {"Y": "#ffc83d", "R": "#ff4d6d", "B": "#1f3bff"}


def rgba(hexa):
    return tuple(int(hexa[i : i + 2], 16) for i in (1, 3, 5)) + (255,)


def pintar(img, lista, ox, oy, colores=COLORES, espejo=False, ancho=21):
    for x, y, filas in lista:
        for fy, fila in enumerate(filas):
            for fx, c in enumerate(fila):
                if c == ".":
                    continue
                px = x + fx
                if espejo:
                    px = ancho - 1 - px
                X, Y = ox + px, oy + y + fy
                if 0 <= X < img.width and 0 <= Y < img.height:
                    img.putpixel((X, Y), rgba(colores[c]))


def vaquita(img, ox, oy, cuadro, modo="camina", espejo=False):
    """Dibuja la vaquita con la pose del cuadro (las mismas animaciones que la web)."""
    paso = cuadro % 2
    salto = 0
    if modo == "feliz":
        salto = [0, -1, -2, -1][cuadro % 4]
    if modo == "fiesta":
        salto = [0, -2, -3, -2][cuadro % 4]
    oy += salto
    cola_y = 0 if (cuadro // 2) % 2 else -1
    pintar(img, [(x, y + cola_y, f) for x, y, f in P["COLA"]], ox, oy, espejo=espejo)
    sube_a = -1 if modo == "camina" and paso == 0 else 0
    sube_b = -1 if modo == "camina" and paso == 1 else 0
    pintar(img, [(x, y + sube_b, f) for x, y, f in P["PATAS_B"]], ox, oy, espejo=espejo)
    pintar(img, [(x, y + sube_a, f) for x, y, f in P["PATAS_A"]], ox, oy, espejo=espejo)
    pintar(img, P["CUERPO"], ox, oy, espejo=espejo)
    cabeza_y = 1 if modo == "triste" else 0
    cab = lambda n: [(x, y + cabeza_y, f) for x, y, f in P[n]]
    pintar(img, cab("OREJA") + cab("CABEZA") + cab("CAMPANA"), ox, oy, espejo=espejo)
    if cuadro % 12 != 5:  # parpadeo
        pintar(img, cab("OJO"), ox, oy, espejo=espejo)
    if modo == "triste":
        caida = cuadro % 6
        pintar(img, [(x, y + cabeza_y + caida, f) for x, y, f in P["LAGRIMA"]], ox, oy, espejo=espejo)
    if modo == "fiesta":
        pintar(img, GORRO, ox, oy, colores=COLOR_GORRO, espejo=espejo)
    if modo in ("feliz", "fiesta"):
        sube = cuadro % 6
        chico = Image.new("RGBA", (7, 6))
        pintar(chico, P["CORAZON"], 0, 0)
        chico = chico.resize((4, 4), Image.NEAREST)
        img.alpha_composite(chico, (ox + 15, oy - 6 - sube))


def fondo(ancho, alto, pasto=6):
    img = Image.new("RGBA", (ancho, alto), "#cfe8ff")
    d = ImageDraw.Draw(img)
    d.rectangle([0, alto - pasto - 10, ancho, alto], fill="#e8f4ff")
    d.rectangle([0, alto - pasto, ancho, alto], fill="#4cc36a")
    d.rectangle([0, alto - pasto, ancho, alto - pasto], fill="#2e9e4f")
    return img


def guardar(cuadros, nombre, escala, ms):
    grandes = [c.resize((c.width * escala, c.height * escala), Image.NEAREST).convert("P", palette=Image.ADAPTIVE) for c in cuadros]
    grandes[0].save(DOCS / nombre, save_all=True, append_images=grandes[1:], duration=ms, loop=0, disposal=2)
    print("docs/" + nombre)


def paseo():
    """Banner: la vaquita cruza el pasto, se da vuelta y regresa."""
    ancho, alto = 200, 34
    cuadros = []
    ida = list(range(-22, ancho + 2, 3))
    recorrido = [(x, False) for x in ida] + [(x, True) for x in reversed(ida)]
    for i, (x, espejo) in enumerate(recorrido):
        img = fondo(ancho, alto)
        d = ImageDraw.Draw(img)
        # nubes que se mueven
        for nx, ny in [(30, 6), (120, 3), (175, 9)]:
            cx = (nx + i // 3) % (ancho + 30) - 30
            d.rectangle([cx + 4, ny, cx + 14, ny + 2], fill="white")
            d.rectangle([cx, ny + 3, cx + 20, ny + 5], fill="white")
        vaquita(img, x, alto - 6 - 15, i, "camina", espejo=espejo)
        cuadros.append(img)
    guardar(cuadros, "vaquita-paseo.gif", 4, 70)


def animos():
    """Los 4 ánimos de la vaquita, uno al lado del otro."""
    modos = ["camina", "feliz", "fiesta", "triste"]
    celda, alto = 34, 30
    random.seed(4)
    chispas = [(random.randrange(0, celda), random.randrange(0, 12), random.choice(["#ff4d6d", "#ffc83d", "#1f3bff", "#00a540"])) for _ in range(10)]
    cuadros = []
    for i in range(12):
        img = Image.new("RGBA", (celda * len(modos), alto), "#f7fbff")
        d = ImageDraw.Draw(img)
        for k, modo in enumerate(modos):
            ox = k * celda
            d.rectangle([ox, alto - 4, ox + celda, alto], fill="#4cc36a")
            if modo == "fiesta":
                for cx, cy, c in chispas:
                    y = (cy + i) % 14
                    img.putpixel((ox + cx, y), rgba(c))
            if modo == "triste":
                d.rectangle([ox + 4, 2, ox + 14, 4], fill="#b8c4dc")
                d.rectangle([ox + 2, 5, ox + 16, 7], fill="#b8c4dc")
            vaquita(img, ox + 6, alto - 4 - 15, i, modo)
        cuadros.append(img)
    guardar(cuadros, "vaquita-animos.gif", 5, 160)


if __name__ == "__main__":
    DOCS.mkdir(exist_ok=True)
    paseo()
    animos()
