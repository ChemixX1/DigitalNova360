"""
Portadas de estudio de cada plataforma, las que pasan detrás del formulario de ingreso.

  node scripts/escenas/texturas.mjs
  blender -b --factory-startup -P scripts/escenas/portadas.py -- netflix
  python scripts/escenas/acabado.py netflix

El segundo comando acepta después las muestras y la escala en porcentaje, por ejemplo 40 50 para una prueba.
"""
import os
import sys
from math import cos, pi, radians, sin

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import piezas as P
import plato as S
import utileria as U
from piezas import caja, en, grupo, lineal, mat
from plato import calculo, campana, lejos, luz, nodo
from utileria import laca, logo, luminoso

args = sys.argv[sys.argv.index("--") + 1 :]
nombre = args[0]
muestras = int(args[1]) if len(args) > 1 else 160
escala = int(args[2]) if len(args) > 2 else 100


# ---------------------------------------------------------------- fondos
def fondo(colores, claro=None, centro=(0, 0), radio=(2, 2), fuerza=1.0, y=9, eje="Y"):
    """Pared de luz: un degradado y, si se pide, un foco más claro detrás del logo. Los colores van de abajo arriba."""
    m = bpy.data.materials.new("fondo")
    m.use_nodes = True
    nt, une = m.node_tree, m.node_tree.links.new
    nt.nodes.clear()
    c = calculo(nt)
    se = nodo(nt, "ShaderNodeSeparateXYZ")
    une(nodo(nt, "ShaderNodeTexCoord").outputs["Object"], se.inputs[0])
    # Lo que entra en cuadro a esa distancia
    medio = (10.1 + y) * 0.257 / (1 if eje == "X" else 1.52)
    r = nodo(nt, "ShaderNodeValToRGB")
    r.color_ramp.interpolation = "EASE"
    une(c("ADD", c("DIVIDE", se.outputs[eje], medio * 2), 0.5), r.inputs[0])
    e = r.color_ramp.elements
    while len(e) < len(colores):
        e.new(0.5)
    for i, x in enumerate(colores):
        e[i].position = i / (len(colores) - 1)
        e[i].color = (*lineal(x), 1)
    em = nodo(nt, "ShaderNodeEmission")
    em.inputs[1].default_value = fuerza
    salida = r.outputs[0]
    if claro:
        t = nodo(nt, "ShaderNodeMix", data_type="RGBA")
        une(salida, t.inputs["A"])
        t.inputs["B"].default_value = (*lineal(claro), 1)
        une(campana(nt, lejos(nt, *centro, *radio)), t.inputs["Factor"])
        salida = t.outputs["Result"]
    une(salida, em.inputs[0])
    une(em.outputs[0], nodo(nt, "ShaderNodeOutputMaterial").inputs[0])
    o = S.plano("fondo", 26, 16, (0, y, 0), (pi / 2, 0, 0))
    o.data.materials.append(m)
    o.visible_shadow = False
    return o


def piso(color, z=-1.5, rug=0.16, emite=0.0, ancho=5.2, hondo=4.2, brillo=0.6):
    """Piso de estudio que se deshace hacia los lados, sin línea de horizonte."""
    m = mat("piso", color, rug, emite=emite)
    U.base(m).inputs["Specular IOR Level"].default_value = brillo
    nt = m.node_tree
    c = calculo(nt)
    d = lejos(nt, 0, 0, ancho, hondo)
    nt.links.new(c("SMOOTH_MIN", 1.0, c("MAXIMUM", c("MULTIPLY", c("SUBTRACT", 1.0, d), 1.7), 0.0), 0.2), U.base(m).inputs["Alpha"])
    o = S.plano("piso", 12, 12, (0, 0, z))
    o.data.materials.append(m)
    return o


def camara(alto=0.35, lado=0.0, foco=10.0, apertura=0.3, mira=(0, 0, 0)):
    S.camara((lado, -10.1, alto), mira, 70, foco=foco, apertura=apertura)


def ventanas(fuerza=300, color="#ffffff"):
    """Las dos cajas de luz de siempre: la principal arriba a la izquierda y un relleno bajo a la derecha."""
    luz("AREA", (-3.4, -5.2, 3.8), (0, 0, 0), fuerza, color, 2.6)
    luz("AREA", (3.6, -6.0, 0.4), (0, 0, 0), fuerza * 0.22, color, 2.6)


