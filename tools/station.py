"""Original title plate, generated in Blender. Run from the project root."""
import sys, os, math, random as r
sys.path.insert(0, os.path.abspath('.tools/blender'))
import bpy as b
from mathutils import Vector, Matrix, noise
from math import sin, cos, pi
r.seed(803)
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
S.render.engine='CYCLES'
S.cycles.samples=6 if 'proof' in sys.argv else 30
S.cycles.use_denoising=True
S.cycles.max_bounces=4
S.cycles.diffuse_bounces=1
S.cycles.volume_bounces=0
S.render.resolution_x,S.render.resolution_y=(960,540) if 'proof' in sys.argv else (1920,1080)
S.render.resolution_percentage=100
S.render.threads_mode='FIXED'
S.render.threads=max(2,(os.cpu_count() or 8)-2)
S.render.image_settings.file_format='JPEG'
S.render.image_settings.quality=95
S.render.filepath=os.path.abspath('art/proof.jpg' if 'proof' in sys.argv else 'art/station.jpg')
S.view_settings.view_transform='AgX'
S.view_settings.look='AgX - Medium High Contrast'
S.world=b.data.worlds.new('Ноябрь')
S.world.use_nodes=True
S.world.node_tree.nodes['Background'].inputs[0].default_value=(.165,.32,.52,1)
S.world.node_tree.nodes['Background'].inputs[1].default_value=.58
def mat(name,c,rough=.68,em=0,metal=0,bump=False):
    m=b.data.materials.new(name)
    m.use_nodes=True
    g=m.node_tree
    p=g.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if em:
        p.inputs['Emission Color'].default_value=(*c,1)
        p.inputs['Emission Strength'].default_value=em
    if bump:
        n=g.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value=6 if name=='Снег' else 17
        n.inputs['Detail'].default_value=4
        g.links.new(g.nodes.new('ShaderNodeTexCoord').outputs['Object'],n.inputs[0])
        bm=g.nodes.new('ShaderNodeBump')
        bm.inputs['Strength'].default_value=.48
        bm.inputs['Distance'].default_value=.085
        g.links.new(n.outputs['Fac'],bm.inputs['Height'])
        g.links.new(bm.outputs[0],p.inputs['Normal'])
    return m
snow=mat('Снег',(.78,.89,1),bump=True)
shell=mat('Цинк',(.24,.25,.23),.51,0,.37,True)
rust=mat('Ржавчина',(.26,.061,.025),.72,0,.32,True)
iron=mat('Сталь',(.045,.054,.058),.52,0,.58,True)
black=mat('Резина',(.009,.013,.024))
gold=mat('Окна',(1,.43,.115),.25,4)
frost=mat('Дневной свет',(.27,.75,1),.26,1.8)
amber=mat('Лампы',(1,.22,.022),.15,30)
red=mat('Маяк',(1,.01,.004),.2,40)
ice=mat('Лёд',(.34,.48,.65),.9,0,0,True)
def mesh(name,v,f,m,smooth=False):
    geo=b.data.meshes.new(name)
    geo.from_pydata(v,[],f)
    geo.materials.append(m)
    obj=b.data.objects.new(name,geo)
    S.collection.objects.link(obj)
    if smooth: geo.polygons.foreach_set('use_smooth',[True]*len(f))
    return obj
V={}; F={}
origin=Vector((0,0,0))
R=Matrix.Rotation(0,3,'Z')
def to(p):return origin+R@Vector(p)
def add(m,v,f):
    w=V.setdefault(m,[])
    a=len(w)
    w.extend(map(to,v))
    F.setdefault(m,[]).extend([[a+i for i in t] for t in f])
def box(x,y,z,w,d,h,m):
    v=[(x+i*w*.5,y+j*d*.5,z+k*h*.5) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    add(m,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)])
def pole(p,q,rad,m=iron,n=8):
    a=Vector(p);e=Vector(q);d=(e-a).normalized();u=d.orthogonal().normalized();v=d.cross(u)
    add(m,[o+rad*(cos(2*pi*i/n)*u+sin(2*pi*i/n)*v) for o in (a,e) for i in range(n)],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,n*2))])
