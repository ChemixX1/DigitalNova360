"""
Arma el anuncio con los cuadros de .trabajo/pila y el sonido de .trabajo/anuncio.wav:
public/anuncio.webm (AV1), public/anuncio.mp4 (H.264, para los que no leen AV1),
sus versiones chicas para el celular y public/anuncio.mp3, que solo se baja al activar el sonido.

  blender -b --factory-startup -P scripts/escenas/video.py
"""
import json
import os
import sys

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
PILA, PUBLICO = os.path.join(AQUI, ".trabajo", "pila"), os.path.join(AQUI, "..", "..", "public")
GUION = json.load(open(os.path.join(AQUI, "guion.json"), encoding="utf8"))
pedidos = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def adelanta(ruta):
    """Pasa el índice del MP4 al principio, así empieza a verse sin haber bajado entero."""
    datos, cajas, i = open(ruta, "rb").read(), {}, 0
    while i < len(datos):
        largo = int.from_bytes(datos[i : i + 4], "big")
        cajas[datos[i + 4 : i + 8]] = datos[i : i + largo]
        i += largo
    indice, k = bytearray(cajas.pop(b"moov")), 0
    # Todo lo que sigue se corre lo que mide el índice, y sus direcciones también
    while (k := indice.find(b"stco", k) + 4) > 3:
        cuantas = int.from_bytes(indice[k + 4 : k + 8], "big")
        for j in range(k + 8, k + 8 + 4 * cuantas, 4):
            indice[j : j + 4] = (int.from_bytes(indice[j : j + 4], "big") + len(indice)).to_bytes(4, "big")
    with open(ruta, "wb") as f:
        f.write(cajas.pop(b"ftyp") + indice + b"".join(cajas.values()))


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
nombres = sorted(n for n in os.listdir(PILA) if n.endswith(".png"))
ed = sc.sequence_editor_create()
tiras = ed.strips
tira = tiras.new_image("cuadros", os.path.join(PILA, nombres[0]), 1, 1)
for n in nombres[1:]:
    tira.elements.append(n)
tira.frame_final_duration = len(nombres)
im = bpy.data.images.load(os.path.join(PILA, nombres[0]))
ancho, alto = im.size
sc.frame_start, sc.frame_end = 1, len(nombres)
r = sc.render
r.fps = GUION["fps"]
# Los cuadros ya vienen revelados: sin otra curva encima
sc.display_settings.display_device = "sRGB"
sc.view_settings.view_transform = "Standard"
r.image_settings.media_type = "VIDEO"
r.image_settings.file_format = "FFMPEG"
r.image_settings.color_mode = "RGB"
f = r.ffmpeg
f.audio_codec = "NONE"
f.gopsize = GUION["fps"] * 2
f.ffmpeg_preset = "BEST"

SALIDAS = {
    "anuncio.webm": ("WEBM", "AV1", 1.0, 36),
    "anuncio.mp4": ("MPEG4", "H264", 1.0, 26),
    "anuncio-chico.webm": ("WEBM", "AV1", 2 / 3, 38),
    "anuncio-chico.mp4": ("MPEG4", "H264", 2 / 3, 27),
}
for nombre, (caja, codec, talla, calidad) in SALIDAS.items():
    if pedidos and nombre not in pedidos:
        continue
    f.format, f.codec = caja, codec
    f.constant_rate_factor = "CUSTOM"
    f.custom_constant_rate_factor = calidad
    # Cada mitad con medidas pares, que es lo que aceptan los dos formatos
    r.resolution_x, r.resolution_y = round(ancho * talla / 4) * 4, round(alto * talla / 4) * 4
    r.resolution_percentage = 100
    tira.transform.scale_x = r.resolution_x / ancho
    tira.transform.scale_y = r.resolution_y / alto
    tira.transform.filter = "BOX" if talla < 1 else "NEAREST"
    r.use_file_extension = False
    r.filepath = os.path.join(PUBLICO, nombre)
    bpy.ops.render.render(animation=True)
    if codec == "H264":
        adelanta(r.filepath)
    print("VIDEO", nombre, r.resolution_x, "x", r.resolution_y, os.path.getsize(r.filepath) // 1024, "KB")

onda = os.path.join(AQUI, ".trabajo", "anuncio.wav")
if os.path.exists(onda) and (not pedidos or "anuncio.mp3" in pedidos):
    for t in list(tiras):
        tiras.remove(t)
    s = tiras.new_sound("sonido", onda, 1, 1)
    sc.frame_end = int(s.frame_final_end) - 1
    ruta = os.path.join(PUBLICO, "anuncio.mp3")
    bpy.ops.sound.mixdown(filepath=ruta, check_existing=False, relative_path=False, container="MP3", codec="MP3", bitrate=128)
    print("SONIDO", os.path.getsize(ruta) // 1024, "KB")
