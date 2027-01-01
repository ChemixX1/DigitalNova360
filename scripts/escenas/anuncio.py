"""
El anuncio de la portada: el robot sube por detrás de la tablet, la agarra y entra a las apps.

  node scripts/escenas/cortos.mjs
  node scripts/escenas/pantallas.mjs
  python scripts/escenas/revelado.py
  blender -b --factory-startup -P scripts/escenas/anuncio.py -- anuncio
  python scripts/escenas/cuadros.py anuncio
  node scripts/escenas/sonido.mjs
  blender -b --factory-startup -P scripts/escenas/video.py

Después acepta las muestras, la escala en porcentaje y los cuadros, por ejemplo para una prueba: anuncio 24 40 0,60,90
La actuación queda animada en .trabajo/anuncio.blend para abrirla en Blender.
"""
import json
import os
import sys
from math import cos, pi, sin

import bpy
from mathutils import Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from cuerpo import (ANTE, APUNTA, BRAZO, HOMBRO_X, MANO, VISOR, aplica, arma, brazo_a, dobla, estudio, gira, golpe, guarda, hacia, huesos, luz,
                    mat, pasa, posa, sc, solo, suave, tronco)
from piezas import contorno, lamina, redondeado
from revelado import LUZ_MAXIMA

# Los tiempos van con los de pantallas.mjs. Cada 12 cuadros cae un golpe de la canción:
# la llegada dura un compás y cada app, tres
GUION = json.load(open(os.path.join(AQUI, "guion.json"), encoding="utf8"))
LLEGA, TRAMO, TOCA, ABRE, PLAY, CIERRA, PULSO = (GUION[k] for k in ("llega", "tramo", "toca", "abre", "play", "cierra", "pulso"))
APPS = [a["id"] for a in GUION["apps"]]
TOTAL = LLEGA + TRAMO * len(APPS)
AGARRE = 30
TW, TH, TG = 1.50, 0.94, 0.05
MARCO = 0.042


