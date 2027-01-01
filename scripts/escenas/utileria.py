"""Utilería de las portadas: los logos con volumen y lo que acompaña a cada plataforma. X derecha, Y hacia el fondo, Z arriba."""
import json
import os
import random
import tempfile
from math import cos, pi, radians, sin

import addon_utils
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector, geometry, noise

from piezas import _obj, caja, circulo, contorno, en, grupo, lineal, mat, redondeado, suave, superficie, torno, tubo
from plato import AQUI, calculo, nodo

UI = os.path.join(AQUI, "..", "..", "src", "ui")


# ---------------------------------------------------------------- materiales
def base(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def laca(nombre, color, rug=0.22, emite=0.0):
    """Pintura brillante con barniz, la de los logos."""
    m = mat(nombre, color, rug, 0, 1.0, emite=emite)
    base(m).inputs["Coat Roughness"].default_value = 0.04
    return m


def luminoso(nombre, color, fuerza):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em = nodo(nt, "ShaderNodeEmission")
    em.inputs[0].default_value = (*lineal(color), 1)
    em.inputs[1].default_value = fuerza
    nt.links.new(em.outputs[0], nodo(nt, "ShaderNodeOutputMaterial").inputs[0])
    return m


def cristal(nombre, color="#ffffff", rug=0.0, ior=1.45, fino=0.0):
    """Vidrio. Con fino, una película que lo tornasola."""
    m = mat(nombre, color, rug)
    b = base(m)
    b.inputs["Transmission Weight"].default_value = 1
    b.inputs["IOR"].default_value = ior
    if fino:
        b.inputs["Thin Film Thickness"].default_value = fino
        b.inputs["Thin Film IOR"].default_value = 1.6
    return m


def degradado(nombre, colores, eje="Z", desde=-1.0, hasta=1.0, rug=0.3, capa=0.6, emite=0.0):
    """Un color que cambia a lo largo del objeto, de abajo arriba o de izquierda a derecha."""
    m = mat(nombre, "#ffffff", rug, 0, capa)
    nt = m.node_tree
    c = calculo(nt)
    se = nodo(nt, "ShaderNodeSeparateXYZ")
    nt.links.new(nodo(nt, "ShaderNodeTexCoord").outputs["Object"], se.inputs[0])
    r = nodo(nt, "ShaderNodeValToRGB")
    nt.links.new(c("DIVIDE", c("SUBTRACT", se.outputs[eje], desde), hasta - desde), r.inputs[0])
    e = r.color_ramp.elements
    while len(e) < len(colores):
        e.new(0.5)
    for i, color in enumerate(colores):
        e[i].position = i / (len(colores) - 1)
        e[i].color = (*lineal(color), 1)
    b = base(m)
    nt.links.new(r.outputs[0], b.inputs["Base Color"])
    if emite:
        nt.links.new(r.outputs[0], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emite
    return m


# ---------------------------------------------------------------- logos
def lazo(spline):
    """El contorno de una curva como puntos seguidos, sin repetidos."""
    q, n, pts = spline.bezier_points, len(spline.bezier_points), []
    for i, p in enumerate(q):
        r = q[(i + 1) % n]
        # Los tiradores de un tramo recto apuntan al vecino, Blender recién los calcula al dibujar
        a, b = p.handle_right_type == "VECTOR", r.handle_left_type == "VECTOR"
        c1 = p.co + (r.co - p.co) / 3 if a else p.handle_right
        c2 = r.co + (p.co - r.co) / 3 if b else r.handle_left
        pts += geometry.interpolate_bezier(p.co, c1, c2, r.co, 2 if a and b else 22)[:-1]
    return np.array([(p.x, p.y) for p in pts])


def limpia(p, paso):
    """Saca los puntos encimados, que darían un bisel con picos."""
    sirve = [p[0]]
    for x in p[1:]:
        if np.linalg.norm(x - sirve[-1]) > paso:
            sirve.append(x)
    if np.linalg.norm(sirve[0] - sirve[-1]) <= paso:
        sirve.pop()
    return np.array(sirve)


def area(p):
    """Positiva si el lazo gira hacia la izquierda."""
    return np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]) / 2


def dentro(x, p):
    """Para cada punto de x, si cae adentro del lazo p."""
    x = np.atleast_2d(x)[:, None]
    a, b = p[None], np.roll(p, -1, 0)[None]
    cruza = (a[..., 1] > x[..., 1]) != (b[..., 1] > x[..., 1])
    with np.errstate(divide="ignore", invalid="ignore"):
        corte = a[..., 0] + (x[..., 1] - a[..., 1]) * (b[..., 0] - a[..., 0]) / (b[..., 1] - a[..., 1])
    return (cruza & (x[..., 0] < corte)).sum(1) % 2


def holgura(p, adentro, lazos):
    """Cuánto se puede avanzar desde cada punto del contorno hacia adentro antes de chocar con otro borde."""
    a = np.vstack(lazos)
    s = (np.vstack([np.roll(q, -1, 0) for q in lazos]) - a)[None]
    w, d = a[None] - p[:, None], adentro[:, None]
    cruz = lambda u, v: u[..., 0] * v[..., 1] - u[..., 1] * v[..., 0]
    with np.errstate(divide="ignore", invalid="ignore"):
        t, u = cruz(w, s) / cruz(d, s), cruz(w, d) / cruz(d, s)
    return np.where((u >= 0) & (u <= 1) & (t > 1e-5), t, np.inf).min(1)


