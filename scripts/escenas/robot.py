"""
El robot que trae las marcas: el modelo, la carrera y sus cuadros.

  node scripts/escenas/texturas.mjs
  blender -b --factory-startup -P scripts/escenas/robot.py -- carrera
  python scripts/escenas/cuadros.py carrera

Con `retrato` en vez de `carrera` sale de cuerpo entero. Después acepta las muestras, la escala
en porcentaje y los cuadros, por ejemplo para una prueba: carrera 48 50 0,6,12
La carrera queda animada en .trabajo/robot.blend para abrirla en Blender.
"""
import os
import sys
from math import cos, pi, radians, sin

import bpy
import numpy as np
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from cuerpo import (AGARRA, ANTE, APUNTA, BRAZO, HOMBRO_X, PUNO, SUELTA, agarre, aplica, arma, brazo_a, dobla, echa, ejes,
                    estudio, gira, guarda, modo, paso, pierna_a, sc, solo, sombra, spline, tramo, tronco)

CUADROS = 24


# ---------------------------------------------------------------- poses
def pose_retrato():
    """La del diseño: apunta con una mano y descansa la otra."""
    giro = -20
    m = tronco((0, 0, 1.03), gira(giro + 3), gira(giro, 1), gira(giro - 3, -1, 2))
    r = gira(giro).to_3x3()
    frente = r @ Vector((0, -1, 0))
    for lado, s in (("izq", 1), ("der", -1)):
        pierna_a(m, lado, r @ Vector((s * 0.215, 0.01, 0.13)), gira(giro + 9 * s), r @ Vector((s * 0.12, -1, 0)))
    hom = m["pecho"] @ Vector((-HOMBRO_X, 0, 0.142))
    mun = hom + r @ Vector((-0.42, -0.42, 0.02))
    codo, mun = dobla(hom, mun, BRAZO, ANTE, r @ Vector((-0.35, 0.4, -1)))
    dedo = (r @ Vector((-0.95, -0.5, 0.42))).normalized()
    arriba = Vector((0, 0, 1))
    x = dedo.cross(arriba).normalized()
    # Palma hacia dentro, con el pulgar arriba
    y = -(r @ Vector((0.4, -1, 0.0)))
    z = -dedo
    x = Vector(y).cross(z).normalized()
    brazo_a(m, "der", codo, mun, r @ Vector((-0.3, -1, 0.3)), arriba, ejes(x, z.cross(x), z, mun))
    hom = m["pecho"] @ Vector((HOMBRO_X, 0, 0.142))
    mun = hom + r @ Vector((0.16, -0.24, -0.62))
    codo, mun = dobla(hom, mun, BRAZO, ANTE, r @ Vector((0.7, 0.9, 0)))
    brazo_a(m, "izq", codo, mun, frente, r @ Vector((-0.6, -0.8, 0.2)), tramo(mun, mun + r @ Vector((-0.2, -0.28, -0.9)), r @ Vector((-1, 0.2, 0))))
    return m


# Carrera hacia −X. `s` es lo que avanza cada pie respecto de la cadera y el piso está en z = 0
APOYO, VUELTA = 0.34, 2.42
ARGOLLA, TIRA = Vector((0.93, -0.36, 1.115)), Vector((1, 0.02, -0.42)).normalized()
_pisa = lambda p: (0.4 - VUELTA * p, 52 * float(paso(np.array(p), 0.13, 0.37)))


def en_piso(p):
    """El metatarso no se mueve del piso y el talón se levanta."""
    b, a = _pisa(p)
    c, g = cos(radians(a)), sin(radians(a))
    return b - 0.16 * c + 0.13 * g, 0.16 * g + 0.13 * c, a


_e, _d = 1e-3, None
_a, _b, _c = en_piso(APOYO), en_piso(APOYO - 1e-3), (en_piso(0.0), en_piso(1e-3))
_vf = [(x - y) / 1e-3 for x, y in zip(_a, _b)]
_vi = [(y - x) / 1e-3 for x, y in zip(*_c)]
_vuelo = np.array([
    (APOYO, *_a),
    (0.45, -0.665, 0.40, 84),
    (0.57, -0.50, 0.565, 78),
    (0.69, -0.06, 0.515, 40),
    (0.80, 0.33, 0.385, 4),
    (0.90, 0.455, 0.235, -10),
    (1.0, *_c[0]),
])
_curvas = [spline(_vuelo[:, 0], _vuelo[:, i + 1], _vf[i], _vi[i]) for i in range(3)]


