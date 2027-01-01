"""
El cuerpo del robot: materiales, piezas, esqueleto y estudio de luces. Lo usan robot.py, anuncio.py e ingreso.py.
Mira hacia −Y, su izquierda es +X y mide 3 de alto.
"""
import os
import sys
from math import cos, pi, radians, sin, sqrt

import bpy
import numpy as np
from mathutils import Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from piezas import _obj, caja, circulo, lamina, lineal, mat, torno, tubo

args = sys.argv[sys.argv.index("--") + 1 :]
modo = args[0]
# Muestras y escala de cada trabajo, salvo que se pidan otras
muestras, escala = {"retrato": (160, 100), "carrera": (64, 75), "anuncio": (16, 100), "ingreso": (48, 100)}.get(modo, (48, 100))
if len(args) > 1:
    muestras = int(args[1])
if len(args) > 2:
    escala = int(args[2])
solo = [int(x) for x in args[3].split(",")] if len(args) > 3 else None
RANURAS = 5

# La escena de arranque trae un cubo. Si ya no está, otro la vació y el robot se suma a lo que haya
if "Cube" in bpy.data.objects:
    bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
sc = bpy.context.scene
robot = bpy.data.collections.new("robot")


# ---------------------------------------------------------------- materiales
def nodo(nt, tipo, **kw):
    n = nt.nodes.new(tipo)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


