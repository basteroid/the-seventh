// The engineer’s fictional Kromka artefacts. Their luminous layers
// share one opaque PBR draw per visible prop, even with the small filaments.
import * as T from 'three';
import {gear} from './gear.js';
import {Tailor,TAU,clamp,randomSource} from './costume.js';

const {sin,cos,abs,min,max,exp,PI,sqrt}=Math;
const ivory=0xd2c3a2,marrow=0x9b785b,bark=0x403832,iron=0x586673,brass=0xb48b4b;
const tones=[0x72ffd5,0xff963b,0xff5b66,0x63cfff,0xf5a2e8,0x369eff,0x6ad4ff,0x64ffce,0xff5735,0x7ed7ff,0xb5a0ff];
const form=[0,1,2,3,0,3,2,3,3,3,3];
const profile=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i));

let veins;
function mineral(){
  if(veins)return veins;
  const n=128,pixels=new Uint8Array(n*n*4),rand=randomSource(16172);
  for(let i=0;i<n*n;i++){
    const u=i%n*TAU/n,v=(i/n|0)*TAU/n;
    const channel=.5+.5*cos(u*13+2.7*sin(v*4+sin(2*u))+cos(7*v)-5*v);
    pixels[4*i]=92+rand()*83+channel*68;
    pixels[4*i+1]=255*channel**7;
    pixels[4*i+2]=139+88*sin(3*v+cos(u*5))+rand()*26;
    pixels[4*i+3]=255;
  }
  veins=new T.DataTexture(pixels,n,n);
  veins.wrapS=veins.wrapT=T.RepeatWrapping;
  veins.generateMipmaps=true;
  veins.minFilter=T.LinearMipmapLinearFilter;veins.magFilter=T.LinearFilter;
  veins.needsUpdate=true;
  return veins;
}

function cast(slot,shape){
  const g=new Tailor(0x4709+slot);
  const end=shape(g);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(g.rgb,3));
  geo.setAttribute('elementKind',new T.Uint8BufferAttribute(g.layers,1));
  const shifts=new Int8Array(g.pos.length);
  if(g.shifts)shifts.set(g.shifts);
  geo.setAttribute('driftCell',new T.Int8BufferAttribute(shifts,3));
  geo.setIndex(g.ix);
  geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.5});
  const light={value:new T.Color(tones[slot])},pulse={value:new T.Vector4()};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uQuartz={value:mineral()};
    shader.uniforms.uTint=light;
    shader.uniforms.uPulse=pulse;
    shader.vertexShader='attribute float elementKind; attribute vec3 driftCell; uniform vec4 uPulse; varying vec4 vCell;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed+=driftCell*(.001*fract(uPulse.x*5.5));
        vCell=vec4(transformed,elementKind);`);
    shader.fragmentShader='varying vec4 vCell; uniform sampler2D uQuartz; uniform vec3 uTint; uniform vec4 uPulse;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 stCell=vec2(vCell.x+vCell.z*.63,vCell.y-vCell.z*.72);
        vec3 flaws=texture2D(uQuartz,stCell*3.23).rgb;
        float metalCell=1.-step(.3,abs(vCell.w-3.));
        float emberCell=1.-step(.3,abs(vCell.w-2.));
        float glassCell=1.-step(.3,abs(vCell.w-4.));
        float dotCell=step(4.5,vCell.w)*step(vCell.w-4.1,uPulse.w);
        float heart=.53+.47*sin(uPulse.x*3.85+vCell.y*14.-vCell.x*6.8+flaws.g);
        diffuseColor.rgb*=.57+.56*flaws.r+.14*flaws.b;
        diffuseColor.rgb+=uTint*(.08*glassCell*flaws.g+.03*emberCell);
      `)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=.052+.67*metalCell+.124*glassCell;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=.54+.17*flaws.g-.29*metalCell-.38*glassCell;`)
      .replace('#include <opaque_fragment>',`
        float rimCell=1.-saturate(dot(normal,normalize(vViewPosition)));
        float spark=emberCell*(.37+.49*heart+uPulse.y*2.7+uPulse.z*.5);
        if(vCell.w>7.5){
          float flow=sin(dot(vCell.xy,vec2(65.,-58.))+uPulse.x*24.);
          spark+=.28+(flow*.52+.52)*(.95+uPulse.y*3.);
        }
        spark+=glassCell*(.09+.18*heart+.47*flaws.g+.67*rimCell*rimCell)*(.7+uPulse.y);
        outgoingLight+=uTint*(spark+.075*rimCell*rimCell+dotCell*2.7);
        #include <opaque_fragment>`);
  };
  const mesh=new T.Mesh(geo,mat);
  mesh.name=gear[slot].name;mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.visible=false;
  return {mesh,pulse:pulse.value,end:new T.Vector3(...end)};
}