def pie_en(p):
    p %= 1
    return en_piso(p) if p < APOYO else tuple(float(f(p)) for f in _curvas)


largo = []


def pose_carrera(p):
    onda = lambda k, f: cos(2 * pi * (k * p - f))
    # Más bajo a mitad del apoyo y más alto en el aire
    alto = 0.955 + 0.05 * onda(2, 0.86)
    m = tronco((0.02 + 0.012 * onda(2, 0.3), 0, alto),
               echa(17) @ gira(-80 - 9 * onda(1, 0), 0, 4 * onda(1, 0.17)),
               echa(23 + 2 * onda(2, 0.1)) @ gira(-54 + 7 * onda(1, 0.02), 2, -2.5 * onda(1, 0.17)),
               echa(8 + 2.2 * onda(2, 0.22)) @ gira(-40 + 2 * onda(1, 0.05), 2, 1.5 * onda(1, 0.2)))
    frente = Vector((-1, 0, 0))
    for lado, y, f in (("izq", -0.115, 0.0), ("der", 0.115, 0.5)):
        s, z, a = pie_en(p + f)
        pierna_a(m, lado, (-s, y, z), gira(-90 + (4 if lado == "izq" else -4), a), frente)
    # Brazo libre: acompaña a la pierna contraria
    t = gira(-70 + 7 * onda(1, 0.02)).to_3x3()
    hom = m["pecho"] @ Vector((-HOMBRO_X, 0, 0.142))
    ang, flex = 2 + 42 * onda(1, 0.0), 84 + 10 * onda(1, 0.0)
    d1 = t @ gira(0, -ang, 11).to_3x3() @ Vector((0, 0, -1))
    d2 = t @ gira(0, -ang - flex, -6).to_3x3() @ Vector((0, 0, -1))
    codo = hom + d1 * BRAZO
    mun = codo + d2 * ANTE
    f1 = t @ gira(0, -ang, 0).to_3x3() @ Vector((0, -1, 0))
    f2 = t @ gira(0, -ang - flex, 0).to_3x3() @ Vector((0, -1, 0))
    brazo_a(m, "der", codo, mun, f1, f2, tramo(mun, mun + d2, t @ Vector((1, 0, 0))))
    # Brazo que jala: la argolla queda siempre en el mismo sitio, tirante
    hom = m["pecho"] @ Vector((HOMBRO_X, 0, 0.142))
    z = -TIRA
    y = Vector((0.0, -0.9, 0.45))
    y = (y - z * y.dot(z)).normalized()
    palma = ejes(y.cross(z), y, z, (0, 0, 0))
    palma.translation = ARGOLLA - palma.to_3x3() @ PUNTA
    codo, _ = dobla(hom, palma.translation, BRAZO, ANTE, Vector((0.25, -0.35, -1)))
    largo.append((palma.translation - hom).length / (BRAZO + ANTE))
    brazo_a(m, "izq", codo, palma.translation, Vector((-1, -0.2, 0)), Vector((0, -0.4, 1)), palma)
    return m


if modo == "retrato":
    arma({"izq": (SUELTA, (30, 26)), "der": (APUNTA, (8, 60))})
    aplica(pose_retrato())
    estudio(3.3, 1160, 1320, (-0.16, 0, 1.52), 5, 13)
    sombra()
    guarda("robot-retrato")
elif modo == "carrera":
    asa, PUNTA = agarre()
    arma({"izq": (AGARRA, (20, 58)), "der": (PUNO, (24, 62))}, *asa)
    estudio(3.3, 1240, 1320, (0.0, 0, 1.43))
    sombra()
    for i in range(CUADROS + 1):
        aplica(pose_carrera(i / CUADROS), i + 1)
    print("brazo que jala, de %.2f a %.2f de su largo" % (min(largo), max(largo)))
    sc.frame_start, sc.frame_end = 1, CUADROS
    sc.render.fps = 48
    if not solo:
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, ".trabajo", "robot.blend"), compress=True)
    for i in solo or range(CUADROS):
        sc.frame_set(i + 1)
        guarda(f"robot-{i:02d}")