class Red:
    """Atajos para armar las cuentas de un material."""

    def __init__(self, m):
        self.nt = m.node_tree
        self.une = self.nt.links.new
        self.b = next(x for x in self.nt.nodes if x.type == "BSDF_PRINCIPLED")

    def mide(self, op, *v):
        n = nodo(self.nt, "ShaderNodeMath", operation=op)
        for k, x in enumerate(v):
            if isinstance(x, (int, float)):
                n.inputs[k].default_value = x
            else:
                self.une(x, n.inputs[k])
        return n.outputs[0]

    def tramo(self, v, a, z, desde=0.0, hasta=1.0):
        n = nodo(self.nt, "ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        self.une(v, n.inputs["Value"])
        for k, x in (("From Min", a), ("From Max", z), ("To Min", desde), ("To Max", hasta)):
            n.inputs[k].default_value = x
        return n.outputs[0]

    def dato(self, nombre):
        return nodo(self.nt, "ShaderNodeAttribute", attribute_name=nombre).outputs["Fac"]

    def ranura(self):
        """Distancia a la ranura más cercana. Se guarda corrida en 10, así lo que no trae ranuras queda lejos."""
        d = [self.mide("ABSOLUTE", self.mide("SUBTRACT", self.dato(f"junta{i}"), 10.0)) for i in range(RANURAS)]
        a = d[0]
        for x in d[1:]:
            a = self.mide("MINIMUM", a, x)
        return a

    def mezcla(self, k, a, z, modo="MIX"):
        n = nodo(self.nt, "ShaderNodeMixRGB", blend_type=modo)
        for i, x in ((0, k), (1, a), (2, z)):
            if isinstance(x, str):
                n.inputs[i].default_value = (*lineal(x), 1)
            elif isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                self.une(x, n.inputs[i])
        return n.outputs[0]

    def ruido(self, escala, detalle=5):
        n = nodo(self.nt, "ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = escala
        n.inputs["Detail"].default_value = detalle
        self.une(nodo(self.nt, "ShaderNodeTexCoord").outputs["Object"], n.inputs["Vector"])
        return n.outputs["Fac"]


def pintura():
    """Blanco esmaltado: ranura oscura donde se juntan las placas, polvo leve y algún golpe."""
    m = mat("casco", "#dfe4e0", 0.3, 0, 0.65)
    r = Red(m)
    r.b.inputs["Coat Roughness"].default_value = 0.09
    fuera = r.tramo(r.ranura(), 0.0026, 0.0062)
    v = nodo(r.nt, "ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 5.6
    r.une(nodo(r.nt, "ShaderNodeTexCoord").outputs["Object"], v.inputs["Vector"])
    azar = nodo(r.nt, "ShaderNodeSeparateColor")
    r.une(v.outputs["Color"], azar.inputs[0])
    borde = r.mide("ADD", v.outputs["Distance"], r.mide("MULTIPLY", r.mide("SUBTRACT", r.ruido(34, 4), 0.5), 0.5))
    # De cerca, un golpe suelto en la frente parece una mancha: en el anuncio va sin ninguno
    golpe = r.mide("MULTIPLY", r.tramo(borde, 0.05, 0.075, 1, 0), r.mide("GREATER_THAN", azar.outputs[0], 1.0 if modo in ("anuncio", "ingreso") else 0.62))
    color = r.mezcla(r.tramo(r.ruido(2.6, 6), 0.4, 0.72), "#dfe4e0", "#c5ccc7")
    color = r.mezcla(golpe, color, r.mezcla(r.mide("GREATER_THAN", azar.outputs[1], 0.62), "#141915", "#5fbf12"))
    r.une(r.mezcla(fuera, "#121d14", color), r.b.inputs["Base Color"])
    r.une(r.tramo(r.ruido(9, 6), 0.35, 0.75, 0.24, 0.4), r.b.inputs["Roughness"])
    bu = nodo(r.nt, "ShaderNodeBump")
    bu.inputs["Strength"].default_value = 0.75
    bu.inputs["Distance"].default_value = 0.012
    r.une(r.mide("SUBTRACT", fuera, r.mide("MULTIPLY", golpe, 0.25)), bu.inputs["Height"])
    r.une(bu.outputs["Normal"], r.b.inputs["Normal"])
    r.une(bu.outputs["Normal"], r.b.inputs["Coat Normal"])
    return m


def pantalla():
    """Vidrio negro con la cara encendida por dentro. `gesto` abre los ojos, `cierra` los cierra y `boca` abre la sonrisa."""
    m = mat("visor", "#020403", 0.05, 0, 1.0)
    r = Red(m)
    r.b.inputs["Coat Roughness"].default_value = 0.03
    r.b.inputs["Emission Color"].default_value = (*lineal("#66ff08"), 1)

    def entre(a, b, nombre):
        k = nodo(r.nt, "ShaderNodeValue", name=nombre).outputs[0]
        k.default_value = 0.0
        return r.mide("ADD", r.mide("MULTIPLY", a, r.mide("SUBTRACT", 1.0, k)), r.mide("MULTIPLY", b, k))

    ojos = entre(entre(r.dato("ojos1"), r.dato("ojos2"), "gesto"), r.dato("ojos3"), "cierra")
    boca = entre(r.dato("boca1"), r.dato("boca2"), "boca")
    brillo = lambda d, fuerza, largo: r.mide("MULTIPLY", r.mide("EXPONENT", r.mide("DIVIDE", r.mide("MAXIMUM", d, 0.0), -largo)), fuerza)
    halo = r.mide("ADD", r.mide("ADD", brillo(ojos, 0.42, 0.022), brillo(ojos, 0.05, 0.09)), brillo(boca, 0.2, 0.013))
    trazo = r.tramo(r.mide("MINIMUM", ojos, boca), -0.0022, 0.0022, 1, 0)
    r.une(r.mide("ADD", r.mide("MULTIPLY", trazo, 1.35), halo), r.b.inputs["Emission Strength"])
    return m


def insignia(imagen, capa):
    m = mat("insignia-" + imagen, imagen=imagen, rug=0.35, capa=capa)
    r = Red(m)
    r.b.inputs["Coat Roughness"].default_value = 0.05
    t = next(x for x in r.nt.nodes if x.type == "TEX_IMAGE")
    r.une(t.outputs["Color"], r.b.inputs["Emission Color"])
    r.b.inputs["Emission Strength"].default_value = 0.55
    return m


BLANCO = pintura()
VISOR = pantalla()
GOMA = mat("goma", "#0a0c0b", 0.42, 0, 0.35)
GRAFITO = mat("grafito", "#1c2120", 0.3, 0.75, 0.2)
ACERO = mat("acero", "#9aa5a1", 0.28, 0.9, 0.2)
LIMA = mat("lima", "#68f80c", 0.35, 0, 0.6, emite=0.75)
LUZ = mat("led", "#66ff08", 0.4, emite=1.5)
TENUE = mat("tenue", "#4dff10", 0.5, emite=0.7)
PECHO, OREJA = insignia("pecho", 0.8), insignia("oreja", 0.25)


# ---------------------------------------------------------------- mallas
def spline(xs, ys, ini=None, fin=None):
    """Curva suave por los puntos dados. `ini` y `fin` fijan la velocidad en las puntas."""
    x, y = np.array(xs, float), np.array(ys, float)
    n, h = len(x), np.diff(x)
    a, b = np.zeros((n, n)), np.zeros(n)
    for i in range(1, n - 1):
        a[i, i - 1 : i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
        b[i] = 6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])
    a[0, 0] = a[-1, -1] = 1
    if ini is not None:
        a[0, :2], b[0] = (2 * h[0], h[0]), 6 * ((y[1] - y[0]) / h[0] - ini)
    if fin is not None:
        a[-1, -2:], b[-1] = (h[-1], 2 * h[-1]), 6 * (fin - (y[-1] - y[-2]) / h[-1])
    m = np.linalg.solve(a, b)

    def f(t):
        t = np.clip(t, x[0], x[-1])
        i = np.clip(np.searchsorted(x, t) - 1, 0, n - 2)
        u, v = x[i + 1] - t, t - x[i]
        return ((m[i] * u**3 + m[i + 1] * v**3) / (6 * h[i]) + (y[i] / h[i] - m[i] * h[i] / 6) * u
                + (y[i + 1] / h[i] - m[i + 1] * h[i] / 6) * v)

    return f


def paso(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def piel(filas, m, junta=None, datos=None, uv=None, vuelta=True, nombre="piel", grados=55):
    """Malla de una rejilla de puntos: cada fila es un aro. `junta` da la distancia con signo a cada ranura."""
    p = np.asarray(filas, float)
    nv, nu, _ = p.shape
    i = np.arange(nv * nu).reshape(nv, nu)
    a, b = i[:-1], i[1:]
    if vuelta:
        q = np.stack([a, np.roll(a, -1, 1), np.roll(b, -1, 1), b], -1)
    else:
        q = np.stack([a[:, :-1], a[:, 1:], b[:, 1:], b[:, :-1]], -1)
    v = p.reshape(-1, 3)
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(v.tolist(), [], q.reshape(-1, 4).tolist())
    datos = dict(datos or {})
    for k, x in enumerate(junta(v) if junta else ()):
        datos[f"junta{k}"] = x + 10
    for k, x in datos.items():
        me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.asarray(x, "f4").ravel())
    if uv is not None:
        capa = me.uv_layers.new()
        lazo = np.empty(len(me.loops), "i4")
        me.loops.foreach_get("vertex_index", lazo)
        capa.data.foreach_set("uv", np.asarray(uv, "f4").reshape(-1, 2)[lazo].ravel())
    o = _obj(nombre, me, m)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=radians(grados))
    return o


def funda(radio, abajo, arriba, m=None, nu=112, nv=40, labio=0.013, hondo=0.05, junta=None, nombre="funda"):
    """Cáscara alrededor de Z con los bordes doblados hacia dentro. radio(φ, z); abajo(φ) y arriba(φ) la recortan."""
    f = np.linspace(0, 2 * pi, nu, endpoint=False)
    como = lambda v: v(f) if callable(v) else np.full(nu, float(v))
    z0, z1 = como(abajo), como(arriba)
    eje = np.array([0, 0, 1.0])
    ro = np.stack([np.cos(f), np.sin(f), 0 * f], -1)

    def aro(t):
        z = z0 + (z1 - z0) * t
        return ro * np.broadcast_to(radio(f, z), nu)[:, None] + z[:, None] * eje

    def dobla(e, s):
        o = [e + labio * (ro * (cos(a) - 1) + s * eje * sin(a)) for a in np.linspace(0, pi / 2, 5)[1:]]
        return o + [o[-1] - ro * labio * 0.9, o[-1] - ro * labio * 1.3 - s * eje * hondo]

    cuerpo = [aro(t) for t in np.linspace(0, 1, nv)]
    return piel(dobla(cuerpo[0], -1)[::-1] + cuerpo + dobla(cuerpo[-1], 1), m or BLANCO, junta, nombre=nombre)


def ovalo(f, a, b, n=2.2):
    return (np.abs(np.cos(f) / a) ** n + np.abs(np.sin(f) / b) ** n) ** (-1 / n)


def desde(f, centro):
    """Ángulo que separa a φ del centro, de 0 a π."""
    return np.abs((f - centro + pi) % (2 * pi) - pi)


def cerca(*d):
    return np.minimum.reduce(d)


def solo_en(donde, d):
    """Deja la ranura solo en esa zona; fuera queda lejos sin cambiar de signo."""
    return np.where(donde, d, np.where(d < 0, -1.0, 1.0))


FRENTE, ESPALDA = -pi / 2, pi / 2


def pon(o, lugar=(0, 0, 0), giro=(0, 0, 0), talla=1.0):
    o.location = lugar
    o.rotation_euler = [radians(g) for g in giro]
    o.scale = talla if isinstance(talla, tuple) else (talla,) * 3
    return o


def rosca(R, r, m, z=0.0, seg=96, aplasta=1.0):
    """Aro macizo; `aplasta` lo achata en Y."""
    f = np.linspace(0, 2 * pi, seg, endpoint=False)
    filas = [np.stack([(R + r * cos(a)) * np.cos(f), (R + r * cos(a)) * np.sin(f) * aplasta, 0 * f + z + r * sin(a)], -1)
             for a in np.linspace(-pi, pi, 15)]
    return piel(filas, m, nombre="rosca")


def bola(r, m, lugar=(0, 0, 0), talla=(1, 1, 1)):
    k = 24
    return pon(torno([(r * cos(-pi / 2 + pi * i / k), r * sin(-pi / 2 + pi * i / k)) for i in range(k + 1)], m, 40), lugar, talla=talla)


def eje_x(r, medio, m, tapa):
    """Bisagra a lo largo de X, con una tapa en cada punta."""
    o = [pon(torno([(0, -medio), (r - 0.012, -medio), (r, -medio + 0.012), (r, -0.02), (r - 0.01, -0.012), (r - 0.01, 0.012),
                    (r, 0.02), (r, medio - 0.012), (r - 0.012, medio), (0, medio)], m, 56), giro=(0, 90, 0))]
    for s in (-1, 1):
        o.append(pon(torno([(tapa, 0), (tapa, 0.01), (tapa * 0.88, 0.015), (tapa * 0.5, 0.015), (tapa * 0.44, 0.009), (0, 0.009)], GRAFITO, 36), (s * medio, 0, 0), (0, 90 * s, 0)))
        o.append(pon(rosca(tapa * 0.47, 0.0045, TENUE, 0.012, 40), (s * medio, 0, 0), (0, 90 * s, 0)))
    return o


# ---------------------------------------------------------------- cabeza
CA, CB, CC, CN = 0.53, 0.545, 0.5, 2.35
VW, VH, VZ, VP = 0.437, 0.322, -0.05, 3.3


def quijada(p):
    """Abajo se angosta un poco."""
    k = np.clip(-p[..., 2] / CC, 0, 1) ** 2
    q = p.copy()
    q[..., 0] *= 1 - 0.12 * k
    q[..., 1] *= 1 - 0.07 * k
    return q


def sobre(d):
    r = (np.abs(d[..., 0] / CA) ** CN + np.abs(d[..., 1] / CB) ** CN + np.abs(d[..., 2] / CC) ** CN) ** (-1 / CN)
    return d * r[..., None]


def delante(x, z, k=1.0):
    return -k * CB * np.clip(1 - np.abs(x / (k * CA)) ** CN - np.abs(z / (k * CC)) ** CN, 0, 1) ** (1 / CN)


def unidad(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def marco_visor(n):
    """Contorno del visor con los puntos a la misma distancia."""
    t = np.linspace(0, 2 * pi, 4001)
    q = np.stack([VW * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / VP), VZ + VH * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / VP)], -1)
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    u = np.linspace(0, l[-1], n, endpoint=False)
    return np.stack([np.interp(u, l, q[:, 0]), np.interp(u, l, q[:, 1])], -1)