def cable(p,q,dip,rad=.017):
    prev=p
    for i in range(1,21):
        t=i/20
        nxt=Vector(p).lerp(Vector(q),t)-Vector((0,0,4*t*(1-t)*dip))
        pole(prev,nxt,rad,black,5)
        prev=nxt
def light(pos,col,w,rad=.3,aim=None,size=1.6):
    l=b.data.lights.new('Прожектор','SPOT' if aim else 'POINT')
    l.color=col
    l.energy=w
    l.shadow_soft_size=rad
    o=b.data.objects.new(l.name,l)
    o.location=to(pos)
    if aim:
        l.spot_size=size;l.spot_blend=.56
        o.rotation_euler=(to(aim)-o.location).to_track_quat('-Z','Y').to_euler()
    S.collection.objects.link(o)
warm=(1,.235,.052)
cool=(.27,.68,1)
def block(x,y,z,w,d,h,angle,front=False):
    global R,origin
    R=Matrix.Rotation(angle,3,'Z')
    origin=Vector((x,y,z))
    box(0,d/2,h/2,w,d,h,shell)
    box(0,d/2,h*.2,w+.06,d+.06,.84,rust)
    for i in range(int(w/.145)):
        X=-w/2+i*.145
        box(X,-.055,h/2,.063,.071,h,shell if i%7 else iron)
    for i in range(int(d/.13)):box(-w/2-.025,i*.13,h/2,.08,.04,h,shell)
    for i in range(int(w/2)+1):
        X=i*2-w/2
        box(X,-.105,h/2,.107,.13,h,iron)
        box(X,-.1,-.7,.21,.23,1.5,iron)
        if i: pole((X,-.1,-1.2),(X-2,-.1,0),.067)
    for H in (0,h):
        box(0,d/2,H,w+.4,d+.45,.24,iron)
        box(0,d/2,H+.16,w+.46,d+.52,.16,snow)
    for i in range(int(w*4)):
        X=r.uniform(-w/2,w/2)
        L=r.uniform(.09,.62)
        pole((X,-.204,h+.17),(X,-.205,h+.17-L),r.uniform(.005,.022),ice,5)
    for i in range(int(w/2)):
        if front and i in (1,2):continue
        X=i*2-w/2+1
        H=h*.58
        box(X,-.115,H,1.38,.16,1.38,iron)
        box(X,-.215,H,1.13,.052,1.09,black if not front and i%3!=1 else r.choice([gold,frost,black]))
        for off in (-.18,.18):box(X+off,-.253,H,.042,.08,1.19,black)
        box(X,-.253,H+.19,1.19,.08,.055,black)
        box(X,-.25,H-.668,1.38,.32,.098,snow)
        for k in range(r.randint(0,4)):box(X,-.261,H+.52-k*.081,1.21,.06,.05,iron)
    for i in range(2):
        X=-w/2-.16
        Y=d*.26+i*1.8
        box(X,Y,h*.56,.22,1.31,1.19,iron)
        box(X-.14,Y,h*.56,.09,1.16,.98,frost if i else black)
        box(X-.2,Y,h*.56,.05,.07,1.02,iron)
    for k in range(3):
        pole((-w/2-.25,.35,h),(-w/2-.25,.35,h+2.35+k*.6),.07 if k==0 else .024)
    for i in range(3):
        a,bx=r.uniform(-w*.4,w*.4),r.uniform(1.7,d-1.3)
        box(a,bx,h+.35,1.5,1.5,1,iron)
        box(a,bx,h+.9,1.53,1.57,.14,snow)
        for j in range(7):box(a,bx-.8,h+.28+j*.07,1.38,.08,.04,black)
    for i in range(3):
        X=w*.33+i*.32
        pole((X,1,h),(X,1,h+1.6+i*.5),.128)
        pole((X,1,h+1.45+i*.5),(X,1,h+1.55+i*.5),.177,rust)
    if not front:return
    X=3-w/2
    box(X,-.32,1.42,2.4,.74,2.87,rust)
    box(X,-.73,1.4,1.83,.14,2.68,black)
    box(X+.13,-.85,1.4,1.43,.17,2.58,shell)
    box(X-.675,-.85,1.4,.16,.13,2.58,gold)
    box(X,-.98,1.78,.57,.13,.61,iron)
    box(X,-1.06,1.78,.45,.04,.48,gold)
    box(X,-1,2.92,2.9,2.37,.15,iron)
    box(X,-1,3.04,3,2.4,.11,snow)
    box(X,-1.9,2.8,.7,.21,.108,amber)
    light((X,-1.8,2.52),warm,230,.38)
    light((X,-2.14,2.7),warm,1250,.38,(X,-3.3,0),2.3)
    box(X,-1.25,0,3.3,2.6,.19,iron)
    for k in range(9):box(X,-2.6-.32*k,-k*.155,2.45,.38,.16,snow)
    for side in (-1,1):
        xx=X+side*1.22
        for k in (0,4,8):pole((xx,-2.6-.32*k,-k*.155),(xx,-2.6-.32*k,1.1-k*.155),.038,rust)
        for H in (.55,1.12):pole((xx,-2.5,H),(xx,-5.24,H-1.28),.046,rust)
        pole((xx,-.26,0),(xx,-.26,1.13),.04)
        pole((xx,-.26,1.13),(xx,-2.6,1.13),.038)
    for k in range(7):
        a=-w/2-.25;bY=d-.9
        pole((a,bY-.4,.1+k*.59),(a,bY+.4,.1+k*.59),.042)
    for Y in (d-1.3,d-.5):pole((a,Y,-.6),(a,Y,h+1.15),.049)
    light((-w/2-1,2,2.37),cool,108,.65)
    light((w/2-2,-.8,2.29),warm,135,.8)
    for k in range(5):pole((w/2-.6,-.22,.19+k*.15),(w/2-4,-.22,.19+k*.15),.051)
