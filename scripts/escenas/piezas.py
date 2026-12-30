"""Objetos de las escenas, hechos con código. X derecha, Y hacia el fondo, Z arriba."""
import bpy, bmesh, math, random, os
from math import sin, cos, pi, radians
from mathutils import Vector, Matrix, Euler

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".trabajo")


# ---------------------------------------------------------------- materiales
def lineal(hexa):
    c = [int(hexa[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def mat(nombre, color="#888888", rug=0.5, metal=0.0, capa=0.0, relieve=0.0, escala=20.0,
        sss=0.0, felpa=0.0, emite=0.0, imagen=None, varia=0.0, tipo="ruido", alfa=False):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    b = next(x for x in n if x.type == "BSDF_PRINCIPLED")
    rgb = lineal(color)
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rug
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = capa
    b.inputs["Coat Roughness"].default_value = 0.18
    b.inputs["Sheen Weight"].default_value = felpa
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.9, 0.6, 0.3)
        b.inputs["Subsurface Scale"].default_value = 0.06
    fuente = None
    if imagen:
        t = n.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(TEX, imagen + ".png"), check_existing=True)
        t.extension = "EXTEND"
        fuente = t.outputs["Color"]
        l.new(fuente, b.inputs["Base Color"])
        if alfa:
            l.new(t.outputs["Alpha"], b.inputs["Alpha"])
    if relieve or varia:
        c = n.new("ShaderNodeTexCoord")
        if tipo == "cuero":
            r = n.new("ShaderNodeTexVoronoi")
            r.inputs["Scale"].default_value = escala
            salida = r.outputs["Distance"]
        else:
            r = n.new("ShaderNodeTexNoise")
            r.inputs["Scale"].default_value = escala
            r.inputs["Detail"].default_value = 6
            salida = r.outputs["Fac"]
        l.new(c.outputs["Object"], r.inputs["Vector"])
        if relieve:
            bu = n.new("ShaderNodeBump")
            bu.inputs["Strength"].default_value = relieve
            bu.inputs["Distance"].default_value = 0.02
            l.new(salida, bu.inputs["Height"])
            l.new(bu.outputs["Normal"], b.inputs["Normal"])
        if varia:
            r2 = n.new("ShaderNodeTexNoise")
            r2.inputs["Scale"].default_value = escala * 0.12
            r2.inputs["Detail"].default_value = 5
            l.new(c.outputs["Object"], r2.inputs["Vector"])
            mix = n.new("ShaderNodeMixRGB")
            mix.blend_type = "MULTIPLY"
            mix.inputs[0].default_value = varia
            mix.inputs[1].default_value = (*rgb, 1)
            if fuente:
                l.new(fuente, mix.inputs[1])
            ramp = n.new("ShaderNodeValToRGB")
            ramp.color_ramp.elements[0].position = 0.35
            ramp.color_ramp.elements[1].position = 0.65
            l.new(r2.outputs["Fac"], ramp.inputs[0])
            l.new(ramp.outputs[0], mix.inputs[2])
            l.new(mix.outputs[0], b.inputs["Base Color"])
    if emite and imagen:
        b.inputs["Specular IOR Level"].default_value = 0.08
    if emite:
        b.inputs["Emission Strength"].default_value = emite
        if fuente:
            l.new(fuente, b.inputs["Emission Color"])
        else:
            b.inputs["Emission Color"].default_value = (*rgb, 1)
    return m


def cristal():
    """Vidrio de objetivo: oscuro al centro, con el tornasol del tratado hacia el borde."""
    m = mat("cristal", "#03060c", 0.03, 0, 1.0)
    nt = m.node_tree
    b = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")
    c = nt.nodes.new("ShaderNodeTexCoord")
    s = nt.nodes.new("ShaderNodeSeparateXYZ")
    v = nt.nodes.new("ShaderNodeVectorMath")
    v.operation = "LENGTH"
    k = nt.nodes.new("ShaderNodeCombineXYZ")
    r = nt.nodes.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.0, (*lineal("#0b2c66"), 1)
    e[1].position, e[1].color = 1.0, (*lineal("#04121f"), 1)
    for pos, color in ((0.26, "#05112e"), (0.45, "#1c57ff"), (0.6, "#7a2bd6"), (0.74, "#0a1230"), (0.88, "#1fc7e8")):
        x = e.new(pos)
        x.color = (*lineal(color), 1)
    l = nt.links
    l.new(c.outputs["Object"], s.inputs[0])
    l.new(s.outputs[0], k.inputs[0])
    l.new(s.outputs[1], k.inputs[1])
    l.new(k.outputs[0], v.inputs[0])
    d = nt.nodes.new("ShaderNodeMath")
    d.operation = "DIVIDE"
    d.inputs[1].default_value = 0.275
    l.new(v.outputs["Value"], d.inputs[0])
    l.new(d.outputs[0], r.inputs[0])
    l.new(r.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.42
    return m


# ---------------------------------------------------------------- mallas
def _obj(nombre, me, m):
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    if m:
        for x in m if isinstance(m, (list, tuple)) else [m]:
            me.materials.append(x)
    return o


def suave(o, grados=38, peso=True):
    me = o.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=radians(grados))
    if peso:
        o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    return o


def caja(dim, m, bisel=0.02, seg=4, infla=0.0, corte=0, nombre="caja"):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * dim[0], v.co.y * dim[1], v.co.z * dim[2]))
    if bisel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bisel, min(dim) * 0.495), segments=seg,
                        profile=0.5, affect="EDGES")
    if infla:
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > max(dim) * 0.25],
                                  cuts=corte or 9, use_grid_fill=True)
        bm.normal_update()
        h = [d / 2 for d in dim]
        for v in bm.verts:
            x, y, z = (abs(v.co[i]) / h[i] for i in range(3))
            k = (1 - min(1, x) ** 2.4) * (1 - min(1, z) ** 2.4) if dim[1] == min(dim) else (
                (1 - min(1, x) ** 2.4) * (1 - min(1, y) ** 2.4) if dim[2] == min(dim) else
                (1 - min(1, y) ** 2.4) * (1 - min(1, z) ** 2.4))
            v.co += v.normal * infla * k
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    bm.free()
    o = _obj(nombre, me, m)
    return suave(o, 60 if infla else 38, not infla)


