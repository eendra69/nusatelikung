"""Builds the six board pieces that are not made elsewhere, in the manner of RanpuR: Cincin Api 2112:
bevelled hard-surface shapes plus one grey sheet of crevice shade, worn edges and streaks that multiplies the paint.
Run:  npm run build:models [-- name ...]      (set BLENDER to another Blender 5 if needed)
Coordinates are the game's: X front, Y up, Z right. Sizes follow src/model-spec.ts."""
import bpy, bmesh, math, json, os, random, struct, sys, tempfile
import numpy as np
from mathutils import Vector, Matrix
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.path.join(ROOT, 'src', 'assets', 'models')
TMP = tempfile.mkdtemp(); R = random.Random(2030); TAU = 2*math.pi
B = lambda p: Vector((p[0], -p[2], p[1]))
PAINT = {  # colour, roughness, metal, glow
    'faction': ((1,1,1),.45,0,0), 'light': ((.90,.84,.69),.55,0,0), 'dark': ((.031,.058,.072),.5,0,0), 'brass': ((.62,.40,.12),.35,.3,0),
    'wood': ((.30,.145,.06),.8,0,0), 'plank': ((.42,.235,.11),.8,0,0), 'red': ((.56,.09,.045),.5,0,0), 'stone': ((.33,.31,.27),.9,0,0),
    'lamp': ((1,.72,.25),.3,0,1), 'leaf': ((.05,.17,.03),.85,0,0), 'leaf2': ((.10,.26,.045),.85,0,0), 'bark': ((.17,.10,.055),.95,0,0)}
cur, done = [], []

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); cur.clear(); done.clear()
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        sc.cycles.device = 'GPU'
    except Exception as e: print('CPU:', e)
def paint(name):
    m = bpy.data.materials.get(name)
    if not m:
        c,r,k,g = PAINT[name]; m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*c,1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = k
        if g: b.inputs['Emission Color'].default_value = (*c,1); b.inputs['Emission Strength'].default_value = g
    return m
def finish(bm, mat, bev=0, seg=1, normals=True):
    if normals: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); me.materials.append(paint(mat))
    if bev:
        d = o.modifiers.new('b','BEVEL'); d.width = bev; d.segments = seg; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(28); d.use_clamp_overlap = True
    cur.append(o); return o
def hull(pts, mat, bev=0, seg=1):
    bm = bmesh.new()
    for p in pts: bm.verts.new(B(p))
    r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[g for g in r['geom_interior'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(2), verts=bm.verts, edges=bm.edges); return finish(bm, mat, bev, seg)
def box(c, s, mat, bev=.004, ry=0, rz=0):
    M = Matrix.Rotation(ry,3,'Y') @ Matrix.Rotation(rz,3,'Z')
    return hull([tuple(Vector(c)+M@Vector((a*s[0]/2,b*s[1]/2,d*s[2]/2))) for a in(-1,1) for b in(-1,1) for d in(-1,1)], mat, bev)
def lathe(profile, mat, n=24, at=(0,0), turn=0):
    """Revolves (radius, height) points about Y. Radius 0 closes the shape; the underside may stay open."""
    bm = bmesh.new(); rows = []
    for r,y in profile:
        rows.append([bm.verts.new(B((at[0],y,at[1])))] if r == 0 else [bm.verts.new(B((at[0]+r*math.cos(turn+TAU*i/n),y,at[1]+r*math.sin(turn+TAU*i/n)))) for i in range(n)])
    for a,b in zip(rows,rows[1:]):
        for i in range(n):
            j = (i+1)%n; f = [a[0],b[i],b[j]] if len(a) == 1 else [a[i],b[0],a[j]] if len(b) == 1 else [a[i],b[i],b[j],a[j]]; bm.faces.new(f)
    o = finish(bm, mat, normals=False); c = sum((p.normal.dot(p.center-Vector((at[0],-at[1],p.center.z*.999))) for p in o.data.polygons))
    if c < 0: o.data.flip_normals()
    return o
def rod(a, b, r, mat, n=6):
    a,b = Vector(a),Vector(b); d = (b-a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
    return hull([tuple(p+(u*math.cos(TAU*i/n)+v*math.sin(TAU*i/n))*r) for p in (a,b) for i in range(n)], mat)
def part(name, size=512, uv='atlas', sharp=40, origin=(0,0,0), flat=False):
    """Joins everything built since the last call into one object with its own shading sheet."""
    dg = bpy.context.evaluated_depsgraph_get(); ms = []
    for o in cur: n = bpy.data.objects.new('p', bpy.data.meshes.new_from_object(o.evaluated_get(dg))); bpy.context.scene.collection.objects.link(n); ms.append(n)
    for o in cur: bpy.data.objects.remove(o)
    cur.clear(); bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = o.data.name = name
    if not flat:
        o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); o.data.set_sharp_from_angle(angle=math.radians(sharp)); w = o.modifiers.new('wn','WEIGHTED_NORMAL'); w.keep_sharp = True; bpy.ops.object.modifier_apply(modifier='wn')
    if uv == 'atlas':
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.006); bpy.ops.object.mode_set(mode='OBJECT')
    else:  # a flat picture square: u along X, v along the other long axis
        a = [v.co for v in o.data.vertices]; k = 1 if uv == 'top' else 2; lo = [min(v[i] for v in a) for i in (0,k)]; hi = [max(v[i] for v in a) for i in (0,k)]; L = o.data.uv_layers.new(name='UVMap')
        for l in o.data.loops: v = a[l.vertex_index]; L.data[l.index].uv = ((v[0]-lo[0])/(hi[0]-lo[0]), (v[k]-lo[1])/(hi[1]-lo[1]))
    o.data.transform(Matrix.Translation(-B(origin))); o.location = B(origin); done.append((o,size)); return o

