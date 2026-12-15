import * as T from 'three';
import {randomStream} from './surfaces.js';
const {sin,cos,PI}=Math, hp=PI/2;
const steel=0x5d6866, bright=0xb3b4a5,black=0x182122,cream=0xd7ccaf,brass=0xb1813a,red=0x963c2b;
const pair=[-1,1];
const noise=(x,z)=>sin(.49*x+cos(z*2))*cos(z*.64)+.19*sin(3*x+2*z)+.127*cos(9.71*z-x*3.47);
export function deck(b,r,color){
  const rand=randomStream(76123+r.x*7+r.z*113);
  const local=b.solids.filter(s=>Math.abs(s.x-r.x)<6&&Math.abs(s.z-r.z)<6);
  // Worn traffic lanes catch the light; grime and contact occlusion accumulate
  // next to walls and under cabinets. Bake onto the mesh once, independent of UVs.
  const g=new T.PlaneGeometry(12.12,12.12,40,40);
  g.rotateX(-hp);
  const p=g.attributes.position,ao=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    let distance=2;
    for(const s of local){
      const dx=Math.abs(x+r.x-s.x)-s.w*.5,dz=Math.abs(z+r.z-s.z)-s.d*.5;
      distance=Math.min(distance,Math.max(dx,dz));
    }
    const a=1-.42*Math.max(0,1-Math.max(0,distance)*2);
    const traffic=Math.max(0,1-Math.min(Math.abs(x),Math.abs(z))*.6);
    ao.push(a*(.721+.24*traffic+.123*noise(x+r.x,z+r.z)+rand()*.097));
  }
  g.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
  b.add(g,0,-.001,0,1,1,1,color,'deck');
  for(let i=0;i<11;i++) {
    const x=rand()*9.6-4.8,z=rand()*9.6-4.8;
    b.mark(x,.004,z,rand()*1.64+.26,.235+rand()*.829,i%3?2:5,0x211d14,-hp,rand()*2.9);
  }
  const industrial=['gen','cold','shop','drill','tunnel','garage'].includes(r.id);
  if(industrial)for(const x of [-2.149,1.832]){
    b.box(x,.005,0,.104,.01,11.928,black);
    b.box(x,.011,0,.048,.01,11.926,steel,'steel');
    for(let i=-5;i<=5;i+=2){
      b.box(x,.012,i,.129,.013,.214,steel);
      b.cyl(x,.021,i,.037,.012,black,'steel',0,0,0,6);
    }
  }
}

