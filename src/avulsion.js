// Torn garments stay attached to the ribs during the collapse. The limb on the
// opposite side still repeats a half-finished signal from its former owner.
import * as T from 'three';
import {TAU,clamp,randomSource} from './costume.js';
const {sin,cos,PI,abs,pow,max}=Math;
const ivory=0xe6c399,skin=0xc59680,tendon=0xbe8263,red=0x9b3632,deep=0x470e18,
  fat=0xc19662,lining=0x473639,cloth=0x34433d;
const path=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i));

function warning(g,thorax){
  const upper=g.bone('Надплечье',thorax,.239,.869,-.053);
  const mid=g.bone('Локоть',upper,.711,1.138,.061);
  const hand=g.bone('Ладонь',mid,.474,1.529,-.289);
  g.zone=0;
  g.bind(upper);
  for(let k=0;k<8;k++){
    const a=TAU*k/8,spine=k===2||k===7;
    const bundle=path(11,t=>{
      const w=.074+.073*sin(t*PI),h=a+.871*t;
      return [.216+.495*t,.893+.245*t+w*.51*cos(h),-.077+.138*t+w*sin(h)*.63,
        .034+.033*sin(t*PI)**1.5-.017*t];
    });
    g.cord(bundle,.05,spine?tendon:k%3?red:deep,7,false,j=>[mid,clamp(j*.23-1.6)]);
  }
  g.bind(mid);
  g.ball(.706,1.137,.061,.118,.123,.119,deep,13,9,.78);
  g.zone=1;
  g.ball(.744,1.157,.054,.084,.085,.089,tendon,11,7);
  for(let k=0;k<8;k++){
    const a=TAU*k/8;
    const bundle=path(13,t=>{
      const h=a+1.172*t,w=.056+.039*sin(PI*t)-.028*t;
      return [.704-.227*t+w*cos(h),1.142+.387*t+w*sin(h)*.68,.041-.341*t+w*sin(h),
        .042+.016*sin(t*PI)-.021*t];
    });
    g.zone=k%2?0:1;
    g.cord(bundle,.031,k===1||k===2?skin:k%2?red:tendon,7,false,j=>[hand,clamp((j-10)*.28)]);
    if(k<4)g.cord(bundle.map(([x,y,z,r],i)=>[x+r*.86,y,z-r*.45,.004+.003*sin(i/12*PI)]),.006,deep,5);
  }
  // Old wool cuff around the forearm, pulled out of the padded sleeve.
  g.zone=9;
  for(let k=0;k<7;k++){
    const t=.192+k*.028;
    g.cord(path(25,(_,i)=>{
      const h=i*TAU/25,r=.138+.014*sin(h*5)+.004*sin(k*2);
      return [.704-.227*t+r*cos(h),1.142+.387*t+r*(.739*sin(h)+.326*cos(h)),
        .041-.341*t+r*(.781*sin(h)-.264*cos(h)),.016];
    }),.017,k===4?0xa9a89a:k%2?cloth:lining,5,true);
  }
  g.bind(hand);g.zone=6;
  g.loft([[1.473,.033,.031,.507,-.254],[1.51,.063,.051,.486,-.281],[1.57,.087,.051,.476,-.315],
    [1.617,.102,.049,.46,-.331],[1.678,.092,.043,.461,-.346],[1.712,.071,.031,.468,-.347],
    [1.724,.018,.016,.455,-.347]],skin,18,.81,(p,a,u,v,j)=>{
      p[2]+=.003*sin(a*8+j);p[3]*=.87+.23*g.rand();
    });
  const digits=[];
  for(let k=0;k<5;k++){
    const thumb=k===0,x=thumb?.397:.463+(k-2.5)*.043,y=thumb?1.57:1.689-.013*abs(k-2);
    const z=thumb?-.324:-.34,dx=thumb?-.104:(k-2.62)*.048,L=[.13,.207,.239,.191,.157][k];
    const bend=g.bone('Фаланга',hand,x+dx*.44,y+L*.49,z-.018);
    digits.push(bend);
    g.bind(hand);
    const pts=path(12,(t,i)=>{
      const f=sin(t*PI),bulge=i===3||i===7?.003:0;
      return [x+dx*t-.008*f,y+L*(t-.073*t*t),z-.017*t-.095*t**3+.018*f,
        (.022+bulge-k*.0006)*(1-.18*t)*(i===11?.26:1)];
    });
    const bone=j=>[bend,clamp((j-3)*.286)];
    g.zone=6;
    g.cord(pts,.019,thumb?tendon:skin,8,false,bone);
    g.zone=1;
    g.cord(pts.map(([x,y,z,r])=>[x,y,z+r,.0027]),.003,tendon,4,false,bone);
    g.bind(bend);g.zone=3;
    const [nx,ny,nz]=pts[10];
    g.ball(nx,ny+.013,nz,.013,.005,.018,ivory,8,5);
    g.bind(hand);g.zone=1;
    g.cord([[.481,1.527,-.334,.006],[x+.009,1.61,-.374,.004],[x,y,-.378,.003]],.005,red,4);
  }
  return {upper,mid,hand,digits};
}

