"""
Imágenes de las cuatro secciones del inicio.

  node scripts/escenas/texturas.mjs
  blender -b --factory-startup -P scripts/escenas/escenas.py -- plataformas
  python scripts/escenas/acabado.py plataformas

El segundo comando acepta después las muestras y la escala en porcentaje, por ejemplo 48 50 para una prueba.
"""
import os
import sys
from math import cos, pi, radians, sin

import bpy
import numpy as np
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import piezas as P
from piezas import grupo, lineal, mat

args = sys.argv[sys.argv.index("--") + 1 :]
nombre = args[0]
muestras = int(args[1]) if len(args) > 1 else 320
escala = int(args[2]) if len(args) > 2 else 100
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# Cada sección con su color: el fondo, el piso, la luz blanca y los dos contraluces
TONOS = {
    "plataformas": dict(fondo="#9c0826", piso="#571523", luz="#fff1ea", borde="#ff2f4a", borde2="#ff7a4d"),
    "cursos": dict(fondo="#a63c00", piso="#58290f", luz="#fff4e0", borde="#ff7a1a", borde2="#ffb52e"),
    "herramientas": dict(fondo="#0050ac", piso="#152f5e", luz="#eefaff", borde="#1f9dff", borde2="#35dcff"),
    "recursos": dict(fondo="#006c46", piso="#124632", luz="#effff6", borde="#10c47a", borde2="#6df0b4", haz="#7df0bb"),
}
T = TONOS[nombre]

# ---------------------------------------------------------------- render
sc.render.engine = "CYCLES"
pr = bpy.context.preferences.addons["cycles"].preferences
pr.compute_device_type = "OPTIX"
pr.get_devices()
for d in pr.devices:
    d.use = d.type != "CPU"
sc.cycles.device = "GPU"
sc.cycles.samples = muestras
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.008
sc.cycles.use_denoising = True
sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 8
sc.cycles.transparent_max_bounces = 16
sc.cycles.sample_clamp_indirect = 6
sc.render.resolution_x, sc.render.resolution_y = 1600, 1122
sc.render.resolution_percentage = escala
sc.view_settings.view_transform = "Raw"
sc.render.image_settings.file_format = "OPEN_EXR"
sc.render.image_settings.color_mode = "RGB"
sc.render.image_settings.color_depth = "32"
sc.render.filepath = os.path.join(AQUI, ".trabajo", nombre + ".exr")

w = bpy.data.worlds.new("mundo")
sc.world = w
w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (*lineal(T["fondo"]), 1)
bg.inputs[1].default_value = 0.025