def volumen(lazos, grosor, bisel, m, nombre):
    """Extruye los lazos con el canto redondeado hacia adentro. Donde el trazo se afina, el bisel también."""
    vs, fs, tapa, desde = [], [], [], 0
    borde = []
    perfil = [(1 - cos(a), 1 - sin(a)) for a in (pi / 2 * i / 5 for i in range(6))]
    anillos = [(c, z, 1) for c, z in perfil[::-1]] + [(c, z, -1) for c, z in perfil]
    for k, p in enumerate(lazos):
        hueco = sum(dentro(p[0], q)[0] for i, q in enumerate(lazos) if i != k) % 2
        if (area(p) < 0) != bool(hueco):
            p = p[::-1]
        # Con este giro el relleno siempre queda a la izquierda
        d = np.roll(p, -1, 0) - p
        d /= np.linalg.norm(d, axis=1)[:, None]
        normal = np.c_[-d[:, 1], d[:, 0]]
        suma = normal + np.roll(normal, 1, 0)
        largo = np.linalg.norm(suma, axis=1)[:, None]
        adentro = suma / np.maximum(largo, 1e-6) * np.minimum(2 / np.maximum(largo, 1e-6), 1.6)
        n = len(p)
        b = np.minimum(bisel, holgura(p, adentro, lazos) * 0.4)
        paso = np.linalg.norm(p - np.roll(p, 1, 0), axis=1)
        for _ in range(2):
            for i in range(n):
                b[i] = min(b[i], b[i - 1] + paso[i] * 0.35)
            for i in range(n - 1, -1, -1):
                b[i - 1] = min(b[i - 1], b[i] + paso[i] * 0.35)
        b = b[:, None]
        for c, z, lado in anillos:
            q = p + adentro * b * c
            vs += [(x, -lado * h, y) for (x, y), h in zip(q, grosor / 2 - b[:, 0] * z)]
        for a in range(len(anillos) - 1):
            for i in range(n):
                s = (i + 1) % n
                fs.append((desde + a * n + i, desde + (a + 1) * n + i, desde + (a + 1) * n + s, desde + a * n + s))
        borde += [(len(tapa) + i, len(tapa) + (i + 1) % n) for i in range(n)]
        tapa += [Vector(x) for x in p + adentro * b]
        desde += n * len(anillos)
    # Las dos tapas: se triangula todo y se descarta lo que cae en un hueco
    puntos, _, caras, *_ = geometry.delaunay_2d_cdt(tapa, borde, [], 1, 1e-5)
    medios = np.array([[sum(puntos[i][e] for i in cara) / 3 for e in (0, 1)] for cara in caras])
    lleno = sum(dentro(medios, p) for p in lazos) % 2
    caras = [cara for cara, si in zip(caras, lleno) if si]
    for y, gira in ((-grosor / 2, 1), (grosor / 2, -1)):
        fs += [tuple(len(vs) + i for i in cara[::gira]) for cara in caras]
        vs += [(x, y, z) for x, z in puntos]
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    me.update()
    return suave(_obj(nombre, me, m), 32)


def trazos(w, h, cuerpo, nombre):
    """Los contornos de cada figura de un SVG, en sus propias medidas."""
    ruta = os.path.join(tempfile.gettempdir(), "n360-%s.svg" % nombre)
    with open(ruta, "w", encoding="utf8") as a:
        a.write('<svg xmlns="http://www.w3.org/2000/svg" width="%s" height="%s" viewBox="0 0 %s %s">%s</svg>'
                % (w, h, w, h, cuerpo.replace("currentColor", "#000")))
    addon_utils.enable("io_curve_svg")
    antes = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=ruta)
    curvas = sorted((o for o in bpy.data.objects if o not in antes), key=lambda o: o.name)
    partes = [[lazo(s) for s in o.data.splines] for o in curvas]
    for o in curvas:
        bpy.data.objects.remove(o)
    return partes


def logo(id, mats, alto=None, ancho=None, grosor=0.2, bisel=0.018, de="logos", saca=()):
    """
    El logo de la tienda, el mismo trazo de src/ui, con espesor y mirando a −Y.
    Cada parte toma su material y puede adelantarse con saca. Devuelve las partes en orden.
    """
    partes = trazos(*json.load(open(os.path.join(UI, de + ".json"), encoding="utf8"))[id], de + "-" + id)
    todo = np.vstack([p for parte in partes for p in parte])
    bajo, tope = todo.min(0), todo.max(0)
    k = alto / (tope - bajo)[1] if alto else ancho / (tope - bajo)[0]
    listo = []
    for i, parte in enumerate(partes):
        lazos = [limpia((p - (bajo + tope) / 2) * k, 0.0025) for p in parte]
        # Algunos trazos traen restos sin superficie, que ensucian el borde
        lazos = [p for p in lazos if len(p) > 2 and abs(area(p)) > 5e-4]
        o = volumen(lazos, grosor, bisel, mats[min(i, len(mats) - 1)], id + str(i))
        o.location.y = -(saca[i] if i < len(saca) else 0)
        listo.append(o)
    return listo


# ---------------------------------------------------------------- formas
def barrido(camino, seccion, m, nombre="barrido"):
    """Lleva una sección cerrada por un camino de (punto, normal, lado)."""
    n = len(seccion)
    vs = [tuple(Vector(p) + Vector(a) * u + Vector(b) * v) for p, a, b in camino for u, v in seccion]
    fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
          for j in range(len(camino) - 1) for i in range(n)]
    fs += [tuple(range(n))[::-1], tuple(range((len(camino) - 1) * n, len(camino) * n))]
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    me.update()
    return suave(_obj(nombre, me, m), 40, False)