def cabeza():
    n = 240
    q = marco_visor(n)
    x, z = q[:, 0], q[:, 1]
    borde = np.stack([x, delante(x, z), z], -1)
    normal = unidad(np.stack([np.sign(borde[:, i]) * np.abs(borde[:, i] / s) ** (CN - 1) / s for i, s in enumerate((CA, CB, CC))], -1))
    sigue = np.roll(borde, -1, 0) - np.roll(borde, 1, 0)
    fuera = unidad(np.cross(normal, sigue))
    fuera *= np.sign(np.sum(fuera * (borde - borde.mean(0)), -1))[:, None]
    r = 0.021
    filas = [borde - normal * 0.09 + fuera * 0.004, borde - normal * 0.035]
    centro = borde + fuera * r - normal * r
    filas += [centro + r * (normal * cos(a) - fuera * sin(a)) for a in np.linspace(pi / 2, 0, 7)]
    d0, polo = unidad(filas[-1]), np.array([0, 1.0, 0])
    ang = np.arccos(np.clip(d0 @ polo, -1, 1))[:, None]
    for s in np.linspace(0, 1, 92)[1:] ** 1.1:
        s = min(s, 0.997)
        filas.append(sobre((np.sin((1 - s) * ang) * d0 + np.sin(s * ang) * polo) / np.sin(ang)))

    def juntas(p):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
        oreja = np.hypot(y - 0.05, z + 0.02)
        cresta = x - 0.2 - 0.085 * paso(y, -0.45, 0.15)
        return (solo_en((z > 0.12) | (y > 0.1), cresta), solo_en(x > 0.2, oreja - 0.31),
                solo_en((z < -0.2) & (oreja > 0.31), (y + 0.02 + 0.35 * (z + 0.3)) * 0.94),
                solo_en((cresta < 0) & (z > 0), y - 0.12), solo_en((cresta > 0) & (z > 0) & (oreja > 0.31), y - 0.05 - 0.2 * (z - 0.3)))

    casco = piel([quijada(f) for f in filas], BLANCO, juntas, nombre="casco")

    # La cara va dibujada en el vidrio: distancia a los trazos y resplandor alrededor
    k = 0.962
    q = marco_visor(440)
    ro = np.concatenate([[1e-4], np.linspace(0.006, 1.03, 230)])
    vid = []
    for a in ro:
        g = np.array([0, VZ]) + (q - [0, VZ]) * a
        vid.append(np.stack([g[:, 0], delante(g[:, 0], g[:, 1], k), g[:, 1]], -1))
    p = np.array(vid).reshape(-1, 3)
    u, v = np.arctan2(p[:, 0], -p[:, 1]) * 0.5, p[:, 2] - VZ

    def trazo(cx, cy, rx, ry, a0, a1, grueso):
        t = np.linspace(a0, a1, 90)
        c = np.stack([cx + rx * np.cos(t), cy + ry * np.sin(t)], -1)
        g = grueso(np.sin((t - a0) / (a1 - a0) * pi))
        return np.min(np.hypot(u[:, None] - c[None, :, 0], v[:, None] - c[None, :, 1]) - g[None], 1)

    ojos = cerca(*(trazo(s * 0.186, -0.032, 0.069, 0.083, 0.02, pi - 0.02, lambda w: 0.0155 + 0.0125 * w) for s in (-1, 1)))
    boca = trazo(0, -0.108, 0.082, 0.062, pi + 0.16, 2 * pi - 0.16, lambda w: 0.0034 + 0.0048 * w)
    abiertos = cerca(*(np.hypot(u - s * 0.186, np.maximum(np.abs(v - 0.008) - 0.026, 0)) - 0.041 for s in (-1, 1)))
    cerrados = cerca(*(trazo(s * 0.186, 0.03, 0.058, 0.046, pi + 0.2, 2 * pi - 0.2, lambda w: 0.0075 + 0.0075 * w) for s in (-1, 1)))
    # La boca abierta es media luna llena
    risa = np.maximum(np.hypot(u, v + 0.118) - 0.056, v + 0.118)
    vidrio = piel([quijada(f) for f in vid], VISOR, datos={"ojos1": ojos, "ojos2": abiertos, "ojos3": cerrados, "boca1": boca, "boca2": risa}, nombre="visor")
    o = [casco, vidrio]

    for s in (-1, 1):
        base = [torno([(0.226, -0.05), (0.226, 0.0), (0.218, 0.012), (0.2, 0.016)], BLANCO, 96),
                torno([(0.2, 0), (0.2, 0.03), (0.188, 0.038), (0.188, 0.092), (0.194, 0.098), (0.194, 0.112), (0.188, 0.118), (0.18, 0.118)], GRAFITO, 96),
                torno([(0.186, 0.112), (0.185, 0.122), (0.176, 0.13), (0.16, 0.13), (0.151, 0.122), (0.15, 0.11)], LIMA, 96),
                torno([(0.152, 0.112), (0.148, 0.118), (0.0, 0.118)], GRAFITO, 96)]
        for x in base:
            o.append(pon(x, (s * 0.482, 0.05, -0.02), (0, 90 * s, 0)))
        o.append(pon(lamina(circulo(0.149, n=96), 0.298, 0.298, OREJA), (s * 0.602, 0.05, -0.02), (0, 0, 90 * s)))
        # Tornillos de la placa de la oreja
        for a in (52, 128, 232, 308):
            y, z = 0.05 + 0.262 * cos(radians(a)), -0.02 + 0.262 * sin(radians(a))
            d = unidad(np.array([s * 0.5, y, z]))
            q3 = quijada(sobre(d[None]))[0]
            t = torno([(0.013, -0.01), (0.013, 0.002), (0.009, 0.004), (0, 0.001)], GRAFITO, 20)
            t.location = q3
            t.rotation_mode = "QUATERNION"
            t.rotation_quaternion = Vector((s, 0.25 * y, 0.25 * z)).to_track_quat("Z", "Y")
            o.append(t)
    return o


