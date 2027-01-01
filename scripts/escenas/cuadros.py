"""
Revelado del robot. Con `carrera` junta los cuadros en public/robot.avif y con `ingreso` en public/robot-trae.avif,
cada uno con su versión chica; con `retrato` deja la imagen de cuerpo entero en la carpeta exportacion, con `emblema`
el logo en volumen y con `anuncio` prepara los cuadros del video: el color arriba y la transparencia abajo, que la
página vuelve a unir.
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

from revelado import revela as curva

AQUI = os.path.dirname(os.path.abspath(__file__))
TRABAJO, RAIZ = os.path.join(AQUI, ".trabajo"), os.path.join(AQUI, "..", "..")
# Lo que se usa de cada cuadro de 930 × 990: izquierda, arriba, ancho y alto. De aquí salen las medidas de src/tienda/robot.tsx
CORTE = (70, 36, 720, 936)
COLUMNAS = 6


def revela(nombre, piso=True):
    """De luz lineal con transparencia a color de pantalla, con la misma curva de las escenas."""
    p = np.load(os.path.join(TRABAJO, nombre + ".npy")).astype("f8")
    a = np.clip(p[..., 3:], 0, 1)
    y = curva(np.where(a > 1e-4, p[..., :3] / np.maximum(a, 1e-4), 0))
    if not piso:
        return y, a
    # La sombra es lo único del todo negro: hasta la goma refleja algo
    sombra = 1 - np.clip(p[..., :3].max(-1, keepdims=True) / 0.0012, 0, 1)
    return y, limpia(a, sombra)


def limpia(a, es):
    """Aclara la sombra y la apaga antes del borde, el robot queda como está."""
    alto, ancho = a.shape[:2]
    # Más arriba del piso lo negro son rincones del robot
    es = es * (np.arange(alto) > alto * 0.84)[:, None, None]
    lado = np.minimum(np.arange(ancho), np.arange(ancho)[::-1])[None, :, None] / (ancho * 0.12)
    pie = np.arange(alto)[::-1][:, None, None] / (alto * 0.025)
    borde = np.clip(np.minimum(lado, pie), 0, 1)
    suave = np.clip((a - 0.02) / 0.98, 0, 1) * 0.62 * borde * borde * (3 - 2 * borde)
    return a * (1 - es) + suave * es


def reduce(y, a, talla):
    """Achica con el color multiplicado por la transparencia, así el contorno no se mancha."""
    canales = [Image.fromarray(c.astype("f4")).resize(talla, Image.LANCZOS) for c in np.moveaxis(np.concatenate([y * a, a], -1), -1, 0)]
    q = np.clip(np.stack([np.asarray(c) for c in canales], -1), 0, 1)
    rgb = np.where(q[..., 3:] > 1e-3, q[..., :3] / np.maximum(q[..., 3:], 1e-3), 0)
    return (np.concatenate([np.clip(rgb, 0, 1), q[..., 3:]], -1) * 255 + 0.5).astype("u1")


def lamina(nombre, cuadros, columnas, ancho, alto, quality=54):
    """Todos los cuadros en una sola imagen, de izquierda a derecha y de arriba abajo."""
    hoja = np.zeros((alto * -(-len(cuadros) // columnas), ancho * columnas, 4), "u1")
    for i, (y, a) in enumerate(cuadros):
        f, c = divmod(i, columnas)
        hoja[f * alto : (f + 1) * alto, c * ancho : (c + 1) * ancho] = reduce(y, a, (ancho, alto))
    ruta = os.path.join(RAIZ, "public", nombre + ".avif")
    Image.fromarray(hoja).save(ruta, quality=quality, speed=3)
    print(nombre, hoja.shape[1], "x", hoja.shape[0], "cuadro", ancho, "x", alto, os.path.getsize(ruta) // 1024, "KB")


def apila(nombre):
    """Color ya multiplicado por la transparencia y, debajo, la transparencia en gris."""
    ruta, origen = os.path.join(TRABAJO, "pila", nombre + ".png"), os.path.join(TRABAJO, "anuncio", nombre + ".npy")
    if not os.path.exists(ruta) or os.path.getmtime(ruta) < os.path.getmtime(origen):
        y, a = revela("anuncio/" + nombre, piso=False)
        Image.fromarray((np.concatenate([y * a, np.repeat(a, 3, -1)]) * 255 + 0.5).astype("u1")).save(ruta, compress_level=1)


if __name__ != "__main__":
    pass
elif sys.argv[1] == "anuncio":
    os.makedirs(os.path.join(TRABAJO, "pila"), exist_ok=True)
    with ProcessPoolExecutor() as grupo:
        list(grupo.map(apila, sorted(n[:-4] for n in os.listdir(os.path.join(TRABAJO, "anuncio")) if n.endswith(".npy")), chunksize=4))
    # La tablet sola, que es como empieza, y el robot sonriendo para cuando no hay video
    for cuadro, nombre in (("0000", "anuncio-inicio"), ("0044", "anuncio")):
        y, a = revela("anuncio/" + cuadro, piso=False)
        Image.fromarray(reduce(y, a, (y.shape[1], y.shape[0]))).save(os.path.join(RAIZ, "public", nombre + ".avif"), quality=62, speed=3)
elif sys.argv[1] == "ingreso":
    # Los dos últimos no son de la subida: el robot asomado, con los ojos abiertos y cerrados
    *sube, abiertos, cerrados = (revela(f"ingreso/{i:02d}", piso=False) for i in range(56))
    lamina("robot-trae", sube, 9, 528, 374)
    lamina("robot-trae-chico", sube, 9, 288, 204)
    lamina("robot-asoma", [abiertos, cerrados], 2, 528, 374, 62)
elif sys.argv[1] == "emblema":
    y, a = revela("emblema", piso=False)
    Image.fromarray(reduce(y, a, (640, 640))).save(os.path.join(RAIZ, "public", "emblema.avif"), quality=66, speed=3)
elif sys.argv[1] == "retrato":
    os.makedirs(os.path.join(RAIZ, "exportacion"), exist_ok=True)
    y, a = revela("robot-retrato")
    Image.fromarray(reduce(y, a, (y.shape[1], y.shape[0]))).save(os.path.join(RAIZ, "exportacion", "robot.png"))
else:
    x0, y0, w, h = CORTE
    cuadros = []
    for i in range(24):
        y, a = revela(f"robot-{i:02d}")
        k = y.shape[1] / 930
        zona = slice(round(y0 * k), round((y0 + h) * k)), slice(round(x0 * k), round((x0 + w) * k))
        cuadros.append((y[zona], a[zona]))
    for nombre, alto in (("robot", 520), ("robot-chico", 338)):
        lamina(nombre, cuadros, COLUMNAS, round(alto * w / h), alto)