def arco(r, desde, hasta, n=96):
    """Camino en el plano XZ, con la normal hacia afuera."""
    for i in range(n + 1):
        a = radians(desde + (hasta - desde) * i / n)
        yield (r * cos(a), 0, r * sin(a)), (cos(a), 0, sin(a)), (0, 1, 0)


def malla(nombre, vs, fs, m):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    me.update()
    me.shade_smooth()
    return _obj(nombre, me, m)


def aro(r, tubo_r, m, seg=160):
    """Anillo de frente a la cámara."""
    o = torno([(r + tubo_r * cos(2 * pi * i / 24), tubo_r * sin(2 * pi * i / 24)) for i in range(25)], m, seg, angulo=180)
    return en(o, (0, 0, 0), (90, 0, 0))


# ---------------------------------------------------------------- cine
def telon(ancho, alto, color, pliegues=26, semilla=3):
    """Telón de terciopelo, con pliegues que nunca son iguales."""
    m = mat("terciopelo", color, 0.82, felpa=1.0)
    base(m).inputs["Sheen Roughness"].default_value = 0.35
    base(m).inputs["Sheen Tint"].default_value = (*lineal("#ff8a7a"), 1)
    r = random.Random(semilla)
    fases = [r.uniform(0, 6.28) for _ in range(4)]

    def f(u, v):
        a = u * pliegues * 2 * pi + 1.1 * sin(u * 17 + fases[0]) + 0.25 * sin(v * 2.2 + u * 40)
        hondo = 0.17 + 0.05 * sin(u * 31 + fases[1])
        y = hondo * (sin(a) + 0.22 * sin(2 * a + fases[2])) * (0.82 + 0.3 * (1 - v))
        return ((u - 0.5) * ancho + 0.05 * cos(a) * (1 - v), y, (v - 0.5) * alto)

    return superficie(f, 900, 24, m, "telon")


def butaca(tela, negro):
    """Una butaca de cine vista desde atrás."""
    return [caja((0.66, 0.17, 0.78), tela, 0.08, 8, nombre="respaldo"),
            en(caja((0.5, 0.15, 0.2), tela, 0.07, 8), (0, 0.01, 0.42)),
            en(caja((0.075, 0.42, 0.07), negro, 0.03, 5), (-0.385, 0.16, -0.02)),
            en(caja((0.075, 0.42, 0.07), negro, 0.03, 5), (0.385, 0.16, -0.02))]


# ---------------------------------------------------------------- música y estudio
def audifonos(cuero="#17181b", metal="#c9cdd4", acento="#1ed760"):
    """Audífonos de estudio puestos de frente, con lugar en el medio para el logo."""
    piel = mat("piel", cuero, 0.5, 0, 0.25, 0.22, 90, tipo="cuero")
    mate = mat("mate", "#1b1c20", 0.42, 0.1, 0.4)
    acero = mat("acero", metal, 0.2, 1)
    luz = mat("acento", acento, 0.3, 0, 0.8, emite=0.55)
    R = 1.3
    o = [barrido(list(arco(R, -4, 184)), redondeado(0.05, 0.3, 0.022, 6), acero, "aro-acero"),
         barrido(list(arco(R + 0.045, 24, 156)), redondeado(0.075, 0.4, 0.034, 8), piel, "vincha"),
         barrido(list(arco(R - 0.075, 38, 142)), redondeado(0.13, 0.33, 0.06, 10), piel, "acolchado")]
    for s in (-1, 1):
        copa = [torno([(0, 0.2), (0.36, 0.2), (0.44, 0.165), (0.47, 0.09), (0.47, -0.02), (0.44, -0.05), (0, -0.05)], mate, 128),
                torno([(0.3, 0.203), (0.33, 0.21), (0.36, 0.203)], luz, 128),
                torno([(0, 0.204), (0.29, 0.204), (0.295, 0.2)], acero, 128),
                torno([(0.43 + 0.1 * cos(a), -0.14 + 0.1 * sin(a)) for a in [2 * pi * i / 24 for i in range(25)]], piel, 128, angulo=180)]
        g = grupo(copa, (s * R, 0, -0.42), (0, 90 * s, 0))
        o.append(g)
        o.append(tubo([(s * (R + 0.01), 0.0, 0.02), (s * (R + 0.1), 0.0, -0.06), (s * (R + 0.16), 0, -0.2), (s * (R + 0.17), 0, -0.36)], 0.034, acero))
    return o


def microfono(acento="#ff2338"):
    """Micrófono de estudio, con la rejilla tejida sobre la cápsula."""
    metal = mat("mic", "#26282d", 0.3, 0.85)
    plata = mat("mic-plata", "#d4d7dd", 0.2, 1)
    capsula = mat("capsula", "#0a0b0d", 0.7)
    luz = mat("mic-luz", acento, 0.3, emite=2.2)
    silueta = [(0.24, 0.085 + 0.0415 * i) for i in range(11)]
    silueta += [(0.24 * cos(a), 0.5 + 0.24 * sin(a)) for a in (pi / 2 * i / 9 for i in range(1, 9))]
    rejilla = torno(silueta, plata, 36)
    w = rejilla.modifiers.new("w", "WIREFRAME")
    w.thickness, w.use_even_offset = 0.017, False
    return [torno([(0, -0.72), (0.2, -0.72), (0.235, -0.68), (0.24, 0.02)], metal, 96),
            torno([(0.245, 0.02), (0.25, 0.03), (0.25, 0.075), (0.245, 0.085)], plata, 96),
            torno([(0.236, -0.1), (0.2435, -0.095), (0.2435, -0.075), (0.236, -0.07)], luz, 96),
            torno([(0.222, 0.085), (0.222, 0.5)] + [(0.222 * cos(a), 0.5 + 0.224 * sin(a)) for a in (pi / 2 * i / 12 for i in range(1, 13))], capsula, 72),
            torno([(0.242, 0.44), (0.249, 0.445), (0.249, 0.475), (0.242, 0.48)], plata, 96), rejilla]


