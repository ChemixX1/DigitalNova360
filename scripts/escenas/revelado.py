"""
La curva que lleva la luz de Blender a la pantalla, compartida por las imágenes del robot.
Ejecutado solo, prepara los cuadros de la tablet: les quita la curva por adelantado y así,
después del revelado, cada app queda con sus colores exactos.
"""
import json
import os
import struct
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor

import numpy as np

GRIS = np.array([0.2126, 0.7152, 0.0722])
CRUCE, FUERZA, VIVEZA = 0.07, 0.86, 1.1
# Un blanco pleno pediría luz infinita: hasta aquí llega la pantalla
LUZ_MAXIMA = 4.5


def revela(x):
    """De luz lineal a color de pantalla, de 0 a 1."""
    x = (np.clip(x, 0, 60) * (1 - CRUCE) + (x @ GRIS)[..., None] * CRUCE) * FUERZA
    y = np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
    y = np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(y, 1 / 2.4) - 0.055)
    g = (y @ GRIS)[..., None]
    return np.clip(g + (y - g) * VIVEZA, 0, 1)


def deshace(y):
    """La luz que hace falta para que `revela` devuelva este color."""
    g = (y @ GRIS)[..., None]
    y = np.clip(g + (y - g) / VIVEZA, 0, 0.985)
    y = np.where(y <= 0.04045, y / 12.92, ((y + 0.055) / 1.055) ** 2.4)
    a, b, c = 2.51 - 2.43 * y, 0.03 - 0.59 * y, -0.14 * y
    x = (-b + np.sqrt(np.maximum(b * b - 4 * a * c, 0))) / (2 * a) / FUERZA
    # El cruce suma algo de gris a cada color
    g = (x @ GRIS)[..., None]
    return np.clip((x - g * CRUCE) / (1 - CRUCE), 0, LUZ_MAXIMA)


def guarda_png(ruta, x):
    """PNG de 16 bits por canal: en 8 lo oscuro quedaría a escalones."""
    alto, ancho, _ = x.shape
    datos = (np.clip(x, 0, 1) * 65535 + 0.5).astype(">u2")
    filas = np.zeros((alto, 1 + ancho * 6), "u1")
    filas[:, 1:] = datos.view("u1").reshape(alto, -1)
    trozo = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    with open(ruta, "wb") as a:
        a.write(b"\x89PNG\r\n\x1a\n" + trozo(b"IHDR", struct.pack(">IIBBBBB", ancho, alto, 16, 2, 0, 0, 0))
                + trozo(b"IDAT", zlib.compress(filas.tobytes(), 1)) + trozo(b"IEND", b""))


def prepara(nombre):
    from PIL import Image

    y = np.asarray(Image.open(os.path.join(UI, nombre)).convert("RGB")).astype("f8") / 255
    luz = deshace(y)
    x = luz / LUZ_MAXIMA
    guarda_png(os.path.join(LUZ, nombre), np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055))
    return [round(float(c), 4) for c in np.minimum(luz, 1.5).mean((0, 1))]


TRABAJO = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".trabajo")
UI, LUZ = os.path.join(TRABAJO, "ui"), os.path.join(TRABAJO, "luz")
if __name__ == "__main__":
    os.makedirs(LUZ, exist_ok=True)
    nombres = sorted(n for n in os.listdir(UI) if len(sys.argv) < 2 or n[:-4] in sys.argv[1:])
    with ProcessPoolExecutor() as grupo:
        medias = list(grupo.map(prepara, nombres, chunksize=8))
    # El color que la pantalla le echa al robot en cada momento
    ruta = os.path.join(LUZ, "luz.json")
    antes = json.load(open(ruta)) if len(sys.argv) > 1 and os.path.exists(ruta) else {}
    json.dump({**antes, **{n[:-4]: m for n, m in zip(nombres, medias)}}, open(ruta, "w"))
