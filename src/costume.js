// All dimensions are metres, in the bind pose. Surfaces are indexed and
// combined while they are made: the whole dressed figure is one skinned draw.
import * as T from 'three';

export const TAU = Math.PI * 2;
const { abs, sin, cos, sign, pow, min, max } = Math;
export const clamp = (x, a=0, b=1) => max(a, min(b,x));
export function randomSource(seed) {
  let k = seed | 0;
  return () => {
    k = (Math.imul(k, 1664525) + 1013904223) | 0;
    return (k >>> 0) / 4294967296;
  };
}
const color = new T.Color();
const rounded = (x, p) => p === 1 ? x : sign(x)*pow(abs(x),p);

let tweed;
function weave() {
  if (tweed) return tweed;
  // Crossed yarn with periodic pilling, thread highlights and dye variation.
  const N=512, pixels=new Uint8Array(N*N*4), rand=randomSource(17393);
  const grids=[4,8,16,32,64,128].map(n=>Float32Array.from({length:n*n},rand));
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    let m=222+rand()*22;
    for(let i=0;i<grids.length;i++){
      const n=4<<i, a=x*n/N, b=y*n/N, u=a|0, v=b|0, tx=a-u, ty=b-v;
      const grid=grids[i], right=(u+1)%n, next=((v+1)%n)*n;
      const r=grid[v*n+u]*(1-tx)+grid[v*n+right]*tx;
      const s=grid[next+u]*(1-tx)+grid[next+right]*tx;
      m+=(r*(1-ty)+s*ty-.5)*(28-2*i);
    }
    m-=((x>>2 ^ y>>2)&1) ? (x%4===0 ? 44:0) : (y%4===0 ? 44:0);
    const o=(y*N+x)*4;
    pixels[o]=pixels[o+1]=pixels[o+2]=clamp(m,0,255);
    // The alpha plane stores a separate, coarse pattern for ingrained grease,
    // snow adhesion and abrasion, sampled in the actor material.
    pixels[o+3]=clamp(128+(m-220)*2.65,0,255);
  }
  tweed=new T.DataTexture(pixels,N,N);
  tweed.wrapS=tweed.wrapT=T.RepeatWrapping;
  tweed.generateMipmaps=true;
  tweed.minFilter=T.LinearMipmapLinearFilter;
  tweed.magFilter=T.LinearFilter;
  tweed.anisotropy=4;
  tweed.needsUpdate=true;
  return tweed;
}

