import {furnishHistory} from './history.js';
import {deck,aisle} from './interior.js';
import {exterior,scars,chiller} from './detail.js';
import {rooms,links,byId,spots} from './layout.js';
import {workshop} from './workshop.js';
import {fitOut, supplies} from './furnishings.js';
import {terrain, openAir} from './polar.js';
import {grotto} from './lake.js';

const PI=Math.PI, half=PI/2;
const steel=0x5d6969, trim=0x374649, rubber=0x19262b, zinc=0x9ca6a2, brass=0xcb9b5b;
const warm=0xffbc75, white=0xcbffef, blue=0xb7e6ff;
const finish = {
  mess:[0xc4c5ac,0x34615c,0x536061,warm],
  quarters:[0xc7bba2,0x776451,0x604e41,warm],
  radio:[0xc2c0ac,0x516063,0x565956,0xffdba6],
  med:[0xd6e0d9,0x64908c,0x688284,white],
  lab:[0xcddecf,0x426563,0x5b6b6d,white],
  gen:[0xb6b8aa,0x99432d,0x454947,warm],
  drill:[0xafb6b2,0xb06928,0x494e4d,blue],
  garage:[0xaca89e,0x71664a,0x4d565b,blue],
  cold:[0xc1cfce,0x587081,0x758384,blue],
  shop:[0xc2c3b4,0x5f6552,0x5c574e,0xffd596],
  tunnel:[0x859391,0x36434b,0x3c474c,0xff8844],
};
const dirs=[['n',0,0,-1],['s',PI,0,1],['e',-half,1,0],['w',half,-1,0]];