export function aisle(b,r) {
  const {at,box,cyl,pipe,mark,decal,cable,rand}=b;
  const industrial=['drill','garage','gen','tunnel','shop'].includes(r.id);
  const utility=r.id==='lab'||r.id==='med'||r.id==='cold';
  // Thermal wrap on the wide pipe, banded at every sleeve joint.
  for(let j=0;j<13;j++){
    const z=-5.4+j*.88;
    cyl(-4.71,3.178,z,.163,.863,industrial?0x766951:0x9b9d8b,'paint',hp,0,0,14);
    cyl(-4.71,3.178,z-.397,.176,.057,bright,'steel',hp,0,0,12);
    cyl(-4.71,3.178,z+.379,.173,.027,black,'steel',hp,0,0,12);
  }
  if(industrial) {
    // Suspended chain hoist and travelling beam.
    const tx=r.id==='garage'?-1.27:r.id==='drill'?2.37:3.71;
    box(tx,2.964,0,.281,.247,11.79,brass);
    for(const s of pair)box(tx,2.964+s*.134,0,.374,.043,11.79,black);
    const tz=r.id==='drill'?-3.71:3.51;
    for(const s of pair)cyl(tx+s*.197,2.856,tz,.146,.069,steel,'steel',0,0,hp);
    b.joint(tx,2.809,tz,()=>{
      box(0,-.134,0,.391,.239,.368,brass);
      for(const s of pair){
        pipe(s*.086,-.194,-.026,s*.067,-.55,.026,.014,steel);
        for(let i=0;i<8;i++)box(s*.077,-.201-i*.048,0,.047,.049,.028,i%2?steel:black,'steel',0,i*.87);
      }
      cyl(0,-.619,0,.114,.122,brass,'steel',hp);
      cable([[0,-.677,0],[.051,-.797,0],[0,-.859,0],[-.094,-.822,0],[-.103,-.771,0]],.022,steel,'steel',9);
    },(n,p,t)=>{
      const f=b.state.calm?.017:.051+b.state.disturbance*.167+b.state.gust*.032;
      n.rotation.x=f*sin(2.61*t+tx);n.rotation.z=f*.676*cos(t*2.186);
    });
  }
  if(utility){
    for(const z of [-3.61,3.881]){
      box(0,3.089,z,11.727,.232,.493,0x778784,'steel');
      for(let j=-5;j<=5;j++){
        box(j,3.078,z,.049,.283,.563,0x354444);
        for(const s of pair)box(j,3.311,z+s*.243,.027,.557,.035,steel);
      }
    }
  }
  // An anchored wire flexes about its chord. Moving both ends would detach it.
  b.joint(0,3.362,-1.682,()=>{
    const sag=industrial?.756:.541;
    for(let j=0;j<3;j++){
      const d=j*.026;
      cable([[-5.66,0,d],[-4.021,-sag*.41-d,d],[-2.612,-sag-d,d],[0,-.104-d,d],[2.46,-sag*.78-d,d],[5.66,0,d]],.016,j===0?0x723427:black,'paint',23);
    }
    for(const [x,y] of [[-2.612,-sag],[2.46,-sag*.78]]){
      box(x,y-.038,.02,.133,.119,.122,black);
      box(x,y-.086,.02,.062,.047,.142,brass);
    }
  },(n,p,t)=>{
    n.rotation.x=(b.state.calm?.021:.051+.081*b.state.gust+.16*b.state.disturbance)*sin(t*3.821+r.x);
  });
  // Some rooms have thin rubber runners left behind by the previous shift.
  const rugs={quarters:[.67,-1.897,.099,0x7d4230],mess:[-3.177,-3.11,-.028,0x733727],
    med:[-3.5,2.661,.097,0x30605e],radio:[-2.5,-4.21,.029,0x595339]};
  if(rugs[r.id]){
    const [x,z,yaw,c]=rugs[r.id];
    at(x,0,z,yaw,()=>{
      box(0,.01,0,3.316,.012,2.343,c,'cloth');
      for(const s of pair)for(let k=0;k<4;k++){
        box(0,.017,s*(1.089-.046*k),3.161,.005,k===2?.061:.027,k%2?0xa38a5b:black,'cloth');
        box(s*(1.574-.045*k),.017,0,k===2?.06:.027,.005,1.989,k%2?black:0xa38a5b,'cloth');
      }
      for(let j=-6;j<=6;j++)for(const s of pair){
        box(j*.196,.019,s*.783,.091,.005,.089,0xbfa379,'cloth',0,.783);
      }
      mark(0,.024,0,3.37,2.39,1,0x1d1b14,-hp);
    });
  }
  for(const [side,yaw] of [['n',0],['s',PI],['w',hp],['e',-hp]]) {
    if(!r.doors[side])continue;
    at(0,0,0,yaw,()=>{
      // Worn warning strip and moisture at the threshold.
      mark(0,.026,-5.911,2.986,.308,1,black,-hp);
      mark(.329,.017,-4.946,1.989,.753,5,0x313129,-hp,.192);
      for(const s of pair){
        mark(s*1.963,1.292,-5.59,.204,.331,4,0x161715,0,0,s*.081);
        for(let j=0;j<4;j++)cyl(s*1.538,.173+j*.696,-5.678,.025,.02,steel,'steel',hp,0,0,6);
        for(const k of [-1,1])box(s*1.962+k*.09,1.066,-5.612,.069,.083,.061,steel);
      }
      // Fire points are mounted on the solid jamb; the walking line stays free.
      if((side==='n'||side==='w')&&r.id!=='tunnel') {
        const x=2.197;
        box(x,.669,-5.748,.358,.764,.147,black);
        cyl(x,.69,-5.621,.111,.577,red,'paint',0,0,0,14);
        for(const y of [.51,.91])cyl(x,y,-5.621,.117,.037,black);
        cyl(x,.992,-5.621,.111,.091,red,'paint',0,0,0,14,.32);
        box(x,1.07,-5.621,.222,.047,.054,steel);
        cable([[x,1.048,-5.621],[x+.146,1.081,-5.584],[x+.133,.771,-5.613]],.016,black);
        decal(x,.697,-5.499,.138,.216,'ВНИМАНИЕ','paper');
      }
    });
  }
}