def frente(partes, fuerza=620, color="#ffffff"):
    """Luz que solo toca el logo, para que su cara quede limpia sin aclarar el resto."""
    c = bpy.data.collections.new("logo")
    for o in partes:
        c.objects.link(o)
    luz("AREA", (-1.6, -7.5, 2.2), (0, 0, 0), fuerza, color, 3.4).light_linking.receiver_collection = c
    return partes


def contraluces(izq, der, fuerza=300):
    luz("AREA", (-3.4, 2.0, 1.6), (0, 0, 0), fuerza, izq, 0.7, 3.4)
    luz("AREA", (3.4, 2.0, 1.2), (0, 0, 0), fuerza, der, 0.7, 3.4)


# ---------------------------------------------------------------- escenas
def netflix():
    """El telón, la N en cinta y el balde de palomitas en primer plano."""
    S.mundo("#4a0509", 0.1)
    en(U.telon(10, 6.6, "#7c0510"), (0, 2.8, 0.2))
    n = logo("netflix", [laca("barra", "#b00612", 0.26), laca("barra2", "#b00612", 0.26), laca("cinta", "#ff0a1a", 0.2)],
             alto=2.75, grosor=0.2, bisel=0.022, saca=(0, 0, 0.2))
    grupo(frente(n, 520), (-0.62, 0, 0), (0, 0, -20))
    grupo(P.palomitas(15), (1.42, -0.9, -1.72), (3, 9, 0), 1.72)
    luz("SPOT", (-0.8, -2.6, 6), (0.1, 1.6, 0), 1500, "#ffd9cc", 0.5, spot_size=radians(40), spot_blend=1.0)
    contraluces("#ff5560", "#ff8a5a", 420)
    ventanas(230)
    camara(0.25)


def disney():
    """Noche en la cordillera, con la luna detrás y el arco encendido."""
    S.mundo("#2348c8", 0.22)
    fondo(["#3f86ff", "#1743c4", "#071250", "#040a30"], "#7fb0ff", (1.0, 0.7), (3.0, 2.6), 0.75, y=16)
    en(U.luna(2.1), (1.5, 13, 1.75), (20, 0, 40))
    en(U.montanas(19, 9, 2.9, 4.3), (0, 1.4, -2.7))
    d = logo("disney", [laca("perla", "#f4f7ff", 0.2), luminoso("arco", "#d6e6ff", 6)], ancho=4.1, grosor=0.2, bisel=0.012)
    grupo([*frente(d[:1]), d[1]], (0, 0, 0.05), (0, 0, -9))
    luz("AREA", (4.5, 7, 5), (0, 0, -0.5), 1500, "#9cc0ff", 3)
    luz("AREA", (-4.2, 1.5, 1.6), (0, 0, 0), 240, "#2f6bff", 0.7, 3.4)
    ventanas(230, "#e8f0ff")
    camara(0.1, apertura=0.7)


def spotify():
    """El disco del logo entre unos audífonos de estudio."""
    S.mundo("#1ed760", 0.3)
    fondo(["#0cb045", "#14cc52", "#0fb84a"], "#6dff9c", (0, 0.1), (3.0, 2.4), 0.95)
    piso("#12bf4c", -1.62, 0.2, 0.22)
    negro = laca("negro", "#0a0d0b", 0.2)
    disco = [en(P.torno([(0, 0.1), (0.95, 0.1), (0.985, 0.07), (0.985, -0.08), (0.95, -0.1), (0, -0.1)], negro, 160), (0, 0.12, 0), (90, 0, 0))]
    disco += logo("spotify", [laca("verde", "#1ed760", 0.2, 0.28)], alto=1.66, grosor=0.12, bisel=0.02)
    grupo([*U.audifonos(), *disco], (0, 0, -0.1), (-4, 0, -24), 1.1)
    contraluces("#ffffff", "#e6ffe9", 330)
    ventanas(330)
    camara(0.45)