function architecture(b,r) {
  const {at,box,cyl,pipe,cable,decal,glow,light,shade,rand}=b;
  const [upper,lower,floor,lamp]=finish[r.id];
  const home=r.id==='mess'||r.id==='quarters', service=r.id==='tunnel';
  const lines = [0x8c3827,0x43595f,0x4d5754];
  // Insulated cassette floor with inset drainage channels around the perimeter.
  box(0,-.179,0,12.16,.291,12.16,floor,'deck');
  for(const [side,yaw,dx,dz] of dirs) at(0,0,0,yaw,()=>{
    const door=r.doors[side], target=rooms.find(t=>t.x===r.x+dx*16&&t.z===r.z+dz*16);
    const panels=door?[[-3.79,4.52],[3.79,4.52]]:[[0,12.12]];
    for (const [x,w] of panels) {
      // The exterior skin is a ribbed galvanised envelope separate from the inner wall.
      box(x,1.8,-6.075,w,3.8,.15,trim);
      box(x,2.38,-5.993,w,2.49,.05,upper);
      box(x,.59,-5.964,w,1.18,.09,lower);
      box(x,.095,-5.88,w,.19,.09,rubber);
      box(x,.23,-5.903,w,.046,.048,steel,'steel');
      box(x,1.17,-5.90,w,.092,.057,trim);
      box(x,1.245,-5.925,w,.035,.038,lower);
      box(x,3.28,-5.85,w,.19,.31,trim,'steel');
      box(x,.003,-5.55,w,.009,.08,steel,'steel');
      for (let j=0;j<w-1;j+=1.2) {
        const px=x-w/2+.5+j;
        box(px,2.26,-5.954,.015,2.03,.04,steel);
        box(px,.677,-5.906,.015,.85,.047,trim);
        box(px,2.67,-6.18,.09,2.04,.135,steel);
        box(px,.725,-6.18,.09,1.65,.135,steel);
        for (const h of [1.32,3.06]) cyl(px,h,-5.925,.025,.02,zinc,'steel',half,0,0,6);
      }
      for(let j=0;j<w/2;j++) {
        const p=x-w*.5+1+j*1.95;
        shade(p,.008,-5.88,4.6,1.64);
      }
      if(w>6) {
        for(const p of [-4.3,4.3]) box(p,1.8,-5.85,.19,3.6,.24,steel);
      }
      if(!home||w<6) {
        // Cable trays and expansion loops.
        pipe(x-w/2,2.98,-5.65,x+w/2,2.98,-5.65,.07,steel);
        pipe(x-w/2,3.13,-5.65,x+w/2,3.13,-5.65,.045,lines[1]);
        for(let l=x-w*.5+.7;l<x+w*.5;l+=1.8) {
          box(l,3.14,-5.65,.065,.63,.03,zinc,'steel');
          cyl(l,2.98,-5.65,.08,.105,rubber,'steel',0,0,half);
        }
      }
      scars(b,x,w,r);
      // A sealed, rim-frosted double window. Black gaskets, secondary frame and latches.
      const window=(!service&&r.id!=='cold'&&((!door&&side==='n')||(door&&x>0&&side==='w')||(side==='e'&&x<0)||(r.id==='mess'&&side==='n'&&x<0)));
      if(window) at(x,2.125,-5.89,0,()=>{
        box(0,0,0,2.55,1.31,.155,trim);
        box(0,0,.098,2.40,1.20,.055,zinc,'steel');
        box(0,0,.133,2.28,1.08,.04,rubber);
        box(0,0,.16,2.19,1.005,.028,0x698998,'glass');
        b.windowAt(0,0,.177,yaw,2.19,1.005);
        b.mark(0,0,.18,2.19,1.006,3,0xd1e4eb);
        glow(-.15,.06,.182,2.42,1.37,0x91c6e8,.28,0,0,'glint');
        for(let i=0;i<38;i++){
          const px=rand()*2.13-1.065;
          const h=rand()**3*.079+.01;
          box(px,-.49+h*.5,.176,.022+rand()*.07,h,.004,0xaabfc3,'snow');
        }
        for(const k of [-1,1]) {
          box(k*.37,0,.2,.042,1.04,.082,trim);
          box(k*1.12,-.05,.215,.062,.28,.074,steel);
          box(k*1.06,.02,.254,.17,.05,.05,zinc,'steel');
        }
        box(0,-.672,.13,2.61,.09,.38,zinc,'steel');
      });
    }
    if(r.id==='cold'&&side==='w')chiller(b);
    if(!door)return;
    if(target.outside)exterior(b,r);
    box(0,3.123,-6,3.15,1.112,.32,lower);
    for(const s of [-1,1]) {
      box(s*1.592,1.336,-5.975,.184,2.672,.405,rubber);
      box(s*1.578,1.335,-5.83,.121,2.67,.22,steel,'steel');
      box(s*1.548,1.33,-5.702,.064,2.65,.039,zinc,'steel');
      for(let k=0;k<4;k++)box(s*1.588,.356+k*.182,-5.708,.176,.075,.029,brass,'paint',0,0,.28);
      box(s*1.962,1.314,-5.75,.292,.48,.25,trim);
      box(s*1.962,1.312,-5.611,.223,.412,.034,steel,'steel');
      cyl(s*1.962,1.354,-5.572,.058,.068,0x942f22,'paint',half);
      box(s*1.962,1.197,-5.583,.071,.015,.014,0xff6327,'led',0,0,0,2);
      pipe(s*1.962,1.55,-5.78,s*1.962,3.24,-5.78,.023,rubber);
      box(s*1.38,.006,-4.58,.053,.008,2.65,brass);
    }
    box(0,2.593,-5.915,3.35,.17,.43,steel,'steel');
    box(0,2.938,-5.773,2.637,.49,.108,rubber);
    decal(0,2.94,-5.706,2.51,.439,target.name.toUpperCase(),'sign','#233634','#f6ebd7',0,0,0,'label',1.72);
    for(const s of [-1,1]) {
      box(s*1.474,2.94,-5.707,.119,.257,.122,0xff5022,'led',0,0,0,1.7);
      glow(s*1.474,2.94,-5.623,.77,.78,0xff4821,.4,0,0,'glint');
    }
    box(0,.01,-5.9,3.04,.025,.36,steel,'steel');
    for(let i=0;i<6;i++) decal((i-2.5)*.49,.024,-5.906,.492,.28,'','stripe',undefined,undefined,-half);
  });

  box(0,3.721,0,12.26,.224,12.26,service?trim:upper);
  box(0,3.87,0,12.44,.14,12.44,0xb7c9ce,'snow');
  for(let i=-5;i<=5;i+=2){
    box(0,3.52,i,12,.158,.096,steel);
    box(0,3.425,i,12,.053,.19,trim,'steel');
    if(Math.abs(i)>1)for(const s of [-1,1])box(s*5.53,3.135,i,.12,1.22,.13,steel,'steel',0,0,-s*.72);
  }
  for(const [j,x] of [-4.71,-4.45,3.45,3.72].entries()) {
    const radius=j%2?.054:.146;
    pipe(x,3.178,-5.82,x,3.178,5.82,radius,j===1?lines[0]:steel);
    for(const z of [-4.4,-1.7,1.7,4.4]) {
      cyl(x,3.178,z,radius+.019,.127,trim,'steel',half);
      box(x,3.352,z,.04,.48,.071,zinc,'steel');
    }
  }
  for(let i=0;i<3;i++) {
    const dx=.042*i;
    cable([[-5.8,3.22,-2.5],[-3.3,2.93+dx,-1.9],[-1.4,3.32,-1],[1.7,2.88+dx,-.82],[3.72,3.26,-.9],[5.87,3.19,-1.5]],.018,rubber);
  }
  for(const z of [-4.3,4.35]){
    // Slotted cable ladders below the transoms, with wrapped cable bundles.
    for(const s of [-1,1])box(0,3.126,z+s*.243,11.86,.132,.047,steel,'steel');
    for(let i=0;i<31;i++)box(-5.76+i*.382,3.071,z,.072,.031,.489,zinc,'steel');
    for(let i=0;i<4;i++)pipe(-5.78,3.167,z-.176+i*.101,5.78,3.167,z-.176+i*.101,.049,i===1?lines[0]:rubber);
    for(const x of [-4.016,-.284,3.925])box(x,3.321,z,.047,.427,.054,zinc);
  }
  for(const [x,z] of [[-1.837,-3.816],[2.242,3.559]]){
    box(x,3.578,z,1.478,.054,1.167,steel);
    box(x,3.536,z,1.353,.04,1.083,rubber);
    for(let i=-6;i<=6;i++)box(x+i*.101,3.512,z,.058,.056,1.061,zinc,'steel');
    b.mark(x,3.491,z,1.66,1.295,1,0x291e17,half);
  }
  // Diffusers and reflected pools around each row of strip lamps.
  for(const [x,z] of [[-2.68,-2.84],[2.65,2.68],[2.63,-2.8],[-2.65,2.75]])at(x,3.127,z,0,()=>{
    const c=home&&x<0&&z<0?0xffdda1:lamp;
    box(0,0,0,2.04,.123,.408,steel,'steel');
    box(0,-.073,0,1.93,.038,.373,upper);
    for(const s of [-1,1]){
      box(s*.81,.24,0,.033,.465,.023,trim);
      box(s*.956,-.106,0,.083,.1,.396,trim);
      box(0,-.122,s*.081,1.862,.069,.083,c,'lamp',0,0,0,3.9);
      glow(0,-.166,s*.156,3.36,.98,c,.19,0,s===1?0:PI);
    }
    glow(0,-.163,0,3.8,2.3,c,.25,half);
    glow(0,.071,0,3.85,2.2,c,.26,-half);
    light(0,-.468,0,c,(x*z>0?24:15));
  });
}

