"""
Fotos de las cuatro secciones del inicio, de sus dos anuncios y de la ventana que recibe a quien entra.

  python scripts/escenas/recortes.py
  blender -b --factory-startup -P scripts/escenas/escenas.py -- plataformas
  python scripts/escenas/acabado.py plataformas

El segundo comando acepta después las muestras y la escala en porcentaje, por ejemplo 48 50 para una prueba.
Antes de los anuncios, aprende y revende, hay que preparar sus pantallas con paisaje.py y anuncios.mjs.
"""
import os
import sys
from math import pi

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import aparatos as A
import plato as S
import utileria as U
from piezas import grupo, lineal, mat
from plato import campana, lejos, luz, nodo

args = sys.argv[sys.argv.index("--") + 1 :]
nombre = args[0]
muestras = int(args[1]) if len(args) > 1 else 320
escala = int(args[2]) if len(args) > 2 else 100


def estudio(mesa, oscuro, vivo, centro=(0.6, 1.9), radio=(4.6, 2.7), fuerza=1.0):
    """Mesa negra pulida que refleja todo y, detrás, una pared del color de la sección encendida al centro."""
    S.mundo(oscuro, 0.25)
    m = mat("mesa", mesa, 0.13, 0, 0, 0.012, 5)
    S.plano("mesa", 30, 14, (0, 8, 0)).data.materials.append(m)
    m = bpy.data.materials.new("pared")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tinte = nodo(nt, "ShaderNodeMix", data_type="RGBA")
    tinte.inputs["A"].default_value = (*lineal(oscuro), 1)
    tinte.inputs["B"].default_value = (*(x * fuerza for x in lineal(vivo)), 1)
    nt.links.new(campana(nt, lejos(nt, *centro, *radio)), tinte.inputs["Factor"])
    em = nodo(nt, "ShaderNodeEmission")
    nt.links.new(tinte.outputs["Result"], em.inputs[0])
    nt.links.new(em.outputs[0], nodo(nt, "ShaderNodeOutputMaterial").inputs[0])
    p = S.plano("pared", 30, 14, (0, 9, 0), (pi / 2, 0, 0))
    p.data.materials.append(m)
    p.visible_shadow = False
    return {bpy.data.objects["mesa"], p}


def reciben(*objs):
    """Para que una luz alcance solo a estos objetos."""
    c = bpy.data.collections.new("reciben")
    for o in objs:
        if o.type != "EMPTY":
            c.objects.link(o)
    return c


def ilumina(fondo, izq, der, blanco="#fff4f0"):
    """
    Contraluces del color de la sección, una caja blanca arriba y dos luces largas a los costados que
    dibujan el filo de metal. Solo alcanzan a los aparatos, así la mesa no las refleja como manchas.
    """
    c = reciben(*set(sc.collection.objects) - fondo)
    for l in (luz("AREA", (-4.6, 3.6, 3.4), (0, 0, 1.2), 460, izq, 1.6, 4), luz("AREA", (4.6, 3.4, 3.2), (0.5, -0.6, 1.0), 460, der, 1.6, 4),
              luz("AREA", (-7.5, -1.2, 2.2), (0, -0.6, 1.0), 430, blanco, 1.0, 4.5), luz("AREA", (7.5, -1.2, 2.2), (0, -0.6, 1.0), 430, blanco, 1.0, 4.5),
              luz("AREA", (0.3, -1.4, 6.4), (0.2, -0.6, 0.6), 280, blanco, 4.0, 1.4)):
        l.light_linking.receiver_collection = c


def plataformas():
    fondo = estudio("#0a0203", "#120104", "#6d081b")
    fondo.add(A.cinta([(-7, 6, -0.4), (-4.5, 6, 0.6), (-2, 6, 3.4), (3, 6, 5.2)], 2.6, "#ff2a4a", 8))
    fondo.add(A.cinta([(7.5, 6, 0.2), (4.8, 6, 1.0), (3.2, 6, 3.0), (2.4, 6, 6)], 2.4, "#ff4a3a", 6, -1))
    grupo(A.tele("netflix-tele", 4.1), (-0.05, 0.7, 0), (0, 0, -7))
    grupo(A.celular("disney"), (1.62, -1.9, 0), (-7, 0, 14), 1.24)
    grupo(A.celular("spotify"), (-1.78, -1.6, 0), (-7, 0, -16), 1.16)
    ilumina(fondo, "#ff3050", "#ff5a48")
    S.camara((-0.2, -11.5, 1.95), (-0.05, 0, 1.1), 62, (0, -0.055))