# ---------------------------------------------------------------- tronco
PZ = [-0.40, -0.30, -0.18, -0.05, 0.07, 0.17, 0.26, 0.325, 0.37]
ancho_pecho = spline(PZ, [0.29, 0.345, 0.39, 0.418, 0.422, 0.402, 0.35, 0.282, 0.212])
fondo_pecho = spline(PZ, [0.25, 0.298, 0.338, 0.362, 0.364, 0.345, 0.30, 0.248, 0.2])
PN = 2.25
HOMBRO = (0.34, 0.0, 0.13)


def frente_pecho(x, z):
    a, b = ancho_pecho(z), fondo_pecho(z)
    return -b * np.clip(1 - np.abs(x / a) ** PN, 0, 1) ** (1 / PN)


def pecho():
    borde = lambda f: -0.372 + 0.075 * paso(desde(f, FRENTE), 0.55, 0.85) - 0.05 * paso(desde(f, FRENTE), 2.2, 2.6)

    def radio(f, z):
        return ovalo(f, ancho_pecho(z), fondo_pecho(z), PN)

    def juntas(p):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
        giro = desde(np.arctan2(y, x), 0)
        return (solo_en((z < -0.04) & (np.hypot(y, z - 0.13) > 0.2), (giro - 0.62 - 0.55 * (z + 0.4)) * 0.38),
                solo_en((y < 0) & (z > 0.1), np.hypot(x, z - 0.5) - 0.32),
                solo_en((y > 0) & (np.abs(z - 0.02) < 0.2), x - 0.2), solo_en((y > 0) & (x < 0.2), np.abs(z - 0.02) - 0.2))

    o = [funda(radio, borde, 0.362, nu=220, nv=90, labio=0.017, hondo=0.09, junta=juntas, nombre="pecho")]
    # Donde van los brazos la cáscara se hunde
    me = o[0].data
    p = np.empty(len(me.vertices) * 3, "f4")
    me.vertices.foreach_get("co", p)
    p = p.reshape(-1, 3)
    for s in (-1, 1):
        c, e = np.array(HOMBRO) * [s, 1, 1], np.array([s * cos(radians(12)), 0, sin(radians(12))])
        d = p - c
        h = d @ e
        ro = np.linalg.norm(d - h[:, None] * e, axis=1)
        w = (1 - paso(ro, 0.172, 0.192)) * (p[:, 0] * s > 0.1)
        p += (e * (-0.13 - h[:, None])) * w[:, None]
        aros = [rosca(0.196, 0.0215, BLANCO)]
        for R, z in ((0.169, 0.0), (0.148, 0.022), (0.129, 0.044), (0.112, 0.066), (0.097, 0.088)):
            aros.append(rosca(R, 0.0135, GOMA, z))
            aros.append(rosca(R - 0.0125, 0.005, TENUE, z + 0.012))
        aros.append(torno([(0.18, -0.03), (0.155, 0.0), (0.084, 0.088), (0.08, 0.16), (0, 0.16)], GOMA, 64))
        for x in aros:
            o.append(pon(x, tuple(c), (0, 78 * s, 0)))
    me.vertices.foreach_set("co", p.ravel())
    me.update()

    # Insignia pegada a la curva del pecho
    R, cz = 0.212, -0.062
    f = np.linspace(0, 2 * pi, 144, endpoint=False)
    disco, uv = [], []
    for ro in np.concatenate([[1e-4], np.linspace(0.01, R, 46)]):
        x, z = ro * np.cos(f), cz + ro * np.sin(f)
        alto = 0.017 - 0.03 * paso(np.array(ro), 0.196, R)
        disco.append(np.stack([x, frente_pecho(x, z) - alto, z], -1))
        uv.append(np.stack([x / (2 * R) + 0.5, (z - cz) / (2 * R) + 0.5], -1))
    o.append(piel(disco, PECHO, uv=uv, nombre="insignia"))

    def anillo(ro, r, m, alto):
        x, z = ro * np.cos(f[::3]), cz + ro * np.sin(f[::3])
        return tubo([tuple(q) for q in np.stack([x, frente_pecho(x, z) - alto, z], -1)], r, m, cerrado=True)

    o += [anillo(0.2085, 0.0098, LIMA, 0.006), anillo(0.187, 0.0028, LUZ, 0.0175)]
    o.append(torno([(0.196, 0.28), (0.196, 0.345), (0.0, 0.345)], GOMA, 72))
    return o


def cadera():
    arriba = lambda f: 0.142 - 0.105 * np.clip(np.cos(desde(f, FRENTE)), 0, 1) ** 1.6 - 0.03 * np.clip(np.cos(desde(f, ESPALDA)), 0, 1) ** 2
    entre = lambda f: np.minimum(desde(f, FRENTE), desde(f, ESPALDA))
    abajo = lambda f: 0.002 - 0.15 * np.exp(-((entre(f) / 0.62) ** 3.4))
    an = spline([-0.17, -0.1, -0.03, 0.05, 0.15], [0.3, 0.352, 0.384, 0.398, 0.394])
    fo = spline([-0.17, -0.1, -0.03, 0.05, 0.15], [0.222, 0.28, 0.313, 0.328, 0.326])
    radio = lambda f, z: ovalo(f, an(z), fo(z), 2.3)

    def juntas(p):
        g = np.arctan2(p[:, 1], p[:, 0])
        d = np.minimum(desde(g, FRENTE), desde(g, ESPALDA))
        return (d - 0.5) * 0.36, (d - 1.12) * 0.36

    f = np.linspace(0, 2 * pi, 96, endpoint=False)
    z = arriba(f)
    r = radio(f, z)
    canto = [(float(a * cos(g)), float(a * sin(g)), float(h)) for a, g, h in zip(r - 0.012, f, z + 0.012)]
    return [funda(radio, abajo, arriba, nu=200, nv=50, labio=0.016, hondo=0.1, junta=juntas, nombre="cadera"),
            tubo(canto, 0.0165, LIMA, cerrado=True),
            pon(torno([(0.0, 0.03), (0.355, 0.03), (0.365, -0.02), (0.3, -0.1), (0.16, -0.17), (0, -0.19)], GOMA, 72), talla=(1, 0.8, 1)),
            pon(caja((0.13, 0.36, 0.2), GRAFITO, 0.05, 6), (0, 0, -0.13))]