def hbo():
    """Rollos de cine y un aro de neón que se refleja en el piso."""
    S.mundo("#3b0fa0", 0.18)
    fondo(["#30108a", "#3d14b0", "#150443"], "#8f45ff", (0, 0.1), (3.4, 2.8), 0.9)
    piso("#1a0650", -1.42, 0.1, 0.0, brillo=1.0)
    en(U.aro(1.62, 0.04, luminoso("neon", "#b46bff", 14)), (0, 1.5, 0.12))
    grupo(frente(logo("hbo", [laca("marfil", "#f8f5ff", 0.18)], alto=1.78, grosor=0.34, bisel=0.022)), (0, 0, 0.1), (0, 0, -14))
    grupo(P.rollo(), (-2.12, -1.9, -0.85), (-6, 12, 26), 1.9)
    grupo(P.rollo(), (2.35, 2.6, 0.95), (4, -30, -24), 2.7)
    contraluces("#ff5bd0", "#5b8cff", 330)
    ventanas(270)
    camara(0.45, apertura=0.24)


def crunchyroll():
    """El portal japonés contra un sol bajo, sobre agua quieta."""
    S.mundo("#ff6a1a", 0.12)
    fondo(["#ff7a12", "#ff5200", "#e03200", "#a81a00"], "#ff9a1f", (0, -0.6), (8.5, 3.6), 1.0, y=16)
    sol = P.torno([(0, 0), (3.0, 0)], U.luminoso("sol", "#ffd98a", 2.0), 160)
    en(sol, (0, 15, 0.7), (90, 0, 0))
    grupo(U.torii(), (0, 1.7, -1.5), (0, 0, 0), 1.02)
    en(U.agua(30, 24, "#7a1c00"), (0, -6, -1.5))
    grupo(frente(logo("crunchyroll", [laca("naranja", "#ff5a00", 0.18)], alto=1.62, grosor=0.26, bisel=0.03), 700), (0, 0, -0.08), (0, 0, -16))
    contraluces("#ff9a3a", "#ff7a1a", 420)
    ventanas(250, "#fff1e2")
    camara(0.2, apertura=0.4)


def chatgpt():
    """El nudo en vidrio tornasolado entre globos de conversación."""
    S.mundo("#c9fff6", 0.1)
    fondo(["#1fe0c8", "#12bfc4", "#0a86b8"], "#c8fff4", (0.2, -0.1), (3.2, 2.4), 1.0)
    piso("#10b8b4", -1.5, 0.12, 0.5, brillo=0.8)
    grupo(logo("chatgpt", [U.cristal("vidrio", "#eafff8", 0.02, 1.42, 420)], alto=2.45, grosor=0.42, bisel=0.075), (0, 0, 0.02), (0, 0, -18))
    vidrio = U.cristal("esmerilado", "#c9fff0", 0.32, 1.25)
    grupo([U.burbuja(1.7, 1.0, vidrio)], (-2.0, 1.7, 0.85), (0, 0, -22), 1.05)
    grupo([U.burbuja(1.5, 0.86, vidrio)], (2.05, 1.2, -0.62), (0, 0, 24), 1.05)
    luz("AREA", (-3.2, 2.2, 1.6), (0, 0, 0), 520, "#2ff3c8", 0.9, 3.4)
    luz("AREA", (3.2, 2.0, 1.6), (0, 0, 0), 520, "#6a8bff", 0.9, 3.4)
    luz("AREA", (0, 1.6, -3.0), (0, 0, 0), 260, "#ffffff", 3.0, 0.7)
    ventanas(420)
    camara(0.3)