function rootstock(g,dark){
  g.zone=0;
  g.cord([[0,-.153,0,.033],[0,-.121,0,.023],[0,.117,0,.026],[0,.16,0,.03]],.026,dark,10);
  g.cord(profile(53,u=>[.026*cos(57*u),u*.208-.105,.026*sin(57*u),.005]),
    .005,0x765540,5);
  g.zone=3;
  for(const y of [-.118,.111])g.loop(0,y,0,.032,.032,.008,brass,13);
}

function splinter(g){
  rootstock(g,bark);
  // A pair of fused nacre crescents, intersected by a luminous growth line.
  const path=(u,off=0,z=0)=>{
    const a=PI*u;
    return [.026+.174*sin(a)+off*(.36+.7*sin(a))-.082*u*u,
      -.153+.691*u+.014*sin(3*a),z*sin(a)+.008*cos(3*a)];
  };
  g.zone=1;
  g.cord(profile(33,u=>[...path(u),.004+.052*sin(PI*u)**.49]),.04,ivory,11);
  for(const s of [-1,1]){
    g.cord(profile(22,u=>[...path(u,.024,s*.036),.003+.015*sin(PI*u)]),.013,marrow,6);
    g.zone=2;
    g.cord(profile(30,u=>[...path(u,-.018,s*.052),.003+.008*sin(PI*u)]),.009,0x369c8a,6);
    g.zone=1;
    for(let i=0;i<8;i++){
      const u=.085+i*.096;
      g.cord([[...path(u,.021,s*.033),.018],[...path(u+.036,.055,s*.025),.008],
        [...path(u+.083,.069,s*.024),.0008]],.01,ivory,6);
    }
  }
  g.zone=4;
  g.cord([[0,.071,0,.023],[.015,.147,0,.039],[.117,.287,0,.021],
    [.091,.346,0,.008],[.039,.407,0,.001]],.023,0x56b69d,8);
  g.zone=2;
  g.cord([[0,.102,0,.009],[.019,.202,0,.007],[.108,.349,0,.005],[.11,.418,0,.001]],
    .006,0x98ffe8,7);
  g.ball(.057,-.116,0,.048,.042,.049,0x529e84,9,6);
  return path(1);
}

function crystal(g,x,y,z,r,h,dx,dz,tone){
  const k=5+(g.rand()*3|0),phase=g.rand()*TAU;
  const spans=[.51,1,.87,.035],height=[0,.24,.77,1];
  // Each plane has its own normals so the ice catches small hard highlights.
  for(let j=0;j<k;j++){
    const t=g.rand();
    g.patch(1,3,tone,(u,v)=>{
      const i=Math.round(v*3),a=phase+(j+u)*TAU/k;
      const d=spans[i]*r,p=height[i];
      return [x+sin(a)*d+dx*p,y+h*p,z-cos(a)*d+dz*p,.51+.47*t+.18*p];
    });
  }
}
function peal(g){
  rootstock(g,bark);
  g.zone=3;
  g.cord([[0,.09,0,.026],[-.016,.214,0,.037],[0,.4,0,.045],[0,.47,0,.039]],.04,iron,10);
  g.box(0,.428,0,.162,.083,.086,0x554843,.24,16);
  g.zone=4;
  for(const s of [-1,1]){
    g.ball(s*.164,.428,0,.069,.096,.095,0xa45226,11,8,.64);
    g.zone=2;
    g.cord(profile(24,u=>[s*.166,.428+.097*cos(TAU*u*23/24),.097*sin(TAU*u*23/24)]),.009,0xff9638,6,true);
    g.zone=3;
    g.box(.012,.43,s*.084,.065,.074,.009,brass,.2);
    g.zone=4;
    g.ball(0,.433,s*.096,.054,.058,.031,0xe47531,9,5);
    for(let i=0;i<5;i++){
      const a=i/4*PI;
      crystal(g,.073*cos(a),.455,.051*s,.034,.06+.073*sin(a),.056*cos(a),.01*s,0xf6af63);
    }
  }
  g.zone=2;
  for(let i=0;i<4;i++)g.loop(0,.25+i*.026,0,.045,.045,.006,0xe36a28,12);
  return [0,.579,0];
}


// A closed procession of small crystalline scales. The indexed model stores
// one frame of travel per vertex in millimetres. Successive scales meet at
// the seam, so the loop needs neither new buffers nor individual draw calls.
function procession(g,n,curve,color){
  const first=g.pos.length;
  g.zone=8;
  g.shifts??=[];
  for(let i=0;i<n;i++)g.cord(curve(i/n),.012,color,6);
  const end=g.pos.length,stride=(end-first)/n;
  for(let i=first;i<end;i++){
    const next=i+stride<end?i+stride:i+stride-(end-first);
    g.shifts[i]=Math.round(1000*(g.pos[next]-g.pos[i]));
  }
}

