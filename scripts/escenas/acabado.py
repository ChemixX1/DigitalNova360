"""Revelado de una escena: bruma en el piso, brillo de las luces, curva de cine y grano."""
import os
import sys

import numpy as np
from PIL import Image

nombre = sys.argv[1]
AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(AQUI, "..", "..", "public", "secciones", nombre + ".webp")
ANCHO = 960
BRUMA = {"plataformas": "#ff6a66", "cursos": "#ff9a3c", "herramientas": "#49bdff", "recursos": "#46e29b"}[nombre]

x = np.load(os.path.join(AQUI, ".trabajo", nombre + ".npy")).astype("f8")
x = np.nan_to_num(np.clip(x, 0, 60))
H, W, _ = x.shape
e = W / 1600


def lineal(hexa):
    c = [int(hexa[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return np.array([v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c])


def desenfoca(a, s):
    p = int(s * 3) + 2
    b = np.pad(a, ((p, p), (p, p), (0, 0)), mode="edge")
    fy, fx = np.fft.fftfreq(b.shape[0])[:, None], np.fft.rfftfreq(b.shape[1])[None]
    g = np.exp(-2 * (np.pi * s) ** 2 * (fx**2 + fy**2))[..., None]
    return np.fft.irfft2(np.fft.rfft2(b, axes=(0, 1)) * g, s=b.shape[:2], axes=(0, 1))[p:-p, p:-p]


def nubes(semilla, base):
    r = np.random.default_rng(semilla)
    o = np.zeros((H, W, 1))
    for i in range(5):
        o += 0.55**i * desenfoca(r.standard_normal((H, W, 1)), base / 2**i) * (base / 2**i)
    return np.clip((o - o.mean()) / o.std() * 0.35 + 0.5, 0, 1)


yy, xx = np.mgrid[0:H, 0:W]
zona = np.exp(-(((xx / W - 0.73) / 0.2) ** 2) - (((yy / H - 0.86) / 0.11) ** 2))[..., None]
x += zona * nubes(3, 95 * e) ** 1.6 * lineal(BRUMA) * 0.15

luces = np.clip(x - 1.0, 0, 14)
for s, k in ((5, 0.16), (18, 0.10), (60, 0.09), (150, 0.05)):
    x += k * desenfoca(luces, s * e)

# Curva por canal, con algo de cruce para que las luces no se quemen de color
GRIS = np.array([0.2126, 0.7152, 0.0722])
x = (x * 0.93 + (x @ GRIS)[..., None] * 0.07) * 0.82
y = np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
y = np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(y, 1 / 2.4) - 0.055)
g = (y @ GRIS)[..., None]
y = np.clip(g + (y - g) * 1.12, 0, 1)

im = Image.fromarray((y * 255 + 0.5).astype("u1")).resize((ANCHO, round(H * ANCHO / W)), Image.LANCZOS)
z = np.asarray(im).astype("f8")
z += np.random.default_rng(1).normal(0, 1.15, z.shape[:2] + (1,))
os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
Image.fromarray(z.clip(0, 255).astype("u1")).save(SALIDA, quality=84, method=6)