function jacket(g,thorax,s){
  const x=s*.253,y=.951,z=-.201;
  const shoulder=g.bone('Подкладка',thorax,x,y,z);
  const flap=g.bone('Нижний край',shoulder,x+s*.16,y-.237,z);
  g.bind(shoulder);g.zone=9;
  const cover=(u,v)=>{
    const a=.27+u*2.186;
    const split=.047*sin(31*u)+.023*sin(67*u)+.028*cos(119*u);
    const puff=.028*cos(27*v+.417*sin(18*u));
    const r=.446-.16*(1-v)**3+.109*v+.037*sin(17*u+v*5)*v+puff;
    const h=(s<0?.683:.527)+split;
    return [s*r*sin(a),1.052-h*v+.048*cos(4*a+v)-.041*sin(11*u)*v,
      -.025-.542*cos(a)-.071*sin(14*u+v*3)*v+.054*v+.021*cos(31*v),
      .912+.16*cos(v*27)-.23*v,flap,clamp((v-.149)*1.44)];
  };
  const n=28,m=17;
  g.patch(n,m,s>0?cloth:0x433937,cover,s>0);
  g.patch(n,m,lining,(u,v)=>{
    const p=cover(u,v);p[0]-=s*.006;return p;
  },s<0);
  for(const v of [.112,.549])g.patch(25,2,v<.3?0x99805c:0xafa99a,(u,t)=>{
    const p=cover(u,v+t*.049);p[0]+=s*.011;p[2]-=.007;return p;
  },s>0);
  g.cord(path(24,t=>{
    const [x,y,z]=cover(.01,t);
    return [x,y,z,.014];
  }),.016,0x151d1d,6,false,j=>[flap,clamp((j/23-.149)*1.44)]);
  for(let i=0;i<42;i++){
    const v=i/42,[x0,y0,z0]=cover(.013,v);
    g.cord([[x0,y0,z0-.009,.005],[x0+s*.021,y0,z0-.017,.004]],.005,0xb3a281,4,false,()=>[flap,clamp((v-.149)*1.44)]);
  }
  for(let i=0;i<114;i++){
    const u=g.rand(),v=i<52?0:1;
    g.bind(v?flap:shoulder);
    const [px,py,pz]=cover(u,v);
    const l=.016+g.rand()*.043;
    g.strand(px,py,pz,.031*s,(v?-1:1)*l,-.023+.041*g.rand(),.007,i%2?0xb2a490:0x877466);
  }
  return {s,shoulder,flap};
}

export function remnants(g,thorax){
  const signal=warning(g,thorax);
  const clothes=[jacket(g,thorax,-1),jacket(g,thorax,1)];
  return {signal,clothes};
}

// One instanced draw only during a breach. Drops follow short ballistic arcs,
// spread briefly across the deck, then dissipate. No persistent scene debris.
export function droplets(root){
  const count=82,rand=randomSource(7712);
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshStandardMaterial({roughness:.217,metalness:.012}),count);
  mesh.name='Разрыв';mesh.visible=false;
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.matrixAutoUpdate=false;
  const origin=new T.Matrix4();
  let prev=2;
  root.add(mesh);
  const dummy=new T.Object3D(),color=new T.Color();
  const drops=Array.from({length:count},(_,i)=>{
    const angle=TAU*rand(),speed=.31+rand()**1.5*2.71,large=i%11===0;
    mesh.setColorAt(i,color.set(i%4?0x70212c:i%8?0xb68c79:0x381723));
    return {a:angle,x:.11*cos(angle),y:.88+rand()*.63,z:-.263+.21*rand(),
      vx:speed*cos(angle),vy:.27+rand()*2.36,vz:speed*sin(angle),
      r:(large?.012:.002)+.009*rand(),delay:i%3?.211+rand()*.094:.463+rand()*.096};
  });
  return (burst,activated)=>{
    mesh.visible=activated&&burst>.21&&burst<1;
    if(!mesh.visible){prev=2;return;}
    if(prev>burst)origin.copy(root.matrixWorld);
    prev=burst;
    // Remain in the inertial frame at rupture, even if the body turns.
    mesh.matrix.copy(root.matrixWorld).invert().multiply(origin);
    mesh.matrixWorldNeedsUpdate=true;
    for(let i=0;i<drops.length;i++){
      const d=drops[i],t=max(0,(burst-d.delay)*1.6),h=d.y+t*(d.vy-4.905*t);
      const r=d.r*clamp(t*16)*clamp((1-burst)*6);
      const impact=(d.vy+Math.sqrt(d.vy*d.vy+19.62*d.y))/9.81;
      const life=Math.min(impact,t);
      const x=d.x+life*d.vx,z=d.z+life*d.vz;
      dummy.position.set(x,max(.009,h),z);
      if(h>.015){
        dummy.rotation.set(0,-d.a,Math.atan2(d.vy-9.81*t,Math.hypot(d.vx,d.vz)));
        dummy.scale.set(r*(1.14+abs(d.vy-9.81*t)*.51),r,r*.83);
      }else{
        dummy.rotation.set(0,-d.a,0);
        dummy.scale.set(r*2.1,r*.199,r*1.41);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}
