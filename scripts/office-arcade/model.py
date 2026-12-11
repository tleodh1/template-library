import bpy, math, sys, os, random
from mathutils import Vector
from math import sin,cos,pi
from bpy_extras.object_utils import world_to_camera_view
from mathutils import geometry
random.seed(34)
out=os.environ.get("OFFICE_PROP_FRAMES",os.path.join(os.getcwd(),"office-prop-frames")); os.makedirs(out,exist_ok=True)
def rgb(hex):
 h=hex.lstrip('#'); a=[int(h[i:i+2],16)/255 for i in (0,2,4)];return tuple(((c+.055)/1.055)**2.4 if c>.04045 else c/12.92 for c in a)+(1,)
def material(name,col,rough=.48,metal=0,bump=0,scale=140,grad=None):
 m=bpy.data.materials.new(name); m.diffuse_color=rgb(col);m.use_nodes=True
 n=m.node_tree.nodes;l=m.node_tree.links;p=n.get("Principled BSDF"); p.inputs['Base Color'].default_value=rgb(col);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if bump:
  no=n.new("ShaderNodeTexNoise");no.inputs["Scale"].default_value=scale;no.inputs["Detail"].default_value=2.1;b=n.new("ShaderNodeBump");b.inputs['Strength'].default_value=.3;b.inputs['Distance'].default_value=bump;l.new(no.outputs['Fac'],b.inputs['Height']);l.new(b.outputs['Normal'],p.inputs['Normal'])
 if grad:
  tc=n.new("ShaderNodeTexCoord");s=n.new("ShaderNodeSeparateXYZ");l.new(tc.outputs["Generated"],s.inputs[0]); ramp=n.new("ShaderNodeValToRGB"); re=ramp.color_ramp
  for i,(pos,col) in enumerate(grad):
   e=re.elements[i] if i<2 else re.elements.new(pos);e.position=pos;e.color=rgb(col)
  l.new(s.outputs["Z"],ramp.inputs[0]);l.new(ramp.outputs[0],p.inputs['Base Color'])
 return m
def mesh(name,vs,fs,mat,sm=True):
 data=bpy.data.meshes.new(name);data.from_pydata(vs,[],fs);data.update();o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
 if sm:
  for f in o.data.polygons:f.use_smooth=True
 return o
def smooth(o):
 for f in o.data.polygons:f.use_smooth=True
def ell(name,pos,sca,mat,rot=None):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=pos);o=bpy.context.object;o.name=name;o.scale=sca;o.data.materials.append(mat);smooth(o)
 if rot:o.rotation_euler=rot
 return o
def rounded(name,p,sca,r,mat):
 bpy.ops.mesh.primitive_cube_add(size=2,location=p);o=bpy.context.object;o.name=name;o.scale=sca;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(mat);mod=o.modifiers.new('Radiused edge','BEVEL');mod.width=r;mod.segments=5;norm=o.modifiers.new('Panel normals','WEIGHTED_NORMAL');return o
def lathe(name,points,mat,loc=(0,0,0),direction=(0,0,1),s=56):
 # rows as (z, radius x, optional radius y)
 vs=[];fs=[]
 for a in points:
  z,r=a[:2];ry=a[2] if len(a)>2 else r
  for j in range(s):
   t=j*2*pi/s;vs.append((r*cos(t),ry*sin(t),z))
 for i in range(len(points)-1):
  for j in range(s):fs.append((i*s+j,i*s+(j+1)%s,(i+1)*s+(j+1)%s,(i+1)*s+j))
 fs+=[tuple(reversed(range(s))),tuple(range((len(points)-1)*s,len(points)*s))]
 o=mesh(name,vs,fs,mat);o.location=loc;o.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler();return o
def stick(name,a,b,ra,rb,mat):
 v=Vector(b)-Vector(a);return lathe(name,[(0,ra),(v.length,rb)],mat,a,v)