block(-6,13,.85,16,6.6,3,-.05)
block(16,6,1,18,8,4,.02)
block(10,6,4.76,8,5,2.8,.22)
block(8.7,.1,1.17,12,7,3.82,.22,True)
origin=Vector((0,0,0));R=Matrix.Identity(3)
def mast(x,y,h):
    def corner(z,i):
        return (x+(.17+.86*(1-z/h))*cos(2*pi*i/3),y+(.17+.86*(1-z/h))*sin(2*pi*i/3),z)
    for i in range(3):
        pole(corner(0,i),corner(h,i),.052)
        for j in range(int(h)):
            pole(corner(j,i),corner(j+1,i+1),.022,shell)
            pole(corner(j,i),corner(j,i+1),.023)
        cable(corner(h*.8,i),(x+10*cos(i*2*pi/3),y+10*sin(i*2*pi/3),0),.27)
    pole((x,y,h),(x,y,h+1.56),.045)
    for z in (h,h-2,h-4):pole((x-1,y,z),(x+1,y,z),.033)
    pole((x,y,h+.12),(x,y,h+.4),.127,red)
    light((x,y,h+.58),(1,.006,.003),64)
mast(5.55,9,13)
mast(-1.3,17,9)
for i,(x,y) in enumerate([(-7,-8),(-1,4),(1.6,11),(-13,15)]):
    pole((x,y,-1),(x,y,5),.098)
    pole((x-.1,y,4.92),(x+1.19,y,4.92),.058)
    box(x+1.12,y,4.86,.52,.33,.2,iron)
    box(x+1.12,y,4.73,.42,.3,.06,amber if i==1 else shell)
    if i==1:
        light((x+1.12,y,4.59),warm,168,.21)
        light((x+1.12,y,4.6),warm,750,.31,(x+1,y-1.2,0))
    if i:
        for j in range(3):cable((u,v,4.87-j*.25),(x,y,4.87-j*.25),1.2+.22*j)
    u,v=x,y