function crown(g){
  rootstock(g,0x432628);
  // Twisted vertebral column growing into a scalloped half moon.
  g.zone=1;
  g.cord(profile(22,u=>[.05*sin(6*u),-.266+1.073*u,.024*cos(5*u),.021+.019*u]),
    .03,0x632837,10);
  for(let i=0;i<3;i++){
    const phase=i*TAU/3;
    g.zone=i===0?2:1;
    g.cord(profile(27,u=>{
      const r=.024+.018*u;
      return [.05*sin(6*u)+r*cos(phase+u*18),-.266+1.073*u,.024*cos(5*u)+r*sin(phase+u*18),
        i===0?.0048:.012];
    }),.009,i===0?0xbe3544:marrow,6);
  }
  const arc=(u,v=0,w=0)=>{
    const t=-.87+2.57*u,k=sin(u*PI)**.63;
    return [.31+(.426+.072*v*k)*sin(t),.586+(.37+.108*v*k)*cos(t),w*k+.024*sin(u*6)];
  };
  g.zone=1;
  g.cord(profile(35,u=>[...arc(u,.25),.003+.058*sin(PI*u)**.67]),.03,0x692332,10);
  for(const s of [-1,1]){
    g.zone=4;
    g.patch(30,8,0xb44e51,(u,v)=>[...arc(u,2*v-1,s*(.009+.033*sin(v*PI))),.67+.34*v],s>0);
    g.zone=2;
    g.cord(profile(28,u=>[...arc(u,-.93,s*.019),.0025+.009*sin(u*PI)]),.008,0xd64447,6);
    g.zone=1;
    for(let i=0;i<13;i++){
      const u=i/14;
      g.cord([[...arc(u,.19,s*.022),.018],[...arc(u+.043,-.19,s*.053),.014],
        [...arc(u+.088,-.71,s*.03),.005],[...arc(u+.091,-1.03,s*.018),.001]],
        .009,i%3?ivory:marrow,6);
    }
    for(let i=0;i<8;i++){
      const u=i/9;
      g.cord([[...arc(u,.34,s*.017),.029],[...arc(u+.017,.92,s*.015),.013],
        [...arc(u+.084,1.31,s*.008),.001]],.01,0x994d4a,6);
    }
  }
  g.zone=4;
  g.ball(.009,.796,-.007,.106,.091,.09,0x853330,13,9);
  procession(g,50,t=>{
    const a=2*t,u=a<=1?a:2-a,s=a<=1?1:-1;
    const point=(k,v,r)=>[...arc(clamp(u+k*s),s*v,.008),r];
    return [point(0,1.02,.013),point(.018,1.26,.021),point(.036,1.59,.002)];
  },0x9b5638);
  g.zone=3;
  for(let i=1;i<25;i++)g.ball(...arc(i/25,1.03),.019,.021,.023,brass,7,5,.67);
  return arc(1);
}

function flare(g){
  rootstock(g,bark);
  g.zone=3;
  g.box(.042,.183,-.028,.081,.21,.067,iron,.27,12);
  g.zone=3;
  g.loft([[-.063,.017,.017],[-.034,.057,.063],[.049,.057,.057],
    [.094,.086,.086],[.101,.061,.061]],0x607583,12);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    g.zone=3;
    g.cord(profile(14,u=>{
      const d=a+.48*sin(u*PI),r=.053+.119*sin(PI*u)**.77;
      return [r*cos(d),.04+.341*u,r*sin(d),.008+.012*sin(PI*u)];
    }),.019,i%2?iron:brass,7);
    g.zone=4;
    crystal(g,.077*sin(a),.31,.077*cos(a),.033,.135,.064*sin(a),.064*cos(a),0x579dc3);
  }
  g.zone=4;
  g.ball(0,.222,0,.118,.123,.119,0x3371a2,21,13);
  for(let i=0;i<3;i++){
    g.zone=2;
    g.cord(profile(35,u=>{
      const a=u*TAU*34/35,b=i*TAU/3;
      return [.143*cos(a)*sin(b)+.074*sin(a)*cos(b),.216+.12*sin(a),
        .143*cos(a)*cos(b)-.074*sin(a)*sin(b)];
    }),.0072,0x67cbe2,6,true);
  }
  g.zone=2;
  for(const y of [.109,.312,.369])g.loop(0,y,0,y===.312?.147:.104,y===.312?.147:.104,.006,0x82e0ff,28);
  g.ball(0,.392,0,.049,.043,.049,0xacdcff,12,8);
  // Three phosphor nodes echo the cells shown on the instrument panel.
  for(let n=0;n<3;n++){
    const a=1.07+(n-1)*.52;
    const x=.096*cos(a),z=.096*sin(a);
    g.zone=3;
    g.ball(x,.091,z,.028,.029,.026,bark,9,6);
    g.zone=5+n;
    g.ball(x*1.22,.094,z*1.22,.014,.014,.014,0x26373e,9,6);
  }
  return [0,.45,0];
}


