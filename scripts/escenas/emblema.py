"""
El emblema de la tienda en volumen, para el formulario de ingreso: disco negro, aro lima y las dos letras.

  blender -b --factory-startup -P scripts/escenas/emblema.py
  python scripts/escenas/cuadros.py emblema

El primero acepta después de -- las muestras y la escala en porcentaje, por ejemplo 40 50 para una prueba.
"""
import os
import re
import sys
from math import cos, exp, radians, sin

import bpy
import numpy as np
from mathutils import Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plato as S
import utileria as U
from piezas import en, grupo, torno
from plato import campana as resplandor, lejos, luz, nodo
from utileria import laca

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
# Centro y radio del disco en public/icono.svg, y el radio donde corre el aro
CX, CY, DISCO, R = 358, 222, 187, 174


def campana(x, ancho):
    return exp(-((x / ancho) ** 2) / 2)


def aro(g):
    """Los dos bordes del aro en ese grado, como en src/ui/emblema.tsx: se ensancha arriba y abajo a la derecha."""
    fuera = 2.9 + 4.7 * campana(g - 300, 13) + 2.6 * campana(g - 411, 15) - 1.5 * campana(g - 366, 18) + 0.9 * campana(g - 480, 40)
    dentro = 1.3 + 9 * campana(g - 238, 15) + 2.6 * campana(g - 279, 17) + 6 * campana(g - 409, 25)
    return R + fuera + 2.6, R - dentro - 3.4


def circulo(borde):
    grados = np.linspace(161, 521, 361)[:-1]
    return np.array([(aro(g)[borde] * cos(radians(g)) / DISCO, -aro(g)[borde] * sin(radians(g)) / DISCO) for g in grados])


def letras():
    """La D y la N. El círculo del ícono viaja con ellas para saber dónde y de qué tamaño quedan."""
    svg = open(os.path.join(S.AQUI, "..", "..", "public", "icono.svg"), encoding="utf8").read()
    ds = re.findall(r'<path d="([^"]+)" fill="url\(#[dn]\)"', svg)
    cuerpo = f'<circle cx="{CX}" cy="{CY}" r="{DISCO}"/>' + "".join(f'<path d="{d}"/>' for d in ds)
    disco, *resto = U.trazos(600, 600, cuerpo, "emblema")
    bajo, tope = disco[0].min(0), disco[0].max(0)
    k = 2 / (tope - bajo)[0]
    return [[U.limpia((p - (bajo + tope) / 2) * k, 0.002) for p in parte] for parte in resto]


sc = S.motor(int(args[0]) if args else 220, 760, 760, int(args[1]) if len(args) > 1 else 100)
sc.render.film_transparent = True
S.mundo("#e9ffd2", 0.16)

NEGRO = laca("disco", "#040604", 0.16)
LIMA = laca("lima", "#58e205", 0.24, emite=0.3)
ENE = U.degradado("ene", ["#3cc200", "#5fe60a", "#93fa20"], "Z", -0.7, 0.35, 0.3, 0.35, emite=0.42)
BLANCO = laca("blanco", "#ffffff", 0.32, emite=0.16)
for m in (BLANCO, ENE):
    U.base(m).inputs["Specular IOR Level"].default_value = 0.3
U.base(BLANCO).inputs["Coat Weight"].default_value = 0.3

# El disco con el canto redondeado y un escalón fino por donde corre el aro
H = 0.115
perfil = [(0, H), (0.985, H), (0.997, H - 0.006), (1.004, H - 0.016), (1.007, H - 0.03), (1.007, -H + 0.03), (1.0, -H + 0.01), (0.98, -H), (0, -H)]
disco = en(torno(perfil, NEGRO, 220, angulo=30), (0, 0, 0), (90, 0, 0))
anillo = U.volumen([circulo(0), circulo(1)], 0.11, 0.013, LIMA, "aro")
anillo.location.y = -H - 0.02
de, ene = (U.volumen(p, 0.24, 0.02, m, n) for p, m, n in zip(letras(), (BLANCO, ENE), "dn"))
de.location.y, ene.location.y = -H - 0.115, -H - 0.17
grupo([disco, anillo, de, ene], (0, 0, 0), (-7, 0, 21))



def barrido(lugar, giro, fuerza):
    """Panel que solo se ve reflejado: un barrido de luz en diagonal sobre el disco, con un borde nítido y el otro perdido."""
    o = S.plano("panel", 3, 2, lugar)
    o.rotation_euler = ((-Vector(lugar)).to_track_quat("Z", "Y") @ Quaternion((0, 0, 1), radians(giro))).to_euler()
    m = bpy.data.materials.new("panel")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em = nodo(nt, "ShaderNodeEmission")
    nt.links.new(resplandor(nt, lejos(nt, 0, -2, 2.6, 1.9), fuerza), em.inputs[1])
    em.inputs[0].default_value = (0.86, 1, 0.74, 1)
    nt.links.new(em.outputs[0], nodo(nt, "ShaderNodeOutputMaterial").inputs[0])
    o.data.materials.append(m)
    o.visible_camera = o.visible_diffuse = o.visible_shadow = False


# El disco es un espejo negro: las luces no se reflejan en él, de eso se encarga el panel
luz("AREA", (-3.4, -6.4, 4.4), (0, 0, 0), 430, "#ffffff", 2.8).visible_glossy = False
luz("AREA", (4.4, -2.6, 0.8), (0, 0, 0), 120, "#f1ffe0", 0.6, 4.0).visible_glossy = False
luz("AREA", (-3.2, -5.0, 5.6), (0, 0, 0.4), 190, "#f4ffe8", 1.1, 6.0)
luz("AREA", (-3.0, 2.2, 1.8), (0, 0, 0), 240, "#d9ff9a", 0.7, 3.6)
luz("AREA", (2.6, 2.6, -1.6), (0, 0, 0), 200, "#8dff2e", 0.8, 3.2)
barrido((3.1, -4.4, 3.3), 24, 1.5)
S.camara((0, -10.1, 0), (0, 0, 0), 169, (-0.01, 0))
S.renderiza("emblema")