def costilla(R, r, m=None):
    """Cada anillo del fuelle, con una línea de luz debajo."""
    return [rosca(R, r, m or GOMA, aplasta=0.86), rosca(R - 0.012, 0.0055, TENUE, -r * 0.98, aplasta=0.86),
            pon(torno([(R - 0.004, -r * 1.6), (R - 0.004, r * 1.6)], GOMA, 72), talla=(1, 0.86, 1))]


# ---------------------------------------------------------------- brazos y piernas
def hombro(s):
    """La hombrera y la funda del brazo. −Z va hacia el codo."""
    f = np.linspace(0, 2 * pi, 120, endpoint=False)
    fin = np.radians(94 + 24 * np.cos(f - (0 if s > 0 else pi)))
    cx, rx, ry, rz = s * 0.018, 0.142, 0.178, 0.172
    filas = []
    for t in np.concatenate([[1e-3], np.linspace(0.02, 1, 44)]):
        a = fin * t
        filas.append(np.stack([cx + rx * np.sin(a) * np.cos(f), ry * np.sin(a) * np.sin(f), rz * np.cos(a)], -1))
    ro = np.stack([np.cos(f), np.sin(f), 0 * f], -1)
    u = filas[-1]
    filas += [u - ro * 0.004 - [0, 0, 0.007], u - ro * 0.013 - [0, 0, 0.01], u - ro * 0.03 + [0, 0, 0.03]]

    def juntas(p):
        y, z = p[:, 1], p[:, 2]
        return (solo_en(p[:, 0] * s > -0.05, z + 0.02 - 0.05 * paso(y, -0.05, 0.05)),)

    o = [piel(filas, BLANCO, juntas, nombre="hombrera"), bola(0.125, GOMA)]
    d = Vector((s * 0.13, -0.095, 0.075))
    for x in (rosca(0.021, 0.0052, GRAFITO), torno([(0.017, 0.0), (0.012, 0.004), (0, 0.004)], LIMA, 28)):
        x.location = d
        x.rotation_mode = "QUATERNION"
        x.rotation_quaternion = Vector((d.x / rx**2, d.y / ry**2, d.z / rz**2)).to_track_quat("Z", "Y")
        o.append(x)
    r = spline([-0.29, -0.2, -0.1, -0.02], [0.108, 0.121, 0.12, 0.11])
    lineas = lambda p: ((desde(np.arctan2(p[:, 1], p[:, 0]), FRENTE) - 0.5) * 0.12, p[:, 2] + 0.255)
    o.append(funda(lambda f, z: r(z), lambda f: -0.283 + 0.028 * np.cos(2 * f), -0.03, junta=lineas, nombre="brazo"))
    return o


def antebrazo(s):
    """Funda gruesa con la codera que sube por detrás."""
    r = spline([-0.36, -0.29, -0.2, -0.11, -0.03, 0.04, 0.11], [0.128, 0.149, 0.159, 0.151, 0.131, 0.112, 0.09])
    alto = lambda f: -0.058 + 0.104 * np.exp(-((desde(f, ESPALDA) / 1.12) ** 4))
    atras = lambda z: 0.012 * paso(z, -0.1, 0.08)

    def juntas(p):
        g = desde(np.arctan2(p[:, 1], p[:, 0]), ESPALDA)
        return ((p[:, 2] + 0.02 + 0.075 * np.exp(-((g / 0.8) ** 2))) * 0.9, p[:, 2] + 0.3,
                solo_en((p[:, 2] < -0.1) & (p[:, 2] > -0.3), (g - pi / 2) * 0.155))

    o = [funda(lambda f, z: r(z) + atras(z), lambda f: 0 * f - 0.352, alto, nu=140, nv=54, junta=juntas, nombre="antebrazo")]
    o += eje_x(0.072, 0.078, GOMA, 0.044)
    o.append(pon(bola(0.024, LIMA, talla=(1, 0.45, 1.5)), (0, 0.127, 0.018), talla=(1, 0.42, 1.5)))
    for i in range(3):
        o.append(rosca(0.093 - 0.004 * i, 0.0135, GOMA, -0.358 - 0.023 * i))
    o.append(torno([(0.088, -0.33), (0.084, -0.42), (0, -0.42)], GOMA, 48))
    return o


def capsula(r, largo, m, r2=None):
    """Falange: nace en el origen y va hacia −Z."""
    r2 = r2 or r
    k = 7
    a = [(r * cos(pi / 2 - pi / 2 * i / k), r * sin(pi / 2 - pi / 2 * i / k)) for i in range(k + 1)]
    b = [(r2 * cos(-pi / 2 * i / k), -largo + r2 * sin(-pi / 2 * i / k)) for i in range(k + 1)]
    return torno(a + b, m, 28)


MANO = 1.34


LARGOS = ((0.062, 0.05, 0.05), (0.068, 0.054, 0.052), (0.064, 0.052, 0.05), (0.052, 0.042, 0.044))


def mano(s, dobla, pulgar=(38, 30)):
    """La palma mira a −Y y los dedos van hacia −Z. Cada pieza recuerda de qué falange es."""
    o = [pon(caja((0.17, 0.074, 0.146), GOMA, 0.03, 5), (0, -0.004, -0.073)),
         pon(caja((0.186, 0.054, 0.146), BLANCO, 0.026, 6, 0.008, 6), (0, 0.032, -0.074))]
    for x in o:
        x["falange"] = "palma"
    for i, lar in enumerate(LARGOS):
        for j, l in enumerate(lar):
            r = (0.0205, 0.0205, 0.0242)[j]
            piezas = [capsula(r, l, BLANCO if j == 2 else GOMA, r * 0.96)]
            if j < 2:
                piezas.append(pon(caja((0.04, 0.02, l * 0.7), BLANCO, 0.009, 4), (0, 0.0135, -l * 0.5)))
            for h in piezas:
                h["falange"] = f"{i}{j}"
                o.append(h)
    for j, (l, r, mt) in enumerate(((0.058, 0.0245, GOMA), (0.05, 0.0295, BLANCO))):
        h = capsula(r, l, mt)
        h["falange"] = f"p{j}"
        o.append(h)
    for h in o:
        h["base"] = [n for fila in h.matrix_basis for n in fila]
        h.rotation_mode = "QUATERNION"
    posa(o, s, dobla, pulgar)
    return o