export class Tailor {
  constructor(seed) {
    this.rand=randomSource(seed);
    this.pos=[]; this.rgb=[]; this.uv=[]; this.ix=[];
    this.skin=[]; this.weights=[]; this.bones=[];
    this.root=new T.Group();
    this.current=0;this.zone=0;this.layers=[];
  }
  bone(name, parent, x,y,z) {
    const b=new T.Bone();
    b.name=name;
    b.index=this.bones.length;
    this.bones.push(b);
    b.origin=new T.Vector3(x,y,z);
    b.position.copy(b.origin);
    if(parent) b.position.sub(parent.origin);
    (parent || this.root).add(b);
    this.current=b.index;
    return b;
  }
  bind(b) { this.current=b.index; }
  vertex(x,y,z,shade=1,other=0,amount=0) {
    this.pos.push(x,y,z);
    this.layers.push(this.zone);
    this.rgb.push(color.r*shade,color.g*shade,color.b*shade);
    this.uv.push(2.2*(x+.72*z),2.2*(y-.52*z));
    this.skin.push(this.current,other,0,0);
    this.weights.push(1-amount,amount,0,0);
  }
  // Parametric skin strips. Callbacks return [x,y,z,shade,secondary,amount].
  patch(n,m,tone,point,flip=false) {
    color.set(tone);
    const start=this.pos.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,shade=1,bone,weight=0]=point(i/n,j/m);
      this.vertex(x,y,z,shade,bone?.index||0,weight);
      if(!i||!j)continue;
      const d=start+j*(n+1)+i,a=d-n-2,b=a+1,c=d-1;
      if(flip)this.ix.push(a,b,c,c,b,d);
      else this.ix.push(a,c,b,c,d,b);
    }
  }
  // Rows: [height, x radius, z radius, centre x, centre z, ambient,
  //        secondary bone, blend]. Optional callback sculpts individual vertices.
  loft(rows, tone, n=18, power=1, sculpt) {
    color.set(tone);
    const start=this.pos.length/3;
    for(let j=0;j<rows.length;j++){
      const [y,rx,rz,x=0,z=0,value=1,other,weight=0]=rows[j];
      for(let i=0;i<n;i++) {
        const a=i*TAU/n, u=sin(a),v=cos(a);
        const p=[x+rx*rounded(u,power),y,z-rz*rounded(v,power),value];
        if(sculpt)sculpt(p,a,u,v,j);
        this.vertex(...p,other?.index||0,weight);
        if(j) {
          const b=start+(j-1)*n+i, c=start+(j-1)*n+(i+1)%n;
          this.ix.push(b,b+n,c, c,b+n,c+n);
        }
      }
    }
  }
  ball(x,y,z,rx,ry,rz,tone,n=10,l=6,power=1,sculpt) {
    const rows=[];
    for(let j=0;j<=l;j++){
      const a=(j/l-.5)*Math.PI, r=Math.max(.003,cos(a));
      rows.push([y+ry*rounded(sin(a),power),rx*r,rz*r,x,z,.88+.12*sin(a)]);
    }
    this.loft(rows,tone,n,power,sculpt);
  }
  // Bevelled fabric pockets, leather straps, buckles and hardware.
  box(x,y,z,rx,ry,rz,tone,r=.11,n=12,sculpt) {
    const d=min(rx,ry,rz)*r*1.6;
    this.loft([
      [y-ry, .0001,.0001,x,z,.65],
      [y-ry,rx-d,rz-d,x,z,.69],
      [y-ry+d,rx,rz,x,z,.88],
      [y+ry-d,rx,rz,x,z,1],
      [y+ry,rx-d,rz-d,x,z,1.08],
      [y+ry,.0001,.0001,x,z,1.08],
    ],tone,n,r,sculpt);
  }
  // Parallel transport keeps tapered sweeps continuous around sharp bends.
  cord(points, radius, tone, n=6, closed=false, blend) {
    color.set(tone);
    const start=this.pos.length/3, m=points.length;
    const axis=new T.Vector3(1,0,0), t=new T.Vector3(), b=new T.Vector3(), d=new T.Vector3();
    for(let j=0;j<m;j++) {
      const p=points[j], a=points[j===0?(closed?m-1:0):j-1], c=points[j===m-1?(closed?0:j):j+1];
      t.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]).normalize();
      if(abs(axis.dot(t))>.985)axis.set(abs(t.z)<.9?0:1,0,abs(t.z)<.9?1:0);
      axis.addScaledVector(t,-axis.dot(t)).normalize();
      b.crossVectors(t,axis).normalize();
      const w=blend?.(j);
      for(let i=0;i<n;i++){
        const angle=i*TAU/n;
        d.copy(axis).multiplyScalar(cos(angle)).addScaledVector(b,sin(angle)).multiplyScalar(p[3]??radius);
        this.vertex(p[0]+d.x,p[1]+d.y,p[2]+d.z,(p[4]??1)*(.93+.07*sin(angle)),w?.[0]?.index||0,w?.[1]||0);
        if(j||closed){
          const a0=start+((j+m-1)%m)*n, a1=start+j*n, k=(i+1)%n;
          this.ix.push(a0+i,a0+k,a1+i,a1+i,a0+k,a1+k);
        }
      }
    }
  }
  loop(x,y,z,rx,rz,r,tone,n=28,p=1) {
    this.cord(Array.from({length:n},(_,i)=>[x+rx*rounded(sin(i*TAU/n),p),y,z-rz*rounded(cos(i*TAU/n),p)]),r,tone,5,true);
  }
  // Individual tapering fibres. A triangular section stays visible in profile.
  strand(x,y,z,dx,dy,dz,r,tone,value=1) {
    color.set(tone);
    const i=this.pos.length/3;
    this.vertex(x-r,y,z-.4*r,value*.58);
    this.vertex(x+r,y,z-.4*r,value*.85);
    this.vertex(x,y,z+r,value);
    this.vertex(x+dx,y+dy,z+dz,value*1.23);
    this.ix.push(i,i+1,i+3,i+1,i+2,i+3,i+2,i,i+3);
  }
  finish(material) {
    const geo=new T.BufferGeometry();
    geo.setIndex(this.ix);
    geo.setAttribute('layerKind',new T.Uint8BufferAttribute(this.layers,1));
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.skin,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4));
    geo.computeVertexNormals();
    const mat=material||new T.MeshStandardMaterial({map:weave(),bumpMap:tweed,bumpScale:.0026,roughness:.88,vertexColors:true});
    const mesh=new T.SkinnedMesh(geo,mat);
    mesh.name='Покров';
    mesh.castShadow=mesh.receiveShadow=true;
    this.root.add(mesh);
    this.root.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(this.bones));
    // The duplicate can be replaced when a saved shift uses another identity.
    // Release its GPU-owned joint texture and private props with the skin.
    const root=this.root;
    geo.addEventListener('dispose',()=>{
      mesh.skeleton.dispose();
      root.traverse(o=>{
        if(o===mesh||(!o.isMesh&&!o.isSprite))return;
        if(!o.isSprite)o.geometry?.dispose();
        if(o.material.map?.isCanvasTexture)o.material.map.dispose();
        o.material.dispose();
      });
    });
    // Conservative bounds include steps and reaching arms.
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),material?3.8:1.55);
    return mesh;
  }
}