def cursos():
    fondo = estudio("#02040b", "#010512", "#0a3187")
    fondo.add(A.cinta([(-7, 6, 4.4), (-4.2, 6, 3.6), (-1.4, 6, 1.6), (3, 6, 0.2)], 2.6, "#2a7bff", 8, -1))
    fondo.add(A.cinta([(7.5, 6, 4.8), (5.0, 6, 3.6), (3.4, 6, 1.8), (2.6, 6, -1)], 2.2, "#36b6ff", 6))
    grupo(A.portatil("curso-pro", 106), (-0.42, -0.2, 0), (0, 0, -12), 1.14)
    grupo(A.tableta("curso-canva"), (2.0, 1.8, 0), (-10, 0, 13), 1.12)
    ilumina(fondo, "#2f6bff", "#38a8ff", "#eef4ff")
    S.camara((-0.1, -11.5, 2.5), (0.05, 0, 1.0), 62, (0, -0.04))


def herramientas():
    fondo = estudio("#010608", "#000c10", "#03566d")
    fondo.add(A.cinta([(-7, 6, 0.0), (-4.4, 6, 1.4), (-2.2, 6, 3.6), (1, 6, 6)], 2.4, "#18d2ff", 7))
    fondo.add(A.cinta([(7.5, 6, 5.0), (4.6, 6, 3.6), (2.8, 6, 1.4), (0, 6, 0.2)], 2.4, "#1fa8ff", 6))
    grupo(A.tableta("canva-tableta"), (-0.25, 0.5, 0.02), (-9, 0, -8), 1.42)
    grupo(A.celular("capcut"), (1.35, -1.8, 0), (-7, 0, 13), 1.36)
    grupo(A.celular("chatgpt"), (-1.78, -1.7, 0), (-7, 0, -17), 1.14)
    ilumina(fondo, "#12b8e6", "#2a9cff", "#eefbff")
    S.camara((-0.2, -11.5, 2.0), (-0.05, 0, 1.1), 62, (0, -0.055))


def recursos():
    fondo = estudio("#0a0401", "#100500", "#733404")
    fondo.add(A.cinta([(-7, 6, 4.6), (-4.4, 6, 3.4), (-2.4, 6, 1.4), (-1, 6, -0.6)], 2.4, "#ffa62e", 7))
    fondo.add(A.cinta([(7.5, 6, 0.4), (4.8, 6, 1.2), (3.0, 6, 3.2), (2.0, 6, 6)], 2.4, "#ff7a1a", 6, -1))
    grupo(A.portatil("editor", 106), (0.05, -0.4, 0), (0, 0, -9), 1.0)
    for img, x, y, z, giro in (("explosion", -2.0, 0.75, 1.92, 17), ("sonido", -2.0, 0.75, 0.8, 17), ("cinta", 2.22, 0.9, 1.92, -17), ("fuentes", 2.22, 0.9, 0.8, -17)):
        grupo(A.ficha(img), (x, y, z), (0, 0, giro))
    ilumina(fondo, "#ff9a2a", "#ff6a1c", "#fff6ea")
    S.camara((-0.1, -11.5, 2.4), (0.05, 0, 1.0), 62, (0, -0.045))


# Los anuncios van a lo ancho, con los aparatos a la derecha y sitio para el texto al otro lado
def aprende():
    from profesor import profesor

    luz("AREA", (-3.6, -7.0, 4.4), (-1.5, -0.8, 1.5), 520, "#ffffff", 2.2).light_linking.receiver_collection = reciben(
        *profesor((-1.5, -0.8, 0), 0.93).children_recursive)
    fondo = estudio("#02040b", "#010512", "#0a3187", (0.6, 1.9), (6.4, 2.9))
    fondo.add(A.cinta([(-13, 6, 1.6), (-8.4, 6, 2.4), (-4.4, 6, 4.0), (-0.5, 6, 6.6)], 2.6, "#2a7bff", 8))
    fondo.add(A.cinta([(8.4, 6, 0.0), (5.6, 6, 0.8), (3.8, 6, 2.6), (2.9, 6, 6)], 2.4, "#36b6ff", 6, -1))
    grupo(A.tele("clase", 3.7), (0.85, 0.7, 0), (0, 0, -7))
    ilumina(fondo, "#2f6bff", "#38a8ff", "#eef4ff")
    S.camara((-0.1, -11.5, 2.1), (0, 0, 1.15), 41, (-0.2, 0.006))