// Luminous inlays echo the three cells in the field readout. A sigil travels
// around the outer ring in shader space without separate moving parts.
function runes(g,y,r){
  for(let i=0;i<3;i++){
    const a=1.09+(i-1)*.52;
    const x=r*cos(a),z=r*sin(a);
    g.zone=3;
    g.ball(x,y,z,.027,.024,.024,bark,8,5,.67);
    g.zone=5+i;
    g.ball(x*1.14,y,z*1.14,.015,.015,.015,0x243139,7,5,.58);
  }
}
function fang(g){
  rootstock(g,0x252127);
  g.zone=3;
  g.box(0,.091,0,.092,.029,.048,brass,.28);
  g.zone=1;
  g.cord([[0,-.116,0,.033],[-.068,-.125,0,.024],[-.092,-.069,0,.02],[-.078,.098,0,.012]],
    .025,ivory,8);
  for(const s of [-1,1]){
    g.zone=4;
    crystal(g,.032*s,.101,0,.051,.365,.039-.032*s,-.013,0xccacc0);
    g.zone=2;
    g.cord([[s*.046,.094,.015,.014],[s*.036,.181,.036,.011],[.011+s*.008,.357,.014,.006],[.039,.475,-.013,.001]],.01,0xbb73ad,6);
    g.zone=1;
    for(let i=0;i<4;i++){
      const k=i*.019;
      g.cord([[s*(.071-k),.103+i*.042,0,.02],[s*(.088-k),.127+i*.042,0,.015],
        [s*(.092-k),.168+i*.042,0,.001]],.019,ivory,7);
    }
  }
  return [.039,.475,-.013];
}

function tide(g){
  rootstock(g,iron);
  // A rippling lapis bell wrapped in oxidised copper kelp.
  g.zone=4;
  g.loft([[.045,.037,.037],[.115,.102,.102],[.225,.115,.115],[.384,.078,.078],
    [.531,.114,.114],[.558,.061,.061],[.57,.0001,.0001]],0x285173,18);
  for(let j=0;j<7;j++){
    const phase=j*TAU/7;
    g.zone=3;
    g.cord(profile(20,u=>{
      const a=phase+.8*sin(PI*u),r=.114+.061*sin(TAU*u);
      return [cos(a)*r,.101+.402*u,sin(a)*r,.013+.021*sin(u*PI)];
    }),.02,j%2?0xa57444:0x899e98,7);
    g.zone=8;
    g.cord(profile(18,u=>{
      const a=phase-.4*sin(PI*u),r=.113-.034*sin(PI*u);
      return [cos(a)*r,.16+.389*u,sin(a)*r];
    }),.008,0x37aadd,6);
    g.zone=4;
    crystal(g,.09*cos(phase),.492,.09*sin(phase),.031,.127+.028*sin(phase),.048*cos(phase),.048*sin(phase),0x6bb2da);
  }
  g.zone=2;
  for(let i=0;i<4;i++)g.loop(0,.374+.039*i,0,.091+i*.011,.091+i*.011,.009,0x298ec7,18);
  g.ball(0,.554,0,.076,.101,.076,0x4794cd,10,7);
  runes(g,.114,.148);
  return [0,.655,0];
}

function bison(g){
  rootstock(g,bark);
  g.zone=3;
  g.box(0,.139,0,.143,.126,.112,0xa66126,.36,16);
  g.box(0,.227,0,.157,.046,.124,0x3f454b,.28);
  g.zone=1;
  g.box(0,.462,0,.087,.306,.031,0x494447,.45,16);
  for(const s of [-1,1]){
    g.zone=3;
    g.cord([[s*.064,.135,0,.039],[s*.186,.109,0,.024],[s*.205,.154,0,.025],
      [s*.173,.32,0,.024],[s*.087,.332,0,.011]],.02,iron,8);
    g.zone=4;
    g.ball(0,.139,s*.107,.088,.083,.026,0x4b798c,14,7);
    g.zone=8;
    g.cord(profile(24,u=>[.068*cos(u*TAU*23/24),.14+.068*sin(u*TAU*23/24),s*.132]),.007,0x68bac8,6,true);
    g.cord([[.066,.258,s*.033],[.078,.639,s*.034],[.053,.75,s*.025],
      [0,.783,s*.022],[-.053,.75,s*.025],[-.078,.639,s*.034],[-.066,.258,s*.033]],.01,0x65b9c9,7);
  }
  procession(g,38,t=>{
    const a=TAU*t,x=sin(a),y=cos(a),edge=clamp(x*3.4,-1,1);
    const point=(d,r)=>[.08*edge+x*d+.017*y,.51+.266*y+y*d-.013*x,0,r];
    return [point(-.012,.022),point(.022,.024),point(.064,.002)];
  },0x92bece);
  return [0,.84,0];
}

