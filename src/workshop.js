import * as T from 'three';
import { makeSurfaces,randomStream } from './surfaces.js';

// Small scene modeller. Assemble indexed, per-material buffers in room-local batches.
// Only the completed meshes reach the renderer (including several thousand fasteners).
export function workshop(scene) {
  const rand = randomStream(61765);
  const {materials,tile} = makeSurfaces();
  const solids = [], lights = [], pieces = [], moving = [];
  const PI = Math.PI, V=T.Vector3, M=T.Matrix4;
  const unitBox = new T.BoxGeometry(), unitPlane = new T.PlaneGeometry();
  const sphere = new T.SphereGeometry(1,12,8), cheapSphere = new T.SphereGeometry(1,7,5);
  const forms = new Map(), colours = new Map();
  const form = (key,fn) => {
    if(!forms.has(key)) forms.set(key,fn());
    return forms.get(key);
  };
  const color = c => {
    if(c?.isColor) return c;
    if(!colours.has(c)) colours.set(c,new T.Color(c));
    return colours.get(c);
  };
  let parent = new M(), batch = {}, group, bounds, tag;
  const axis = new V(0,1,0), a=new V(), b=new V(), v=new V(), nor=new V(), sc=new V();
  const euler = new T.Euler(), q = new T.Quaternion(), temp = new M(), mat = new M(), nmat = new T.Matrix3();
  const transform = (x,y,z,sx,sy,sz,rx,ry,rz) => {
    if(!rx?.isQuaternion) q.setFromEuler(euler.set(rx,ry,rz,'YXZ'));
    temp.compose(a.set(x,y,z),rx?.isQuaternion ? rx : q,sc.set(sx,sy,sz));
    return mat.multiplyMatrices(parent,temp);
  };
  const at = (x,y,z,yaw,fn,pitch=0,roll=0,slope=0) => {
    const saved=parent;
    parent=transform(x,y,z,1,1,1,pitch,yaw,roll).clone();
    if(slope) {
      // Shear the sloped corridor floor while retaining upright door jambs.
      const rise=new M();
      rise.elements[9]=slope;
      parent.multiply(rise);
    }
    fn();
    parent=saved;
  };
  function begin(id, x,z,kind='room') {
    batch = {};
    group = new T.Group(); group.name=id;
    pieces.push({id,x,z,kind,group});
    scene.add(group);
    bounds={x,z};
    tag=id;
  }
  // Register the exact contact point in station coordinates before local batching.
  const controls={}, windows=[], state={gust:0,disturbance:0,operating:null,press:0};
  function contact(id,x,y,z) {
    const p=new V(x,y,z).applyMatrix4(parent);
    controls[id]={x:p.x,y:p.y,z:p.z};
  }
  function windowAt(x,y,z,yaw,w,h){
    const p=new V(x,y,z).applyMatrix4(parent);
    windows.push({x:p.x,y:p.y,z:p.z,yaw,w,h,room:tag,meshName:tag+' / glass'});
  }
  // Mechanical contact has a short dead zone and a spring-damped return.
  function actuator(id,x,y,z,draw,move,rate=24) {
    let displacement=0,velocity=0;
    joint(x,y,z,draw,(node,power,time,storm,dt)=>{
      const u=state.operating===id?T.MathUtils.clamp((state.press-.035)/.86,0,1):0;
      const goal=u*u*(3-2*u);
      const n=Math.max(1,Math.ceil(dt*120)),step=dt/n;
      for(let j=0;j<n;j++){
        velocity+=(rate*rate*(goal-displacement)-1.51*rate*velocity)*step;
        displacement+=velocity*step;
      }
      move(node,T.MathUtils.clamp(displacement,0,1.016),power,time,dt);
    });
  }
  // Nested lightweight local batches for moving machine parts. Freeze the outer
  // transform but keep an independent pivot so rotations are always local.
  function joint(x,y,z,draw,motion) {
    const saved={batch,group,parent,bounds};
    const mount=new T.Group();
    mount.matrixAutoUpdate=false;
    mount.matrix.copy(transform(x,y,z,1,1,1,0,0,0));
    group.add(mount);
    batch={}; group=new T.Group(); parent=new M(); bounds={x:0,z:0};
    mount.add(group);
    draw();
    finish();
    moving.push({node:group,motion,owner:saved.group});
    ({batch,group,parent,bounds}=saved);
  }
  function finish() {
    for(const [name,data] of Object.entries(batch)) {
      const geo = new T.BufferGeometry();
      geo.setIndex(data.i);
      for(const [key,arr,k] of [['position',data.p,3],['normal',data.n,3],['color',data.c,3],['uv',data.u,2]]) {
        geo.setAttribute(key,new T.Float32BufferAttribute(arr,k));
      }
      geo.computeBoundingSphere();
      const mesh = new T.Mesh(geo,materials[name]);
      mesh.name = tag+' / '+name;
      mesh.matrixAutoUpdate=false;
      mesh.receiveShadow = !materials[name].isMeshBasicMaterial;
      mesh.castShadow = name==='paint'||name==='wood'||name==='steel';
      if(name==='shade')mesh.renderOrder=1;
      if(name==='halo'||name==='glint')mesh.renderOrder=2;
      group.add(mesh);
    }
    batch = {};
  }
  function add(shape,x,y,z,w,h,d,c,matName='paint',rx=0,ry=0,rz=0,rect,boost=1) {
    const data = batch[matName] ??= {i:[],p:[],c:[],u:[],n:[]};
    const offset=data.p.length/3, index=shape.index?.array, rgb=color(c);
    const {position,normal,uv}=shape.attributes;
    transform(x,y,z,w,h,d,rx,ry,rz);
    nmat.getNormalMatrix(mat);
    if(index) for(let j=0;j<index.length;j++) data.i.push(index[j]+offset);
    else for(let j=0;j<position.count;j++) data.i.push(j+offset);
    const useUV=!!rect||matName==='shade'||matName==='halo'||matName==='glint';
    const scale=matName==='deck'?.46:matName==='snow'?.31:matName==='wood'?.77:matName==='cloth'?1.66:.64;
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i).applyMatrix4(mat);
      nor.fromBufferAttribute(normal,i).applyNormalMatrix(nmat);
      data.p.push(v.x,v.y,v.z);
      data.n.push(nor.x,nor.y,nor.z);
      let value=boost;
      if(!materials[matName].isMeshBasicMaterial) {
        const edge=Math.max(Math.abs(v.x-bounds.x),Math.abs(v.z-bounds.z));
        const ao=1-.39*Math.min(1,Math.max(0,edge-4.88));
        const vertexShade=shape.attributes.ao?.getX(i)??1;
        value*=vertexShade*ao*(.9+.10*nor.y);
      }
      data.c.push(rgb.r*value,rgb.g*value,rgb.b*value);
      if(useUV) {
        let u=uv.getX(i), t=uv.getY(i);
        if(rect) {u=rect[0]+u*rect[2];t=rect[1]+t*rect[3];}
        data.u.push(u,t);
      } else {
        const nx=Math.abs(nor.x),ny=Math.abs(nor.y),nz=Math.abs(nor.z);
        data.u.push((nx>nz&&nx>ny?v.z:v.x)*scale, (ny>nx&&ny>nz?-v.z:v.y)*scale);
      }
    }
  }
  // Convert the outer vertices of a 3x3 grid on each face into a rounded bevel.
  // Normals are pre-scaled to account for the per-piece inverse-transpose matrix.
  function cabinetShape(w,h,d) {
    return form('round:'+w+':'+h+':'+d,()=>{
      const geo=new T.BoxGeometry(1,1,1,3,3,3);
      const pos=geo.attributes.position,n=geo.attributes.normal;
      const r=Math.min(.021,Math.min(w,h,d)*.13);
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
        const dir=new V(Math.abs(x)>.4?Math.sign(x):0,
          Math.abs(y)>.4?Math.sign(y):0,Math.abs(z)>.4?Math.sign(z):0).normalize();
        pos.setXYZ(i,Math.sign(x)*(.5-r/w)+dir.x*r/w,
          Math.sign(y)*(.5-r/h)+dir.y*r/h,Math.sign(z)*(.5-r/d)+dir.z*r/d);
        n.setXYZ(i,dir.x*w,dir.y*h,dir.z*d);
      }
      return geo;
    });
  }
  function box(x,y,z,w,h,d,c,m='paint',rx=0,ry=0,rz=0,boost=1) {
    const round=Math.min(w,h,d)>.111&&Math.max(w,h,d)<3.15&&(m==='paint'||m==='wood'||m==='steel');
    add(round?cabinetShape(w,h,d):unitBox,x,y,z,w,h,d,c,m,rx,ry,rz,null,boost);
  }
  function ball(x,y,z,w,h,d,c,m='paint',rx=0,ry=0,rz=0,boost=1) {
    add(Math.max(w,h,d)<.1?cheapSphere:sphere,x,y,z,w,h,d,c,m,rx,ry,rz,null,boost);
  }
  function cyl(x,y,z,r,h,c,m='steel',rx=0,ry=0,rz=0,segments=12,taper=1) {
    const geo=form('cy'+segments+':'+taper,()=>new T.CylinderGeometry(taper,1,1,segments));
    add(geo,x,y,z,r,h,r,c,m,rx,ry,rz);
  }
  function ring(x,y,z,r,t,c,m='steel',rx=0,ry=0,rz=0) {
    const geo=form('to'+(t/r),()=>new T.TorusGeometry(1,t/r,6,20));
    add(geo,x,y,z,r,r,r,c,m,rx,ry,rz);
  }
  function pipe(x,y,z,X,Y,Z,r,c,m='steel',n=9) {
    b.set(X-x,Y-y,Z-z);
    const len=b.length();
    if(len<.0001)return;
    q.setFromUnitVectors(axis,b.normalize());
    cyl((x+X)/2,(y+Y)/2,(z+Z)/2,r,len,c,m,q,0,0,n);
  }
  function cable(points,r,c,m='paint',steps=16) {
    const curve = new T.CatmullRomCurve3(points.map(([x,y,z])=>new V(x,y,z)));
    const shape = new T.TubeGeometry(curve,steps,r,5,false);
    add(shape,0,0,0,1,1,1,c,m);
  }
  function decal(x,y,z,w,h,text,type='sign',bg,fg,rx=0,ry=0,rz=0,m='label',boost=1) {
    const dial=type==='gauge';
    add(dial?form('dial',()=>new T.CircleGeometry(.65,20)):unitPlane,x,y,z,w,h,1,0xffffff,m,rx,ry,rz,tile(text,type,bg,fg),boost);
  }
  function mark(x,y,z,w,h,pattern,c,rx=0,ry=0,rz=0){
    const rect=[(pattern%3)/3+.002,Math.floor(pattern/3)===0?.504:.004,1/3-.004,.492];
    add(unitPlane,x,y,z,w,h,1,c,'residue',rx,ry,rz,rect);
  }
  function shade(x,y,z,w,d) {
    add(unitPlane,x,y,z,w,d,1,0xffffff,'shade',-PI/2);
  }
  function glow(x,y,z,w,h,c,boost=.4,rx=0,ry=0,m='halo') {
    add(unitPlane,x,y,z,w,h,1,c,m,rx,ry,0,null,boost);
  }
  function solid(x,y,z,w,h,d) {
    a.set(x,y,z).applyMatrix4(parent);
    const p = parent.elements;
    solids.push({x:a.x,z:a.z,y:a.y,w:Math.abs(p[0])*w+Math.abs(p[8])*d,h,d:Math.abs(p[2])*w+Math.abs(p[10])*d});
    if(y<.1) shade(x,y+.012,z,w*1.9+.36,d*2+.32);
  }
  function light(x,y,z,c,intensity) {
    a.set(x,y,z).applyMatrix4(parent);
    lights.push({x:a.x,y:a.y,z:a.z,color:c,intensity,room:tag});
  }
  return {begin,finish,add,at,joint,moving,solid,actuator,state,contact,controls,windows,windowAt,light,box,ball,cyl,pipe,ring,cable,decal,shade,glow,mark,
    materials,rand,solids,lights,pieces};
}






