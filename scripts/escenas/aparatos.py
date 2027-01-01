"""Los aparatos de las secciones, con sus medidas reales: una unidad son 10 cm. X derecha, Y hacia el fondo, Z arriba, apoyados en Z 0."""
import os
from math import pi

import bpy

from piezas import TEX, caja, contorno, en, grupo, lamina, lineal, mat, redondeado, superficie, torno
from plato import calculo, nodo
from utileria import base


# ---------------------------------------------------------------- materiales
def aluminio(color="#a4a7ad", rug=0.34):
    return mat("aluminio" + color, color, rug, 1)


def pantalla(img, fuerza=1.35):
    """Vidrio negro que refleja el estudio, con la imagen encendida detrás."""
    m = mat("pantalla-" + img, "#020203", 0.045)
    nt = m.node_tree
    t = nodo(nt, "ShaderNodeTexImage", extension="EXTEND", interpolation="Cubic")
    t.image = bpy.data.images.load(os.path.join(TEX, "recortes", img + ".png"), check_existing=True)
    nt.links.new(t.outputs[0], base(m).inputs["Emission Color"])
    base(m).inputs["Emission Strength"].default_value = fuerza
    return m


def tendida(pts, m, z, w=1, h=1, nombre="tendida"):
    """Lámina acostada que mira hacia arriba."""
    o = lamina(pts, w, h, m, nombre)
    o.rotation_euler = (-pi / 2, 0, 0)
    o.location.z = z
    return o


# ---------------------------------------------------------------- pantallas
def celular(img, color="#8d8b88", fuerza=1.35):
    """Marco de titanio de 7 × 15 cm con el vidrio de lado a lado."""
    w, h, g, r = 0.68, 1.44, 0.082, 0.118
    marco = mat("titanio" + color, color, 0.24, 1)
    raya = mat("antena" + color, "#3a3937", 0.5, 0.3)
    o = [contorno([redondeado(w, h, r, 24)], g, marco, 0.017),
         lamina(redondeado(w, h, r, 24), w, h, pantalla(img, fuerza), y=-g / 2 - 0.0008)]
    lado = w / 2 + 0.017
    for s, z, largo in ((1, 0.22, 0.2), (-1, 0.45, 0.06), (-1, 0.27, 0.12), (-1, 0.1, 0.12)):
        o.append(en(caja((0.014, 0.034, largo), marco, 0.006, 3), (s * (lado + 0.001), 0, z)))
    for s in (-1, 1):
        for z in (-0.53, 0.53):
            o.append(en(caja((0.003, 0.05, 0.009), raya, 0), (s * lado, 0, z)))
    for x in o:
        x.location.z += h / 2 + 0.017
    return o


def tableta(img, color="#9a9da3", fuerza=1.35):
    """Tableta apaisada de 11 pulgadas."""
    w, h, g, r = 2.42, 1.72, 0.056, 0.1
    marco = aluminio(color, 0.28)
    o = [contorno([redondeado(w, h, r, 20)], g, marco, 0.014),
         lamina(redondeado(w, h, r, 20), w, h, pantalla(img, fuerza), y=-g / 2 - 0.0008)]
    for x in o:
        x.location.z += h / 2 + 0.014
    return o