function hail(g){
  rootstock(g,0x3b474a);
  g.zone=3;
  g.box(0,.222,0,.121,.196,.091,0x476669,.23,16);
  g.box(0,.471,0,.086,.173,.077,0x515355,.18,12);
  g.box(0,.627,0,.112,.049,.119,0x79968d,.28,12);
  for(const s of [-1,1]){
    g.zone=4;
    g.box(0,.248,s*.094,.099,.141,.02,0x316a7a,.2);
    for(let j=0;j<15;j++){
      const x=g.rand()*.146-.073,y=.119+g.rand()*.236;
      g.zone=j%4?1:2;
      crystal(g,x,y,s*.117,.013,.036,.011,-s*.005,0xaee2db);
    }
    g.zone=8;
    g.cord([[s*.101,.091,.065],[s*.117,.409,.081],[s*.067,.452,.086],[s*.067,.628,.086]],
      .009,0x63c7b9,6);
    g.zone=3;
    for(let i=0;i<5;i++)g.box(0,.415+i*.04,s*.084,.066,.013,.021,iron,.25,8);
    g.zone=4;
    crystal(g,s*.055,.65,0,.057,.086,-s*.013,0,0x92dacc);
  }
  g.zone=2;g.loop(0,.665,0,.112,.114,.008,0x5cdcb3,16,.47);
  runes(g,.086,.129);
  return [0,.736,0];
}

function rift(g){
  rootstock(g,bark);
  g.zone=4;
  g.ball(0,.186,0,.142,.16,.143,0x672620,20,13);
  for(let i=0;i<11;i++){
    const a=TAU*i/11;
    g.zone=1;
    g.cord(profile(14,u=>{
      const b=a+.67*sin(u*PI),r=.063+.104*sin(u*PI);
      return [r*cos(b),.033+.33*u,r*sin(b),.014+.037*sin(u*PI)];
    }),.025,i%2?0x60403b:0x322c34,6);
    g.zone=8;
    g.cord(profile(12,u=>{
      const b=a+.67*sin(u*PI)+.3,r=.064+.098*sin(u*PI);
      return [r*cos(b),.04+.305*u,r*sin(b),.009+.004*sin(u*PI)];
    }),.015,0xe5733b,6);
  }
  g.zone=2;
  g.ball(0,.349,0,.077,.062,.077,0xee6937,12,7);
  runes(g,.094,.177);
  return [0,.411,0];
}

function frost(g){
  rootstock(g,iron);
  g.zone=3;
  g.box(0,.181,0,.12,.143,.094,0x394251,.34,12);
  g.zone=4;
  g.box(0,.185,0,.093,.162,.124,0x478aa6,.26,16);
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      g.zone=8;
      g.cord([[0,.199,.126*s],[.111*cos(a),.199+.111*sin(a),.127*s]],.009,0xaecceb,6);
      g.zone=4;
      crystal(g,.11*cos(a),.29,.095*sin(a),.045,.107+.033*sin(a),.062*cos(a),.062*sin(a),0x9ec8e5);
    }
    g.zone=3;
    g.cord(profile(30,u=>[.117*sin(u*TAU*29/30),.199+.117*cos(u*TAU*29/30),.124*s]),.019,brass,7,true);
    g.zone=2;
    g.ball(0,.199,.136*s,.035,.035,.019,0x65b2df,9,5);
  }
  runes(g,.082,.141);
  return [0,.43,0];
}

function blizzard(g){
  rootstock(g,iron);
  g.zone=3;
  g.loft([[-.17,.071,.071],[-.15,.152,.152],[-.09,.169,.169],[.008,.126,.126],
    [.258,.144,.144],[.569,.153,.153],[.682,.202,.202],[.781,.214,.214],
    [.786,.152,.152],[.758,.01,.01]],0x4b5957,16,.78);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    g.zone=3;
    g.cord(profile(18,u=>{
      const r=.139+.047*sin(PI*u),b=a+1.6*u;
      return [cos(b)*r,.103+.562*u,sin(b)*r,.026+.012*sin(PI*u)];
    }),.035,i%2?brass:0x72817e,8);
    g.zone=8;
    g.cord(profile(18,u=>{
      const r=.158+.055*sin(PI*u),b=a+1.6*u;
      return [cos(b)*r,.103+.562*u,sin(b)*r];
    }),.01,0xbfb1dc,6);
    g.zone=4;
    crystal(g,.141*sin(a),.682,.141*cos(a),.059,.208,.082*sin(a),.082*cos(a),0x947fca);
  }
  for(const y of [-.087,-.051,.045,.649,.704,.741]){
    const r=y<0?.177:y<.09?.147:.204;
    g.zone=y===.704||y===-.051?2:3;
    g.loop(0,y,0,r,r,.016,iron,16,.81);
  }
  g.zone=2;
  g.ball(0,.758,0,.152,.077,.152,0x9670cd,16,8);
  runes(g,.093,.179);
  return [0,.89,0];
}

