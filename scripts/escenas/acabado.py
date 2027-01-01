"""Revelado de una sección, de una portada o del paisaje de la clase: brillo de las luces, curva de cine y grano."""
import os
import sys

import numpy as np
from PIL import Image

nombre = sys.argv[1]
TRABAJO = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".trabajo")
PUBLICO = os.path.join(TRABAJO, "..", "..", "..", "public")
ANCHOS = {"plataformas": 960, "cursos": 960, "herramientas": 960, "recursos": 960, "aprende": 1440, "revende": 1440, "recarga": 1600}
LUZ = nombre
if nombre in ANCHOS:
    SALIDA, ANCHO, CALIDAD = os.path.join(PUBLICO, "secciones", nombre + ".webp"), ANCHOS[nombre], {"quality": 84, "method": 6}
elif nombre == "paisaje":
    # No va a la tienda: es lo que pasa en la pantalla de la clase
    SALIDA, ANCHO, CALIDAD = os.path.join(TRABAJO, "recortes", "paisaje.png"), 1200, {}
else:
    LUZ = "portada-" + nombre
    SALIDA, ANCHO, CALIDAD = os.path.join(PUBLICO, "portadas", nombre + ".avif"), 720, {"quality": 62, "speed": 2}

x = np.load(os.path.join(TRABAJO, LUZ + ".npy")).astype("f8")
x = np.nan_to_num(np.clip(x, 0, 60))
H, W, _ = x.shape
# Los radios se pensaron para las secciones, de 1600 de ancho
e = W / 1600


def desenfoca(a, s):
    p = int(s * 3) + 2
    b = np.pad(a, ((p, p), (p, p), (0, 0)), mode="edge")
    fy, fx = np.fft.fftfreq(b.shape[0])[:, None], np.fft.rfftfreq(b.shape[1])[None]
    g = np.exp(-2 * (np.pi * s) ** 2 * (fx**2 + fy**2))[..., None]
    return np.fft.irfft2(np.fft.rfft2(b, axes=(0, 1)) * g, s=b.shape[:2], axes=(0, 1))[p:-p, p:-p]


luces = np.clip(x - 1.0, 0, 14)
for s, k in ((5, 0.16), (18, 0.10), (60, 0.09), (150, 0.05)):
    x += k * desenfoca(luces, s * e)

# Curva por canal, con algo de cruce para que las luces no se quemen de color
GRIS = np.array([0.2126, 0.7152, 0.0722])
cruce = 0.045
x = (x * (1 - cruce) + (x @ GRIS)[..., None] * cruce) * 0.82
y = np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
y = np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(y, 1 / 2.4) - 0.055)
g = (y @ GRIS)[..., None]
y = np.clip(g + (y - g) * 1.12, 0, 1)

im = Image.fromarray((y * 255 + 0.5).astype("u1")).resize((ANCHO, round(H * ANCHO / W)), Image.LANCZOS)
z = np.asarray(im).astype("f8")
z += np.random.default_rng(1).normal(0, 1.15, z.shape[:2] + (1,))
os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
Image.fromarray(z.clip(0, 255).astype("u1")).save(SALIDA, **CALIDAD)