def posa(piezas, s, dobla, pulgar=(38, 30), cuadro=None):
    """Cierra o abre una mano. `dobla` trae los tres ángulos de cada dedo y `pulgar` cuánto se abre y se dobla."""
    m = {"palma": Matrix.Identity(4)}
    for i, (ang, lar) in enumerate(zip(dobla, LARGOS)):
        x = Matrix.Translation(((1.5 - i) * 0.0455 * s, 0.0, -0.146))
        for j, (a, l) in enumerate(zip(ang, lar)):
            x = x @ Matrix.Rotation(radians(-a), 4, "X")
            m[f"{i}{j}"] = x
            x = x @ Matrix.Translation((0, 0, -l))
    a, b = pulgar
    m["p0"] = Matrix.Translation((0.076 * s, -0.024, -0.045)) @ Matrix.Rotation(radians(a * s), 4, "Y") @ Matrix.Rotation(radians(-b), 4, "X")
    m["p1"] = m["p0"] @ Matrix.Translation((0, 0, -0.058)) @ Matrix.Rotation(radians(-34), 4, "X")
    for h in piezas:
        b = h["base"]
        x = Matrix.Scale(MANO, 4) @ m[h["falange"]] @ Matrix([b[k : k + 4] for k in range(0, 16, 4)])
        h.location, h.rotation_quaternion, h.scale = x.decompose()
        if cuadro:
            h.keyframe_insert("location", frame=cuadro)
            h.keyframe_insert("rotation_quaternion", frame=cuadro)


PUNO = [(82, 88, 62)] * 4
AGARRA = [(50, 90, 70)] * 4
APUNTA = [(6, 4, 3), (78, 88, 60), (80, 88, 60), (82, 88, 60)]
SUELTA = [(16, 22, 16), (20, 26, 18), (24, 28, 18), (28, 30, 18)]


def muslo(s):
    r = spline([-0.38, -0.28, -0.15, -0.03, 0.07], [0.122, 0.146, 0.158, 0.148, 0.118])
    lado = 0 if s > 0 else pi
    alto = lambda f: -0.115 + 0.165 * np.exp(-((desde(f, lado) / 1.15) ** 2.6))
    lineas = lambda p: (p[:, 2] + 0.3, solo_en(p[:, 2] > -0.3, (desde(np.arctan2(p[:, 1], p[:, 0]), FRENTE) - 0.62) * 0.15))
    return [funda(lambda f, z: r(z), -0.352, alto, nu=130, nv=50, junta=lineas, nombre="muslo"), bola(0.132, GOMA),
            torno([(0.1, -0.05), (0.095, -0.4), (0, -0.4)], GOMA, 48)]


def pierna():
    """Rodillera por delante y la caña que se abre hacia el pie."""
    r = spline([-0.38, -0.3, -0.2, -0.1, 0.0, 0.07, 0.11], [0.166, 0.173, 0.168, 0.153, 0.134, 0.118, 0.103])
    alto = lambda f: -0.066 + 0.1 * np.exp(-((desde(f, FRENTE) / 1.12) ** 4))

    def juntas(p):
        g = desde(np.arctan2(p[:, 1], p[:, 0]), FRENTE)
        return ((p[:, 2] + 0.025 + 0.085 * np.exp(-((g / 0.85) ** 2))) * 0.9, p[:, 2] + 0.315,
                solo_en((p[:, 2] < -0.11) & (p[:, 2] > -0.315), (g - pi / 2) * 0.165))

    o = [funda(lambda f, z: r(z), -0.372, alto, nu=150, nv=56, labio=0.015, junta=juntas, nombre="pierna")]
    o += eje_x(0.084, 0.085, GOMA, 0.05)
    o.append(pon(bola(0.02, LIMA), (0, -0.134, 0.002), talla=(1.0, 0.4, 1.5)))
    o.append(rosca(0.139, 0.0055, TENUE, -0.374))
    o.append(torno([(0.12, -0.34), (0.112, -0.43), (0.09, -0.46), (0, -0.46)], GOMA, 48))
    return o


def pie(s):
    """Bota redonda con suela negra; el origen es el tobillo y el piso está 0,13 más abajo."""
    cy, la, lb = -0.075, 0.147, 0.243
    f = np.linspace(0, 2 * pi, 120, endpoint=False)
    planta = ovalo(f, la, lb, 2.5)
    # La punta es más ancha que el talón
    planta = planta * (1 + 0.05 * np.clip(np.cos(desde(f, FRENTE)), 0, 1) - 0.05 * np.clip(np.cos(desde(f, ESPALDA)), 0, 1))
    borde = np.stack([planta * np.cos(f), cy + planta * np.sin(f)], -1)
    filas = []
    for t in np.concatenate([np.linspace(0, 1, 34), [1.0005]]):
        a = min(t, 1) * pi / 2
        k = cos(a) ** (2 / 2.7) if t <= 1 else 0.001
        alto = sin(a) ** (2 / 2.4)
        y = cy + (borde[:, 1] - cy) * k
        h = 0.125 + 0.052 * paso(y, -0.22, 0.02)
        filas.append(np.stack([borde[:, 0] * k, y, -0.088 + h * alto], -1))
    lineas = lambda p: (p[:, 1] + 0.185 + 0.9 * p[:, 0] ** 2, solo_en(p[:, 1] > -0.02, p[:, 2] + 0.045))
    o = [piel(filas, BLANCO, lineas, nombre="pie")]
    suela = []
    for k, z in ((0.001, -0.13), (0.93, -0.13), (0.985, -0.127), (1.015, -0.119), (1.025, -0.108), (1.025, -0.098), (1.01, -0.09), (0.98, -0.087), (0.9, -0.086)):
        suela.append(np.stack([borde[:, 0] * k, cy + (borde[:, 1] - cy) * k, 0 * f + z], -1))
    o.append(piel(suela, GOMA, nombre="suela"))
    o.append(tubo([(float(x) * 1.003, cy + (float(y) - cy) * 1.003, -0.0845) for x, y in borde[::2]], 0.0055, LUZ, cerrado=True))
    return o


def agarre():
    """Asa triangular: la barra queda dentro del puño y el cable sale de la argolla."""
    y, z = -0.052 * MANO, -0.144 * MANO
    punta = (0, y, z - 0.25)
    o = [pon(torno([(0, -0.15), (0.017, -0.15), (0.02, -0.146), (0.02, 0.146), (0.017, 0.15), (0, 0.15)], GOMA, 32), (0, y, z), (0, 90, 0))]
    for s in (-1, 1):
        o.append(pon(torno([(0, 0), (0.028, 0), (0.031, 0.006), (0.031, 0.022), (0.025, 0.028), (0, 0.028)], LIMA, 32), (s * 0.145, y, z), (0, 90 * s, 0)))
        o.append(tubo([(s * 0.16, y, z), (s * 0.155, y, z - 0.08), (s * 0.06, y, z - 0.21), (0, y, z - 0.238)], 0.0135, ACERO))
    o.append(pon(rosca(0.03, 0.0115, ACERO), punta, (90, 0, 0)))
    return o, Vector(punta)