// Offsets refer to shoulder space in metres. The final two columns set the
// yaw and elevation of the object in actor space, independent of joint roll.
// Each row holds ready, gathering, contact and recovery silhouettes.
const moves=[
  [[.23,-.33,-.31,.91,.71],[.31,-.12,.07,1.31,.67],[-.13,-.11,-.618,.01,-.06],
    [-.22,-.23,-.51,-.29,-.45]],
  [[.23,-.23,-.38,.67,.67],[.33,.235,-.063,.74,1.74],[-.115,-.18,-.591,.06,-.34],
    [-.175,-.434,-.36,-.19,-.92]],
  [[.296,-.344,-.197,.48,1.14],[.46,-.03,.024,1.42,.372],
    [-.19,-.144,-.52,-.533,.09],[-.525,-.208,-.25,-1.62,-.13]],
  [[.18,-.19,-.365,.29,.26],[.18,-.123,-.273,.22,.07],
    [-.12,-.096,-.625,0,0],[.095,.026,-.426,.032,.334]]
];
const smooth=(x,a,b)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
const down=new T.Vector3(0,-1,0);

// Two joints accommodate the glove and its contents. All points stay local
// to the character so moving platforms and load transitions do not interfere.
function armature(arm){
  const upper=arm.shoulder,lower=arm.elbow;
  const aim=new T.Vector3(),axis=new T.Vector3(),mid=new T.Vector3(),end=new T.Vector3();
  const proximal=new T.Quaternion(),distal=new T.Quaternion();
  return (rotation,x,y,z,weight,raise)=>{
    const l=.288,r=.357;
    aim.set(x,y,z).applyQuaternion(rotation);
    const d=clamp(aim.length(),.159,l+r-.0002);
    aim.normalize();
    axis.set(arm.s*(.73+.46*raise),-.95+raise,.43).applyQuaternion(rotation);
    axis.addScaledVector(aim,-axis.dot(aim));
    if(axis.lengthSq()<1e-5)axis.set(0,0,1).addScaledVector(aim,-aim.z);
    const along=(l*l-r*r+d*d)/(2*d);
    mid.copy(aim).multiplyScalar(along).addScaledVector(axis.normalize(),sqrt(max(0,l*l-along*along)));
    end.copy(aim).multiplyScalar(d).sub(mid);
    proximal.setFromUnitVectors(down,mid.normalize());
    distal.setFromUnitVectors(down,end.normalize());
    upper.quaternion.slerp(proximal,weight);
    lower.quaternion.slerp(proximal.invert().multiply(distal),weight);
    arm.wrist.rotation.x*=1-weight;
    arm.wrist.rotation.z*=1-weight;
  };
}

function afterimage(root){
  const count=11,geo=new T.BufferGeometry(),ix=[];
  const data=new T.BufferAttribute(new Float32Array(count*6),3);
  const rgb=new T.BufferAttribute(new Float32Array(count*6),3);
  data.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',data);geo.setAttribute('color',rgb);
  for(let i=0;i<count;i++){
    const q=2*i,k=1-i/(count-1);
    rgb.setXYZ(q,k*k,k*k,k*k);
    rgb.setXYZ(q+1,0,0,0);
    if(i)ix.push(q-2,q-1,q,q-1,q,q+1);
  }
  geo.setIndex(ix);
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:.22,blending:T.AdditiveBlending,
    side:T.DoubleSide,depthWrite:false,vertexColors:true});
  mat.forceSinglePass=true;
  const strip=new T.Mesh(geo,mat);
  strip.name='Шлейф';strip.frustumCulled=false;strip.visible=false;
  root.add(strip);
  const edge=new T.Vector3(),near=new T.Vector3(),past=new T.Vector3(),inv=new T.Matrix4();
  let length=0,last=-1,previous=-1;
  return (tip,grip,slot,phase,sweep,dt)=>{
    if(phase<0||phase<previous||slot!==last||dt>.075||sweep<.008){
      length=0;strip.visible=false;previous=phase;last=slot;
      if(sweep<.008||phase<0)return;
    }
    previous=phase;last=slot;
    tip.getWorldPosition(edge);grip.getWorldPosition(near);
    inv.copy(root.matrixWorld).invert();
    edge.applyMatrix4(inv);near.applyMatrix4(inv);
    near.lerp(edge,form[slot]===2?.62:.33);
    if(length&&edge.distanceToSquared(past)>.92)length=0;
    data.array.copyWithin(6,0,data.array.length-6);
    data.setXYZ(0,edge.x,edge.y,edge.z);
    data.setXYZ(1,near.x,near.y,near.z);
    past.copy(edge);length=min(count,length+1);
    data.needsUpdate=true;
    geo.setDrawRange(0,(length-1)*6);
    mat.color.set(tones[slot]);mat.opacity=(form[slot]===2?.21:.27)*sweep;
    strip.visible=length>1;
  };
}

