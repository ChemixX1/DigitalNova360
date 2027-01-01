"""El robot de profesor, para el anuncio de los cursos: de pie junto a la pantalla, con birrete, señala la clase."""
from math import degrees, radians

from mathutils import Euler, Vector

import utileria as U
from cuerpo import (ANTE, APUNTA, BRAZO, HOMBRO_X, SUELTA, VISOR, aplica, arma, brazo_a, dobla, ejes, gira, huesos,
                    pierna_a, tramo, tronco)
from piezas import grupo


def pose():
    """Vuelto hacia la pantalla, que le queda a su izquierda, con la cara hacia quien mira."""
    giro = 20
    m = tronco((0, 0, 1.03), gira(giro - 6), gira(giro, 1, 1.5), gira(2, 3, -4))
    r = gira(giro).to_3x3()
    for lado, s in (("izq", 1), ("der", -1)):
        pierna_a(m, lado, r @ Vector((s * 0.215, 0.01, 0.13)), gira(giro + 9 * s), r @ Vector((s * 0.12, -1, 0)))
    # El brazo que señala
    hom = m["pecho"] @ Vector((HOMBRO_X, 0, 0.142))
    codo, mun = dobla(hom, hom + Vector((0.52, -0.2, 0.2)), BRAZO, ANTE, Vector((0.35, 0.1, -1)))
    z = -Vector((0.9, 0.12, 0.42)).normalized()
    y = Vector((0.25, 1, 0.1))
    x = y.cross(z).normalized()
    brazo_a(m, "izq", codo, mun, Vector((0.3, -1, 0.3)), Vector((0, 0, 1)), ejes(x, z.cross(x), z, mun))
    # El otro descansa al costado
    hom = m["pecho"] @ Vector((-HOMBRO_X, 0, 0.142))
    codo, mun = dobla(hom, hom + r @ Vector((-0.2, -0.2, -0.64)), BRAZO, ANTE, r @ Vector((-0.7, 0.9, 0)))
    brazo_a(m, "der", codo, mun, r @ Vector((0, -1, 0)), r @ Vector((0.6, -0.8, 0.2)), tramo(mun, mun + r @ Vector((0.18, -0.26, -0.9)), r @ Vector((1, 0.2, 0))))
    return m


def profesor(lugar, talla):
    arma({"izq": (APUNTA, (8, 60)), "der": (SUELTA, (30, 26))})
    m = pose()
    aplica(m)
    # Los ojos abiertos
    VISOR.node_tree.nodes["gesto"].outputs[0].default_value = 1
    # El birrete se asienta en la cabeza, un poco echado hacia delante
    inclina = [degrees(a) for a in (m["cabeza"].to_3x3() @ Euler((radians(17), radians(-3), 0)).to_matrix()).to_euler()]
    gorro = grupo(U.birrete(inclina, -28), m["cabeza"] @ Vector((0, 0.02, 0.70)), inclina, 1.16)
    return grupo([*huesos.values(), gorro], lugar, (0, 0, 0), talla)