# ---------------------------------------------------------------- paisajes
def montanas(ancho, hondo, alto, semilla=0.0, nx=420, ny=150):
    """Cordillera nevada: roca donde cae a pique y nieve donde se apoya."""
    m = mat("nieve", "#dfe9ff", 0.6)
    nt = m.node_tree
    r = nodo(nt, "ShaderNodeValToRGB")
    se = nodo(nt, "ShaderNodeSeparateXYZ")
    nt.links.new(nodo(nt, "ShaderNodeNewGeometry").outputs["Normal"], se.inputs[0])
    nt.links.new(se.outputs["Z"], r.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.5, (*lineal("#1b2b55"), 1)
    e[1].position, e[1].color = 0.66, (*lineal("#eaf1ff"), 1)
    nt.links.new(r.outputs[0], base(m).inputs["Base Color"])
    vs = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx - 0.5, j / ny
            p = Vector((u * ancho * 0.26 + semilla, v * hondo * 0.26, semilla * 1.7))
            z = noise.ridged_multi_fractal(p, 1.05, 2.2, 8, 1.0, 1.7, noise_basis="PERLIN_ORIGINAL")
            # Las cumbres quedan al medio y las laderas bajan hacia el frente
            vs.append((u * ancho, v * hondo, alto * 0.42 * z * sin(pi * min(1, 0.12 + v * 0.8)) ** 1.3))
    fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    return malla("montanas", vs, fs, m)


def luna(r, color="#cfe0ff", fuerza=1.3):
    """Luna con mares y cráteres, encendida por ella misma."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=r)
    o = bpy.context.object
    o.data.shade_smooth()
    m = mat("luna", color, 0.9, relieve=0.25, escala=5 / r)
    nt = m.node_tree
    n = nodo(nt, "ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.5 / r
    n.inputs["Detail"].default_value = 9
    n.inputs["Roughness"].default_value = 0.62
    nt.links.new(nodo(nt, "ShaderNodeTexCoord").outputs["Object"], n.inputs["Vector"])
    ramp = nodo(nt, "ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.4, (*(x * 0.42 for x in lineal(color)), 1)
    e[1].position, e[1].color = 0.6, (*lineal(color), 1)
    nt.links.new(n.outputs["Fac"], ramp.inputs[0])
    b = base(m)
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    nt.links.new(ramp.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = fuerza
    o.data.materials.append(m)
    return o


def torii(rojo="#d42a12"):
    """Portal japonés de madera pintada, con las vigas que se levantan en las puntas."""
    pintura = mat("torii", rojo, 0.42, 0, 0.35, 0.06, 30, varia=0.12)
    negro = mat("torii-n", "#140c0a", 0.5, 0, 0.2)
    o = []

    def viga(largo, z, alto, hondo, curva, m, inclina=0.0):
        camino = []
        for i in range(41):
            u = i / 20 - 1
            camino.append(((u * largo / 2, 0, z + curva * abs(u) ** 2.4), (0, 0, 1), (0, 1, 0)))
        o.append(barrido(camino, redondeado(alto, hondo, 0.02, 3), m, "viga"))

    for s in (-1, 1):
        o.append(en(torno([(0.135, 0), (0.12, 2.62), (0, 2.62)], pintura, 48), (s * 1.24, 0, 0), (0, -3.2 * s, 0)))
        o.append(en(torno([(0.19, 0), (0.18, 0.2), (0.145, 0.24)], negro, 48), (s * 1.24, 0, 0), (0, -3.2 * s, 0)))
    viga(3.0, 2.02, 0.17, 0.12, 0, pintura)
    viga(3.55, 2.68, 0.17, 0.24, 0.1, pintura)
    viga(3.95, 2.85, 0.15, 0.36, 0.17, negro)
    o.append(en(caja((0.2, 0.11, 0.5), pintura, 0.012, 2), (0, 0, 2.35)))
    return o


def agua(ancho, hondo, color, rug=0.07, olas=0.16, escala=3.2):
    """Agua quieta que refleja lo que tiene encima."""
    m = mat("agua", color, rug, 0, 0.0)
    b = base(m)
    b.inputs["Specular IOR Level"].default_value = 1.0
    nt = m.node_tree
    mapa = nodo(nt, "ShaderNodeMapping")
    mapa.inputs["Scale"].default_value = (0.5, 2.6, 1)
    nt.links.new(nodo(nt, "ShaderNodeTexCoord").outputs["Object"], mapa.inputs[0])
    n = nodo(nt, "ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = escala
    n.inputs["Detail"].default_value = 3
    nt.links.new(mapa.outputs[0], n.inputs["Vector"])
    bu = nodo(nt, "ShaderNodeBump")
    bu.inputs["Strength"].default_value = olas
    bu.inputs["Distance"].default_value = 0.1
    nt.links.new(n.outputs["Fac"], bu.inputs["Height"])
    nt.links.new(bu.outputs["Normal"], b.inputs["Normal"])
    me = bpy.data.meshes.new("agua")
    me.from_pydata([(-ancho / 2, 0, 0), (ancho / 2, 0, 0), (ancho / 2, hondo, 0), (-ancho / 2, hondo, 0)], [], [(0, 1, 2, 3)])
    return _obj("agua", me, m)


# ---------------------------------------------------------------- deporte
def balon(claro="#f4f6f8", oscuro="#0d1422"):
    """Balón de doce pentágonos y veinte hexágonos, con las costuras hundidas."""
    import bmesh

    oro = (1 + 5**0.5) / 2
    cinco = np.array([v for a in (-1, 1) for b in (-oro, oro) for v in ((0, a, b), (a, b, 0), (b, 0, a))], float)
    cinco /= np.linalg.norm(cinco, axis=1)[:, None]
    seis = []
    for i in range(12):
        for j in range(i + 1, 12):
            for k in range(j + 1, 12):
                if min(cinco[i] @ cinco[j], cinco[j] @ cinco[k], cinco[i] @ cinco[k]) > 0.4:
                    c = cinco[i] + cinco[j] + cinco[k]
                    seis.append(c / np.linalg.norm(c))
    centros = np.vstack([cinco, seis])
    # Distancia de cada cara al centro en un icosaedro truncado de radio 1
    cara = np.array([0.9393] * 12 + [0.9149] * 20)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=7, radius=1)
    me = bpy.data.meshes.new("balon")
    bm.to_mesh(me)
    bm.free()
    p = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", p)
    p = p.reshape(-1, 3)
    p /= np.linalg.norm(p, axis=1)[:, None]
    d = (p @ centros.T) / cara
    orden = np.sort(d, axis=1)
    borde = orden[:, -1] - orden[:, -2]
    costura = np.exp(-((borde / 0.018) ** 2))
    panza = 1 - np.exp(-borde / 0.09)
    r = 1 - 0.028 * costura + 0.012 * panza
    me.vertices.foreach_set("co", (p * r[:, None]).ravel())
    pent = np.clip((d[:, :12].max(1) - d[:, 12:].max(1)) / 0.006 * 0.5 + 0.5, 0, 1)
    a, b = np.array(lineal(claro)), np.array(lineal(oscuro))
    col = a + (b - a) * pent[:, None]
    col *= (1 - 0.8 * costura)[:, None]
    at = me.color_attributes.new("pinta", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.c_[col, np.ones(len(col))].astype("f").ravel())
    me.shade_smooth()
    m = mat("balon", claro, 0.38, 0, 0.55, 0.12, 60, tipo="cuero")
    nt = m.node_tree
    v = nodo(nt, "ShaderNodeVertexColor", layer_name="pinta")
    nt.links.new(v.outputs[0], base(m).inputs["Base Color"])
    return _obj("balon", me, m)


def cesped(ancho, hondo, hojas=52000, color="#2f8f16", semilla=5):
    """Césped cortado, hoja por hoja."""
    r = np.random.default_rng(semilla)
    x, y = r.uniform(-ancho / 2, ancho / 2, hojas), r.uniform(0, hondo, hojas)
    giro, dobla = r.uniform(0, 2 * pi, hojas), r.uniform(0.02, 0.085, hojas)
    alto, w = r.uniform(0.09, 0.17, hojas), r.uniform(0.006, 0.011, hojas)
    cx, sx = np.cos(giro), np.sin(giro)
    vs = []
    for t, lado in ((0, -1), (0, 1), (0.5, 0.8), (0.5, -0.8), (1, 0)):
        d, k = dobla * t * t, w * lado * (1 if t < 1 else 0)
        vs.append(np.c_[x + cx * d - sx * k, y + sx * d + cx * k, alto * t])
    vs = np.stack(vs, 1).reshape(-1, 3)
    b = np.arange(hojas)[:, None] * 5
    me = bpy.data.meshes.new("cesped")
    me.from_pydata(vs.tolist(), [], (b + [0, 1, 2, 3]).tolist() + (b + [3, 2, 4]).tolist())
    c = np.array(lineal(color))
    tono = np.repeat(r.uniform(0.55, 1.35, hojas), 5)[:, None] * np.tile([0.35, 0.35, 0.8, 0.8, 1.25], hojas)[:, None]
    at = me.color_attributes.new("verde", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.c_[c * tono, np.ones(len(vs))].astype("f").ravel())
    me.update()
    me.shade_smooth()
    m = mat("cesped", color, 0.5)
    bs = base(m)
    v = nodo(m.node_tree, "ShaderNodeVertexColor", layer_name="verde")
    m.node_tree.links.new(v.outputs[0], bs.inputs["Base Color"])
    bs.inputs["Subsurface Weight"].default_value = 0
    return _obj("cesped", me, m)


def torre_de_luz(filas=4, columnas=6, fuerza=60, color="#f2f8ff"):
    """Panel de reflectores de estadio."""
    foco, negro = luminoso("reflector", color, fuerza), mat("panel-luz", "#0a0d14", 0.6)
    o = [en(caja((columnas * 0.34 + 0.1, 0.08, filas * 0.34 + 0.1), negro, 0.02, 2), (0, 0.06, 0))]
    for i in range(columnas):
        for j in range(filas):
            o.append(en(torno([(0, 0), (0.115, 0)], foco, 24), ((i - (columnas - 1) / 2) * 0.34, 0, (j - (filas - 1) / 2) * 0.34), (90, 0, 0)))
    return o


# ---------------------------------------------------------------- mesa de diseño y edición
def seleccion(w, h, color="#8b3dff", grueso=0.014, asa=0.062):
    """El marco con asas de un programa de diseño."""
    linea, blanco = mat("linea", color, 0.4, emite=1.2), mat("asa", "#ffffff", 0.35, emite=0.5)
    o = [en(caja((w, 0.012, grueso), linea, 0), (0, 0, s * h / 2)) for s in (-1, 1)]
    o += [en(caja((grueso, 0.012, h), linea, 0), (s * w / 2, 0, 0)) for s in (-1, 1)]
    for x in (-1, 0, 1):
        for z in (-1, 0, 1):
            if x or z:
                o.append(en(caja((asa + 0.022, 0.026, asa + 0.022), linea, 0.012, 3), (x * w / 2, -0.004, z * h / 2)))
                o.append(en(caja((asa, 0.03, asa), blanco, 0.008, 3), (x * w / 2, -0.01, z * h / 2)))
    return o


def clip(largo, colores, alto=0.34, emite=0.55, nombre="clip"):
    """Un tramo de la línea de tiempo, de vidrio encendido."""
    m = degradado(nombre + "-" + "".join(colores), colores, "X", -largo / 2, largo / 2, 0.16, 1.0, emite)
    return caja((largo, 0.12, alto), m, 0.055, 6, nombre=nombre)


def burbuja(w, h, m, cola=0.2, grosor=0.12, bisel=0.035):
    """Globo de conversación con la punta abajo a la izquierda."""
    r = min(w, h) * 0.32
    pts = redondeado(w, h, r, 12)
    # La punta nace en el borde de abajo, entre las dos esquinas redondas
    i = 39
    pts = pts[:i] + [(-w / 2 + r + 0.02, -h / 2 - cola), (-w / 2 + r + cola * 1.5, -h / 2)] + pts[i:]
    return contorno([pts], grosor, m, bisel, "burbuja")


# ---------------------------------------------------------------- anuncios del inicio
def birrete(inclina=(0, 0, 0), gira=0, borla="#74ee18"):
    """Birrete de tela, con el tablero de uno por uno. La borla cuelga a plomo aunque el grupo vaya inclinado así."""
    tela = mat("birrete", "#030406", 0.7, 0, 0, 0.3, 240, felpa=0.08)
    hilo = mat("borla", borla, 0.5, 0, 0.15, felpa=0.6, emite=0.18)
    puesto = Euler([radians(g) for g in inclina], "XYZ").to_matrix() @ Matrix.Rotation(radians(gira), 3, "Z")
    abajo = puesto.inverted() @ Vector((0, 0, -1))
    o = [caja((1, 1, 0.024), tela, 0.009, 3)]
    casco = torno([(0.33, 0), (0.355, -0.03), (0.385, -0.17), (0.4, -0.3), (0.394, -0.306), (0.375, -0.3), (0.36, -0.17), (0.32, -0.02)], tela, 96, angulo=60)
    o.append(en(casco, (0, 0, -0.012), escala=(1, 1.08, 1)))
    o.append(en(torno([(0, 0.03), (0.03, 0.026), (0.046, 0.012), (0.048, 0)], tela, 48), (0, 0, 0.012)))
    # El cordón va del botón a un costado del tablero y de ahí cae
    canto = Vector((0.505, 0.15, 0.02))
    punta = canto + Vector((0.012, 0, 0)) + abajo * 0.4
    o.append(tubo([(0, 0, 0.03), (0.09, 0.04, 0.032), (0.3, 0.13, 0.02), canto - Vector((0.03, 0, 0)), canto + Vector((0.012, 0, -0.012)),
                   canto + abajo * 0.12, punta], 0.0115, hilo))
    azar = random.Random(3)
    lado = abajo.orthogonal().normalized()
    otro = abajo.cross(lado)
    nudo = torno([(0, 0.05), (0.022, 0.045), (0.034, 0.02), (0.034, -0.02), (0.026, -0.05), (0, -0.05)], hilo, 32, angulo=60)
    nudo.rotation_mode = "QUATERNION"
    nudo.location, nudo.rotation_quaternion = punta, (-abajo).to_track_quat("Z", "Y")
    o.append(nudo)
    for i in range(150):
        a, r = azar.uniform(0, 2 * pi), azar.random() ** 0.5
        sale = (lado * cos(a) + otro * sin(a)) * r
        largo = 0.33 * azar.uniform(0.94, 1.03)
        o.append(tubo([punta + abajo * 0.03 + sale * 0.022, punta + abajo * 0.1 + sale * 0.036, punta + abajo * 0.24 + sale * 0.05,
                       punta + abajo * largo + sale * azar.uniform(0.05, 0.064)], 0.0034, hilo))
    return [grupo(o, giro=(0, 0, gira))]


def bolsa(color="#5fe00f", w=1.5, d=0.62, h=1.72):
    """Bolsa de papel con el emblema al frente, apoyada en Z 0, con las asas de cordón y los costados doblados hacia dentro."""
    papel = mat("papel", color, 0.36, 0, 0.25, 0.04, 9, emite=0.3)
    cordon = mat("cordon", "#0c0e0c", 0.7, 0, 0, 0.6, 90, felpa=0.4)
    ojal = mat("ojal", "#d3d7da", 0.22, 1)

    def cara(x, z, lado=-1):
        """La hoja se abomba un poco y nunca queda lisa del todo."""
        k = max(0.0, cos(pi * x / w)) * sin(pi * min(1, z / h) * 0.86) ** 1.2
        arruga = noise.noise(Vector((x * 1.7, z * 1.3, 4.0 * lado))) * 0.022 * min(1, z / h * 3)
        return Vector((x, lado * (d / 2 + 0.055 * k) + arruga, z))

    nx, ns, nz = 26, 8, 44
    vs = []
    for j in range(nz + 1):
        z = h * j / nz
        entra = 0.05 * (z / h) ** 1.1
        aro = [cara(-w / 2 + w * i / nx, z) for i in range(nx + 1)]
        aro += [Vector((w / 2 - entra * (1 - abs(2 * i / ns - 1)), -d / 2 + d * i / ns, z)) for i in range(1, ns)]
        aro += [cara(w / 2 - w * i / nx, z, 1) for i in range(nx + 1)]
        aro += [Vector((-w / 2 + entra * (1 - abs(2 * i / ns - 1)), d / 2 - d * i / ns, z)) for i in range(1, ns)]
        vs += aro
    n = len(vs) // (nz + 1)
    fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(nz) for i in range(n)] + [tuple(range(n))[::-1]]
    me = bpy.data.meshes.new("bolsa")
    me.from_pydata(vs, [], fs)
    me.update()
    cuerpo = suave(_obj("bolsa", me, papel), 24, False)
    g = cuerpo.modifiers.new("g", "SOLIDIFY")
    g.thickness, g.offset = 0.012, 1
    sello = mat("sello", imagen="recortes/bolsa", rug=0.22, capa=0.7, alfa=True)
    r = w * 0.35
    o = [cuerpo, superficie(lambda u, v: cara((2 * u - 1) * r, h * 0.46 + (2 * v - 1) * r) - Vector((0, 0.015, 0)), 24, 24, sello, "sello")]
    for lado in (-1, 1):
        x, z = w * 0.2, h - 0.13
        borde = cara(x, z, lado).y + lado * 0.016
        for s in (-1, 1):
            o.append(en(torno([(0.022, 0), (0.026, 0.008), (0.036, 0.008), (0.04, 0)], ojal, 40), (s * x, borde - lado * 0.012, z), (90 * -lado, 0, 0)))
        alto = 0.5
        o.append(tubo([(-x, borde - lado * 0.05, z), (-x, borde + lado * 0.02, z), (-x * 1.02, borde + lado * 0.025, z + alto * 0.35), (-x * 0.86, borde - lado * 0.02, z + alto * 0.86),
                       (0, borde - lado * 0.05, z + alto * 1.12), (x * 0.86, borde - lado * 0.02, z + alto * 0.86), (x * 1.02, borde + lado * 0.025, z + alto * 0.35),
                       (x, borde + lado * 0.02, z), (x, borde - lado * 0.05, z)], 0.0175, cordon))
    return o


def raso(color, emite=0.0):
    """Cinta de raso: brilla a lo ancho y se le nota apenas el hilo."""
    m = mat("raso" + color, color, 0.34, 0, 0, felpa=0.35, emite=emite)
    b, nt = base(m), m.node_tree
    b.inputs["Specular IOR Level"].default_value = 0.75
    b.inputs["Anisotropic"].default_value = 0.55
    hilo = nodo(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="X")
    hilo.inputs["Scale"].default_value = 90
    nt.links.new(nodo(nt, "ShaderNodeTexCoord").outputs["UV"], hilo.inputs["Vector"])
    relieve = nodo(nt, "ShaderNodeBump")
    relieve.inputs["Strength"].default_value = 0.05
    relieve.inputs["Distance"].default_value = 0.01
    nt.links.new(hilo.outputs["Fac"], relieve.inputs["Height"])
    nt.links.new(relieve.outputs["Normal"], b.inputs["Normal"])
    return m


def vuelta(hacia, lado, largo, hondo, ancho, m, fase=0.0):
    """Una vuelta del lazo: sale fruncida del nudo, se abre y regresa por detrás."""
    e = Vector(hacia).normalized()
    w = Vector(lado)
    w = (w - e * w.dot(e)).normalized()
    n = e.cross(w)

    def f(u, v):
        v = 2 * v - 1
        s = sin(pi * u)
        b = ancho / 2 * (0.3 + 0.7 * min(1, s * 1.18) ** 0.9)
        pliegue = (1 - s) ** 1.3 * 0.05 * cos(pi * 2.5 * v + fase) + 0.012 * s * sin(pi * 1.3 * v + fase * 2)
        fondo = hondo * sin(2 * pi * u) * (0.55 + 0.45 * s)
        punta = largo * s**0.72 * (1 - 0.1 * v * v * s**3)
        return e * punta + w * (v * b) + n * (fondo * (1 - 0.18 * v * v) + pliegue) - Vector((0, 0, 0.05 * largo * s**3))

    return superficie(f, 72, 20, m, "vuelta", 0.006)


def punta(puntos, desde, hasta, ancho, m, fase=0.0):
    """El extremo suelto de la cinta, con el corte en V. Su ancho gira de una dirección a la otra."""
    p = [Vector(q) for q in puntos]
    desde, hasta = Vector(desde), Vector(hasta)

    def va(t):
        t = min(0.9999, max(0, t)) * (len(p) - 1)
        i = int(t)
        t -= i
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)

    def f(u, v):
        v = 2 * v - 1
        t = u * (1 - 0.13 * (1 - abs(v)) * u)
        sigue = (va(t + 0.01) - va(t - 0.01)).normalized()
        w = desde.lerp(hasta, min(1, u * 1.4))
        w = (w - sigue * w.dot(sigue)).normalized()
        b = ancho / 2 * (0.3 + 0.7 * min(1, u * 3.2) ** 0.8)
        pliegue = max(0, 1 - u * 3) ** 1.3 * 0.045 * cos(pi * 2.5 * v + fase) + 0.016 * sin(u * 7 + fase + v)
        return va(t) + w * (v * b) + sigue.cross(w) * pliegue

    return superficie(f, 64, 16, m, "punta", 0.006)


def regalo(papel, cinta, w=1.5, h=1.2, emite=0.0):
    """Caja de cartón mate con su tapa, la cinta en cruz y un lazo de raso. Apoyada en Z 0."""
    carton = mat("carton" + papel, papel, 0.42, 0, 0, 0.03, 160)
    base(carton).inputs["Specular IOR Level"].default_value = 0.45
    r = raso(cinta, emite)
    tapa, a, lado = 0.27 * h, 0.17 * w, w / 2 + 0.024
    o = [en(caja((w, w, h - 0.03), carton, 0.01, 3), (0, 0, (h - 0.03) / 2)), en(caja((2 * lado, 2 * lado, tapa), carton, 0.012, 4), (0, 0, h - tapa / 2))]
    lado += 0.007
    # Cruza por arriba y cae por los cuatro costados, pegada a la tapa
    corte = [Vector(q) for q in ((-lado + 0.018, 0), (-lado, h - tapa), (-lado, h - 0.012), (-lado + 0.02, h + 0.007), (lado - 0.02, h + 0.007), (lado, h - 0.012), (lado, h - tapa), (lado - 0.018, 0))]
    tramos = [(q - p).length for p, q in zip(corte, corte[1:])]

    def cruza(u, v, eje):
        v, d, i = (v - 0.5) * a, u * sum(tramos), 0
        while i < 6 and d > tramos[i]:
            d -= tramos[i]
            i += 1
        x, z = corte[i].lerp(corte[i + 1], min(1, d / tramos[i]))
        return (v, x, z + 0.003) if eje else (x, v, z)

    o += [superficie(lambda u, v, eje=eje: cruza(u, v, eje), 420, 4, r, "cinta", 0.004) for eje in (0, 1)]
    k, a = w / 1.5, 0.2 * w

    def nudo(u, v):
        g, v = 2 * pi * u, 2 * v - 1
        q = 1 + 0.07 * cos(pi * 3 * v) * (0.6 + 0.4 * sin(g * 2)) - 0.16 * v * v
        return Vector((0.1 * cos(g) * q, 0.082 * sin(g) * q, 0.1 * v * (1 + 0.06 * sin(g * 3)))) * k

    lazo = [
        vuelta((1, -0.25, 0.42), (-0.25, 0.42, 1), 0.72 * k, 0.17 * k, a * 1.35, r, 0.3),
        vuelta((-1, -0.2, 0.36), (0.2, 0.46, 1), 0.76 * k, 0.18 * k, a * 1.4, r, 1.4),
        vuelta((0.62, 0.5, 0.72), (-0.6, 0.2, 0.7), 0.5 * k, 0.14 * k, a * 1.2, r, 2.2),
        vuelta((-0.58, 0.55, 0.74), (0.6, 0.2, 0.7), 0.52 * k, 0.14 * k, a * 1.2, r, 0.9),
        en(superficie(nudo, 72, 20, r, "nudo", 0.006), (0, 0, 0), (68, 8, 4)),
    ]
    for puntos, desde, hasta, fase in (
        (((0.013, -0.03, 0), (0.17, -0.24, 0.03), (0.34, -0.5, -0.045), (0.45, -0.79, -0.16), (0.5, -0.86, -0.5)), (0.7, 0.3, 0.6), (1, 0.5, 0), 0.5),
        (((-0.013, -0.03, 0), (-0.16, -0.2, 0.05), (-0.33, -0.4, -0.04), (-0.5, -0.55, -0.075), (-0.62, -0.62, -0.085)), (0.7, -0.3, 0.6), (0.7, -0.75, 0), 1.7),
    ):
        lazo.append(punta([Vector(q) * k for q in puntos], desde, hasta, a, r, fase))
    return [*o, grupo(lazo, (0, 0, h + 0.11 * k))]


def moneda(r=0.25, g=0.046):
    """Moneda de dos metales con el canto estriado y el S/ en relieve. Acostada, con su centro en Z 0."""
    oro, plata, letra = (
        bpy.data.materials.get(n) or mat(n, *como)
        for n, *como in (("oro", "#d99e2e", 0.36, 1, 0, 0.02, 70), ("plata", "#d6dadd", 0.24, 1, 0, 0.02, 70), ("letra", "#ffd978", 0.16, 1))
    )
    h, j = g / 2, 0.63 * r
    filo = [(j, h - 0.006), (0.9 * r, h - 0.006), (0.915 * r, h), (0.985 * r, h), (r, h - 0.006)]
    centro = [(0, h - 0.004), (j - 0.008, h - 0.004), (j - 0.001, h - 0.0075)]
    abajo = lambda p: [(x, -z) for x, z in p]
    o = [
        torno(abajo(filo) + filo[::-1], plata, 240, dientes=(4, 5, 0.982), angulo=30),
        torno(abajo(centro) + centro[::-1], oro, 96, angulo=30),
    ]
    for s, giro in ((1, 0), (-1, 180)):
        cu = bpy.data.curves.new("letra", "FONT")
        cu.body = "S/"
        cu.font = bpy.data.fonts.load("C:/Windows/Fonts/ariblk.ttf", check_existing=True)
        cu.align_x, cu.align_y = "CENTER", "CENTER"
        cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution = r * 0.98, 0.005, 0.004, 3
        o.append(en(_obj("letra", cu, letra), (-0.048 * r, 0, s * (h - 0.003)), (giro, 0, 0)))
        for x, y in circulo(0.775 * r, n=36):
            o.append(en(torno([(0, 0.006), (0.005, 0.0045), (0.0075, 0)], plata, 12), (x, y, s * (h - 0.006)), (giro, 0, 0)))
    return o


def pila(n, semilla, r=0.25, g=0.046):
    """Monedas apiladas a mano, ninguna justo encima de la otra."""
    azar = random.Random(semilla)
    return [grupo(moneda(r, g), (azar.uniform(-0.022, 0.022), azar.uniform(-0.022, 0.022), g * (i + 0.5)), (0, 0, azar.uniform(0, 360))) for i in range(n)]