def line(name,coords,r,mat,cyclic=False):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=3;c.bevel_depth=r;c.bevel_resolution=3;c.resolution_u=8
 s=c.splines.new('POLY');s.points.add(len(coords)-1)
 for p,xyz in zip(s.points,coords):p.co=(*xyz,1)
 s.use_cyclic_u=cyclic;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);c.materials.append(mat);return o
def torus(name,p,major,minor,mat,rot=(0,0,0)):
 bpy.ops.mesh.primitive_torus_add(align='WORLD',location=p,rotation=rot,major_segments=56,minor_segments=12,major_radius=major,minor_radius=minor);o=bpy.context.object;o.name=name;o.data.materials.append(mat);smooth(o);return o
def tube(name,points,radii,mat,s=22,flats=(1,1)):
 v=[Vector(p) for p in points];vs=[];faces=[]
 for i,p in enumerate(v):
  t=(v[min(i+1,len(v)-1)]-v[max(0,i-1)]).normalized();n=t.cross(Vector((0,1,0)))
  if n.length<.01:n=t.cross(Vector((1,0,0)))
  n.normalize();b=t.cross(n).normalized()
  for j in range(s):
   ang=j*2*pi/s;vs.append(tuple(p+(n*cos(ang)*flats[0]+b*sin(ang)*flats[1])*radii[i]))
 for i in range(len(v)-1):
  for j in range(s):faces.append((i*s+j,i*s+(j+1)%s,(i+1)*s+(j+1)%s,(i+1)*s+j))
 faces.extend([tuple(reversed(range(s))),tuple(range(s*(len(v)-1),s*len(v)))])
 o=mesh(name,vs,faces,mat);mod=o.modifiers.new('Organic fairing','SUBSURF');mod.levels=2;return o
def path(name,p,r,mat):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=12;c.bevel_depth=r;c.bevel_resolution=3
 s=c.splines.new('BEZIER');s.bezier_points.add(len(p)-1)
 for bp,xyz in zip(s.bezier_points,p):
  bp.co=xyz;bp.handle_left_type='AUTO';bp.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);c.materials.append(mat);return o