def youtube():
    """El set de un creador: aro de luz, micrófono y cámara."""
    S.mundo("#ffffff", 0.35)
    fondo(["#b9bac4", "#d4d5dc", "#a9abb8"], "#f6f6f9", (0, 0.1), (3.0, 2.2), 0.8)
    piso("#c3c4cd", -1.5, 0.16, 0.25)
    en(U.aro(1.46, 0.09, luminoso("aro", "#ffffff", 5)), (0, 1.4, 0.08))
    en(U.aro(1.46, 0.14, mat("aro-n", "#17181c", 0.4)), (0, 1.5, 0.08))
    P.tubo([(0, 1.55, -1.3), (0, 1.55, -2.2), (0, 1.55, -3)], 0.05, mat("pie", "#17181c", 0.4))
    rojo = mat("rojo", "#ff0010", 0.3, emite=0.32)
    U.base(rojo).inputs["Specular IOR Level"].default_value = 0.22
    m = logo("youtube", [rojo], alto=1.56, grosor=0.46, bisel=0.05)
    m.append(en(caja((1.0, 0.1, 1.0), laca("blanco", "#ffffff", 0.3, 0.5), 0.01), (0.08, 0.1, 0)))
    grupo(frente(m, 130), (0, 0, 0.08), (0, 0, -17))
    grupo(U.microfono(), (-1.82, -1.0, -0.66), (0, 13, 0), 1.12)
    grupo(P.camara("#ff2338"), (1.98, 0.7, -0.82), (6, 0, -30), 1.05)
    contraluces("#ffffff", "#ffe3e3", 260)
    ventanas(170)
    camara(0.35)


def prime():
    """La función en una sala de cine, vista desde las butacas."""
    S.mundo("#0b4fc0", 0.07)
    fondo(["#020a1e", "#04163c", "#020a1e"], fuerza=0.5, y=6)
    m = U.degradado("pantalla", ["#0072e0", "#0aa0ff", "#0466d8"], "Z", -1.7, 1.7, 0.5, 0, 1.25)
    en(caja((6.0, 0.06, 3.0), m, 0.02, 2, nombre="pantalla"), (0, 3.4, 0.62))
    en(caja((6.24, 0.05, 3.24), mat("marco", "#02040a", 0.5), 0.02, 2), (0, 3.46, 0.62))
    grupo(logo("prime", [laca("blanco", "#ffffff", 0.2, 0.9)], alto=2.2, grosor=0.2, bisel=0.012), (0, 2.7, 0.6))
    tela = mat("tela-azul", "#1746c4", 0.7, felpa=0.9)
    negro = mat("brazo", "#05070d", 0.4, 0, 0.4)
    for fila, (y, z, corre) in enumerate(((-0.4, -1.3, 0.0), (-2.0, -1.42, 0.42), (-3.7, -1.62, 0.0))):
        for i in range(-4, 5):
            grupo(U.butaca(tela, negro), (i * 0.85 + corre, y, z), (6, 0, 0), 1.0)
    luz("AREA", (0, 3.0, 0.9), (0, -4, -0.6), 900, "#4fb0ff", 5.4, 2.6)
    luz("AREA", (0, -8.5, 5.5), (0, 0, -1), 420, "#7aa6ff", 4)
    camara(0.25, foco=12.7, apertura=0.2)


def canva():
    """La mesa del diseñador: la palabra elegida en el lienzo, la carta de color y el lápiz."""
    S.mundo("#b9a8ff", 0.3)
    fondo(["#00c4cc", "#3f86ea", "#7d2ae8", "#a03df5"], "#7fe9ff", (-1.4, 0.5), (3.0, 2.4), 1.0, eje="X")
    grupo([*frente(logo("canva", [laca("blanco", "#ffffff", 0.2)], ancho=3.05, grosor=0.24, bisel=0.014, de="rotulos")), *U.seleccion(3.6, 1.62)],
          (-0.15, 0, 0.1), (0, 0, -12))
    grupo(P.muestras(), (1.95, 1.3, -1.75), (-6, 12, -10), 1.7)
    grupo(P.lapiz(), (-1.95, -1.7, -0.95), (10, 32, 0), 1.65)
    grupo([P.torno([(0.5 * sin(a), -0.5 * cos(a)) for a in [pi * i / 48 for i in range(49)]],
                   U.degradado("esfera", ["#ff4fa0", "#ffb03a"], "Z", -0.5, 0.5, 0.14, 1.0), 96, angulo=180)], (-2.2, 1.9, 1.0), escala=1.0)
    contraluces("#7df3ff", "#ff8af0", 330)
    ventanas(330)
    camara(0.25)