# ---------------------------------------------------------------- cámara
cam = bpy.data.objects.new("camara", bpy.data.cameras.new("camara"))
sc.collection.objects.link(cam)
sc.camera = cam
# Los objetos van arriba a la derecha y dejan libre abajo a la izquierda para el nombre
cam.data.lens = 70
MIRA = Vector((0, 0, 1.6))
cam.location = (0, -10.35, 2.4)
cam.rotation_euler = (MIRA - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.shift_x, cam.data.shift_y = -0.158, -0.108


def luz(tipo, lugar, mira, fuerza, color, talla=1.0, **kw):
    d = bpy.data.lights.new("luz", tipo)
    d.energy = fuerza
    d.color = lineal(color)
    if tipo == "AREA":
        d.size = talla
    else:
        d.shadow_soft_size = talla
    for k, v in kw.items():
        setattr(d, k, v)
    o = bpy.data.objects.new("luz", d)
    sc.collection.objects.link(o)
    o.location = lugar
    o.rotation_euler = (Vector(mira) - Vector(lugar)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o


# ---------------------------------------------------------------- piso y fondo
def nodo(nt, tipo, **kw):
    n = nt.nodes.new(tipo)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def calculo(nt):
    def cuenta(op, a, b=None, c=None):
        n = nodo(nt, "ShaderNodeMath", operation=op)
        for k, x in enumerate((a, b, c)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                n.inputs[k].default_value = x
            else:
                nt.links.new(x, n.inputs[k])
        return n.outputs[0]

    return cuenta


def lejos(nt, cx, cy, sx, sy):
    """Distancia al centro, en partes de cada radio, sobre el plano del objeto."""
    c = calculo(nt)
    se = nodo(nt, "ShaderNodeSeparateXYZ")
    nt.links.new(nodo(nt, "ShaderNodeTexCoord").outputs["Object"], se.inputs[0])
    x = c("DIVIDE", c("SUBTRACT", se.outputs[0], cx), sx)
    y = c("DIVIDE", c("SUBTRACT", se.outputs[1], cy), sy)
    return c("SQRT", c("ADD", c("MULTIPLY", x, x), c("MULTIPLY", y, y)))


def plano(nombre, w, h, lugar, giro=(0, 0, 0)):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new(nombre, me)
    sc.collection.objects.link(o)
    o.location, o.rotation_euler = lugar, giro
    return o


# El piso se deshace hacia los lados, así no queda una línea de horizonte
piso = mat("piso", T["piso"], 0.55, 0, 0, 0.06, 7)
nt = piso.node_tree
c = calculo(nt)
d = lejos(nt, 0, 0, 4.6, 3.4)
b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
nt.links.new(c("SMOOTH_MIN", 1.0, c("MAXIMUM", c("MULTIPLY", c("SUBTRACT", 1.0, d), 1.7), 0.0), 0.2), b.inputs["Alpha"])
suelo = plano("suelo", 9, 9, (0, 0, 0))
suelo.data.materials.append(piso)

# El fondo se enciende detrás del aparato y se apaga hacia los bordes
m = bpy.data.materials.new("resplandor")
m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()
c = calculo(nt)
g = lambda d, k: c("MULTIPLY", c("EXPONENT", c("MULTIPLY", c("MULTIPLY", d, d), -1.0)), k)
em = nodo(nt, "ShaderNodeEmission")
em.inputs[0].default_value = (*lineal(T["fondo"]), 1)
nt.links.new(c("ADD", g(lejos(nt, 0.1, 0.55, 2.7, 2.5), 1.0), g(lejos(nt, 0.0, 0.2, 7.5, 5.0), 0.3)), em.inputs[1])
nt.links.new(em.outputs[0], nodo(nt, "ShaderNodeOutputMaterial").inputs[0])
fondo = plano("fondo", 26, 16, (0, 6, 1.9), (pi / 2, 0, 0))
fondo.data.materials.append(m)
fondo.visible_shadow = False


def haz(base, r0, r1, alto, fuerza):
    """Luz que sube y se abre: más viva abajo y al centro, con vetas a lo largo."""
    segs, aros = 160, 40
    vs, fs = [], []
    for j in range(aros + 1):
        r = r0 + (r1 - r0) * j / aros
        vs += [(r * cos(2 * pi * i / segs), r * sin(2 * pi * i / segs) * 0.8, alto * j / aros) for i in range(segs)]
    for j in range(aros):
        for i in range(segs):
            n = (i + 1) % segs
            fs.append((j * segs + i, (j + 1) * segs + i, (j + 1) * segs + n, j * segs + n))
    me = bpy.data.meshes.new("haz")
    me.from_pydata(vs, [], fs)
    me.shade_smooth()
    o = bpy.data.objects.new("haz", me)
    sc.collection.objects.link(o)
    o.location = base
    m = bpy.data.materials.new("haz")
    m.use_nodes = True
    nt, une = m.node_tree, m.node_tree.links.new
    nt.nodes.clear()
    c = calculo(nt)
    eje = nodo(nt, "ShaderNodeSeparateXYZ")
    une(nodo(nt, "ShaderNodeTexCoord").outputs["Object"], eje.inputs[0])
    t = c("DIVIDE", eje.outputs["Z"], alto)
    entra = c("MINIMUM", c("MULTIPLY", t, 7.0), 1.0)
    cae = c("POWER", c("SUBTRACT", 1.0, c("MINIMUM", t, 1.0)), 1.25)
    # Vetas: ruido estirado sobre la generatriz del cono
    lugar = nodo(nt, "ShaderNodeCombineXYZ")
    une(c("MULTIPLY", c("ARCTAN2", eje.outputs["Y"], eje.outputs["X"]), 5.2), lugar.inputs[0])
    une(c("MULTIPLY", t, 0.55), lugar.inputs[1])
    ruido = nodo(nt, "ShaderNodeTexNoise")
    ruido.inputs["Scale"].default_value = 1.15
    ruido.inputs["Detail"].default_value = 3
    une(lugar.outputs[0], ruido.inputs["Vector"])
    vetas = c("ADD", 0.28, c("MULTIPLY", c("POWER", ruido.outputs["Fac"], 2.2), 3.0))
    capa = nodo(nt, "ShaderNodeLayerWeight")
    capa.inputs["Blend"].default_value = 0.5
    borde = c("POWER", c("SUBTRACT", 1.0, capa.outputs["Facing"]), 2.4)
    # Delante de los objetos es más tenue
    frente = c("ADD", 0.12, c("MULTIPLY", c("GREATER_THAN", eje.outputs["Y"], 0.0), 0.88))
    total = c("MULTIPLY", c("MULTIPLY", c("MULTIPLY", cae, vetas), c("MULTIPLY", borde, frente)), c("MULTIPLY", entra, fuerza))
    em = nodo(nt, "ShaderNodeEmission")
    em.inputs[0].default_value = (*lineal(T["haz"]), 1)
    une(total, em.inputs[1])
    suma = nodo(nt, "ShaderNodeAddShader")
    une(em.outputs[0], suma.inputs[0])
    une(nodo(nt, "ShaderNodeBsdfTransparent").outputs[0], suma.inputs[1])
    une(suma.outputs[0], nodo(nt, "ShaderNodeOutputMaterial").inputs[0])
    me.materials.append(m)
    for v in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission", "visible_volume_scatter"):
        setattr(o, v, False)


# ---------------------------------------------------------------- composición
COMPOSICION = {
    # La tele enciende la sala
    "plataformas": lambda: (
        grupo(P.televisor(), (0.2, 0.5, 1.92), (3, -6, -20), 1.16),
        grupo(P.palomitas(16), (-0.94, -0.75, 0.64), (4, -13, 0), 1.18),
        grupo(P.control(), (1.12, -0.9, 1.02), (-22, 34, 14), 1.12),
    ),
    # Los libros apilados con el birrete encima
    "cursos": lambda: (
        grupo(P.birrete(), (0.06, 0, 2.06), (15, -9, 10), 1.12),
        grupo(P.libro("tapa3", "#d9d3c5", "VENTAS", 0.2, "#c23c08"), (0.12, 0, 0.62), (-90, 0, 74), 1.6),
        grupo(P.libro("tapa2", "#7d1826", "VIDEO", 0.17, "#f3dcc0"), (0.04, 0, 0.955), (-90, 0, 104), 1.54),
        grupo(P.libro("tapa1", "#10343d", "DISEÑO", 0.2), (0.08, 0, 1.27), (-90, 0, 82), 1.48),
        grupo(P.lapiz(), (-1.1, -0.5, 1.34), (-12, -24, 0), 1.25),
    ),
    # El celular al frente, la cámara y la carta de color detrás
    "herramientas": lambda: (
        grupo(P.camara("#12d4e6"), (0.8, 0.35, 1.84), (10, 7, -22), 1.16),
        grupo(P.telefono(), (-0.26, -0.7, 1.56), (-8, -11, 12), 1.18),
        grupo(P.muestras(), (-0.62, 0.1, 0.92), (-6, -34, 8), 1.34),
    ),
    # La caja abierta suelta todo lo que trae
    "recursos": lambda: (
        grupo(P.caja_abierta(T["luz"]), (0.22, 0, 0.93), (9, 0, -24), 0.94),
        grupo(P.claqueta(), (0.14, -0.05, 1.98), (-6, -9, 12), 0.72),
        grupo(P.rollo(), (1.08, 0.1, 1.98), (-6, 12, -22), 0.64),
        grupo(P.foto("foto1"), (-0.78, -0.1, 1.58), (-10, -20, 20), 0.86),
        grupo(P.letra("A", "#f2f4f3"), (-0.7, -0.1, 2.34), (-8, -16, 22), 0.84),
    ),
}

antes = set(sc.collection.objects)
COMPOSICION[nombre]()
objetos = bpy.data.collections.new("objetos")
for o in set(sc.collection.objects) - antes:
    objetos.objects.link(o)


# ---------------------------------------------------------------- luces
def solo_objetos(o):
    """La luz no toca el piso, así no lo mancha de color."""
    o.light_linking.receiver_collection = objetos


# Contraluces del color de la sección, muy marcados, y una principal blanca desde arriba
solo_objetos(luz("AREA", (-3.4, 2.4, 2.4), (0, 0, 1.6), 520, T["borde"], 1.8))
solo_objetos(luz("AREA", (3.4, 2.2, 2.9), (0, 0, 1.7), 300 if nombre == "recursos" else 460, T["borde2"], 1.8))
solo_objetos(luz("AREA", (3.0, -6.5, 1.0), (0, 0, 1.6), 90, T["borde2"], 3.0))
luz("AREA", (-2.2, -4.2, 5.4), (0, 0, 1.6), 330, "#ffffff", 2.2)
if nombre == "plataformas":
    solo_objetos(luz("AREA", (0.0, -0.9, 1.9), (-0.9, -0.8, 1.2), 16, "#ff9d8a", 0.8))
if nombre == "recursos":
    # La luz sale de la caja
    haz((0.22, 0.12, 1.2), 0.5, 1.25, 1.75, 2.0)
    solo_objetos(luz("SPOT", (0.22, 0.05, 1.25), (0.15, 0, 3), 300, T["luz"], 0.3, spot_size=radians(95), spot_blend=0.8))

bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(sc.render.filepath)
px = np.empty(im.size[0] * im.size[1] * im.channels, "f")
im.pixels.foreach_get(px)
np.save(sc.render.filepath.replace(".exr", ".npy"), px.reshape(im.size[1], im.size[0], im.channels)[::-1, :, :3])