def build(i):
 if i==0:
  skin=material('warm skin','#e7a576',.52,0,.004,185);nail=material('fingernail','#e8b99f',.36);crease=material("knuckle fold","#c18263",.66)
  navy=material('tailored wool','#29394c',.85,0,.012,190);white=material('cotton cuff','#dce4e6',.74,0,.007,120)
  lathe('tailored sleeve',[(-1.20,.41,.35),(-1.17,.46,.37),(-.57,.41,.32),(-.56,.4,.33)],navy)
  lathe('shirt cuff',[(-.65,.409,.34),(-.62,.416,.342),(-.43,.376,.31),(-.426,.365,.30)],white)
  ell('wrist',(-.035,.015,-.22),(.35,.285,.55),skin)
  ell('back of palm',(-.01,.07,.26),(.56,.346,.57),skin,(0,.08,0))
  for j,(x,z,l) in enumerate([(-.36,.72,.34),(-.095,.78,.36),(.175,.71,.335),(.398,.52,.28)]):
   r=[.134,.146,.136,.115][j]
   tube('folded finger',[(x,.15,z-.35),(x,.15,z-.08),(x,.07,z+.035),(x,-.095,z+.055),(x,-.23,z-.045),(x,-.255,z-l),(x,-.19,z-l-.045)],[r*.79,r*1.025,r*1.05,r*1.10,r,r*.91,r*.49],skin)
   for k in [-.027,.028]:path('finger fold',[(x-r*.46,-.205,z+.021+k),(x,-.230,z+.028+k),(x+r*.38,-.208,z+.015+k)],.005,crease)
  tube('thumb crossed over palm',[(-.48,.05,.18),(-.598,-.065,.23),(-.60,-.19,.28),(-.53,-.32,.30),(-.32,-.409,.29),(-.085,-.421,.265),(.005,-.41,.245)],[.155,.167,.17,.17,.159,.145,.095],skin)
  ell('thumb nail',(-.075,-.54,.274),(.115,.025,.077),nail,(0,.16,.02))
  for k in range(2):path('fold in thumb',[(-.32-k*.035,-.522,.342),(-.34-k*.03,-.544,.28),(-.335-k*.032,-.529,.23)],.006,crease)
  torus('cuff seam',(0,0,-.611),.391,.006,navy).scale.y=.829
 elif i==1:
  red=material('vermilion polypropylene','#ee321d',.28,0,.003,250);dark=material('edge red','#aa251b',.4);yellow=material('sunflower ABS','#fac742',.30);mint=material('mint label','#57b9ac',.35);cream=material('ivory wrap','#fff3ce',.5)
  lathe('blow moulded handle',[(-1.64,.07),(-1.62,.125),(-1.5,.144),(-1.4,.146),(-1.30,.141),(-.37,.115),(-.10,.15),(.035,.18),(.12,.16),(.82,.13)],yellow)
  torus('hanging loop',(0,0,-1.65),.103,.027,yellow,(pi/2,0,0))
  lathe('grip print',[(-1.28,.142),(-1.25,.144),(-.80,.131)],mint)
  for z in [-1.18,-1.14,-.88]:lathe('handle colour band',[(z,.14),(z+.021,.14)],cream)
  lathe('center head',[(-.335,.39),(-.31,.414),(.31,.414),(.335,.39)],yellow,(0,0,.81),(1,0,0))
  for sign in [-1,1]:
   points=[(.28,.315)]
   for j in range(6):
    z=.28+j*.145;points+= [(z+.014,.320),(z+.040,.43+j*.006),(z+.065,.49+j*.004),(z+.096,.499+j*.004),(z+.115,.46+j*.003),(z+.134,.329)]
   points+= [(1.15,.43),(1.16,.499),(1.177,.502),(1.195,.47),(1.196,.367),(1.17,.33),(1.153,.018)]
   lathe('corrugated squeaking end',points,red,(0,0,.81),(sign,0,0))
   lathe('moulded vent',[(0,.108),(.005,.105)],dark,(sign*1.159,0,.81),(sign,0,0))
  rounded('maker plate',(0,-.403,.808),(.207,.018,.114),.018,cream)
  for k in range(3):rounded('graphic bars',(-.108+k*.099,-.424,.81),(.026,.009,.049-k*.009),.009,mint)
 elif i==2:
  red=material('oxblood leather','#ae342e',.33,0,.012,140);light=material('main leather','#cb4940',.32,0,.012,145);seam=material('stitched cord','#832923',.6);thread=material('stitch thread','#e8bb9b',.7);buff=material('cuff label','#e5d7b4',.8);black=material('palm leather','#452a2b',.53,0,.009,120)
  lathe('cuffed boxing gauntlet',[(-1.19,.375,.271),(-1.17,.43,.329),(-1.08,.45,.33),(-.48,.438,.325),(-.35,.42,.315)],red)
  for z in [-1.11,-.55]:lathe('bound leather piping',[(z-.014,.443,.334),(z,.457,.34),(z+.013,.446,.335)],seam)
  ell('boxing glove',(.017,.005,.215),(.60,.504,.79),light,(.012,-.13,.018))
  ell('side thumb flap',(-.49,-.12,.008),(.235,.30,.445),red,(-.20,-.42,-.04))
  path('thumb seam',[(-.51,-.387,-.15),(-.533,-.381,.062),(-.503,-.355,.224),(-.416,-.361,.344)],.014,seam)
  path('thumb gusset',[(-.567,-.293,-.369),(-.462,-.352,-.214),(-.40,-.420,.018),(-.36,-.438,.228)],.016,red)
  rounded('gauntlet strap',(0,-.270,-.830),(.422,.084,.158),.081,seam)
  rounded('woven label',(.06,-.358,-.84),(.187,.014,.085),.018,buff)
  for k in range(3):rounded('woven stripes',(-.043+k*.084,-.373,-.838),(.020,.005,.039-k*.005),.004,black)
  for k in range(11):
   x=-.32+k*.062; line('saddle stitching',[(x,-.350,-.703),(x+.028,-.350,-.700)],.006,thread)
 elif i==3:
  resin=material('petrol lacquer','#215b75',.22,.18);metal=material('brushed nickel','#c5ced2',.2,.8);rub=material('graphite grip','#353b44',.7)
  lathe('roller body',[(-1.24,.055),(-1.20,.095),(-1,.112),(.86,.109),(.94,.087)],resin)
  lathe('rubber grip',[(-1.19,.103),(-1.12,.115),(-.55,.118),(-.49,.106)],rub)
  for j in range(8):torus('fine grip ridge',(0,0,-1.1+j*.073),.114,.004,rub)
  lathe('retracted nose',[(-1.43,.025),(-1.42,.043),(-1.18,.102)],metal)
  lathe('silver ferrule',[(.82,.112),(.95,.112)],metal);lathe('push button',[(.95,.074),(1.10,.077),(1.13,.069)],resin)
  path('steel pocket clip',[(.025,-.07,.89),(.03,-.17,.87),(.03,-.17,.50),(.03,-.132,.35)],.024,metal)
 elif i==4:
  yellow=material('soft ochre latex','#ead059',.49,0,.012,130);w=material('amber wing','#ddb447',.5,0,.010,150);beak=material('red orange rubber','#cd6934',.49,0,.008,160);comb=material('red wattle','#af4a3a',.50,0,.008,160);inside=material('beak inner','#5e3f35',.6);white=material('off-white eye','#fff3cb',.4);black=material('pupil','#2f3030',.28)
  ell('chicken belly',(0,0,-.15),(.35,.304,.57),yellow,(0,.06,0))
  lathe('rubber neck',[(-.06,.253),(.10,.186),(.25,.134),(.52,.117),(.75,.154),(.82,.14)],yellow)
  ell('chicken head',(0,-.014,.81),(.232,.232,.248),yellow)
  for s in [-1,1]:
   ell('folded chicken wing',(s*.249,-.066,-.116),(.111,.18,.339),w,(.06,-s*.264,0))
   for j in range(3):path('feather score',[(s*(.297+j*.014),-.183,-.063),(s*(.319+j*.009),-.162,-.162),(s*(.334+j*.009),-.131,-.242)],.007,yellow)
   ell('eye white',(s*.141,-.17,.876),(.088,.063,.105),white)
   ell('looking pupil',(s*.151,-.219,.872),(.043,.023,.057),black)
   ell('eye sparkle',(s*.143,-.242,.899),(.012,.007,.014),white)
   tube('dangling latex leg',[(s*.11,.01,-.55),(s*.118,.023,-.80),(s*.148,-.008,-1.02)],[.058,.048,.046],beak)
   for toe in [-1,0,1]:tube('webbed foot',[(s*.15,-.006,-1),(s*.15+toe*.047,-.08,-1.064),(s*.15+toe*.09,-.159,-1.079)],[.045,.035,.016],beak)
  for j in range(3):ell('comb spike',(-.08+j*.07,.012,.99+j*.031),(.060,.060,.13-j*.005),comb,(0,-.32,0))
  ell('open squeaker beak',(0,-.214,.718),(.156,.106,.135),beak)
  ell('opening of rubber bill',(0,-.307,.705),(.102,.019,.081),inside)
  ell('wattle',(0,-.115,.563),(.072,.054,.096),comb)
 elif i==5:
  paper=material('vermilion washi','#c86242',.8,0,.01,160);paper2=material('lit alternate pleats','#dd7956',.8,0,.01,160);wood=material('split bamboo','#d6ad71',.48,0,.006,110);wood2=material('end guards','#8f623e',.38,0,.007,110);gold=material('riveted brass','#bc9154',.27,.68)
  n=21;half=1.05;inner=.54;outer=2.00;pivot=-.86;vs=[];fs=[]
  for j in range(n*2+1):
   a=-half+2*half*j/(2*n);yb=.055 if j%2 else -.045
   for rad in [inner, .9, 1.16,outer-.065,outer]:
    vs.append((sin(a)*rad,yb*(rad/outer),pivot+cos(a)*rad))
  for j in range(2*n):
   for k in range(4):fs.append((j*5+k,(j+1)*5+k,(j+1)*5+k+1,j*5+k+1))
  o=mesh('folded fans of Japanese paper',vs,fs,paper,False);o.data.materials.append(paper2)
  for f in o.data.polygons:f.material_index=(f.index//4)%2
  for j in range(0,2*n+1,2):
   a=-half+2*half*j/(2*n);p0=(.040*sin(a),-.063,pivot+.040*cos(a));p1=(1.00*sin(a),-.08,pivot+1.00*cos(a));stick('bamboo slip',p0,p1,.016,.019,wood)
  for j in [0,2*n]:
   a=-half+2*half*j/(2*n);stick('fan guard',(0,-.087,pivot),(sin(a)*outer,-.095,pivot+cos(a)*outer),.041,.029,wood2)
  ell('brass pin',(0,-.121,pivot+.032),(.082,.035,.076),gold)
  torus('tassel ring',(0,0,pivot-.095),.058,.011,gold,(pi/2,0,0))
 elif i==6:
  ice=material('glacier blue ice','#8ed4e9',.16);bs=ice.node_tree.nodes.get('Principled BSDF');bs.inputs['Transmission Weight'].default_value=.53;bs.inputs['IOR'].default_value=1.31
  rounded('softened ice cube',(0,0,0),(.51,.48,.52),.12,ice)
  frost=material('air pockets','#d6f5ff',.29);rr=random.Random(53)
  for n in range(24):
   x,y,z=[rr.uniform(-.38,.38) for k in range(3)];r=rr.uniform(.011,.050);ell('air bubble',(x,y,z),(r,r*.8,r*1.3),frost)
  for j in range(3):line('trapped ice vein',[(-.14,-.39,.11),(-.07+j*.06,-.39,.03),(-.10+j*.09,-.35,-.09)],.008,frost)
 elif i==7:
  base=material('black EVA outsole','#282d2e',.66,0,.011,200);foot=material('moulded footbed','#393d3c',.8,0,.013,200);upper=material('matte rubber vamp','#272a29',.51,0,.014,215);ivory=material('off white bands','#ecebe3',.50,0,.008,200);rim=material('black edging','#202321',.48)
  right=[(.0,-1.36),(.23,-1.31),(.344,-1.18),(.377,-.94),(.369,-.73),(.368,-.50),(.383,-.29),(.436,-.04),(.49,.27),(.502,.62),(.474,.92),(.398,1.11),(.249,1.21),(.066,1.249),(.0,1.25)]
  outline=right+[(-x* .98,z-.051*(max(0,z))) for x,z in reversed(right[1:-1])]
  def shoe(name,scale,back,front,m):
   vs=[(x*scale,y,z*scale) for y in [front,back] for x,z in outline];n=len(outline);fs=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
   o=mesh(name,vs,fs,m,False);mod=o.modifiers.new('Tumbled EVA edge','BEVEL');mod.width=.042;mod.segments=4;o.modifiers.new('weighted normal','WEIGHTED_NORMAL')
  shoe('slipper sole',1,.14,-.035,base);shoe('footbed',.967,.0,-.075,foot)
  for z in [-1.07+.061*j for j in range(15)]:
   fraction=max(0,1-(abs((z+.65)/.78))**2)**.5;span=.267*fraction
   p=[(span*math.cos(t),-.084,z+.026*(math.cos(t)**2)) for t in [pi*j/16 for j in range(17)]]
   line('footbed moulding',p,.007,base)
  def band(name,zlo,zhi,m,offset=0):
   nn=30;vs=[];fs=[]
   for j in range(nn+1):
    u=-1+2*j/nn;arc=max(0,1-abs(u)**2.4)**.55;width=.476
    for z in [zlo,zhi]:
     posz=z+.074*u*u+.018*u
     vs.append((u*width,-.059-.342*arc-offset,posz))
   for j in range(nn):fs.append((j*2,j*2+1,j*2+3,j*2+2))
   o=mesh(name,vs,fs,m,True);sol=o.modifiers.new('vamp wall','SOLIDIFY');sol.thickness=.025;be=o.modifiers.new('Rounded binding','BEVEL');be.width=.009;be.segments=3
  band('single piece rubber vamp',.041,.797,upper)
  for z in [.172,.373,.574]:band('moulded ivory striped band',z,z+.094,ivory,.011)
  for z in [.041,.79]:band('vamp binding',z,z+.015,rim,.006)
  for j in range(12):
   z=-1.14+j*.18; stick('outsole tread',(-.20,.141,z),(.22,.145,z+.06),.017,.017,base)
 elif i==8:
  pages=[material('sheet tone '+str(k),col,.84) for k,col in enumerate(('#f9f7eb','#d8e1dd','#e8ece5'))];ink=material('printed ink','#495f70',.74);blue=material('teal print','#277e82',.74)
  for k in range(12):rounded('offset sheet',((k%3-1)*.016,-k*.009,((k*7)%5-2)*.009),(.66,.008,.88),.007,pages[k%3])
  y=-.116;rounded('header rule',(-.15,y,.54),(.32,.003,.027),.002,blue)
  for k in range(9):rounded('printed line',(-.05-(k%3)*.04,y,.38-k*.093),(.43-(k%3)*.04,.003,.007),.002,ink)
  clip=material('silver paperclip','#acb9be',.23,.9)
  path('bent wire clip',[(-.52,y-.01,.60),(-.52,y-.018,.84),(-.47,y-.018,.90),(-.42,y-.018,.84),(-.42,y-.018,.63),(-.46,y-.018,.58),(-.49,y-.018,.62),(-.49,y-.018,.80)],.012,clip)
 elif i==9:
  ox=material('oxblood executive grain leather','#652d31',.43,0,.010,212)
  spine=material('bound burgundy leather','#51292d',.45,0,.011,213)
  edge=material('dark lacquered board edges','#3c2528',.49)
  stitch=material('waxed saddle thread','#a26d59',.75,0,.002,150)
  brass=material('satin brass corner protectors','#b99552',.28,.63, .001,240)
  foil=material('gold stamped title','#e6ca83',.27,.46)
  cream=material('ivory approval forms','#eee6cf',.87,0,.004,175)
  pale=material('warm stacked leaves','#dcd3b9',.91)
  # z is long side, front is -y. Rounded board is padded; corner pieces are wrapped over the edge.
  rounded('rear case',(0,.112,0),(.85,.040,1.15),.039,spine)
  for q in range(8):
   shift=(q%3)*.006
   rounded('leaves of approval form',(.018+shift,.065-.014*q,-.005+shift),(.811,.009,1.099),.008,cream if q%3 else pale)
  rounded('front board edge',(0,-.076,0),(.853,.035,1.155),.030,edge)
  rounded('padded top cover',(0,-.104,0),(.845,.039,1.145),.038,ox)
  rounded('cloth hinge',(-.782,-.117,0),(.064,.043,1.137),.037,spine)
  path('scored hinge groove',[(-.694,-.142,-1.097),(-.692,-.141,-.5),(-.690,-.140,.4),(-.694,-.143,1.09)],.010,spine)
  # tiny uninterrupted individual saddle stitches
  for xx in [-.665,.775]:
   for j in range(43):
    a=-1.075+j*.051
    line('saddle stitch',[(xx,-.145,a),(xx+.001,-.146,a+.027)],.0045,stitch)
  for zz in [-1.074,1.078]:
   for j in range(28):
    x=-.65+j*.051
    line('saddle stitch',[(x,-.145,zz),(x+.028,-.146,zz)],.0045,stitch)
  for sx in [-1,1]:
   for sz in [-1,1]:
    x=.835*sx;z=1.141*sz
    outline=[(x,z),(x-.192*sx,z),(x,z-.192*sz)]
    verts=[(px,y,pz) for y in [-.158,-.118] for px,pz in outline]
    ob=mesh('rounded brass corner cap',verts,[(2,1,0),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],brass,False)
    bevel=ob.modifiers.new('eased brass edge','BEVEL');bevel.width=.011;bevel.segments=4;ob.modifiers.new('satin brass face normals','WEIGHTED_NORMAL')
    line('corner swage',[(x-.158*sx,-.162,z-.006*sz),(x-.006*sx,-.162,z-.158*sz)],.004,foil)
  # Genuine embossed Korean text. Noto Serif is distributed with the renderer.
  fontpath='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
  label=bpy.data.curves.new('gold foil 결 재','FONT')
  if os.path.exists(fontpath):label.font=bpy.data.fonts.load(fontpath)
  label.body='결 재';label.align_x='CENTER';label.align_y='CENTER';label.size=.384;label.extrude=.003;label.bevel_depth=.001
  title=bpy.data.objects.new('gold foil 결재',label);bpy.context.collection.objects.link(title);title.location=(.039,-.147,.33);title.rotation_euler=(pi/2,0,0);label.materials.append(foil)
  for z in [.082,.053]:
   line('subtle gold foil rule',[(-.24,-.146,z),(.318,-.146,z)],.004,brass)

def aim(obj,p):obj.rotation_euler=(Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
def render(i):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 build(i)
 geom=list(bpy.context.scene.objects)
 deps=bpy.context.evaluated_depsgraph_get();pts=[]
 for o in geom:
  ob=o.evaluated_get(deps)
  if ob.type in ['MESH','CURVE']:
   mesh=ob.to_mesh()
   if mesh:
    pts.extend([ob.matrix_world@v.co for v in mesh.vertices]);ob.to_mesh_clear()
 minz=min(v.z for v in pts);maxz=max(v.z for v in pts);mid=(0,0,(minz+maxz)*.5)
 def light(name,loc,power,radius,color):
  d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=radius;d.color=color;o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;aim(o,mid)
 light('large warmbox',(-3.7,-4.2,5.4),460,4.5,(1,.92,.83));light('cool fill',(3,-3,2),195,3.0,(.78,.90,1));light('rim',(1.4,2.6,4.1),480,3.2,(1,.91,.73));light('bounce',(0,-3,-2),64,3,(1,.87,.78))
 scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=64 if i in (6,9) else 18;scene.cycles.use_denoising=False;scene.cycles.max_bounces=3
 scene.render.threads_mode='FIXED';scene.render.threads=6
 scene.world=bpy.data.worlds.new('studio world');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.33,.34,.36,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.45
 scene.render.resolution_x=390;scene.render.resolution_y=390;scene.render.resolution_percentage=100;scene.render.film_transparent=True;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
 cam=bpy.data.cameras.new('Product lens');ob=bpy.data.objects.new('Product lens',cam);bpy.context.collection.objects.link(ob);scene.camera=ob;cam.type='ORTHO'
 # choose one scale for all frames, panel render tight then trim/resample with shared registration
 cam.ortho_scale=max(maxz-minz,max(v.x for v in pts)-min(v.x for v in pts))*1.12
 for k,ang in enumerate([-35,-20,-5,10,25]):
  # hammer bell and sole thickness shown clearly in neutral
  offset=38 if i==6 else 20 if i in (1,7,8) else 6
  a=(ang+offset)*pi/180
  pitch=(24 if i==6 else 13 if i!=7 else 11)*pi/180
  ob.location=(8*sin(a)*cos(pitch),-8*cos(a)*cos(pitch),mid[2]+8*sin(pitch));aim(ob,mid)
  scene.render.filepath=os.path.join(out,f'{i}_{k}.png');bpy.ops.render.render(write_still=True)
 print("Completed prop",i,flush=True)

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for i in (map(int,args) if args else range(10)):render(i)