def tableta():
    """Canto de metal, vidrio negro y la pantalla encendida, mirando a −Y con el origen en el centro."""
    canto = mat("canto", "#aab4b0", 0.24, 0.95, 0.2)
    negro = mat("marco", "#050605", 0.08, 0, 1.0)
    # Los cuadros vienen con la curva del revelado deshecha, así cada app conserva sus colores
    ui = mat("pantalla-ui", imagen="luz/0000", rug=0.14, capa=0.6, emite=LUZ_MAXIMA)
    b = next(n for n in ui.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    for enlace in list(b.inputs["Base Color"].links):
        ui.node_tree.links.remove(enlace)
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    t = next(n for n in ui.node_tree.nodes if n.type == "TEX_IMAGE")
    t.image.source = "SEQUENCE"
    t.image_user.frame_duration = TOTAL
    t.image_user.frame_start = 1
    t.image_user.frame_offset = -1
    t.image_user.use_auto_refresh = True
    pw, ph = TW - 2 * MARCO, TH - 2 * MARCO
    objs = [contorno([redondeado(TW, TH, 0.085)], TG, canto, 0.012)]
    frente = contorno([redondeado(TW - 0.016, TH - 0.016, 0.079)], 0.006, negro, 0.002)
    frente.location.y = -TG / 2 - 0.0005
    objs += [frente, lamina(redondeado(pw, ph, 0.045), pw, ph, ui, y=-TG / 2 - 0.0042)]
    e = bpy.data.objects.new("tableta", None)
    e.rotation_mode = "QUATERNION"
    sc.collection.objects.link(e)
    for o in objs:
        o.parent = e
    return e


# ---------------------------------------------------------------- manos, medidas sobre la tablet
# Ángulos de los cuatro dedos y del pulgar en cada momento
SOSTIENE = ([(8, 84, 6), (6, 86, 6), (6, 86, 6), (8, 84, 6)], (6, 30))
SUELTA = ([(4, 22, 14), (4, 24, 14), (6, 26, 16), (8, 28, 18)], (40, 14))
SENALA = (APUNTA, (6, 66))
PUNTA = Vector((-0.068, -0.026, -0.331)) * MANO


def agarra(s, z=-0.12):
    """La palma contra el canto y los cuatro dedos doblados sobre el marco."""
    return hacia((-s * 0.05, -1, 0.10), (s, -0.05, 0.10), Vector((s * (TW / 2 + 0.062), 0.222, z)))


def aparta(s, x=0.30, y=0.10, z=-0.2):
    return hacia((-s * 0.25, -0.9, 0.35), (s, -0.25, 0.15), Vector((s * (TW / 2 + x), y, z)))


def toca(x, z, lejos=0.0):
    """El índice derecho sobre ese punto de la pantalla; `lejos` lo separa por donde vino."""
    d = Vector((0.60, 0.42, 0.68)).normalized()
    m = hacia(d, (-0.62, -0.62, 0.48), (0, 0, 0))
    m.translation = Vector((x, -TG / 2 - 0.022, z)) - d * lejos - m.to_3x3() @ PUNTA
    return m


PW, PH = TW - 2 * MARCO, TH - 2 * MARCO
BOTON = (GUION["boton"][0] * PW, GUION["boton"][1] * PH)
REPRODUCE = (GUION["botonPlay"][0] * PW, GUION["botonPlay"][1] * PH)


def por_claves(f, claves):
    """Mezcla la mano entre dos claves: (cuadro, matriz, dedos)."""
    lugar = pasa(f, [(k, m.translation) for k, m, _ in claves])
    i = max(k for k in range(len(claves)) if claves[k][0] <= f or k == 0)
    j = min(i + 1, len(claves) - 1)
    t = 0 if i == j else suave(f, claves[i][0], claves[j][0])
    q = claves[i][1].to_quaternion().slerp(claves[j][1].to_quaternion(), t)
    mez = lambda a, b: a + (b - a) * t
    (d0, p0), (d1, p1) = claves[i][2], claves[j][2]
    dedos = [tuple(mez(a, b) for a, b in zip(x, y)) for x, y in zip(d0, d1)]
    return Matrix.Translation(lugar) @ q.to_matrix().to_4x4(), dedos, tuple(mez(a, b) for a, b in zip(p0, p1))


DERECHA = [
    (0, agarra(-1), SOSTIENE),
    (3, aparta(-1, 0.18, 0.10, -0.16), SUELTA),
    (7, toca(BOTON[0] - 0.10, BOTON[1] - 0.08, 0.13), SENALA),
    (TOCA - 2, toca(*BOTON, 0.07), SENALA),
    (TOCA, toca(*BOTON), SENALA),
    (TOCA + 3, toca(*BOTON, 0.07), SENALA),
    (ABRE + 2, toca(REPRODUCE[0] - 0.02, REPRODUCE[1] - 0.03, 0.10), SENALA),
    (PLAY - 4, toca(*REPRODUCE, 0.085), SENALA),
    (PLAY, toca(*REPRODUCE), SENALA),
    (PLAY + 3, toca(*REPRODUCE, 0.07), SENALA),
    (PLAY + 8, toca(REPRODUCE[0] - 0.08, REPRODUCE[1] - 0.06, 0.15), SENALA),
    (PLAY + 12, aparta(-1, 0.18, 0.10, -0.16), SUELTA),
    (PLAY + 16, agarra(-1), SOSTIENE),
]


def llegan(s):
    """Al aparecer, las manos suben por fuera y se cierran sobre los bordes."""
    d = 0 if s > 0 else 2
    return [(8 + d, aparta(s, 0.10, 0.3, -1.6), SUELTA), (18 + d, aparta(s, 0.24, 0.22, -0.40), SUELTA),
            (AGARRE - 3 + d, aparta(s, 0.17, 0.20, -0.13), SUELTA), (AGARRE + d, agarra(s), SOSTIENE)]


# ---------------------------------------------------------------- actuación
def reacciona(app, s):
    """Lo que hace con cada corto: suma al cuerpo, la cabeza, la tablet, la mirada, los ojos y la boca."""
    r = dict(x=0.0, y=0.0, z=0.0, torso=[0.0, 0.0, 0.0], testa=[0.0, 0.0, 0.0], vuelta=0.0, tab=Vector((0, 0, 0)), giro=[0.0, 0.0, 0.0], mira=0.0, ojos=0.0, boca=0.0)
    if s < PLAY:
        return r
    entre = lambda a, b, borde=6: suave(s, a, a + borde) - suave(s, b - borde, b)
    fin = 1 - suave(s, CIERRA - 2, CIERRA + 8)
    if app == "netflix":
        # Salta con la explosión, se asoma a mirar y termina feliz
        susto = golpe(s, 50, 1.0, 20, 0.9)
        tiembla = golpe(s, 50, 1.0, 16, 4.0) + 0.6 * golpe(s, 74, 1.0, 12, 3.0)
        r.update(y=0.10 * susto, z=0.05 * susto + 0.006 * tiembla, mira=0.75 * entre(66, 100, 9), ojos=entre(47, 100, 3), boca=entre(49, 68, 3) + entre(100, 122, 4))
        r["torso"] = [2 * tiembla, -13 * susto, 3 * tiembla]
        r["testa"] = [3.5 * tiembla, -13 * susto + 7 * golpe(s, 106, 1.0, 16, 1.5), 5 * tiembla + 5 * entre(100, 124)]
        r["tab"] = Vector((0.010 * tiembla, 0.03 * susto, 0.03 * susto))
        r["giro"] = [1.5 * tiembla, 4 * susto, 3.2 * tiembla]
    elif app == "disney":
        # Se queda embobado, se mece despacio y levanta la vista con el paisaje
        mece = sin(2 * pi * (s - 48) / 48)
        ve = entre(48, 124, 10)
        r.update(x=0.03 * mece * ve, z=0.022 * entre(94, 124, 10), mira=0.55 * entre(48, 90, 8), ojos=entre(47, 80, 3), boca=entre(74, 92, 4))
        r["torso"] = [0, 0, 3 * mece * ve]
        r["testa"] = [5 * mece * ve, -9 * entre(94, 124, 10), 9 * mece * ve]
        r["tab"] = Vector((0.02 * mece * ve, 0, 0.012 * entre(94, 124, 10)))
        r["giro"] = [0, 0, -2.5 * mece * ve]
    elif app == "spotify":
        # Baila a cada golpe, de lado a lado, y en el medio la cabeza da una vuelta entera
        ve = entre(47, 126, 5)
        lado, baja = sin(2 * pi * s / (2 * PULSO)), abs(cos(pi * s / PULSO))
        r.update(x=0.062 * lado * ve, z=(0.036 * (1 - baja) - 0.012) * ve, boca=entre(84, 122, 4))
        r["torso"] = [7 * lado * ve, 3 * baja * ve, 7.5 * lado * ve]
        r["vuelta"] = 360 * suave(s, 82, 99)
        r["testa"] = [6 * lado * ve, 8 * baja * ve - 3 * ve, -13 * sin(2 * pi * s / (2 * PULSO) - 0.6) * ve]
        r["tab"] = Vector((0.045 * lado, 0, 0.030 * (1 - baja))) * ve
        r["giro"] = [5 * lado * ve, 0, 7 * sin(2 * pi * s / (2 * PULSO) + 0.4) * ve]
    else:
        # Se pega a la pantalla, vuela con la nave y se ríe del gato
        ala = sin(2 * pi * (s - 60) / 30) * entre(60, 92, 5)
        rie = abs(sin(2 * pi * (s - 90) / 14)) * entre(90, 124, 5)
        r.update(x=0.05 * ala, z=0.05 * entre(60, 92, 9) + 0.024 * rie, mira=0.9 * entre(46, 62, 4), ojos=entre(47, 90, 3), boca=entre(58, 124, 3))
        r["torso"] = [0, -3 * entre(60, 92, 8) - 3 * rie, 8 * ala]
        r["testa"] = [6 * ala, -4 * entre(60, 92, 8) - 7 * rie, 11 * ala + 4 * rie]
        r["tab"] = Vector((0.06 * ala, 0, 0.055 * entre(60, 92, 9) + 0.012 * rie))
        r["giro"] = [6 * ala, -2 * entre(60, 92, 8), 11 * ala]
    for k in ("x", "y", "z"):
        r[k] *= fin
    for k in ("torso", "testa", "giro"):
        r[k] = [v * fin for v in r[k]]
    r["tab"] *= fin
    return r


def estado(f):
    """Todo lo que cambia en un cuadro, de 0 a TOTAL. El último es igual al primero de la repetición."""
    g = f - LLEGA
    s = g % TRAMO if g >= 0 else -99
    app = APPS[(g // TRAMO) % len(APPS)] if g >= 0 else None
    vuelta = 2 * pi * g / (TOTAL - LLEGA)
    onda = lambda n, fase=0.0: sin(n * vuelta + fase)
    r = reacciona(app, s)
    # Siempre lleva un poco el compás
    compas = abs(cos(pi * f / PULSO)) * suave(f, AGARRE + 4, LLEGA)

    # Mira la pantalla mientras elige, y al reproducir reacciona
    mira = max(suave(s, -8, 6) - suave(s, PLAY + 2, PLAY + 12), suave(s, TRAMO - 8, TRAMO + 6)) if g >= 0 else suave(f, LLEGA - 8, LLEGA + 6)
    mira = max(mira, r["mira"])
    toque = golpe(s, TOCA, 1.0, 7) + golpe(s, PLAY, 1.0, 7)

    # La tablet flota sola, da un tirón al agarrarla y después se mueve con el robot
    sola = 1 - suave(f, AGARRE - 1, AGARRE + 7)
    tira = golpe(f, AGARRE, 0.05)
    lugar = Vector((-0.02 + 0.05 * sola, -0.50 - 0.13 * sola, 1.515 + 0.03 * sola + 0.018 * sin(f * 0.32) * sola + 0.006 * onda(4))) + r["tab"]
    lugar += Vector((0.0, 0.014 * toque, tira))
    giro = [-8 * sola + 1.2 * onda(2, 0.6) + 5 * mira + r["giro"][0], -7 - 2 * sola + 1.0 * onda(4, 1.0) - 2.2 * toque + 60 * tira + r["giro"][1],
            -4.2 - 3.4 * sola + 0.8 * onda(2) + 2.0 * mira + r["giro"][2]]
    tab = Matrix.Translation(lugar) @ gira(*giro)

    # El cuerpo sube con un rebote, respira y acompaña
    sube = -2.25 * (1 - suave(f, 5, 22)) + golpe(f, 21, 0.05, 12, 1.0)
    cadera = (0.03 + r["x"], 0.05 + r["y"], 1.0 + sube + 0.006 * onda(8) - 0.006 * compas + r["z"])
    torso = gira(9 * mira + 1.2 * onda(2) + r["torso"][0], 6 + 5 * mira + 0.8 * compas + r["torso"][1], 1.6 * onda(4) + r["torso"][2])
    saluda = golpe(f, AGARRE + 5, 1.0, 14, 1.0)
    testa = gira(-7 - 10 * mira + 2 * onda(2, 0.8) + r["testa"][0] + r["vuelta"], 3 + 17 * mira + 1.8 * compas + 9 * saluda + r["testa"][1], 2 * onda(4, 0.4) - 5 * mira + r["testa"][2])
    m = tronco(cadera, gira(3 * mira), torso, testa)

    # Las manos van pegadas a la tablet
    manos = {}
    for lado, k in (("izq", 1), ("der", -1)):
        if f < LLEGA:
            claves, cuadro = llegan(k), f
        elif k < 0:
            claves, cuadro = DERECHA, s
        else:
            claves, cuadro = [(0, agarra(1), SOSTIENE)], 0
        palma, dedos, pulgar = por_claves(cuadro, claves)
        # Con la mano delante de la pantalla el antebrazo rodea el borde y el hombro lo acompaña por detrás
        delante = suave(s, 0, 9) - suave(s, PLAY + 5, PLAY + 16) if k < 0 and g >= 0 else 0
        palma = tab @ palma
        hom = m["pecho"] @ Vector((k * HOMBRO_X, 0, 0.142))
        codo, _ = dobla(hom, palma.translation, BRAZO, ANTE, Vector((k * 1.0, 0.25, -0.75)))
        rodea = palma.translation + (tab.to_3x3() @ Vector((k * 0.62, 0.72, -0.30))).normalized() * ANTE
        codo = codo.lerp(rodea, delante)
        codo = palma.translation + (codo - palma.translation).normalized() * ANTE
        hom = codo + (hom - codo).normalized() * BRAZO
        brazo_a(m, lado, codo, palma.translation, Vector((k * 0.4, -1, 0.2)), Vector((-k * 0.5, -0.6, 0.6)), palma)
        manos[lado] = dedos, pulgar
    # Los ojos se abren para mirar la pantalla; el cambio dura dos o tres cuadros, como un parpadeo
    ojos = max(mira if s < PLAY + 6 or s > CIERRA else 0, r["ojos"], 1 - suave(f, AGARRE - 2, AGARRE + 4) if f < LLEGA else 0)
    corta = lambda v: suave(v, 0.38, 0.62)
    return tab, m, manos, corta(ojos), corta(r["boca"])


if __name__ == "__main__":
    tab = tableta()
    arma({"izq": SOSTIENE, "der": SOSTIENE}, piernas=False)
    estudio(2.16, 816, 704, (0.0, 0, 1.965), 3, 9)
    # La pantalla le echa su luz en el mentón y en el pecho: cambia con cada corto
    brillo = luz((0, -0.34, 1.82), (0, 0.4, 2.5), 0, "#ffffff", 1.0, 0.4)
    brillo.data.use_shadow = False
    cuerpo = bpy.data.collections.new("cuerpo")
    for h in huesos:
        if not h.startswith("mano"):
            for o in huesos[h].children:
                cuerpo.objects.link(o)
    brillo.light_linking.receiver_collection = cuerpo
    medias = json.load(open(os.path.join(AQUI, ".trabajo", "luz", "luz.json")))
    cara = [VISOR.node_tree.nodes[n].outputs[0] for n in ("gesto", "boca")]
    for f in range(TOTAL + 1):
        c = f + 1
        t, m, manos, *gestos = estado(f)
        aplica(m, c)
        q = t.to_quaternion()
        if tab.rotation_quaternion.dot(q) < 0:
            q.negate()
        tab.location, tab.rotation_quaternion = t.translation, q
        tab.keyframe_insert("location", frame=c)
        tab.keyframe_insert("rotation_quaternion", frame=c)
        for lado, s in (("izq", 1), ("der", -1)):
            posa([h for h in huesos["mano-" + lado].children], s, *manos[lado], cuadro=c)
        for salida, v in zip(cara, gestos):
            salida.default_value = v
            salida.keyframe_insert("default_value", frame=c)
        color = medias.get(f"{f:04d}", [0, 0, 0])
        tope = max(*color, 1e-3)
        brillo.data.energy = 150 * tope * suave(f, AGARRE, LLEGA)
        brillo.data.color = [x / tope for x in color]
        brillo.data.keyframe_insert("energy", frame=c)
        brillo.data.keyframe_insert("color", frame=c)
    sc.frame_start, sc.frame_end = 1, TOTAL
    sc.render.fps = GUION["fps"]
    # Desenfoque de cámara, para que los gestos rápidos se vean como en el cine
    sc.render.use_motion_blur, sc.render.motion_blur_shutter = True, 0.4
    if not solo:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, ".trabajo", "anuncio.blend"), compress=True)
    os.makedirs(os.path.join(AQUI, ".trabajo", "anuncio"), exist_ok=True)
    for f in solo or range(TOTAL):
        # Lo que ya está no se repite: si se corta, sigue donde quedó
        if solo or not os.path.exists(os.path.join(AQUI, ".trabajo", "anuncio", f"{f:04d}.npy")):
            sc.frame_set(f + 1)
            guarda(f"anuncio/{f:04d}")