function linkWay(b,a,d) {
  const {at,box,pipe,glow,cyl,light}=b;
  const slope=(d.y-a.y)/4, len=4, open=a.outside||d.outside;
  const x=(a.x+d.x)/2,z=(a.z+d.z)/2;
  b.begin(a.id+'-'+d.id,x,z,'link');
  at(x,(a.y+d.y)/2,z,a.x===d.x?0:half,()=>{
    box(0,-.099,0,3.08,.19,len+.07,open?0xb7c6ce:0x505959,open?'snow':'deck');
    for(const s of [-1,1]){
      box(s*1.31,.012,0,.07,.015,len,open?zinc:brass);
      if(!open) {
        box(s*1.62,1.643,0,.22,3.28,len+.1,0x84918c);
        box(s*1.5,.687,0,.042,1.37,len,0x365352);
        pipe(s*1.31,2.395,-len/2,s*1.31,2.395,len/2,.081,steel);
      }
      pipe(s*1.375,.987,-len/2,s*1.375,.987,len/2,.045,brass);
      pipe(s*1.375,.487,-len/2,s*1.375,.487,len/2,.033,steel);
      for(const i of [-1,0,1]) {
        box(s*1.415,open?.5:1.425,i*1.53,.1,open?1:2.85,.149,trim);
        if(open) cyl(s*1.411,1.083,i*1.53,.05,.111,0xfe9931,'led');
      }
    }
    if(!open) {
      box(0,2.886,0,3.21,.16,len+.07,trim);
      for(const i of [-1,0,1]) box(0,2.678,i*1.53,3.12,.28,.149,steel);
      box(0,2.56,0,.64,.046,.18,0xffbb79,'led',0,0,0,2.4);
      glow(0,2.50,0,2.41,1.74,0xff6935,.33,half,0,'glint');
    }
    if(slope)for(let i=-10;i<=10;i++)box(0,.008,i*.19,2.67,.034,.058,rubber);
  },0,0,slope);
  b.finish();
}

