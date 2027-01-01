"""
Las pantallas que muestran los aparatos de las secciones, sacadas de las portadas reales de los productos.
Cada una sale en plano desde las cuatro esquinas de su vidrio, con la perspectiva deshecha.

  python scripts/escenas/recortes.py
"""
import os

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
PRODUCTOS = os.path.join(AQUI, "..", "..", "public", "productos")
SALIDA = os.path.join(AQUI, ".trabajo", "recortes")
CELULAR, PORTATIL, FICHA = (640, 1329), (1500, 1010), (760, 580)

# Portada, medida de salida, esquinas desde la superior izquierda como las agujas del reloj y lo que se quita de cada lado
VIDRIOS = {
    "netflix": ("netflix-personal-4k-premium", CELULAR, (285.9, 341.8, 466.9, 353.4, 514.1, 718.6, 324.4, 726.5)),
    "disney": ("disney-7espn", CELULAR, (1023.8, 250.9, 1203, 236.6, 1179, 644.6, 993.5, 636.9)),
    "hbo": ("hbo-max", CELULAR, (1042.5, 236.5, 1231.2, 223.9, 1153.8, 679.1, 969.7, 665)),
    "prime": ("prime-video", CELULAR, (239.9, 291.9, 405.5, 300.7, 435.5, 653, 260.9, 662.9)),
    "spotify": ("spotify", CELULAR, (254.2, 221.8, 466.2, 240, 556.8, 653.7, 328.1, 661.8)),
    "youtube": ("youtube-premiun", CELULAR, (1030, 248.5, 1225, 236.8, 1162.5, 676.3, 964.6, 654.4)),
    "capcut": ("cap-cup-1-celular", CELULAR, (826.6, 52.8, 1171, 16.3, 1091, 751, 746, 724.2)),
    "chatgpt": ("chat-gpt-plus", CELULAR, (238.3, 292.5, 406.5, 302.6, 435.2, 651.5, 261.5, 663.7)),
    "netflix-tele": ("netflix-personal-4k-premium", PORTATIL, (528.3, 295.8, 1107, 261.1, 1090.7, 669.6, 499.9, 651)),
    "canva-tableta": ("canva-pro", PORTATIL, (638.5, 167.8, 1211, 120.8, 1151.3, 577.4, 576.4, 540.3)),
    "editor": ("mega-pack-de-recursos-para-edicion-de-video", PORTATIL, (207.2, 384.7, 599.3, 401.4, 622.3, 672.5, 220.8, 682.5)),
    "agua": ("mega-pack-de-recursos-para-edicion-de-video", FICHA, (73, 77.5, 259, 65, 252, 214, 60, 220)),
    "electricidad": ("mega-pack-de-recursos-para-edicion-de-video", FICHA, (265.5, 64, 441, 54.5, 441.5, 209, 259, 213.5)),
    "explosion": ("mega-pack-de-recursos-para-edicion-de-video", FICHA, (447, 53.5, 631, 43, 639, 204, 449, 209)),
    "cinta": ("mega-pack-de-recursos-para-edicion-de-video", FICHA, (60, 230.5, 251.5, 223.5, 245, 369.5, 47.5, 372.5)),
    "fuentes": ("mega-pack-de-recursos-para-edicion-de-video", FICHA, (258.5, 223.5, 442.5, 218, 443.5, 366.5, 253.5, 369.5)),
    "sonido": ("mega-pack-de-recursos-para-edicion-de-video", FICHA, (449.5, 218, 639.5, 213, 647.5, 366, 451, 366)),
}

# Portadas de cursos tal como están, puestas en la pantalla de una portátil o de una tableta
CURSOS = {
    "curso-pro": ("edita-como-un-pro", (1500, 992)),
    "curso-canva": ("curso-de-canva-diseno-creatividad-e-inteligencia-artificial", (1400, 995)),
}


def plano(im, q, ancho, alto):
    """Endereza el cuadrilátero q a un rectángulo."""
    de = [(0, 0), (ancho, 0), (ancho, alto), (0, alto)]
    a, b = [], []
    for (x, y), (u, v) in zip(de, zip(q[::2], q[1::2])):
        a += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        b += [u, v]
    return im.transform((ancho, alto), Image.PERSPECTIVE, np.linalg.solve(np.array(a), np.array(b)), Image.BICUBIC)


def borde_negro(im, radio, margen):
    """Las esquinas y el filo pasan a negro, como el marco de un vidrio."""
    w, h = im.size
    k = 3
    m = Image.new("L", (w * k, h * k))
    ImageDraw.Draw(m).rounded_rectangle([margen * k, margen * k, (w - margen) * k, (h - margen) * k], radio * k, fill=255)
    return ImageChops.multiply(im, Image.merge("RGB", [m.resize((w, h), Image.LANCZOS)] * 3))


def teclado():
    """Las letras de las teclas, para que el teclado no quede liso."""
    filas = ["esc 1 2 3 4 5 6 7 8 9 10 11 12 ·", "º 1 2 3 4 5 6 7 8 9 0 ' ¡ <", "tab Q W E R T Y U I O P ^ * >",
             "mayús A S D F G H J K L Ñ ´ Ç -", "< Z X C V B N M , . - ↑ · ·", "fn ctrl alt cmd · · · · cmd alt ← ↓ → ·"]
    # A la altura de cada fila en aparatos.py
    altos = (47, 138, 239, 340, 442, 543)
    im = Image.new("L", (1400, 584))
    d = ImageDraw.Draw(im)
    for y, fila in zip(altos, filas):
        for i, t in enumerate(fila.split()):
            if t != "·":
                f = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 38 if len(t) == 1 else 22)
                d.text((i * 100 + 50, y), t, 255, f, "mm")
    im.save(os.path.join(SALIDA, "teclado.png"))


if __name__ == "__main__":
    os.makedirs(SALIDA, exist_ok=True)
    for nombre, (portada, (w, h), q) in VIDRIOS.items():
        im = plano(Image.open(os.path.join(PRODUCTOS, portada + ".webp")).convert("RGB"), q, w, h)
        if (w, h) == CELULAR:
            im = borde_negro(im, 112, 12)
        elif (w, h) == FICHA:
            im = borde_negro(im, 30, 9)
        elif nombre == "canva-tableta":
            # Un celular tapa el lado izquierdo de esa pantalla
            im = borde_negro(im.crop((84, 40, w - 26, h - 60)).resize((w, h), Image.LANCZOS), 40, 22)
        elif nombre == "netflix-tele":
            # De la portátil a la tele: fuera el marco de arriba y de abajo
            im = im.crop((22, 62, w - 22, h - 78)).resize((1600, 900), Image.LANCZOS)
        else:
            im = borde_negro(im, 34, 12)
        im.filter(ImageFilter.UnsharpMask(1.6, 60, 2)).save(os.path.join(SALIDA, nombre + ".png"))
    for nombre, (portada, (w, h)) in CURSOS.items():
        foto = Image.open(os.path.join(PRODUCTOS, portada + ".webp")).convert("RGB")
        ancho = w - 56
        foto = foto.resize((ancho, round(ancho * foto.height / foto.width)), Image.LANCZOS)
        im = Image.new("RGB", (w, h))
        im.paste(foto, (28, (h - foto.height) // 2))
        im.save(os.path.join(SALIDA, nombre + ".png"))
    teclado()
