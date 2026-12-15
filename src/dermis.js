import * as T from 'three';
import {clamp,randomSource,TAU} from './costume.js';

const {sin,cos,abs,min,max,exp,PI}=Math;
const asByte=x=>255*clamp(x);
const g=(x,r)=>exp(-(x*x)/(r*r));

function coat(data,n,repeated){
  const map=new T.DataTexture(data,n,n);
  if(repeated)map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

function field(size,rng){
  const samples=Float32Array.from({length:size*size},rng);
  return (u,v)=>{
    const x=(u+2)*size,y=(v+2)*size,a=x|0,b=y|0;
    const dx=x-a,dy=y-b,X=a%size,Y=b%size,t=Y*size,l=(Y+1)%size*size,r=(X+1)%size;
    const h=samples[t+X]*(1-dx)+samples[t+r]*dx;
    const k=samples[l+X]*(1-dx)+samples[l+r]*dx;
    return h+(k-h)*dy;
  };
}

// A tile contains four different signals. The coarse bias of the yarn is
// independent of the sub-millimetre weave already in the material.
let drill;
function wrinkles(){
  if(drill)return drill;
  const n=384,data=new Uint8Array(n*n*4),rand=randomSource(0xb3347);
  const a=field(5,rand),b=field(13,rand),c=field(39,rand),d=field(161,rand);
  for(let i=0;i<n*n;i++){
    const u=(i%n)/n,v=(i/n|0)/n;
    const lo=a(u,v),mid=b(u,v),high=c(u,v),fleck=d(u,v);
    const warp=.57*lo+.29*mid+.14*high;
    const f=v*TAU*8+TAU*(lo+.38*mid+.14*high)+.9*cos(TAU*(u*3+v));
    const q=.5+.5*sin(f);
    const crest=Math.pow(q,7),scar=Math.pow(.5+.5*sin(f+1.32),12);
    const cloth=.53+(.51*warp-.23)-.44*crest+.19*scar;
    const pocket=.42*high+.36*mid+.22*fleck;
    const dust=.51*rand()+.32*high+.17*fleck;
    data[4*i]=asByte(cloth);
    data[4*i+1]=asByte(pocket);
    data[4*i+2]=asByte(dust);
    data[4*i+3]=asByte(.64*lo+.36*mid);
  }
  return drill=coat(data,n,true);
}

// The albedo is computed once, in millimetres on the bind-pose face. Crease
// height, oxygenated capillaries and melanised spots occupy separate channels.
const complexions=[];
function complexion(index){
  if(complexions[index])return complexions[index];
  const n=224,data=new Uint8Array(n*n*4),rand=randomSource(0x5df44+index*715);
  const age=[.56,1,.49,.79,.38,.54][index],beard=[.47,.92,0,1,0,.37][index];
  const a=field(6,rand),b=field(19,rand),c=field(67,rand);
  const gap=[32,32,32,34,30,31][index];
  const moles=Array.from({length:5},()=>[(rand()-.5)*106,1565+rand()*127,.38+rand()*.84]);
  for(let i=0;i<n*n;i++){
    const u=((i%n)+.5)/n,v=((i/n|0)+.5)/n;
    const x=(u-.5)*184,y=1524+212*v,s=x<0?-1:1,h=abs(x);
    const low=a(u,v),mid=b(u,v),fine=c(u,v),pore=rand();
    const grain=.51*mid+.32*fine+.17*pore;
    const dy=(grain-.5)*2.1,eye=y-1649-s*.84,dx=h-gap;
    const malar=g(h-46,23)*g(eye+27,15);
    const fatigue=g(dx,21)*g(eye+11,7);
    const temple=g(h-65,13)*g(eye-5,21);
    const alar=g(h-12,9)*g(y-1607,7);
    const moustache=g(x,25)*g(y-1590,8.5);
    const fuzz=beard*clamp(clamp((1576-y+.44*h+.006*h*h)/24)+moustache*.63);
    const lipCorner=g(h-27,4)*g(y-1572,5);
    const ridge=g(h-6,1.9)*g(y-1592,7);
    const cheekFold=h-17-(1605-y)*.57+.003*(1590-y)**2;
    let wrinkle=.46*g(cheekFold+dy,1.41)*g(y-1586,18)*(.42+.64*age);
    wrinkle+=.35*g(dx,19)*g(eye+13.3-.017*dx*dx+dy,1.04)*age;
    wrinkle+=.26*g(dx,17)*g(eye+16.9-.017*dx*dx+dy,1.24)*age;
    wrinkle+=.38*g(h-5-.19*(y-1677)+dy,1.25)*g(y-1679,9)*age;
    if(h>44&&abs(eye)<18){
      for(let j=0;j<4;j++)wrinkle+=.39*age*g(h-54,9)*g(eye+(h-40)*(.117*j-.03)+j*1.27+dy,1.06);
    }
    if(y>1680&&abs(x)<58){
      for(let j=0;j<3;j++){
        const cy=1687+7.3*j+.0029*x*x+.79*sin(x*.24+j+index);
        wrinkle+=.43*age*g(x,36-3*j)*g(y-cy+dy,1.01);
      }
    }
    let spots=0;
    for(const [mx,my,r] of moles)spots+=.44*g(x-mx,r)*g(y-my,r);
    const speck=max(0,(mid+.22*pore-.79))*malar*(index===2?1.31:.72);
    const pigment=.31*temple+.26*lipCorner+.18*fatigue+.049*ridge+.17*alar+
      .24*beard*moustache+.46*fuzz*(.44+.51*pore)+speck+spots;
    const flush=.28*malar+.31*alar+.14*g(x,13)*g(y-1619,18)+.21*fatigue+.051*ridge;
    data[i*4]=asByte(.56+.25*(grain-.5)+.19*(low-.5)+.068*(pore-.5)-.56*wrinkle);
    data[i*4+1]=asByte(.21+flush+.14*(fine-.5)+.24*(mid-.5));
    data[i*4+2]=asByte(pigment+.085*age*fine);
    data[i*4+3]=asByte(.54+.24*(fine-.5)+.27*(pore-.5)-.86*wrinkle-fuzz*.28*(pore+.19));
  }
  return complexions[index]=coat(data,n,false);
}

// A single dressed actor remains one skinned draw. UVs, stains and thawing
// follow the undeformed coordinates, including when a sleeve pivots sharply.
export function skinShader(mesh,index){
  const conditions=new T.Vector4(),stress=new T.Vector4();
  const skin=complexion(index),textile=wrinkles();
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.uWear={value:conditions};
    shader.uniforms.uStress={value:stress};
    shader.uniforms.uComplexion={value:skin};
    shader.uniforms.uDrill={value:textile};
    const io=`varying vec4 vMatter;
      varying vec3 vBindPoint;
      uniform vec4 uWear;
      uniform vec4 uStress;\n`;
    shader.vertexShader=io+'attribute float layerKind;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      float raised=smoothstep(.71,1.55,position.y)*smoothstep(.02,.84,normal.y);
      vBindPoint=position;
      vMatter=vec4(layerKind,raised,normal.x,normal.z);
      if(layerKind<1.5){
        float pulse=sin(71.0*position.y+9.0*position.x+uWear.z*9.0);
        float neck=smoothstep(1.34,1.50,position.y)*(1.0-smoothstep(1.55,1.64,position.y));
        transformed+=normal*(uWear.w*neck*pulse*.0095);
      }
      if(layerKind>5.5&&layerKind<6.5){
        transformed.x+=.003*sin(34.0*position.x+uWear.z*10.0)*uWear.x;
      }`);
    shader.fragmentShader=io+'uniform sampler2D uComplexion; uniform sampler2D uDrill;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`vec4 threads=texture2D(map,vMapUv);`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p0=vBindPoint;
        float id=vMatter.x;
        float fabric=1.-step(.4,id);
        float face=1.-step(.4,abs(id-1.));
        float eye=1.-step(.4,abs(id-2.));
        float hair=1.-step(.4,abs(id-3.));
        float steel=1.-step(.4,abs(id-4.));
        float hide=1.-step(.4,abs(id-5.));
        float fur=1.-step(.4,abs(id-6.));
        float glint=1.-step(.4,abs(id-7.));
        float oral=1.-step(.4,abs(id-8.));
        float lips=1.-step(.4,abs(id-9.));
        float knit=1.-step(.4,abs(id-10.));
        float rind=fabric+hide+knit;
        float wear=threads.a;
        vec2 st=vec2(p0.x+.56*p0.z,p0.y-.24*p0.z);
        vec4 crease=texture2D(uDrill,st*1.76);
        vec4 fibre=texture2D(uDrill,vec2(p0.x-.76*p0.z,p0.y+.29*p0.x)*5.4);
        vec2 uv0=vec2(.5+p0.x/.184,(p0.y-1.524)/.212);
        vec4 dermal=texture2D(uComplexion,uv0);
        float grain=fibre.b;
        float stain=smoothstep(.37,.84,.29*wear+.44*fibre.g+.61*crease.a);
        float freeze=(rind+fur)*vMatter.y*(.045+uWear.x*.955);
        float soak=rind*uWear.y;
        float frost=freeze*smoothstep(.32,.68,.32*wear+.53*crease.g+.41*fibre.b);
        float phaseK=1360.*(st.x-.12*st.y)-.9*sin(st.y*74.);
        float rib=.5+.5*sin(phaseK)*(1.-smoothstep(1.68,3.8,fwidth(phaseK)));
        float lint=threads.r*.77+.23*grain;
        float seam=crease.r*.61+fibre.r*.39;
        float cloth=.44+.58*lint+.42*seam-.25*stain;
        float nap=clamp(1.24*grain-.47+.49*wear,0.,1.);
        diffuseColor.rgb*=1.+fabric*(cloth-1.)+knit*(cloth*.87+.28*rib-1.)-.31*soak;
        diffuseColor.rgb*=1.+hide*((wear-.53)*.39+(grain-.5)*.51-.22*stain);
        diffuseColor.rgb+=rind*(.057*pow(nap,6.)+.0085*(1.-smoothstep(.1,.72,p0.y)))*vec3(.98,.77,.58);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.64,.76),frost*.84);
        float fore=face*(1.-smoothstep(-.072,-.021,p0.z));
        float subdermal=dermal.g-.21;
        float pigment=dermal.b;
        diffuseColor.rgb*=1.+fore*(.9*(dermal.r-.59)-.72*pigment)+face*(grain-.5)*.113;
        diffuseColor.rgb*=1.+fore*subdermal*vec3(.061,-.27,-.23);
        diffuseColor.rgb*=1.+face*uStress.z*vec3(-.25,-.11,.086);
        diffuseColor.rgb*=1.+lips*(grain-.5)*.29-lips*.12*uStress.z;
        float lockShade=.32*(fibre.g-.5)+.46*(grain-.5)+.54*(crease.g-.5);
        diffuseColor.rgb*=1.+(fur+hair)*lockShade;
        // A torn shoulder bleeds through the waxed cloth. Drier edges form
        // where the stain reaches the raised fabric and the cold cheek.
        float blood=0.;
        if(uStress.x>.001){
          vec3 q=p0-vec3(.225,1.34,.073);
          q.y-=q.x*.42;
          float region=1.-smoothstep(.021,.164,length(q*vec3(1.,.92,1.14)));
          vec3 cuff=p0-vec3(.24,1.12,.069);
          region=max(region,.67*(1.-smoothstep(.021,.143,length(cuff*vec3(2.,.66,1.)))));
          vec3 scar=p0-vec3(-.052,1.618,-.088);
          scar.y+=scar.x*.54;
          float cut=1.-smoothstep(.004,.033,length(scar*vec3(1.,3.7,.58)));
          float mottling=.38*fibre.g+.32*grain+.59*crease.g+.24*crease.r;
          float damage=clamp(region*(rind+fur)+cut*face,0.,1.);
          float edge=damage*(.61+.84*uStress.x)+mottling*.58;
          blood=damage*smoothstep(.71,1.24,edge)*min(1.,uStress.x*3.1);
          vec3 clot=mix(vec3(.042,.008,.009),vec3(.18,.005,.006),grain*crease.g);
          diffuseColor.rgb=mix(diffuseColor.rgb,clot,clamp(blood*1.46,0.,.98));
          diffuseColor.rgb+=vec3(.081,.036,.012)*blood*smoothstep(.78,.93,grain);
        }
        float bumpMM=rind*(.75*(threads.r-.82)+4.6*(seam-.5))+.58*knit*rib
                    +.62*fore*dermal.a+.24*lips*grain+.36*hair*grain+.48*fur*fibre.a;
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(.82,.93,wear)-.24*soak-.047*stain;
        roughnessFactor=mix(roughnessFactor,.57+.083*(dermal.a-.5)-.116*uStress.y,face);
        roughnessFactor=mix(roughnessFactor,.41+.09*grain,lips);
        roughnessFactor=mix(roughnessFactor,.26,eye);
        roughnessFactor=mix(roughnessFactor,.49+.18*grain,hair);
        roughnessFactor=mix(roughnessFactor,.36+.17*grain,steel+hide);
        roughnessFactor=mix(roughnessFactor,.23+.084*grain,blood);
      `)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=.52*steel;`)
      .replace('#include <normal_fragment_maps>',`
        vec3 cx=dFdx(-vViewPosition),cy=dFdy(-vViewPosition);
        vec3 tx=cross(cy,normal),ty=cross(normal,cx);
        float detP=dot(cx,tx);
        vec3 slope=sign(detP)*(tx*dFdx(bumpMM)+ty*dFdy(bumpMM));
        normal=normalize(normal-slope*.00095/max(abs(detP),.00000065));
      `)
      .replace('#include <opaque_fragment>',`
        float scatter=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.1);
        vec3 wrap=reflectedLight.indirectDiffuse+totalDiffuse;
        outgoingLight+=face*(scatter*wrap*vec3(.54,.22,.115)+diffuseColor.rgb*vec3(.046,.026,.018));
        outgoingLight+=eye*(.042*diffuseColor.rgb+totalSpecular*.38)+glint*vec3(.22,.26,.29);
        outgoingLight+=(freeze*.035+fur*.026+hair*.012)*scatter;
        outgoingLight+=rind*scatter*.22*wrap;
        outgoingLight=mix(outgoingLight,min(totalDiffuse*.72+diffuseColor.rgb*.14,vec3(.117,.089,.073)),oral);
        #include <opaque_fragment>`);
  };
  return {conditions,stress};
}