def portatil(img, abre=108, color="#a4a7ad", fuerza=1.35):
    """Portátil de 14 pulgadas abierta, con sus teclas y su panel táctil."""
    w, d, alto = 3.08, 2.16, 0.092
    metal = aluminio(color)
    oscuro = mat("pozo", "#08080a", 0.55)
    tecla = mat("tecla", "#0b0b0d", 0.42, 0, 0.1)
    goma = mat("bisagra", "#0a0a0b", 0.5)
    cuerpo = contorno([redondeado(w, d, 0.13, 16)], alto, metal, 0.02)
    cuerpo.rotation_euler = (0, 0, 0)
    cuerpo.location.z = alto / 2
    z = alto + 0.0006
    o = [cuerpo, tendida(redondeado(2.72, 1.14, 0.05), oscuro, z)]
    o[-1].location.y = 0.4
    # Seis filas de teclas, la barra al centro de la última
    paso = 2.66 / 14
    for fila in range(6):
        largo, y = (0.12, 0.865) if fila == 0 else (0.158, 0.884 - 0.192 * fila)
        i = 0
        while i < 14:
            ancho = 5 if (fila, i) == (5, 4) else 1
            o.append(en(caja((paso * ancho - 0.032, largo, 0.014), tecla, 0.007, 2), (-1.33 + paso * (i + ancho / 2), y, z + 0.007)))
            i += ancho
    letras = mat("letras", "#000000", 0.6)
    nt = letras.node_tree
    t = nodo(nt, "ShaderNodeTexImage")
    t.image = bpy.data.images.load(os.path.join(TEX, "recortes", "teclado.png"), check_existing=True)
    t.image.colorspace_settings.name = "Non-Color"
    nt.links.new(t.outputs[0], base(letras).inputs["Alpha"])
    base(letras).inputs["Emission Color"].default_value = (1, 1, 1, 1)
    base(letras).inputs["Emission Strength"].default_value = 0.9
    capa = tendida([(-1.33, -0.555), (1.33, -0.555), (1.33, 0.555), (-1.33, 0.555)], letras, z + 0.0146, 2.66, 1.11)
    capa.location.y = 0.4
    capa.visible_shadow = False
    o.append(capa)
    # La muesca para abrirla con el dedo
    o.append(en(caja((0.56, 0.05, 0.03), mat("muesca", "#26282c", 0.4, 0.8), 0.012, 4), (0, -d / 2 - 0.004, alto - 0.004)))
    # Panel táctil: el mismo metal con una ranura alrededor
    for lado, m, dz in ((0.0, mat("ranura", "#1d1e21", 0.6), 0.0002), (0.012, aluminio(color, 0.27), 0.0005)):
        p = tendida(redondeado(1.28 - lado, 0.8 - lado, 0.045), m, z + dz)
        p.location.y = -0.6
        o.append(p)
    for s, puertos in ((-1, ((0.72, 0.2), (0.44, 0.09), (0.28, 0.09))), (1, ((0.72, 0.15), (0.48, 0.09)))):
        for y, l in puertos:
            o.append(en(caja((0.006, l, 0.032), oscuro, 0.002, 2), (s * (w / 2 + 0.018), y, alto / 2)))
    o.append(en(torno([(0.036, -1.2), (0.036, 1.2)], goma, 24), (0, d / 2 - 0.02, alto + 0.004), (0, 90, 0)))
    # La tapa gira sobre la bisagra
    h = 2.04
    tapa = [en(contorno([redondeado(w, h, 0.11, 16)], 0.036, metal, 0.009), (0, 0.022, h / 2)),
            en(lamina(redondeado(w - 0.012, h - 0.012, 0.104, 16), w - 0.012, h - 0.012, pantalla(img, fuerza)), (0, 0.022 - 0.0188, h / 2))]
    o.append(grupo(tapa, (0, d / 2 - 0.02, alto + 0.012), (90 - abre, 0, 0)))
    return o


def tele(img, w=4.4, fuerza=1.35):
    """Pantalla de marco mínimo sobre un pie de metal."""
    h = w * 9 / 16
    negro = mat("tele", "#0b0b0d", 0.3, 0.5, 0.2)
    metal = aluminio("#6d7076", 0.3)
    alto = 0.34
    o = [en(contorno([redondeado(w, h, 0.035, 10)], 0.05, metal, 0.01), (0, 0, alto + h / 2)),
         en(caja((w * 0.62, 0.13, h * 0.6), negro, 0.05), (0, 0.085, alto + h * 0.42)),
         en(lamina(redondeado(w - 0.012, h - 0.012, 0.03, 10), w - 0.012, h - 0.012, pantalla(img, fuerza)), (0, -0.0262, alto + h / 2)),
         en(caja((0.42, 0.05, 0.62), metal, 0.012, 3), (0, 0.13, 0.32)),
         en(caja((1.5, 0.62, 0.028), metal, 0.012, 3), (0, 0.06, 0.014))]
    return o