def dgo():
    """Noche de partido: el balón en el césped y los reflectores detrás."""
    S.mundo("#1d5cff", 0.12)
    fondo(["#0d5bff", "#0736b8", "#031048", "#020828"], "#2f8bff", (0, -1.6), (9, 3.4), 0.85, y=16)
    en(U.cesped(11, 13), (0, -5.6, -1.5))
    en(caja((40, 0.1, 40), mat("tierra", "#0d3a10", 0.9), 0), (0, 14, -21.5))
    # La tribuna, con la baranda de publicidad encendida y los flashes del público
    en(caja((40, 0.2, 0.5), U.degradado("baranda", ["#0a6cff", "#19c8ff", "#0a6cff"], "X", -7, 7, 0.5, 0, 0.95), 0), (0, 12.6, -1.05))
    r = U.random.Random(9)
    foco = [luminoso("flash%d" % i, c, f) for i, (c, f) in enumerate((("#cfe4ff", 9), ("#8fc0ff", 5), ("#ffffff", 16)))]
    molde = P.torno([(0, 0), (0.05, 0)], foco[0], 12)
    bola = molde.data
    bpy.data.objects.remove(molde)
    for i in range(74):
        o = P._obj("flash", bola.copy(), None)
        o.data.materials[0] = r.choice(foco)
        en(o, (r.uniform(-7, 7), 15.5, r.uniform(-0.5, 2.4)), (90, 0, 0), r.uniform(0.35, 0.9))
    for x in (-3.9, 3.9):
        grupo(U.torre_de_luz(3, 5, 16), (x, 13, 3.0), (0, 0, 8 * (1 if x < 0 else -1)), 1.15)
    grupo(frente(logo("dgo", [laca("blanco", "#ffffff", 0.18)], alto=2.3, grosor=0.34, bisel=0.03)), (-0.72, 0, 0.08), (0, 0, -14))
    grupo([U.balon()], (1.32, -0.55, -0.72), (18, 24, 12), 0.78)
    luz("AREA", (-4.4, 5, 4.2), (0, 0, -0.6), 900, "#dfeaff", 1.4)
    luz("AREA", (4.4, 5, 4.2), (0, 0, -0.6), 900, "#dfeaff", 1.4)
    ventanas(260, "#eef4ff")
    camara(-0.35, apertura=0.45)


def capcut():
    """La línea de tiempo pasa encendida por detrás del logo."""
    S.mundo("#5b6cff", 0.05)
    fondo(["#101218", "#171a24", "#08090d"], "#343a55", (0.2, 0.1), (3.4, 2.6), 0.9)
    piso("#07080c", -1.5, 0.1, brillo=1.0)
    pistas = []
    for z, tramos in (
        (1.02, ((-3.4, 2.2, ("#19e3ff", "#2a7bff")), (-0.75, 2.6, ("#7a4dff", "#ff3d9a")), (2.35, 2.9, ("#ffb12e", "#ff5a3d")))),
        (0.5, ((-2.5, 3.0, ("#ff3d7f", "#8a4dff")), (0.95, 3.1, ("#1fe0c0", "#19a7ff")), (3.6, 1.7, ("#ff7a3d", "#ff3d7f")))),
        (-0.06, ((-3.2, 1.7, ("#ffd23d", "#ff8a2e")), (-0.3, 3.4, ("#19e3ff", "#1f6bff")), (2.8, 2.2, ("#b04dff", "#5b4dff")))),
        (-0.62, ((-2.2, 3.4, ("#8dff1a", "#12d98a")), (1.6, 3.4, ("#ff3d9a", "#ff7a3d")))),
    ):
        pistas += [en(U.clip(largo, c, 0.42, 0.62), (x, 0, z)) for x, largo, c in tramos]
    blanco = luminoso("cabezal", "#ffffff", 5)
    pistas += [en(caja((0.028, 0.03, 2.7), blanco, 0), (1.18, -0.14, 0.12)), en(caja((0.2, 0.06, 0.2), blanco, 0.05, 4), (1.18, -0.14, 1.5))]
    grupo(pistas, (0.1, 2.1, 0.02), (0, 0, 27), 1.12)
    grupo(frente(logo("capcut", [laca("blanco", "#ffffff", 0.14)], alto=1.75, grosor=0.34, bisel=0.03)), (-0.1, 0, 0.02), (0, 0, -16))
    contraluces("#19d7ff", "#ff3d9a", 340)
    ventanas(90)
    camara(0.35)


S.motor(muestras, 960, 632, escala)
globals()[nombre]()
S.renderiza("portada-" + nombre)