def revende():
    fondo = estudio("#0a0207", "#10010a", "#7a0a3f", (0.6, 1.9), (6.4, 2.9))
    fondo.add(A.cinta([(-12, 6, 5.4), (-7.5, 6, 4.6), (-3.6, 6, 2.2), (0.5, 6, -0.4)], 2.6, "#ff2f86", 8, -1))
    fondo.add(A.cinta([(8.0, 6, 5.0), (5.2, 6, 3.6), (3.4, 6, 1.6), (2.4, 6, -0.6)], 2.4, "#ff5a5a", 6))
    cartas = (("netflix", -0.09, -0.14, 1.04, -15), ("disney", 0.1, -0.06, 0.98, 15), ("spotify", -0.1, 0.03, 1.4, -6), ("crunchyroll", 0.17, 0.12, 1.34, 8))
    compra = [grupo(A.tarjeta("carta-" + img), (x, y, z), (0, giro, 0)) for img, x, y, z, giro in cartas]
    grupo([*U.bolsa(), *compra], (-0.45, 0.3, 0), (0, 0, -18), 1.1)
    grupo(A.celular("venta"), (1.3, -1.3, 0), (-7, 0, 13), 1.6)
    ilumina(fondo, "#ff2f7a", "#ff6a4a", "#fff2f4")
    S.camara((-0.1, -11.5, 2.2), (0, 0, 1.15), 42, (-0.2, 0.004))


def recarga():
    """La ventana de entrada: lo que se recibe de más al recargar."""
    fondo = estudio("#060806", "#020302", "#66ea10", (2.0, 2.5), (3.7, 2.4), 0.9)
    fondo.add(A.cinta([(-9.4, 6, 7.0), (-5.6, 6, 5.5), (-2.4, 6, 2.9), (0.9, 6, -0.6)], 2.4, "#6bf013", 8, -1))
    grupo(U.regalo("#0b0c0c", "#5fe00f", emite=0.05), (0.55, 0.75, 0), (0, 0, -21), 1.42)
    blanca = grupo(U.regalo("#f4f5f2", "#0b0c0c", 1.2, 0.92), (-1.25, -0.35, 0), (0, 0, 20), 1.18)
    metal = [
        grupo(U.pila(10, 3), (1.98, -0.75, 0), escala=1.5),
        grupo(U.pila(5, 5), (1.18, -1.5, 0), escala=1.5),
        grupo(U.moneda(), (0.2, -1.45, 0.362), (73, 0, 8), 1.5),
    ]
    ilumina(fondo, "#a8ff6a", "#d2ff8e", "#ffffff")
    luz("AREA", (-3.4, -6.5, 3.6), (-1.2, -0.4, 0.5), 420, "#ffffff", 3.0, 3.0).light_linking.receiver_collection = reciben(*blanca.children_recursive)
    # Al metal le faltan cosas que reflejar: un panel de frente, otro de costado y uno alto
    brillo = reciben(*(o for g in metal for o in g.children_recursive))
    for lugar, mira, fuerza, color, ancho, alto in (
        ((0.5, -7.5, 5.5), (1.2, -1, 0.3), 520, "#fff6e6", 6, 3),
        ((5.5, -4.5, 1.6), (1.4, -1, 0.4), 260, "#ffffff", 2, 4),
        ((-0.6, -8.6, 4.5), (0.2, -1.45, 0.4), 300, "#fffaf0", 3.4, 2.2),
    ):
        luz("AREA", lugar, mira, fuerza, color, ancho, alto).light_linking.receiver_collection = brillo
    S.camara((-0.1, -11.5, 2.7), (0, 0, 1.2), 46, (-0.215, 0))


ESCENAS = {"plataformas": plataformas, "cursos": cursos, "herramientas": herramientas, "recursos": recursos}
ANUNCIOS = {"aprende": aprende, "revende": revende}
VENTANA = {"recarga": recarga}
sc = S.motor(muestras, 1600, 728 if nombre in ANUNCIOS else 900 if nombre in VENTANA else 1122, escala)
(ESCENAS | ANUNCIOS | VENTANA)[nombre]()
S.renderiza(nombre)