# ---------------------------------------------------------------- esqueleto
MUSLO, CANA, BRAZO, ANTE = 0.42, 0.42, 0.33, 0.415
PELVIS_X, HOMBRO_X = 0.19, 0.51
huesos = {}


def hueso(nombre, objs):
    e = bpy.data.objects.new(nombre, None)
    e.empty_display_size = 0.12
    e.rotation_mode = "QUATERNION"
    sc.collection.objects.link(e)
    for o in objs:
        o.parent = e
    huesos[nombre] = e


def arma(manos, *mas, piernas=True):
    hueso("cabeza", cabeza())
    hueso("pecho", pecho())
    hueso("cadera", cadera())
    for i in range(6):
        hueso(f"cintura{i}", costilla(0.292 - 0.006 * abs(i - 2.5), 0.021))
    for i in range(3):
        hueso(f"cuello{i}", costilla(0.186, 0.02))
    for lado, s in (("izq", 1), ("der", -1)):
        hueso("brazo-" + lado, hombro(s))
        hueso("ante-" + lado, antebrazo(s))
        hueso("mano-" + lado, mano(s, *manos[lado]))
        if piernas:
            hueso("muslo-" + lado, muslo(s))
            hueso("pierna-" + lado, pierna())
            hueso("pie-" + lado, pie(s))
    for o in mas:
        o.parent = huesos["mano-izq"]
    for o in sc.collection.objects:
        robot.objects.link(o)


def ejes(x, y, z, o):
    m = Matrix.Identity(4)
    for i, v in enumerate((x, y, z)):
        m.col[i][:3] = v
    m.col[3][:3] = o
    return m


def hacia(dedos, dorso, lugar):
    """Una mano con los dedos y el dorso apuntando a donde se pide."""
    z = -Vector(dedos).normalized()
    y = Vector(dorso)
    y = (y - z * y.dot(z)).normalized()
    return ejes(y.cross(z), y, z, lugar)


def tramo(a, b, frente):
    """Hueso de a hasta b: −Z va a lo largo y −Y mira hacia `frente`."""
    z = (Vector(a) - Vector(b)).normalized()
    f = Vector(frente)
    y = -(f - z * f.dot(z)).normalized()
    return ejes(y.cross(z), y, z, a)


def dobla(a, t, l1, l2, polo):
    """Dónde cae la rodilla o el codo, y hasta dónde llega de verdad."""
    a, t = Vector(a), Vector(t)
    d = t - a
    n = min(d.length, (l1 + l2) * 0.9985)
    u = d.normalized()
    k = (l1**2 - l2**2 + n**2) / (2 * n)
    p = Vector(polo)
    w = (p - u * p.dot(u)).normalized()
    return a + u * k + w * sqrt(max(l1**2 - k**2, 0)), a + u * n


def gira(z=0, x=0, y=0):
    return Matrix.Rotation(radians(z), 4, "Z") @ Matrix.Rotation(radians(x), 4, "X") @ Matrix.Rotation(radians(y), 4, "Y")


def echa(grados):
    """Inclina hacia −X, que es hacia donde corre."""
    return Matrix.Rotation(radians(-grados), 4, "Y")


def tronco(pos, pelvis, torso, testa):
    """Cadera, fuelle, pecho, cuello y cabeza a partir de sus giros."""
    m = {}
    m["cadera"] = Matrix.Translation(pos) @ pelvis
    cintura = m["cadera"] @ Vector((0, 0, 0.13))
    m["pecho"] = Matrix.Translation(cintura) @ torso @ Matrix.Translation((0, 0, 0.44))
    nuca = m["pecho"] @ Vector((0, 0, 0.36))
    m["cabeza"] = Matrix.Translation(nuca) @ testa @ Matrix.Translation((0, 0, 0.545))
    for nombre, n, a, b in (("cintura", 6, m["cadera"] @ Matrix.Translation((0, 0, 0.045)), m["pecho"] @ Matrix.Translation((0, 0, -0.31))),
                            ("cuello", 3, m["pecho"] @ Matrix.Translation((0, 0, 0.355)), m["cabeza"] @ Matrix.Translation((0, 0, -0.475)))):
        for i in range(n):
            t = i / (n - 1)
            m[f"{nombre}{i}"] = Matrix.Translation(a.translation.lerp(b.translation, t)) @ a.to_quaternion().slerp(b.to_quaternion(), t).to_matrix().to_4x4()
    return m


def pierna_a(m, lado, tobillo, planta, frente):
    s = 1 if lado == "izq" else -1
    cad = m["cadera"] @ Vector((s * PELVIS_X, 0, -0.06))
    rod, tob = dobla(cad, tobillo, MUSLO, CANA, frente)
    m["muslo-" + lado] = tramo(cad, rod, frente)
    m["pierna-" + lado] = tramo(rod, tob, frente)
    m["pie-" + lado] = Matrix.Translation(tob) @ planta


def brazo_a(m, lado, codo, muneca, frente_brazo, frente_ante, palma):
    s = 1 if lado == "izq" else -1
    hom = m["pecho"] @ Vector((s * HOMBRO_X, 0, 0.142))
    m["brazo-" + lado] = tramo(hom, codo, frente_brazo)
    m["ante-" + lado] = tramo(codo, muneca, frente_ante)
    m["mano-" + lado] = palma


def aplica(m, cuadro=None):
    for k, x in m.items():
        h = huesos[k]
        q = x.to_quaternion()
        if cuadro and h.rotation_quaternion.dot(q) < 0:
            q.negate()
        h.location, h.rotation_quaternion = x.translation, q
        if cuadro:
            h.keyframe_insert("location", frame=cuadro)
            h.keyframe_insert("rotation_quaternion", frame=cuadro)