def torno(perfil, m, seg=72, franjas=0, dientes=None, nombre="torno", angulo=38):
    """Gira un perfil [(radio, altura)…]. `franjas` alterna dos materiales, `dientes` estría un tramo."""
    vs, fs, mi = [], [], []
    k = len(perfil)
    for i in range(seg):
        a = 2 * pi * i / seg
        for j, (r, z) in enumerate(perfil):
            if dientes and dientes[0] <= j <= dientes[1] and i % 2:
                r *= dientes[2]
            vs.append((max(r, 1e-5) * cos(a), max(r, 1e-5) * sin(a), z))
    for i in range(seg):
        n = (i + 1) % seg
        for j in range(k - 1):
            fs.append((i * k + j, n * k + j, n * k + j + 1, i * k + j + 1))
            mi.append(int(i * franjas / seg) % 2 if franjas else 0)
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    me.update()
    o = _obj(nombre, me, m)
    if franjas:
        me.polygons.foreach_set("material_index", mi)
    return suave(o, angulo, False)


def contorno(lazos, grosor, m, bisel=0.0, nombre="contorno"):
    """Placa con agujeros: el primer lazo es el borde. Queda en el plano XZ mirando a −Y."""
    cu = bpy.data.curves.new(nombre, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = max(grosor / 2 - bisel, 0.0001)
    cu.bevel_depth = bisel
    cu.bevel_resolution = 3
    for lazo in lazos:
        s = cu.splines.new("POLY")
        s.points.add(len(lazo) - 1)
        for p, (x, y) in zip(s.points, lazo):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    o = bpy.data.objects.new(nombre, cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    o.rotation_euler = (pi / 2, 0, 0)
    return o


def circulo(r, cx=0, cy=0, n=64):
    return [(cx + r * cos(2 * pi * i / n), cy + r * sin(2 * pi * i / n)) for i in range(n)]


def redondeado(w, h, r, n=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                       (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = radians(a0 + 90 * i / n)
            pts.append((cx + r * cos(a), cy + r * sin(a)))
    return pts


def lamina(pts, w, h, m, nombre="lamina", y=0.0):
    """Cara plana con imagen, mirando a −Y."""
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([(x, y, z) for x, z in pts], [], [list(range(len(pts)))])
    uv = me.uv_layers.new()
    for lo in me.loops:
        x, _, z = me.vertices[lo.vertex_index].co
        uv.data[lo.index].uv = (x / w + 0.5, z / h + 0.5)
    me.update()
    if me.polygons[0].normal.y > 0:
        me.flip_normals()
    return _obj(nombre, me, m)


def superficie(f, nu, nv, m, nombre="superficie", grosor=0.0):
    """Hoja doblada: f(u, v) da el punto, con la imagen puesta a lo largo."""
    vs = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    fs = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i)
          for j in range(nv) for i in range(nu)]
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    uv = me.uv_layers.new()
    for lo in me.loops:
        i, j = lo.vertex_index % (nu + 1), lo.vertex_index // (nu + 1)
        uv.data[lo.index].uv = (i / nu, j / nv)
    me.update()
    o = _obj(nombre, me, m)
    me.shade_smooth()
    if grosor:
        s = o.modifiers.new("g", "SOLIDIFY")
        s.thickness = grosor
        s.offset = 0
    return o


def tubo(puntos, r, m, nombre="tubo", cerrado=False, achata=None):
    cu = bpy.data.curves.new(nombre, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 5
    cu.use_fill_caps = True
    s = cu.splines.new("NURBS")
    s.points.add(len(puntos) - 1)
    for p, q in zip(s.points, puntos):
        p.co = (*q, 1)
    s.use_endpoint_u = True
    s.order_u = 4
    s.use_cyclic_u = cerrado
    s.resolution_u = 12
    o = bpy.data.objects.new(nombre, cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    return o


def grupo(objs, lugar=(0, 0, 0), giro=(0, 0, 0), escala=1.0, nombre="grupo"):
    e = bpy.data.objects.new(nombre, None)
    bpy.context.scene.collection.objects.link(e)
    for o in objs:
        o.parent = e
    e.location = lugar
    e.rotation_euler = Euler([radians(g) for g in giro], "XYZ")
    e.scale = (escala,) * 3
    return e


def en(o, lugar=(0, 0, 0), giro=None, escala=None):
    o.location = lugar
    if giro:
        o.rotation_euler = Euler([radians(g) for g in giro], "XYZ")
    if escala:
        o.scale = escala if isinstance(escala, tuple) else (escala,) * 3
    return o


# ---------------------------------------------------------------- plataformas
def televisor():
    negro = mat("tv", "#0c0d10", 0.32, 0.4, 0.3)
    metal = mat("tv-pie", "#9a9da4", 0.28, 1)
    w, h = 2.16, 1.25
    cuerpo = contorno([redondeado(w, h, 0.03)], 0.05, negro, 0.012)
    fondo = en(caja((1.5, 0.1, 0.7), negro, 0.04), (0, 0.06, -0.12))
    pantalla = lamina(redondeado(w - 0.05, h - 0.05, 0.02), w - 0.05, h - 0.05,
                      mat("tv-ui", imagen="tv", rug=0.12, emite=1.15), y=-0.0265)
    pies = []
    for s in (-1, 1):
        for y in (-1, 1):
            pies.append(tubo([(s * 0.74, 0, -h / 2 + 0.01), (s * 0.77, y * 0.09, -h / 2 - 0.05),
                              (s * 0.80, y * 0.2, -h / 2 - 0.11)], 0.013, metal))
    return [cuerpo, fondo, pantalla, *pies]


def palomita(semilla, m):
    r = random.Random(semilla)
    bolas = [(Vector((0, 0, 0)), 0.52)]
    for _ in range(r.randint(5, 7)):
        d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
        bolas.append((d * r.uniform(0.36, 0.52), r.uniform(0.34, 0.5)))
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    for v in bm.verts:
        d = v.co.normalized()
        t = 0.0
        for c, rr in bolas:
            k = d.dot(c) ** 2 - c.length_squared + rr * rr
            if k > 0:
                t = max(t, d.dot(c) + math.sqrt(k))
        v.co = d * t
    for _ in range(2):
        bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    me = bpy.data.meshes.new("palomita")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    me.shade_smooth()
    return me


def palomitas(volando=16):
    rojo = mat("carton-rojo", "#c8101f", 0.42, 0, 0.15)
    blanco = mat("carton-blanco", "#f3ede2", 0.5, 0, 0.1)
    maiz = mat("maiz", "#fff0c4", 0.62, sss=0.35, varia=0.28, escala=30)
    alto, r0, r1 = 0.78, 0.235, 0.345
    vaso = torno([(0, 0), (r0, 0), (r0 + (r1 - r0) * 0.5, alto * 0.5), (r1, alto), (r1 + 0.012, alto + 0.006),
                  (r1 + 0.008, alto - 0.02), (r1 - 0.014, alto - 0.03), (r0 - 0.01, 0.03)],
                 [rojo, blanco], 96, franjas=16)
    formas = [palomita(i, maiz) for i in range(6)]
    r = random.Random(4)
    o = [vaso]

    def suelta(p, s):
        x = bpy.data.objects.new("maiz", r.choice(formas))
        bpy.context.scene.collection.objects.link(x)
        x.location = p
        x.rotation_euler = [r.uniform(0, 6.28) for _ in range(3)]
        x.scale = (s,) * 3
        o.append(x)

    for _ in range(120):
        a, q = r.uniform(0, 2 * pi), math.sqrt(r.random()) * (r1 - 0.035)
        suelta((q * cos(a), q * sin(a), alto + 0.15 * (1 - (q / r1) ** 2) + r.uniform(-0.05, 0.03)), r.uniform(0.062, 0.082))
    for i in range(volando):
        t = (i + 1) / volando
        a, q = r.uniform(0, 2 * pi), r.uniform(0.02, 0.2 + 0.16 * t)
        suelta((q * cos(a) + 0.1 * t, q * sin(a), alto + 0.2 + t * 0.78 + r.uniform(-0.05, 0.05)), r.uniform(0.055, 0.08))
    return o


def control():
    negro = mat("control", "#121317", 0.38, 0, 0.25)
    gris = mat("botones", "#5b5f69", 0.5)
    rojo = mat("encendido", "#ff2233", 0.4, emite=1.4)
    o = [caja((0.2, 0.055, 0.78), negro, 0.024, 5)]

    def boton(x, z, r, m, alto=0.012):
        o.append(en(torno([(0, alto), (r * 0.82, alto), (r, alto * 0.5), (r, 0)], m, 32), (x, -0.027, z), (90, 0, 0)))

    boton(-0.05, 0.33, 0.021, rojo)
    boton(0.05, 0.33, 0.021, gris)
    o.append(en(torno([(0.036, 0), (0.036, 0.012), (0.062, 0.012), (0.066, 0.006), (0.066, 0)], gris, 48), (0, -0.027, 0.2), (90, 0, 0)))
    boton(0, 0.2, 0.027, gris)
    for i, z in enumerate((0.08, 0.02, -0.04, -0.10)):
        for x in (-0.055, 0, 0.055):
            boton(x, z, 0.018, gris)
    return o


# ---------------------------------------------------------------- cursos
def birrete():
    tela = mat("tela", "#111319", 0.78, felpa=0.12, relieve=0.1, escala=240)
    oro = mat("oro", "#e09a1c", 0.34, 0.55, 0.2)
    o = [en(caja((1.52, 1.52, 0.05), tela, 0.012, 3), (0, 0, 0.36), (0, 0, 45)),
         torno([(0.5, 0.34), (0.555, 0.0), (0.56, -0.04), (0.535, -0.045), (0.48, 0.32)], tela, 96),
         torno([(0.562, 0.005), (0.567, -0.035)], oro, 96),
         en(torno([(0, 0), (0.05, 0), (0.05, 0.012), (0.03, 0.03), (0, 0.034)], oro, 32), (0, 0, 0.385))]
    borde = Vector((0.8, -0.27, 0.385))
    o.append(tubo([(0, 0, 0.405), (0.3, -0.1, 0.4), (0.62, -0.21, 0.394), tuple(borde),
                   (0.88, -0.3, 0.33), (0.9, -0.32, 0.2), (0.93, -0.33, 0.1)], 0.011, oro))
    n = Vector((0.93, -0.33, 0.08))
    o.append(en(torno([(0, 0.05), (0.03, 0.035), (0.036, 0), (0.03, -0.035), (0.036, -0.05), (0.03, -0.06), (0, -0.06)], oro, 24), tuple(n)))
    r = random.Random(2)
    for _ in range(70):
        a, q = r.uniform(0, 2 * pi), math.sqrt(r.random())
        x, y = cos(a) * q, sin(a) * q
        o.append(tubo([(n.x + x * 0.024, n.y + y * 0.024, n.z - 0.05), (n.x + x * 0.05 + 0.02, n.y + y * 0.05, n.z - 0.17),
                       (n.x + x * 0.075 + 0.07, n.y + y * 0.07, n.z - 0.33 + r.uniform(-0.02, 0.02))], 0.0055, oro))
    return o


def libro(img, color, titulo, grueso=0.17, tinta="#e9c46a"):
    tapa = mat("libro" + img, color, 0.48, 0, 0.12, 0.1, 190)
    cara = mat("libro-cara" + img, imagen=img, rug=0.48, capa=0.12)
    papel = mat("hojas" + img, "#e9e0cc", 0.85)
    W, H = 0.72, 1.0
    o = [en(caja((W, 0.022, H), tapa, 0.007, 2), (0, -grueso / 2, 0)),
         en(caja((W, 0.022, H), tapa, 0.007, 2), (0, grueso / 2, 0)),
         en(caja((0.026, grueso + 0.022, H), tapa, 0.012, 4), (-W / 2 + 0.008, 0, 0)),
         lamina(redondeado(W - 0.02, H - 0.02, 0.006), W - 0.02, H - 0.02, cara, y=-grueso / 2 - 0.0125)]
    oro = mat("lomo" + img, tinta, 0.35, 0.3)
    for z, alto, ancho in ((0.4, 0.012, 0.8), (0.37, 0.006, 0.8), (-0.4, 0.012, 0.8), (-0.37, 0.006, 0.8)):
        o.append(en(caja((0.002, (grueso + 0.02) * ancho, alto), oro, 0), (-W / 2 - 0.0055, 0, z)))
    cu = bpy.data.curves.new("titulo", "FONT")
    cu.body, cu.size, cu.extrude, cu.space_character = titulo, grueso * 0.82, 0.0012, 1.08
    cu.font = bpy.data.fonts.load("C:/Windows/Fonts/georgiab.ttf", check_existing=True)
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    t = bpy.data.objects.new("titulo", cu)
    bpy.context.scene.collection.objects.link(t)
    cu.materials.append(oro)
    # Corre a lo largo del lomo y se lee con el libro echado
    t.matrix_basis = Matrix.Translation((-W / 2 - 0.0062, 0, 0)) @ Matrix(((0, 0, -1), (0, -1, 0), (-1, 0, 0))).to_4x4()
    o.append(t)
    for i in range(9):
        y = -grueso / 2 + 0.018 + i * (grueso - 0.036) / 8
        o.append(en(caja((W - 0.05, (grueso - 0.036) / 9 * 0.86, H - 0.05 - 0.004 * (i % 3)), papel, 0), (-0.004 - 0.002 * (i % 2), y, 0)))
    return o


def lapiz():
    amarillo = mat("lapiz", "#e8a10c", 0.32, 0, 0.5)
    madera = mat("madera", "#d9a86c", 0.7)
    mina = mat("mina", "#1b1c20", 0.35)
    metal = mat("casquillo", "#c9ccd2", 0.25, 1)
    goma = mat("goma", "#d8576a", 0.8)
    return [torno([(0, 0), (0.042, 0), (0.042, 0.78), (0, 0.78)], amarillo, 6, angulo=20),
            torno([(0.0405, 0), (0.013, -0.13)], madera, 36), torno([(0.0135, -0.129), (0.0015, -0.18)], mina, 24),
            torno([(0.043, 0.78), (0.045, 0.79), (0.043, 0.8), (0.045, 0.82), (0.043, 0.84), (0.045, 0.86), (0.043, 0.87)], metal, 36),
            torno([(0.041, 0.86), (0.041, 0.94), (0.03, 0.965), (0, 0.968)], goma, 36)]


# ---------------------------------------------------------------- herramientas
def camara(acento):
    cuero = mat("cam-cuero", "#101114", 0.55, 0, 0.1, 0.5, 60, tipo="cuero")
    metal = mat("cam-metal", "#4a4e57", 0.36, 0.9, relieve=0.03, escala=300)
    negro = mat("cam-negro", "#0d0e11", 0.34, 0.2, 0.3)
    plata = mat("cam-plata", "#c4c8cf", 0.22, 1)
    o = [caja((1.5, 0.46, 0.72), cuero, 0.06, 5),
         en(caja((1.52, 0.48, 0.2), metal, 0.055, 5), (0, 0, 0.41)),
         en(caja((1.52, 0.48, 0.07), metal, 0.025, 4), (0, 0, -0.37)),
         en(caja((0.3, 0.34, 0.8), cuero, 0.13, 7), (-0.6, -0.22, 0))]
    prisma = contorno([[(-0.34, 0), (0.34, 0), (0.22, 0.25), (0.15, 0.28), (-0.15, 0.28), (-0.22, 0.25)]], 0.46, metal, 0.02)
    o.append(en(prisma, (0, -0.01, 0.46)))
    o.append(en(caja((0.2, 0.2, 0.03), negro, 0.006, 2), (0, 0.02, 0.755)))
    for x, r, h in ((0.44, 0.1, 0.1), (0.63, 0.075, 0.075)):
        o.append(en(torno([(0, h), (r * 0.9, h), (r, h - 0.012), (r, 0.01), (r * 0.94, 0)], metal, 72, dientes=(2, 3, 0.95)), (x, 0, 0.505)))
        o.append(en(torno([(0, 0.004), (r * 0.7, 0.004), (r * 0.7, 0)], negro, 40), (x, 0, 0.505 + h)))
    o.append(en(torno([(0, 0.05), (0.05, 0.05), (0.062, 0.035), (0.062, 0)], plata, 40), (-0.6, -0.16, 0.505)))
    texto = bpy.data.curves.new("nova", "FONT")
    texto.body = "NOVA"
    texto.font = bpy.data.fonts.load("C:/Windows/Fonts/ariblk.ttf", check_existing=True)
    texto.size, texto.extrude, texto.align_x = 0.1, 0.004, "CENTER"
    t = bpy.data.objects.new("nova", texto)
    bpy.context.scene.collection.objects.link(t)
    texto.materials.append(mat("letras", "#f4f5f7", 0.4, emite=0.5))
    o.append(en(t, (0, -0.245, 0.55), (90, 0, 0)))
    # El objetivo mira a −Y
    lente = [torno([(0.44, 0), (0.44, 0.05), (0.41, 0.06)], plata, 96),
             torno([(0.40, 0.05), (0.40, 0.17), (0.39, 0.18)], negro, 96),
             torno([(0.39, 0.175), (0.415, 0.185), (0.415, 0.34), (0.39, 0.35)], negro, 120, dientes=(1, 2, 0.965)),
             torno([(0.392, 0.35), (0.398, 0.355), (0.398, 0.372), (0.392, 0.377)], mat("aro", acento, 0.3, 0.3, emite=0.9), 96),
             torno([(0.385, 0.375), (0.385, 0.44), (0.405, 0.45), (0.405, 0.58), (0.385, 0.59)], negro, 120, dientes=(2, 3, 0.97)),
             torno([(0.385, 0.585), (0.39, 0.66), (0.375, 0.675), (0.345, 0.668), (0.31, 0.6), (0.27, 0.575)], negro, 96),
             torno([(0.275, 0.572), (0.24, 0.592), (0.2, 0.608), (0.15, 0.622), (0.1, 0.632), (0.05, 0.638), (0, 0.64)], cristal(), 96)]
    o.append(grupo(lente, (0, -0.21, -0.03), (90, 0, 0)))
    return o


def telefono():
    marco = mat("marco", "#8b8f98", 0.26, 1)
    vidrio = mat("vidrio", "#060709", 0.08, 0, 0.6)
    w, h = 0.78, 1.6
    return [contorno([redondeado(w, h, 0.11)], 0.085, marco, 0.018),
            lamina(redondeado(w - 0.02, h - 0.02, 0.1), w, h, vidrio, y=-0.0435),
            lamina(redondeado(w - 0.055, h - 0.055, 0.085), w - 0.055, h - 0.055, mat("app", imagen="movil", rug=0.1, emite=1.0), y=-0.0445),
            en(lamina(redondeado(0.2, 0.052, 0.026), 0.2, 0.052, vidrio, y=-0.0455), (0, 0, h / 2 - 0.075)),
            en(caja((0.014, 0.05, 0.16), marco, 0.005, 2), (w / 2 + 0.004, 0, 0.28))]


def muestras():
    colores = ["#ff2f55", "#ff6a1a", "#ffb800", "#19b46a", "#00a9c7", "#1f5bff", "#7a3df0"]
    blanco = mat("carta", "#f4f3ef", 0.5, 0, 0.15)
    raya = mat("carta-raya", "#8d8f95", 0.6)
    o = []
    for i, c in enumerate(colores):
        carta = [contorno([redondeado(0.34, 0.96, 0.03)], 0.012, blanco, 0.002),
                 lamina(redondeado(0.34, 0.96, 0.03), 1, 1, blanco, y=-0.0062),
                 en(lamina(redondeado(0.335, 0.7, 0.025), 1, 1, mat("tinta%d" % i, c, 0.38, 0, 0.3), y=-0.0068), (0, 0, 0.127)),
                 en(lamina(redondeado(0.2, 0.024, 0.004), 1, 1, raya, y=-0.0068), (-0.04, 0, -0.29)),
                 en(lamina(redondeado(0.13, 0.02, 0.004), 1, 1, raya, y=-0.0068), (-0.075, 0, -0.335))]
        for x in carta:
            x.location.z += 0.42
        o.append(grupo(carta, (0, -0.016 * i, 0), (0, -48 + 16 * i, 0)))
    o.append(en(torno([(0, 0.07), (0.028, 0.07), (0.034, 0.06), (0.034, -0.07), (0, -0.07)], mat("remache", "#d7d9dd", 0.25, 1), 32), (0, -0.05, 0), (90, 0, 0)))
    return o


# ---------------------------------------------------------------- recursos
def caja_abierta(luz):
    carton = mat("carton", "#a9794a", 0.82, relieve=0.1, escala=55, varia=0.22)
    lado = mat("carton-n", imagen="lado", rug=0.82, relieve=0.1, escala=55, emite=0.3)
    cinta = mat("cinta", "#d8c39a", 0.25, 0, 0.5)
    W, D, H, g = 1.3, 1.05, 0.92, 0.024
    o = [en(caja((W, D, g), carton, 0.004, 1), (0, 0, -H / 2)),
         en(caja((g, D, H), carton, 0.004, 1), (-W / 2, 0, 0)), en(caja((g, D, H), carton, 0.004, 1), (W / 2, 0, 0)),
         en(caja((W, g, H), carton, 0.004, 1), (0, D / 2, 0)), en(caja((W, g, H), carton, 0.004, 1), (0, -D / 2, 0)),
         lamina([(-W / 2 + 0.004, -H / 2 + 0.004), (W / 2 - 0.004, -H / 2 + 0.004), (W / 2 - 0.004, H / 2 - 0.004), (-W / 2 + 0.004, H / 2 - 0.004)],
                W, H, lado, y=-D / 2 - g / 2 - 0.0008),
         en(caja((0.16, 0.004, 0.17), cinta, 0), (0, -D / 2 - g / 2 - 0.002, H / 2 - 0.085)),
         en(caja((W - 0.06, D - 0.06, 0.01), mat("foco", luz, emite=14), 0), (0, 0, -H / 2 + 0.3))]
    for ancho, largo, lugar, eje, ang, z in ((W, 0.46, (0, -D / 2, H / 2), "X", 106, 0), (W, 0.46, (0, D / 2, H / 2), "X", -28, 0),
                                             (D, 0.42, (-W / 2, 0, H / 2), "Y", -62, 90), (D, 0.42, (W / 2, 0, H / 2), "Y", 48, 90)):
        x = caja((ancho, g * 0.8, largo), carton, 0.004, 1)
        x.location = (0, 0, largo / 2)
        a = grupo([x], lugar)
        a.rotation_euler = (Matrix.Rotation(radians(ang), 4, eje) @ Matrix.Rotation(radians(z), 4, "Z")).to_euler()
        o.append(a)
    return o


def claqueta():
    negro = mat("pizarra-n", "#14161b", 0.45, 0, 0.2)
    metal = mat("bisagra", "#c4c8cf", 0.28, 1)
    W, H = 1.3, 0.86
    cara = lamina(redondeado(W - 0.02, H - 0.02, 0.01), W, H, mat("pizarra", imagen="pizarra", rug=0.42, capa=0.15), y=-0.0265)
    raya = mat("barra", imagen="barra", rug=0.42, capa=0.2)
    def barra():
        return [caja((W + 0.02, 0.06, 0.145), negro, 0.008, 2),
                lamina(redondeado(W + 0.004, 0.13, 0.006), W + 0.02, 0.145, raya, y=-0.0308)]
    abajo = grupo(barra(), (0, 0, H / 2 + 0.075))
    arriba = barra()
    for x in arriba:
        x.location.x += W / 2
        x.location.z += 0.0725
    arriba = grupo(arriba, (-W / 2, 0, H / 2 + 0.15), (0, -20, 0))
    tornillo = [en(torno([(0, 0.02), (0.02, 0.018), (0.026, 0.008), (0.026, 0)], metal, 28), (-W / 2 + x, -0.03, H / 2 + z), (90, 0, 0))
                for x, z in ((0.05, 0.045), (0.05, 0.11), (0.115, 0.075))]
    return [caja((W, 0.05, H), negro, 0.01, 2), cara, abajo, arriba, *tornillo]


def rollo():
    metal = mat("rollo", "#c9cdd5", 0.34, 0.72, relieve=0.03, escala=120)
    peli = mat("pelicula", "#1c1410", 0.22, 0, 0.6)
    R = 0.5
    lazos = [circulo(R, n=128)] + [circulo(0.135, 0.29 * cos(a), 0.29 * sin(a), 48) for a in [pi / 2 + 2 * pi * i / 5 for i in range(5)]] + [circulo(0.045)]
    o = [en(contorno(lazos, 0.022, metal, 0.005), (0, -0.075, 0)), en(contorno(lazos, 0.022, metal, 0.005), (0, 0.075, 0)),
         en(torno([(0.1, -0.062), (0.4, -0.062), (0.405, 0), (0.4, 0.062), (0.1, 0.062)], peli, 96), (0, 0, 0), (90, 0, 0)),
         en(torno([(0.045, -0.1), (0.085, -0.1), (0.085, 0.1), (0.045, 0.1)], metal, 48), (0, 0, 0), (90, 0, 0))]
    cinta = mat("cinta-peli", imagen="tira", rug=0.25, capa=0.5, alfa=True)
    # Sale tangente al rollo y se tuerce para mostrar los cuadros
    def f(u, v):
        t = min(1, u / 0.42)
        k = radians(82) * (3 * t * t - 2 * t**3)
        x = -0.12 - 1.35 * u
        z = -0.385 - 0.13 * sin(u * 5.2) + 0.12 * u
        w = (v - 0.5) * 0.19
        return (x + w * 0.2 * sin(k), w * cos(k) + 0.12 * sin(u * 6), z + w * sin(k))
    o.append(superficie(f, 60, 2, cinta))
    return o


def foto(img):
    m = mat("f" + img, imagen=img, rug=0.32, capa=0.35)
    w, h = 0.66, 0.56
    f = lambda u, v: ((u - 0.5) * w, -0.09 * (1 - (2 * u - 1) ** 2) - 0.03 * v, (v - 0.5) * h)
    return [superficie(f, 20, 6, m, grosor=0.006)]


def letra(texto, color, talla=0.78):
    cu = bpy.data.curves.new("letra", "FONT")
    cu.body = texto
    cu.font = bpy.data.fonts.load("C:/Windows/Fonts/ariblk.ttf", check_existing=True)
    cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution = talla, 0.075, 0.012, 3
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    o = bpy.data.objects.new("letra", cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(mat("letra", color, 0.3, 0, 0.4))
    o.rotation_euler = (pi / 2, 0, 0)
    return [o]