for k in range(10):
    y=-18+k*2.7;x=5.1+k*.59
    pole((x,y,-.55),(x,y,1.3),.062,rust)
    pole((x,y,1.22),(x,y,1.39),.072,snow)
    if k:
        for h in (.78,1.22):cable((x-.59,y-2.7,h),(x,y,h),.19,.024)
for x,y in [(10,-7),(9,-5.8),(9.63,-6.22),(1,2),(1.75,2),(1.06,2.8),(-1.4,6.2)]:
    pole((x,y,0),(x,y,1.02),.38,rust,24)
    for h in (.15,.45,.79):pole((x,y,h),(x,y,h+.046),.4,iron,24)
    pole((x,y,1.02),(x,y,1.1),.398,snow,24)
for xx,yy in ((4.7,-16.3),(7,-11.3),(8.2,-6.5)):
    pole((xx,yy,-1),(xx,yy,1.58),.039,iron)
    for k in range(3):pole((xx,yy,.84+.24*k),(xx,yy,.96+.24*k),.042,snow)
    for k in range(5):
        a,bx=k*.14,(k+1)*.14
        add(rust,[(xx+a,yy-.1*sin(a*8),1.4-.2*a),(xx+bx,yy-.1*sin(bx*8),1.4-.2*bx),(xx+bx,yy-.1*sin(bx*8),1.19+.04*bx),(xx+a,yy-.1*sin(a*8),1.19+.04*a)],[(0,1,2,3)])
light((4,-.8,4.7),cool,1620,.27,(1,-4,0),1.14)
pole((4,-.77,3),(4,-.77,5),.05)
box(4,-.84,4.74,.35,.32,.2,frost)
for m in V:mesh(m.name,V[m],F[m],m)
def land(n,coords,fn,m):
    v=[];f=[]
    for i in range(n):
        for j in range(n):
            x,y=coords(i/(n-1),j/(n-1))
            v.append((x,y,fn(x,y)))
            a=i*n+j
            if i*j:f.append((a-n-1,a-1,a,a-n))
    mesh('Ландшафт',v,f,m,True)
def hills(x,y):
    return max(0,15*noise.fractal((x*.043,y*.048,2),1.1,2,7)+9)*min(1,(y-19)*.13)
def plain(x,y):
    z=.096+.39*noise.fractal((x*.36,y*.48,1),1.07,2,6)+.042*noise.fractal((x*1.2,y*4,.6),1,2,4)
    z+=.87*math.exp(-((x+.2)**2/11+(y+6)**2/7))+.8*math.exp(-((x-9)**2/5+(y+9)**2/48))
    return z
land(310,lambda i,j:(i*144-72,19+j*42),hills,ice)
land(310,lambda i,j:(i*61-30,-30+52*j),plain,snow)
# Fine ice particles scatter the practical lights
b.ops.mesh.primitive_cube_add(size=2,location=(0,12,7))
o=b.context.object;o.scale=(61,43,21)
m=b.data.materials.new('Метель');m.use_nodes=True
g=m.node_tree;g.nodes.remove(g.nodes.get('Principled BSDF'))
p=g.nodes.new('ShaderNodeVolumeScatter');p.inputs['Density'].default_value=.021;p.inputs['Anisotropy'].default_value=.29
g.links.new(p.outputs[0],g.nodes.get('Material Output').inputs['Volume'])
o.data.materials.append(m)
b.ops.object.light_add(type='SUN',location=(0,0,14))
o=b.context.object;o.rotation_euler=(.88,-.4,-1.74);o.data.energy=.65;o.data.color=(.35,.61,1);o.data.angle=.3
b.ops.object.camera_add(location=(0,-29,1.65))
c=S.camera=b.context.object
c.rotation_euler=(Vector((0,0,4.04))-c.location).to_track_quat('-Z','Y').to_euler()
c.data.lens=36
b.ops.render.render(write_still=True)