# ---------------------------------------------------------------- tiempos
def suave(t, a=0.0, b=1.0):
    t = min(max((t - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)


def pasa(f, claves):
    """Recorre números o vectores por sus claves sin frenar en las del medio."""
    n = len(claves)
    if f <= claves[0][0]:
        return claves[0][1]
    if f >= claves[-1][0]:
        return claves[-1][1]
    i = next(k for k in range(n - 1) if claves[k][0] <= f < claves[k + 1][0])
    (f0, a), (f1, b) = claves[i], claves[i + 1]

    def pendiente(k):
        if k in (0, n - 1):
            return a * 0
        return (claves[k + 1][1] - claves[k - 1][1]) / (claves[k + 1][0] - claves[k - 1][0])

    d = f1 - f0
    t = (f - f0) / d
    return (a * (2 * t**3 - 3 * t**2 + 1) + pendiente(i) * d * (t**3 - 2 * t**2 + t) + b * (3 * t**2 - 2 * t**3) + pendiente(i + 1) * d * (t**3 - t**2))


def golpe(f, cuando, fuerza, dura=9.0, veces=1.6):
    """Un empujón que rebota y se apaga."""
    t = f - cuando
    return 0.0 if t < 0 else fuerza * sin(t / dura * veces * 2 * pi) * 2.718 ** (-3.2 * t / dura)


# ---------------------------------------------------------------- estudio
def luz(lugar, mira, fuerza, color, talla, alto=None):
    d = bpy.data.lights.new("luz", "AREA")
    d.energy, d.color, d.size = fuerza, lineal(color), talla
    if alto:
        d.shape, d.size_y = "RECTANGLE", alto
    o = bpy.data.objects.new("luz", d)
    sc.collection.objects.link(o)
    o.location = lugar
    o.rotation_euler = (Vector(mira) - Vector(lugar)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = o.visible_glossy = False
    o.light_linking.receiver_collection = robot
    return o


def tarjeta(lugar, mira, ancho, alto, fuerza, color):
    """Lo que se ve reflejado: una luz que se apaga hacia los bordes."""
    me = bpy.data.meshes.new("tarjeta")
    me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new("tarjeta")
    m.use_nodes = True
    r = Red(m)
    eje = nodo(r.nt, "ShaderNodeSeparateXYZ")
    r.une(nodo(r.nt, "ShaderNodeTexCoord").outputs["Object"], eje.inputs[0])
    cae = [r.tramo(r.mide("ABSOLUTE", eje.outputs[i]), 0.1, 1.0, 1, 0) for i in (0, 1)]
    em = nodo(r.nt, "ShaderNodeEmission")
    em.inputs[0].default_value = (*lineal(color), 1)
    r.une(r.mide("MULTIPLY", r.mide("MULTIPLY", *cae), fuerza), em.inputs[1])
    r.une(em.outputs[0], next(x for x in r.nt.nodes if x.type == "OUTPUT_MATERIAL").inputs[0])
    o = _obj("tarjeta", me, m)
    o.location, o.scale = lugar, (ancho / 2, alto / 2, 1)
    o.rotation_euler = (Vector(mira) - Vector(lugar)).to_track_quat("Z", "Y").to_euler()
    for v in ("camera", "diffuse", "shadow", "transmission", "volume_scatter"):
        setattr(o, "visible_" + v, False)


def estudio(alto, px_ancho, px_alto, mira, sube=7, lejos=16):
    sc.render.engine = "CYCLES"
    pr = bpy.context.preferences.addons["cycles"].preferences
    pr.compute_device_type = "OPTIX"
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == "OPTIX"
    c = sc.cycles
    c.device = "GPU"
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = muestras, True, 0.01
    c.use_denoising, c.denoiser, c.denoising_use_gpu = True, "OPENIMAGEDENOISE", True
    c.max_bounces, c.transparent_max_bounces, c.sample_clamp_indirect = 7, 12, 5
    if modo == "anuncio":
        # Son cientos de cuadros: menos rebotes y un limpiado rápido, que en movimiento no se nota
        c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.adaptive_threshold = 3, 1, 2, 0.03
        c.denoising_prefilter, c.denoising_quality = "FAST", "BALANCED"
        # Los leds se ven pero casi no alumbran: tratarlos como luces cuesta un tercio del tiempo
        c.use_light_tree = False
        for m in bpy.data.materials:
            if m.name != "pantalla-ui":
                m.cycles.emission_sampling = "NONE"
    r = sc.render
    r.film_transparent = True
    r.use_persistent_data = True
    r.resolution_x, r.resolution_y, r.resolution_percentage = px_ancho, px_alto, escala
    sc.view_settings.view_transform = "Raw"
    r.image_settings.file_format = "OPEN_EXR"
    r.image_settings.color_mode, r.image_settings.color_depth = "RGBA", "16"

    w = bpy.data.worlds.new("mundo")
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (*lineal("#9fb8ab"), 1)
    bg.inputs[1].default_value = 0.07

    cam = bpy.data.objects.new("camara", bpy.data.cameras.new("camara"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    a = radians(sube)
    mira = Vector(mira)
    cam.location = mira + Vector((0, -lejos * cos(a), lejos * sin(a)))
    cam.rotation_euler = (mira - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 24
    cam.data.lens = 24 * lejos / alto

    # Principal blanca, contraluz lima por la izquierda y turquesa por la derecha, como en el diseño
    luz((-2.8, -4.4, 6.2), (0, 0, 1.7), 600, "#ffffff", 1.7)
    luz((3.0, -5.0, 2.6), (0, 0, 1.6), 48, "#dffff0", 2.4)
    luz((-3.6, 1.9, 2.2), (0, 0, 1.5), 175, "#7dff2a", 0.9, 3.4)
    luz((3.7, 1.7, 2.8), (0, 0, 1.6), 190, "#35ffc9", 0.9, 3.4)
    luz((0.2, 3.2, 5.4), (0, 0, 2.2), 260, "#e9fff2", 2.2)
    luz((0, -3.2, -1.4), (0, 0, 0.9), 22, "#a8ffb0", 3.0)
    tarjeta((-2.6, -4.2, 6.2), (0, 0, 2.2), 2.8, 2.4, 15, "#ffffff")
    tarjeta((3.4, -4.6, 5.0), (0, 0, 2.4), 2.4, 2.2, 2.6, "#e6fff4")
    tarjeta((-3.9, 2.4, 2.2), (0, 0, 2.0), 1.6, 4.6, 3.2, "#a6ff5a")
    tarjeta((4.0, 2.0, 2.6), (0, 0, 2.0), 1.6, 4.6, 2.8, "#5affd6")
    tarjeta((0.5, 3.6, 5.6), (0, 0, 2.2), 4.0, 2.0, 5, "#f0fff6")


def sombra():
    """La huella de los pies, con luces de arriba solo para el piso: así no se alarga ni se corta en el borde."""
    me = bpy.data.meshes.new("piso")
    me.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
    o = _obj("piso", me, mat("piso", "#8a968f", 0.95))
    o.is_shadow_catcher = True
    piso, pies = bpy.data.collections.new("piso"), bpy.data.collections.new("pies")
    piso.objects.link(o)
    for h in huesos:
        if h.startswith("pie"):
            for x in huesos[h].children:
                pies.objects.link(x)
    for alto, talla, fuerza in ((5, 2.6, 160), (9, 12, 900)):
        l = luz((0.05, -0.1, alto), (0.05, 0, 0), fuerza, "#ffffff", talla)
        l.light_linking.receiver_collection, l.light_linking.blocker_collection = piso, pies


def guarda(nombre):
    ruta = os.path.join(AQUI, ".trabajo", nombre + ".exr")
    sc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(ruta)
    px = np.empty(im.size[0] * im.size[1] * im.channels, "f4")
    im.pixels.foreach_get(px)
    np.save(ruta.replace(".exr", ".npy"), px.reshape(im.size[1], im.size[0], im.channels)[::-1].astype("f2"))
    bpy.data.images.remove(im)
    os.remove(ruta)