export function makeWorld(scene) {
  const b=workshop(scene);
  for(const r of rooms) {
    b.begin(r.id,r.x,r.z);
    b.at(r.x,r.y,r.z,0,()=>{
      if(r.outside)openAir(b,r);
      else if(r.id==='cave')grotto(b,r);
      else {architecture(b,r); fitOut(b,r); furnishHistory(b,r); aisle(b,r); deck(b,r,finish[r.id][2]);}
    });
    b.finish();
  }
  for(const [a,d] of links) linkWay(b,byId[a],byId[d]);
  for(const p of spots.filter(s=>['food','medkit','battery','fuel','heater'].includes(s.id))) {
    b.begin(p.id,p.x,p.z,'loot');
    b.at(p.x,p.y,p.z,0,()=>supplies(b,p));
    b.finish();
  }
  terrain(b);
  const {materials:m,pieces,lights,solids}=b;
  let lastTime=0;
  function update({x=0,z=0,power=true,time=0,storm=0,calm=false,taken,operating=null,press=0,gust=storm,disturbance=0}) {
    Object.assign(b.state,{operating,press,gust,disturbance,calm});
    const dt=Math.max(0,Math.min(.1,time-lastTime));
    lastTime=time;
    for(const {node,motion,owner} of b.moving)if(owner.visible)motion(node,power,time,storm,dt);
    for(const {group,kind,id,x:cx,z:cz} of pieces){
      const dist=(x-cx)**2+(z-cz)**2;
      if(kind==='landscape'){group.visible=z<22&&((x-16)**2+z*z<15**2||x*x+(z-16)**2<15**2);continue;}
      if(kind==='loot'){group.visible=dist<300&&(!(taken?.has?.(id)??taken?.[id])||operating===id&&press>.16);continue;}
      const dx=Math.abs(cx-x),dz=Math.abs(cz-z);
      const far=dist>23**2;
      group.visible=dist<34**2 && (dx<10||dz<10||(!far&&kind==='link'));
      if(!group.visible)continue;
      for(const mesh of group.children) {
        if(!mesh.isMesh){mesh.visible=dist<17**2;continue;}
        const material=mesh.material;
        mesh.visible=dist<12.5**2||(dist<22**2?![m.wood,m.shade,m.halo,m.glint,m.crt,m.residue,m.cloth].includes(material):[m.paint,m.deck,m.lamp,m.snow].includes(material));
        mesh.castShadow=dist<11.5**2&&(material===m.paint||material===m.steel||material===m.wood);
      }
    }
    const blink=calm?0:Math.sin(47*time)*Math.sin(31*time);
    const scale=power?1+(Math.sin(time*.74)>.94?.23:.022)*blink:.019;
    m.lamp.color.setScalar(scale); m.crt.color.setScalar(power?1.18:.032);
    m.halo.opacity=power?.95:0;
    m.glint.opacity=.85+(storm*.09)*blink;
    m.led.color.setScalar(power?1:1.32);
  }
  return {lights,solids,update,windows:b.windows,controls:b.controls};
}











