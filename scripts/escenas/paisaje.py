"""
El paisaje que se ve en la clase del anuncio de los cursos: un lago entre montañas al atardecer.

  blender -b --factory-startup -P scripts/escenas/paisaje.py
  python scripts/escenas/acabado.py paisaje

El primero acepta después las muestras y la escala en porcentaje, por ejemplo -- 32 50 para una prueba.
"""
import os
import random
import sys
from math import cos, pi, radians, sin

import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plato as S
import utileria as U
from piezas import lineal, mat
from plato import calculo, nodo

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
muestras = int(args[0]) if args else 256
escala = int(args[1]) if len(args) > 1 else 100
azar = random.Random(8)


def suaviza(desde, hasta, x):
    """De 0 a 1 entre los dos valores, sin esquinas."""
    t = min(1, max(0, (x - desde) / (hasta - desde)))
    return t * t * (3 - 2 * t)


def tuerce(p):
    """Corre cada punto para que las crestas no salgan parejas. noise_vector cambia en cada ejecución, noise no."""
    return p + Vector([noise.noise(p * 0.8 + Vector((0, 0, k))) for k in (0, 31.7, 67.3)]) * 0.35


def cielo():
    """El sol casi en el horizonte, al fondo del lago."""
    w = bpy.data.worlds.new("cielo")
    bpy.context.scene.world = w
    w.use_nodes = True
    s = nodo(w.node_tree, "ShaderNodeTexSky", sky_type="MULTIPLE_SCATTERING", sun_disc=False)
    s.sun_elevation, s.sun_rotation = radians(2.6), radians(6)
    s.air_density, s.aerosol_density, s.ozone_density = 1.1, 2.6, 4.0
    fondo = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    w.node_tree.links.new(s.outputs[0], fondo.inputs[0])
    fondo.inputs[1].default_value = 0.13