def ficha(img, fuerza=1.3):
    """Placa de vidrio con un recurso del pack, centrada en su sitio."""
    w, h = 1.3, 0.99
    return [contorno([redondeado(w, h, 0.07, 12)], 0.03, aluminio("#7c8087", 0.24), 0.01),
            lamina(redondeado(w, h, 0.07, 12), w, h, pantalla(img, fuerza), y=-0.0158)]


def tarjeta(img, fuerza=0.8):
    """Tarjeta de plástico brillante, como las de regalo, parada en su lado corto."""
    w, h = 0.84, 1.326
    o = [contorno([redondeado(w, h, 0.09, 12)], 0.02, mat("plastico", "#101013", 0.3, 0, 0.6), 0.006),
         lamina(redondeado(w, h, 0.09, 12), w, h, pantalla(img, fuerza), y=-0.0108)]
    for x in o:
        x.location.z += h / 2 + 0.006
    return o


# ---------------------------------------------------------------- estudio
def cinta(puntos, ancho, color, fuerza, hacia=1, borde=26.0):
    """Haz de luz como los de las portadas: un filo encendido que se deshace hacia un lado."""
    cu = bpy.data.curves.new("guia", "CURVE")
    cu.dimensions = "3D"
    s = cu.splines.new("NURBS")
    s.points.add(len(puntos) - 1)
    for p, q in zip(s.points, puntos):
        p.co = (*q, 1)
    s.use_endpoint_u, s.order_u, s.resolution_u = True, 4, 32
    g = bpy.data.objects.new("guia", cu)
    bpy.context.scene.collection.objects.link(g)
    me = g.to_mesh()
    linea = [v.co.copy() for v in me.vertices]
    g.to_mesh_clear()
    bpy.data.objects.remove(g)
    n = len(linea)
    lado = []
    for i in range(n):
        t = linea[min(i + 1, n - 1)] - linea[max(i - 1, 0)]
        lado.append((-t.z, t.x) if hacia > 0 else (t.z, -t.x))
    lado = [(a / (a * a + b * b) ** 0.5, b / (a * a + b * b) ** 0.5) for a, b in lado]

    def f(u, v):
        i = min(int(u * (n - 1) + 0.5), n - 1)
        q = v * v * ancho
        return (linea[i].x + lado[i][0] * q, linea[i].y, linea[i].z + lado[i][1] * q)

    m = bpy.data.materials.new("cinta")
    m.use_nodes = True
    nt, une = m.node_tree, m.node_tree.links.new
    nt.nodes.clear()
    c = calculo(nt)
    se = nodo(nt, "ShaderNodeSeparateXYZ")
    une(nodo(nt, "ShaderNodeTexCoord").outputs["UV"], se.inputs[0])
    v = c("MULTIPLY", se.outputs[1], se.outputs[1])
    luz = c("ADD", c("MULTIPLY", c("EXPONENT", c("MULTIPLY", v, -borde * 6)), 1.0),
            c("MULTIPLY", c("EXPONENT", c("MULTIPLY", v, -borde * 0.22)), 0.09))
    # Termina en nada a lo ancho y en las dos puntas
    fin = c("MULTIPLY", c("SUBTRACT", 1.0, v), c("SINE", c("MULTIPLY", se.outputs[0], pi)))
    em = nodo(nt, "ShaderNodeEmission")
    em.inputs[0].default_value = (*lineal(color), 1)
    une(c("MULTIPLY", c("MULTIPLY", luz, fin), fuerza), em.inputs[1])
    suma = nodo(nt, "ShaderNodeAddShader")
    une(em.outputs[0], suma.inputs[0])
    une(nodo(nt, "ShaderNodeBsdfTransparent").outputs[0], suma.inputs[1])
    une(suma.outputs[0], nodo(nt, "ShaderNodeOutputMaterial").inputs[0])
    o = superficie(f, n - 1, 40, m, "cinta")
    o.visible_shadow = False
    return o
