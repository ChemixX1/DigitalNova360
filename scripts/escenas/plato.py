"""El plató que comparten las escenas: motor, cámara, luces, cuentas con nodos y la salida del render."""
import os

import bpy
import numpy as np
from mathutils import Vector

from piezas import lineal

AQUI = os.path.dirname(os.path.abspath(__file__))


def motor(muestras, ancho, alto, escala=100, umbral=0.008):
    """Escena vacía con Cycles, en la tarjeta de video si la hay y si no en el procesador."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    pr = bpy.context.preferences.addons["cycles"].preferences
    pr.compute_device_type = "OPTIX"
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type != "CPU"
    sc.cycles.device = "GPU"
    sc.cycles.samples = muestras
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = umbral
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 8
    sc.cycles.transparent_max_bounces = 16
    sc.cycles.sample_clamp_indirect = 6
    sc.render.resolution_x, sc.render.resolution_y = ancho, alto
    sc.render.resolution_percentage = escala
    sc.view_settings.view_transform = "Raw"
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "32"
    return sc


def mundo(color, fuerza):
    w = bpy.data.worlds.new("mundo")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (*lineal(color), 1)
    bg.inputs[1].default_value = fuerza


def camara(lugar, mira, lente=70, corre=(0, 0), foco=None, apertura=0.25):
    """Con foco desenfoca lo que queda delante o detrás de esa distancia."""
    sc = bpy.context.scene
    cam = bpy.data.objects.new("camara", bpy.data.cameras.new("camara"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = lente
    cam.location = lugar
    cam.rotation_euler = (Vector(mira) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.shift_x, cam.data.shift_y = corre
    if foco:
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = foco
        cam.data.dof.aperture_fstop = apertura
        cam.data.dof.aperture_blades = 7
    return cam


def luz(tipo, lugar, mira, fuerza, color, talla=1.0, alto=None, **kw):
    """Con alto, una luz de área alargada."""
    d = bpy.data.lights.new("luz", tipo)
    d.energy = fuerza
    d.color = lineal(color)
    if tipo == "AREA":
        d.size = talla
        if alto:
            d.shape, d.size_y = "RECTANGLE", alto
    else:
        d.shadow_soft_size = talla
    for k, v in kw.items():
        setattr(d, k, v)
    o = bpy.data.objects.new("luz", d)
    bpy.context.scene.collection.objects.link(o)
    o.location = lugar
    o.rotation_euler = (Vector(mira) - Vector(lugar)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o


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


def campana(nt, d, fuerza=1.0):
    """Cae suave desde el centro, para resplandores."""
    c = calculo(nt)
    return c("MULTIPLY", c("EXPONENT", c("MULTIPLY", c("MULTIPLY", d, d), -1.0)), fuerza)


def plano(nombre, w, h, lugar, giro=(0, 0, 0)):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = lugar, giro
    return o


def renderiza(nombre):
    """Deja la luz sin revelar en .trabajo, acabado.py la lleva a la imagen final. Sin fondo guarda también la transparencia."""
    sc = bpy.context.scene
    canales = 4 if sc.render.film_transparent else 3
    sc.render.image_settings.color_mode = "RGBA" if canales == 4 else "RGB"
    sc.render.filepath = os.path.join(AQUI, ".trabajo", nombre + ".exr")
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(sc.render.filepath)
    px = np.empty(im.size[0] * im.size[1] * im.channels, "f")
    im.pixels.foreach_get(px)
    np.save(sc.render.filepath.replace(".exr", ".npy"), px.reshape(im.size[1], im.size[0], im.channels)[::-1, :, :canales])