def piedra(roca, claro, bruma, desde, largo):
    """Roca oscura en lo empinado y clara donde se aplana. A partir de esa distancia la bruma la va tapando."""
    m = mat("piedra", roca, 0.95)
    nt, une = m.node_tree, m.node_tree.links.new
    b = U.base(m)
    b.inputs["Specular IOR Level"].default_value = 0.1
    normal = nodo(nt, "ShaderNodeSeparateXYZ")
    une(nodo(nt, "ShaderNodeNewGeometry").outputs["Normal"], normal.inputs[0])
    tinte = nodo(nt, "ShaderNodeValToRGB")
    une(normal.outputs["Z"], tinte.inputs[0])
    for e, (sitio, color) in zip(tinte.color_ramp.elements, ((0.55, roca), (0.8, claro))):
        e.position, e.color = sitio, (*lineal(color), 1)
    une(tinte.outputs[0], b.inputs["Base Color"])
    c = calculo(nt)
    d = c("MAXIMUM", c("SUBTRACT", nodo(nt, "ShaderNodeCameraData").outputs["View Distance"], desde), 0.0)
    em = nodo(nt, "ShaderNodeEmission")
    em.inputs[0].default_value = (*lineal(bruma), 1)
    mezcla = nodo(nt, "ShaderNodeMixShader")
    une(c("SUBTRACT", 1.0, c("EXPONENT", c("MULTIPLY", d, -1.0 / largo))), mezcla.inputs[0])
    une(b.outputs[0], mezcla.inputs[1])
    une(em.outputs[0], mezcla.inputs[2])
    une(mezcla.outputs[0], next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    return m


def sierra(equis, hondo, alto, detalle, semilla, falda, lomo, m, paso):
    """
    Relieve en coordenadas del mundo. falda(x) dice cuánto se levanta a cada lado y lomo, el arco de
    delante hacia atrás: dónde empieza y cuánto recorre.
    """
    (x0, x1), (y0, y1), (desde, tramo) = equis, hondo, lomo
    nx, ny = int((x1 - x0) / paso), int((y1 - y0) / paso)
    vs = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            p = tuerce(Vector((x * detalle, y * detalle, semilla)))
            h = noise.ridged_multi_fractal(p, 0.95, 2.1, 9, 1.0, 1.9, noise_basis="PERLIN_ORIGINAL")
            vs.append((x, y, alto * falda(x) * sin(pi * (desde + tramo * j / ny)) * (0.35 + 0.33 * h) - 0.6))
    f = nx + 1
    return U.malla("sierra", vs, [(j * f + i, j * f + i + 1, (j + 1) * f + i + 1, (j + 1) * f + i) for j in range(ny) for i in range(nx)], m)


def pino(semilla, m):
    """Once pisos de ramas desparejas sobre un tronco que apenas asoma."""
    rnd = random.Random(semilla)
    vs, fs, n = [], [], 18
    for k in range(11):
        z, r, b = 0.1 + k * 0.082, 0.17 * (1 - k / 11.6) ** 0.9, len(vs)
        vs.append((0, 0, z + 0.15))
        for i in range(n):
            a = 2 * pi * (i + rnd.random() * 0.5) / n
            largo = r * (0.45 + 0.3 * rnd.random() if i % 2 else 0.85 + 0.3 * rnd.random())
            vs.append((largo * cos(a), largo * sin(a), z - 0.05 * rnd.random()))
        fs += [(b, b + 1 + i, b + 1 + (i + 1) % n) for i in range(n)]
    b = len(vs)
    vs += [(-0.01, 0, 0), (0.01, 0, 0), (0, 0, 0.3)]
    fs.append((b, b + 1, b + 2))
    me = bpy.data.meshes.new("pino")
    me.from_pydata(vs, [], fs)
    me.update()
    me.materials.append(m)
    return me


def siembra(suelo, pinos, cuantos, equis, hondo, cima, talla):
    """Bosque sobre una ladera: ni en el agua, ni en lo muy empinado, ni por encima de la cima."""
    bpy.context.view_layer.update()
    relieve = BVHTree.FromObject(suelo, bpy.context.evaluated_depsgraph_get())
    puestos = 0
    for _ in range(cuantos * 20):
        if puestos == cuantos:
            break
        x, y = azar.uniform(*equis), azar.uniform(*hondo)
        lugar, normal, *_ = relieve.ray_cast(Vector((x, y, 200)), Vector((0, 0, -1)))
        if lugar is None or not 0 < lugar.z < cima * azar.uniform(0.6, 1) or normal.z < 0.35:
            continue
        o = bpy.data.objects.new("pino", azar.choice(pinos))
        bpy.context.scene.collection.objects.link(o)
        k = talla * azar.uniform(0.6, 1.25)
        o.location = (x, y, lugar.z - 0.05 * k)
        o.scale = (k, k, k * azar.uniform(0.95, 1.35))
        o.rotation_euler.z = azar.uniform(0, 6)
        puestos += 1


S.motor(muestras, 1200, 675, escala, 0.02)
cielo()
verde = mat("pino", "#0a100c", 0.95)
pinos = [pino(i, verde) for i in range(5)]

# De atrás hacia delante, dejando el lago abierto al centro
lejos = piedra("#3a3038", "#c9b7bd", "#e8a47c", 60, 90)
medio = piedra("#2d2830", "#a998a6", "#c98872", 40, 95)
cerca = piedra("#15161a", "#3b3a40", "#8d5f5c", 26, 150)
sierra((-110, 120), (120, 190), 40, 0.032, 3.1, lambda x: 0.45 + 0.55 * suaviza(0, 60, abs(x - 12)), (0, 0.95), lejos, 0.7)
sierra((-80, 6), (62, 112), 30, 0.05, 9.4, lambda x: suaviza(4, -46, x), (0.06, 0.9), medio, 0.4)
sierra((12, 96), (56, 108), 27, 0.05, 21.4, lambda x: suaviza(12, 58, x), (0.06, 0.9), medio, 0.4)
izquierda = sierra((-60, -3), (24, 62), 17, 0.07, 5.2, lambda x: suaviza(-4, -32, x), (0.08, 0.85), cerca, 0.22)
derecha = sierra((9, 62), (20, 58), 14, 0.07, 14.7, lambda x: suaviza(9, 36, x), (0.08, 0.85), cerca, 0.22)
siembra(izquierda, pinos, 2600, (-40, -4), (24, 50), 9.5, 1.7)
siembra(derecha, pinos, 2400, (10, 40), (20, 46), 8.0, 1.6)

U.agua(500, 300, "#0a1420", 0.03, 0.05, 1.4).location = (0, -10, 0)
S.luz("SUN", (15, 140, 8), (0, 0, 0), 3.0, "#ffab66", 0.02)
S.camara((0, -9, 2.0), (3.2, 60, 8.4), 34)
S.renderiza("paisaje")