export function makeScuffle(root,hips,spine,head,arms,lamp){
  const rack=[splinter,peal,crown,flare,fang,tide,bison,hail,rift,frost,blizzard].map((model,i)=>cast(i,model));
  const grip=new T.Group(),tip=new T.Object3D();
  grip.name='Связь';tip.name='Свечение';grip.add(tip);
  arms[1].wrist.add(grip);
  grip.position.set(-.008,-.112,0);
  for(const entry of rack)grip.add(entry.mesh);
  const trail=afterimage(root);
  const left=armature(arms[0]),right=armature(arms[1]);
  const torso=new T.Quaternion(),inv=new T.Quaternion(),q=new T.Quaternion();
  const xx=new T.Vector3(),yy=new T.Vector3(),zz=new T.Vector3(),basis=new T.Matrix4();
  const handQ=new T.Quaternion();
  function turnPalm(l,amount){
    // Put the padded face of each glove forward at the crest of a shove,
    // with the fingers naturally lifted. The original bind weights are kept.
    const s=l.s;
    xx.set(0,.37*s,.929*s).normalize();yy.set(0,-.929,.37).normalize();zz.set(s,0,0);
    q.setFromRotationMatrix(basis.makeBasis(xx,yy,zz));
    handQ.copy(torso).multiply(l.shoulder.quaternion).multiply(l.elbow.quaternion)
      .invert().multiply(q);
    l.wrist.quaternion.slerp(handQ,amount);
  }
  const glow=new Float32Array(5);
  let equipped=-1,guard=0,dodge=0,wind=0,hit=0,pass=0,side=0,p=-1,variant=0,impact=0;
  let time=0,live=0,flinch=0,dt=0,brace=0,weight=0,charges=3;
  function prepare(step,state,gesture,climb){
    dt=step;
    const c=state.combat;
    const open=!!c&&!state.handTarget&&gesture<.065&&climb<.1;
    const slot=open&&Number.isInteger(c.slot)&&c.slot>=0&&c.slot<rack.length?c.slot:-1;
    if(slot!==equipped){
      if(equipped>=0)rack[equipped].mesh.visible=false;
      equipped=slot;
      if(slot>=0){
        const item=rack[slot];
        item.mesh.visible=true;
        tip.position.copy(item.end);
      }
      const wrist=arms[slot<0?1:0].wrist;
      if(lamp.parent!==wrist)wrist.add(lamp);
      lamp.position.x=slot<0?-.022:.022;
    }
    grip.visible=slot>=0;
    if(!open){
      live=guard=hit=wind=pass=dodge=flinch=brace=0;
      trail(tip,grip,-1,-1,0,dt);
      return 0;
    }
    const switchSpeed=dt?1-exp(-dt*21):1;
    live+=(Number(slot>=0)-live)*switchSpeed;
    time=c.time??state.time??0;
    flinch=clamp(+c.hit||0);
    p=c.phase??-1;
    if(slot<0)trail(tip,grip,-1,-1,0,dt);
    variant=c.variant|0;
    charges=clamp(c.charges??3,0,3);
    impact=clamp(c.impact??.5,.1,.9);
    const d=c.dodge??-1;
    side=clamp(c.side||0,-1,1);
    dodge=d<0?0:sin(PI*clamp(d))**.81;
    const k=impact*.59,release=impact+.276*(1-impact);
    wind=smooth(p,0,k)*(1-smooth(p,k,impact));
    hit=smooth(p,k,impact)*(1-smooth(p,impact,release));
    pass=smooth(p,impact,release)*(1-smooth(p,release,1));
    guard+=((c.guard?1:0)-guard)*switchSpeed;
    brace=guard*max(0,1-wind-hit-pass)*(1-dodge);
    weight=max(live,wind,hit,pass,brace,dodge);
    const mass=form[slot]===1?1:form[slot]===2?.61:.24;
    return clamp(live*(.087+.088*mass)+brace*.24+dodge*.613+wind*(.113+.183*mass)
      +hit*.191+pass*(.138+.21*mass)+.074*flinch);
  }

  function pose(pitch,moving,phase){
    if(equipped<0&&!dodge&&!flinch&&!brace&&!hit&&!wind&&!pass)return;
    const slot=form[max(equipped,0)],rows=moves[slot];
    const heavy=slot===1,round=slot===2,ranged=slot===3,reverse=variant===1;
    const direction=reverse?-1:1;
    const carry=equipped===5||equipped===7||equipped===10;
    const cycle=wind+hit+pass,rest=max(0,1-cycle);
    const sway=.048*rest*moving*sin(phase)+.013*sin(time*2.7);
    const windTwist=round?.87:heavy?.63:ranged?.25:.48;
    const followTwist=round?1.13:heavy?.81:ranged?.21:.47;
    const empty=equipped<0;
    const spin=carry?-.13*rest-.018*wind+.047*hit:empty?.044*direction*(wind-hit):(-windTwist*wind+hit*(ranged?.14:.43)+pass*followTwist)*direction;
    const slip=side*dodge;
    spine.rotation.y+=spin+.21*slip-.13*brace-.24*flinch;
    spine.rotation.x+=wind*(heavy?.145:-.075)-hit*(ranged?.037:.207)
      -pass*(heavy?.393:round?.179:.097)-.119*brace-.36*dodge+.192*flinch;
    spine.rotation.z+=.122*wind*direction-.133*pass*direction-.45*slip+.09*flinch;
    head.rotation.y-=.76*spin+.24*slip;
    head.rotation.z+=.24*slip;
    head.rotation.x+=.116*hit+.12*pass+.162*dodge;
    torso.copy(hips.quaternion).multiply(spine.quaternion);
    inv.copy(torso).invert();
    if(empty){
      const blend=clamp(wind+hit+pass+brace+dodge);
      const reach=.313+.326*hit+.173*pass-.119*dodge;
      const height=-.038-.084*wind-.082*pass-.26*dodge+.068*brace;
      const offset=.041+.047*hit-.185*dodge;
      left(inv,offset,height+.024*wind,-reach,blend,.54*wind);
      right(inv,-offset,height-.024*wind,-reach,blend,.54*wind);
      const palms=.45*wind+.95*hit+.59*pass+.14*brace;
      turnPalm(arms[0],palms);turnPalm(arms[1],palms);
      const r=arms[1];
      q.setFromAxisAngle(xx.set(1,0,0),pitch);
      lamp.quaternion.copy(torso).multiply(r.shoulder.quaternion).multiply(r.elbow.quaternion)
        .multiply(r.wrist.quaternion).invert().multiply(q);
      return;
    }
    for(let i=0;i<5;i++){
      glow[i]=rows[0][i]*rest+rows[1][i]*wind+rows[2][i]*hit+rows[3][i]*pass;
    }
    let [x,y,z,azimuth,elevation]=glow;
    if(heavy){
      y-=.13*rest;
      elevation-=.53*rest;
      azimuth+=.26*rest;
    }else if(ranged){
      x+=.059*rest;
      y+=.078*rest;
      elevation+=.20*rest;
    }
    if(carry){
      x=.135*rest+.013*wind-.076*hit-.032*pass;
      y=-.258*rest-.089*cycle+.015*pass;
      z=-.323*rest-.378*cycle-.12*hit;
      azimuth=.17*rest-.036*cycle;
      elevation=.234*rest+.021*pass;
      if(equipped===5){
        const flow=.5+.5*sin(time*27);
        z+=cycle*(.089*hit+.021*flow);
        y+=.033*flow*cycle;
      }
    }
    if(!ranged&&reverse){
      x+=(-.67*wind+.205*hit+.64*pass);
      z-=.386*wind+.127*pass;
      azimuth-=wind*2.33-hit*.48-pass*2.58;
    }
    if(!ranged&&variant===2){
      y+=.24*wind+.15*hit-.091*pass;
      elevation+=.47*wind+.11*hit-.087*pass;
    }
    if(ranged){
      y+=.56*sin(pitch)*(1-.41*wind);
      elevation+=pitch;
      z+=.115*(1-cos(pitch));
    }
    x+=sway+.131*dodge;
    y+=sway+.072*flinch;
    z+=.16*dodge;
    x+=(-.138-x)*brace;
    y+=(.017-y)*brace;
    z+=(-.385-z)*brace;
    azimuth+=(-.61-azimuth)*brace;
    elevation+=(1.08-elevation)*brace;
    const raise=.54*wind+.46*hit+.25*pass+.28*brace;
    right(inv,x,y,z,weight,raise);
    if(carry){
      left(inv,.246+.074*rest-.134*dodge+.094*brace,
        y-.079+.12*brace,z-.148+.049*hit,weight,.22+.38*brace);
    }else left(inv,-.065-.17*cycle-.064*dodge+.17*brace,
      -.23+.057*cycle+.27*brace+.11*dodge+.08*pitch,
      -.406+.28*pass+.23*hit-.089*brace,weight,.52*brace);
    const {shoulder,elbow,wrist}=arms[1];
    // Aim the model in actor space while keeping its origin inside the palm.
    xx.set(cos(azimuth),0,sin(azimuth));
    yy.set(sin(azimuth)*cos(elevation),sin(elevation),-cos(azimuth)*cos(elevation));
    zz.crossVectors(xx,yy);
    q.setFromRotationMatrix(basis.makeBasis(xx,yy,zz));
    grip.quaternion.copy(torso).multiply(shoulder.quaternion).multiply(elbow.quaternion)
      .multiply(wrist.quaternion).invert().multiply(q);
    if(equipped>=0){
      const l=arms[0];
      q.setFromAxisAngle(xx.set(1,0,0),pitch);
      lamp.quaternion.copy(torso).multiply(l.shoulder.quaternion).multiply(l.elbow.quaternion)
        .multiply(l.wrist.quaternion).invert().multiply(q);
      const flash=(equipped===5?.78*cycle:0)+.39*wind+hit+.37*pass;
      rack[equipped].pulse.set(time,flash,brace,charges);
      trail(tip,grip,equipped,p,ranged?0:hit+.67*pass,dt);
    }
  }
  return {prepare,pose,grip,tip,items:rack.map(item=>item.mesh),get active(){return equipped;}};
}