def shade(o, size, path, colour, wear_amt=.30, grime=.20):
    """Crevice shade, worn edges and streaks in one image; `colour` bakes the paint in as well."""
    img = bpy.data.images.new('t',size,size); keep = [s.material for s in o.material_slots]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for s in o.material_slots:
        m = bpy.data.materials.new('bake'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N,L = nt.nodes.new,nt.links.new
        def mt(op,a,b=None):
            n = N('ShaderNodeMath'); n.operation = op
            for i,v in enumerate((a,b)):
                if v is None: continue
                if isinstance(v,(int,float)): n.inputs[i].default_value = v
                else: L(v,n.inputs[i])
            return n.outputs[0]
        ao = N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .07; ao.samples = 16; bv = N('ShaderNodeBevel'); bv.inputs['Radius'].default_value = .004; geo = N('ShaderNodeNewGeometry'); co = N('ShaderNodeTexCoord')
        dot = N('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L(bv.outputs[0],dot.inputs[0]); L(geo.outputs['True Normal'],dot.inputs[1])
        def noise(scale,det,vec=None): n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = det; L(vec or co.outputs['Object'],n.inputs['Vector']); return n.outputs[0]
        edge = mt('MINIMUM',mt('MULTIPLY',mt('SUBTRACT',1,dot.outputs['Value']),9),1); wear = mt('MULTIPLY',edge,mt('MINIMUM',mt('MULTIPLY',mt('MAXIMUM',mt('SUBTRACT',noise(55,5),.44),0),7),1))
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (22,22,1.8); L(co.outputs['Object'],mp.inputs['Vector'])
        base = mt('MULTIPLY',mt('ADD',.74-grime/2,mt('MULTIPLY',noise(20,6),grime)),mt('ADD',.74,mt('MULTIPLY',noise(1.6,5,mp.outputs[0]),.5)))
        val = mt('MULTIPLY',mt('ADD',base,mt('MULTIPLY',wear,wear_amt)),mt('ADD',.30,mt('MULTIPLY',mt('POWER',ao.outputs['AO'],1.4),.70)))
        em = N('ShaderNodeEmission'); cm = N('ShaderNodeVectorMath'); cm.operation = 'SCALE'; cm.inputs[0].default_value = PAINT[s.material.name][0] if colour else (1,1,1); L(mt('MULTIPLY',val,1.28),cm.inputs['Scale']); L(cm.outputs[0],em.inputs['Color'])
        out = N('ShaderNodeOutputMaterial'); L(em.outputs[0],out.inputs['Surface']); t = N('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; s.material = m
    bpy.ops.object.bake(type='EMIT',margin=6)
    for s,k in zip(o.material_slots,keep): s.material = k
    img.filepath_raw = path; img.file_format = 'JPEG'; bpy.context.scene.render.image_settings.quality = 88; img.save(); bpy.data.images.remove(img)

def export(name, colour):
    """Writes the GLB, then attaches each object's sheet so that it multiplies every paint on that object."""
    sheets = {}
    for o,size in done: p = os.path.join(TMP,f'{name}-{o.name}.jpg'); shade(o,size,p,colour); sheets[o.name] = open(p,'rb').read()
    if colour:
        for o,_ in done:
            m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1,1,1,1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9; o.data.materials.clear(); o.data.materials.append(m)
            o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
    raw = os.path.join(TMP,name+'.glb'); bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', export_yup=True, export_image_format='NONE', export_animations=False)
    d = open(raw,'rb').read(); n = struct.unpack_from('<I',d,12)[0]; g = json.loads(d[20:20+n]); blob = bytearray(d[28+n:]); g.update(images=[],textures=[],samplers=[{'magFilter':9729,'minFilter':9987}]); mats,g['materials'] = g['materials'],[]
    for node in g['nodes']:
        while len(blob)%4: blob.append(0)
        s = sheets[node['name']]; g['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':len(s)}); blob += s; g['images'].append({'mimeType':'image/jpeg','bufferView':len(g['bufferViews'])-1}); g['textures'].append({'source':len(g['images'])-1,'sampler':0})
        for p in g['meshes'][node['mesh']]['primitives']:
            m = json.loads(json.dumps(mats[p['material']]))
            if 'emissiveFactor' not in m: m.setdefault('pbrMetallicRoughness',{})['baseColorTexture'] = {'index':len(g['textures'])-1}
            g['materials'].append(m); p['material'] = len(g['materials'])-1
    while len(blob)%4: blob.append(0)
    g['buffers'] = [{'byteLength':len(blob)}]; j = json.dumps(g,separators=(',',':')).encode(); j += b' '*(-len(j)%4)
    with open(os.path.join(OUT,name+'.glb'),'wb') as f: f.write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(blob))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
    print('MODEL', name, flush=True)

# ---------------------------------------------------------------- pieces
def token():
    lathe([(.305,0),(.33,.014),(.33,.1)],'faction',32); lathe([(.33,.1),(.326,.113),(.318,.12),(.312,.116)],'brass',32)
    for i in range(16): a = TAU*i/16; box((math.cos(a)*.324,.05,math.sin(a)*.324),(.014,.05,.03),'dark',0,ry=-a)
    part('body',256); lathe([(.313,.116),(0,.116)],'faction',32); part('face',128,'top')  # the game puts the faction's back picture here
def flag():
    lathe([(.14,0),(.14,.022),(.128,.034),(.1,.036)],'faction',24); lathe([(.1,.036),(.098,.05),(.088,.056),(.05,.058)],'brass',24); lathe([(.05,.058),(.03,.085),(.02,.09)],'faction',16)
    lathe([(.016,.085),(.013,.565)],'faction',10); lathe([(.02,.35),(.02,.364)],'brass',10); lathe([(.016,.565),(.024,.578),(.02,.592),(0,.6)],'brass',10); part('base',256)
    bm = bmesh.new(); nx,ny = 12,4; wave = lambda u: .030*math.sin(u*TAU*1.05)*u**.6; V = [[bm.verts.new(B((.012+.348*u,.57-.215*v-.018*u*u,wave(u)+.006*math.sin(v*5+u*6)*u))) for v in [j/ny for j in range(ny+1)]] for u in [i/nx for i in range(nx+1)]]
    for i in range(nx):
        for j in range(ny): bm.faces.new((V[i][j],V[i][j+1],V[i+1][j+1],V[i+1][j]))
    finish(bm,'faction',normals=False); part('cloth',256,'front',180,(.012,.46,0))
def fort():
    lathe([(.32,0),(.32,.03),(.3,.042),(.262,.046)],'stone',8,turn=TAU/16); lathe([(.262,.04),(.235,.2),(.262,.222)],'light',24); lathe([(.262,.222),(.272,.226),(.272,.25),(.262,.254)],'faction',24); lathe([(.262,.254),(.262,.27),(.215,.27),(.215,.25),(.19,.25)],'light',24)
    for i in range(10): a = TAU*(i+.5)/10; box((math.cos(a)*.24,.29,math.sin(a)*.24),(.046,.05,.082),'light',.005,ry=-a)
    for i in range(4):
        a = TAU*(i+.5)/4; c,s = math.cos(a),math.sin(a); q = lambda u,v,y: (c*u-s*v,y,s*u+c*v); hull([q(u,v,y) for v in(-.032,.032) for u,y in((.22,.03),(.308,.03),(.3,.075),(.245,.185),(.22,.185))],'stone',.005)
    for i in range(4): a = TAU*i/4; box((math.cos(a)*.247,.145,math.sin(a)*.247),(.02,.055,.022),'dark',0,ry=-a)
    box((.262,.083,0),(.04,.095,.082),'stone',.005); box((.275,.076,0),(.022,.07,.052),'dark',.003)
    lathe([(.15,.25),(.15,.3)],'light',16); lathe([(.19,.292),(.186,.304),(.13,.348),(.126,.34),(.122,.354),(.07,.398),(.066,.391),(.062,.404),(0,.45)],'faction',16); lathe([(.016,.435),(.018,.455),(.009,.466),(0,.48)],'brass',8); part('body')
def jetty():
    for i in range(10): x = -.184+i*.033; box((x,.088+R.uniform(-.002,.002),R.uniform(-.004,.004)),(.029,.012,.1+R.uniform(-.008,.008)),R.choice(('plank','wood','plank')),.002)
    for i in range(7): z = -.111+i*.037; box((.157,.089+R.uniform(-.002,.002),z),(.084+R.uniform(-.004,.002),.013,.033),R.choice(('plank','wood','plank')),.002)
    for z in(-.036,.036): box((-.03,.074,z),(.33,.016,.012),'wood',0)
    for x in(.128,.184): box((x,.074,0),(.012,.016,.25),'wood',0)
    for x,z in((-.17,-.05),(-.17,.05),(-.03,-.05),(-.03,.05),(.13,-.118),(.13,.118),(.19,-.118),(.19,.118)):
        t = .12 if x > .15 else .104; lathe([(.0095,0),(.0095,t-.004),(.006,t),(0,t)],'dark',7,(x,z))
    box((.142,.109,-.07),(.034,.028,.034),'plank',.002,ry=.3); box((.142,.109,-.07),(.0355,.007,.0355),'dark',0,ry=.3); lathe([(.014,.095),(.0165,.108),(.014,.12),(0,.12)],'red',9,(.14,.068)); part('body')
def lighthouse():
    ring = [(.1*R.uniform(.88,1)*math.cos(TAU*i/9),0,.1*R.uniform(.88,1)*math.sin(TAU*i/9)) for i in range(9)]; hull(ring+[(x*.84,.03+R.uniform(0,.012),z*.84) for x,_,z in ring],'stone',.003)
    r = lambda y: .068-(y-.03)*.082; ys = [.03+.064*i for i in range(7)]
    for i,(a,b) in enumerate(zip(ys,ys[1:])): lathe([(r(a),a),(r(b),b)],'red' if i%2 == 0 else 'light',20)
    lathe([(r(.41),.405),(.052,.418),(.052,.427),(.02,.427)],'dark',16)
    for i in range(8): a = TAU*i/8; c,s = math.cos(a)*.048,math.sin(a)*.048; rod((c,.425,s),(c,.452,s),.0017,'light',4); b = TAU*(i+1)/8; rod((c,.452,s),(math.cos(b)*.048,.452,math.sin(b)*.048),.0017,'light',4)
    lathe([(.029,.427),(.029,.437),(.024,.437)],'dark',12); lathe([(.04,.488),(.038,.494),(.014,.522),(.008,.526),(.008,.535),(0,.55)],'red',14)
    for i in range(6): a = TAU*i/6; rod((math.cos(a)*.0255,.435,math.sin(a)*.0255),(math.cos(a)*.0255,.49,math.sin(a)*.0255),.002,'dark',4)
    box((.064,.055,0),(.016,.044,.026),'dark',.002)
    for y in(.15,.27,.35): box((r(y)+.001,y,0),(.006,.018,.012),'dark',0)
    part('body'); lathe([(.023,.437),(.023,.489)],'lamp',12); part('lamp',64)
def tree():
    lathe([(.011,0),(.006,.075)],'bark',5)
    for c,s,m in(((0,.092,0),(.046,.036,.044),'leaf'),((.014,.122,-.008),(.031,.03,.031),'leaf2'),((-.02,.108,.016),(.029,.024,.028),'leaf2')):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
        for v in bm.verts: k = R.uniform(.9,1.08); v.co = Vector((c[0]+v.co.x*s[0]*k,-c[2]+v.co.y*s[2]*k,c[1]+v.co.z*s[1]*k))
        finish(bm,m)
    part('body',128,flat=True)
PIECES = {'cakram-token': (token,False), 'bendera': (flag,False), 'benteng': (fort,False), 'dermaga': (jetty,False), 'mercusuar': (lighthouse,False), 'pohon': (tree,True)}
names = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for n in names or PIECES:
    if n not in PIECES: sys.exit(f'Nama tidak dikenal: {n}. Pilihan: {", ".join(PIECES)}')
    R.seed(n); reset(); PIECES[n][0](); export(n, PIECES[n][1])
