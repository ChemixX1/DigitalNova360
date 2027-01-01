"""
El robot que trae el formulario de ingreso: lo sube cargándolo por detrás, en dos tirones, y se queda asomado.

  blender -b --factory-startup -P scripts/escenas/ingreso.py -- ingreso
  python scripts/escenas/cuadros.py ingreso

Después acepta las muestras, la escala en porcentaje y los cuadros, por ejemplo para una prueba: ingreso 16 40 0,16,40
"""
import os
import sys

from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from cuerpo import (ANTE, BRAZO, HOMBRO_X, VISOR, aplica, arma, brazo_a, dobla, estudio, gira, guarda, hacia, mat, pasa, sc, solo, suave,
                    tronco)
from piezas import caja

# El formulario es una plancha con el borde de arriba en z = 0 y el robot va detrás. Lo que sube lo mueve la
# página, en src/cuenta/robot.tsx, con estos mismos tiempos: aquí todo se mide desde ese borde
PLANCHA, MANO_X = -0.62, 0.93
TOTAL = 54
# Los dos tirones: cuando empieza y cuando termina cada uno
TIRONES = ((17, 25), (33, 41))
CERRADOS = TOTAL + 1
SOBRE = ([(10, 78, 14), (6, 82, 12), (6, 82, 12), (10, 78, 14)], (20, 10))


def agarra(s):
    """La palma apoyada en el canto y los cuatro dedos doblados sobre el frente."""
    return hacia((s * 0.06, -1, -0.10), (s * 0.05, -0.12, 1), Vector((s * MANO_X, PLANCHA + 0.205, 0.075)))


# Cuánto asoma el centro de la cabeza sobre el borde: se estira para tomar impulso y al tirar el formulario lo alcanza
ALTO = [(0, 0.06), (8, 0.44), (11, 0.42), (16, 0.86), (18, 0.87), (25, 0.38), (27, 0.40), (32, 0.80), (34, 0.81), (41, 0.38), (47, 0.46), (54, 0.30)]
# Giros del pecho y de la cabeza: a los lados, adelante y ladeo
PECHO = [(0, (0, 0, 0)), (8, (-4, -2, 3)), (16, (0, 3, -1)), (19, (2, 6, -3)), (24, (4, -9, -5)), (29, (0, -3, 0)), (32, (-2, 3, 2)), (35, (-3, 6, 3)),
         (40, (-4, -9, 5)), (47, (0, 1, -1)), (54, (0, -2, 0))]
CABEZA = [(0, (0, 6, 0)), (8, (-10, 2, 9)), (12, (-7, 3, 7)), (16, (0, 6, 0)), (19, (4, 13, -3)), (25, (6, -11, -7)), (29, (2, -2, -1)), (32, (-2, 5, 3)),
          (35, (-4, 13, 4)), (41, (-6, -12, 7)), (45, (0, 6, 0)), (49, (2, 9, -3)), (54, (-3, 3, 5))]


def estado(f):
    alto = pasa(f, ALTO)
    pecho, testa = (gira(*pasa(f, [(k, Vector(v)) for k, v in claves])) for claves in (PECHO, CABEZA))
    m = tronco((0, 0.05, alto - 1.475), gira(), pecho, testa)
    for lado, s in (("izq", 1), ("der", -1)):
        palma = agarra(s)
        hom = m["pecho"] @ Vector((s * HOMBRO_X, 0, 0.142))
        codo, _ = dobla(hom, palma.translation, BRAZO, ANTE, Vector((s * 1.0, 0.35, 0.25)))
        codo = palma.translation + (codo - palma.translation).normalized() * ANTE
        brazo_a(m, lado, codo, palma.translation, Vector((s * 0.4, -1, 0.2)), Vector((-s * 0.3, -0.3, 1)), palma)
    # Aprieta los ojos en cada tirón y al terminar se ríe
    fuerza = max(suave(f, a, a + 2) - suave(f, b, b + 2) for a, b in TIRONES)
    risa = suave(f, 42, 44) - suave(f, 51, 53)
    return m, 1 - fuerza, risa, float(f >= CERRADOS)


if __name__ == "__main__":
    arma({"izq": SOBRE, "der": SOBRE}, piernas=False)
    # Tapa lo que queda detrás del formulario y le devuelve al robot su reflejo lima
    plancha = caja((9, 0.04, 6), mat("plancha", "#5fe00f", 0.4, emite=0.25), 0.0, 1)
    plancha.location = (0, PLANCHA, -3.0)
    plancha.is_holdout = True
    # Lo que entra en cuadro, medido desde el borde: 1,46 hacia arriba, 0,24 hacia abajo y 2,4 de ancho
    estudio(1.70, 720, 510, (0, 0, 0.61), 3, 16)
    cara = [VISOR.node_tree.nodes[n].outputs[0] for n in ("gesto", "boca", "cierra")]
    # El último cuadro es el de quedarse y después va el mismo con los ojos cerrados
    cuadros = range(CERRADOS + 1)
    for f in cuadros:
        m, *gestos = estado(min(f, TOTAL) if f < CERRADOS else f)
        aplica(m, f + 1)
        for salida, v in zip(cara, gestos):
            salida.default_value = v
            salida.keyframe_insert("default_value", frame=f + 1)
    sc.frame_start, sc.frame_end, sc.render.fps = 1, CERRADOS + 1, 24
    sc.render.use_motion_blur, sc.render.motion_blur_shutter = True, 0.4
    os.makedirs(os.path.join(AQUI, ".trabajo", "ingreso"), exist_ok=True)
    for f in solo or cuadros:
        sc.frame_set(f + 1)
        # Los que se quedan a la vista van más limpios
        if f >= TOTAL and not solo:
            sc.cycles.samples = 220
        guarda(f"ingreso/{f:02d}")
