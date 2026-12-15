import * as T from 'three';
import {randomSource,clamp} from './costume.js';

const {cos,sin,exp,PI}=Math;
let vessels;
function field(){
  if(vessels)return vessels;
  // Warp a periodic Voronoi tessellation. The distance between the first two
  // neighbours localises a vascular boundary. A separate channel encodes the
  // longitudinal grain of the fascicles, the last stores clear-fluid breakup.
  const size=384,n=11,tau=PI*2,rand=randomSource(0xa1195);
  const bytes=new Uint8Array(size*size*4);
  const cells=Array.from({length:n*n},()=>[rand(),rand(),rand()]);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const px=u*n+.29*sin(tau*v*4+.9*cos(tau*u*3))+.09*cos(tau*(v*8-u*4));
    const py=v*n+.31*sin(tau*u*3+.4*cos(tau*v*2))+.04*sin(tau*(u*16+v*5));
    const ax=Math.floor(px),ay=Math.floor(py);
    let first=99,second=99,id=0;
    for(let i=ay-1;i<=ay+1;i++)for(let j=ax-1;j<=ax+1;j++){
      const point=cells[(i+n)%n*n+(j+n)%n];
      const d=(j+point[0]-px)**2+(i+point[1]-py)**2;
      if(d<first){second=first;first=d;id=point[2];}
      else if(d<second)second=d;
    }
    const band=u*tau*56+4*sin(v*tau*4+sin(u*tau*2))+2*sin(py*tau/n);
    const ridge=.71*sin(band)+.29*sin(2*band+3*sin(tau*v*4));
    const k=4*(y*size+x);
    bytes[k]=255*clamp(.16+.51*id+.16*rand()+.16*sin(px*tau*5/n));
    bytes[k+1]=255*exp(-21*(second-first));
    bytes[k+2]=255*clamp(.46+.33*ridge+.17*rand());
    bytes[k+3]=255*clamp(1.17-first*3);
  }
  vessels=new T.DataTexture(bytes,size,size);
  vessels.wrapS=vessels.wrapT=T.RepeatWrapping;
  vessels.generateMipmaps=true;
  vessels.minFilter=T.LinearMipmapLinearFilter;vessels.magFilter=T.LinearFilter;
  vessels.needsUpdate=true;
  return vessels;
}

export function mucosa(){
  const m=new T.MeshStandardMaterial({roughness:.36,metalness:.012,vertexColors:true});
  const wave={value:new T.Vector4()};
  const release={value:new T.Vector3()};
  m.userData.wave=wave;
  m.userData.release=release;
  m.onBeforeCompile=shader=>{
    shader.uniforms.uFallow=wave;
    shader.uniforms.uRelease=release;
    shader.uniforms.uMembrane={value:field()};
    shader.vertexShader='attribute float layerKind; varying vec4 vAnatomy; uniform vec4 uFallow; uniform vec3 uRelease;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vAnatomy=vec4(position, layerKind);
      float organWave=sin(position.y*26.0 + position.z*14.0 - uFallow.x*5.7 + 4.0*sin(position.x*8.2));
      float fascia=smoothstep(.15,.83,position.y);
      float ripple=(.0028+.0047*uFallow.y)*organWave*fascia;
      float swell=.5+.5*cos(position.z*9.1+position.y*11.7+position.x*5.-uFallow.x*8.);
      if(layerKind<.5 || abs(layerKind-2.)<.5)ripple+=(.0091*uFallow.z+.0094*swell*swell)*fascia;
      if(layerKind<3.)ripple+=uRelease.x*(.008+.015*organWave);
      if(layerKind>2.5&&layerKind<4.5)ripple*=.14;
      if(layerKind>5.5)ripple*=.096;
      transformed += normal*ripple;
      if(abs(layerKind-5.)<.4)transformed.x+=sin(uFallow.x*14.+position.y*32.)*.003;
      if(abs(layerKind-8.)<.4)transformed.y-=.0038*sin(position.x*31.+uFallow.x*12.);
    `);
    shader.fragmentShader='varying vec4 vAnatomy; uniform vec4 uFallow; uniform vec3 uRelease; uniform sampler2D uMembrane;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 bind=vAnatomy.xyz;
        float skin=1.-step(.4,abs(vAnatomy.w-2.));
        float hard=1.-step(.4,abs(vAnatomy.w-3.));
        float wet=1.-step(.4,abs(vAnatomy.w-4.));
        float human=1.-step(.4,abs(vAnatomy.w-6.));
        float cornea=1.-step(.4,abs(vAnatomy.w-7.));
        float stringer=1.-step(.4,abs(vAnatomy.w-8.));
        float cloth=step(8.5,vAnatomy.w);
        vec2 tissueUV=vec2(bind.x+.65*bind.z,bind.y-.31*bind.z);
        tissueUV.x+=.028*sin(bind.y*11.4+bind.z*6.2);
        vec4 cap=texture2D(uMembrane,tissueUV*1.39);
        vec4 fine=texture2D(uMembrane,vec2(bind.x*.7+bind.y,bind.z-.51*bind.x+bind.y*.17)*4.7);
        vec4 layer=texture2D(uMembrane,vec2(bind.x-bind.z*.41+.033*sin(bind.y*14.),bind.y+.72*bind.z)*.62);
        float blood=(cap.g*.78+fine.g*.34)*(.34+.66*layer.a);
        float fluid=cap.a*(.78+.22*fine.r);
        float flow=pow(.5+.5*cos(bind.y*16.+4.*sin(6.*bind.z)+9.*bind.x-uFallow.x*4.3),5.);
        float hollow=smoothstep(.22,.6,abs(bind.x))*.4+.6*smoothstep(.32,1.10,bind.y);
        float freckles=smoothstep(.61,.93,cap.r*1.13-fine.r*.17);
        vec3 baseTone=diffuseColor.rgb;
        float muscle=clamp(1.-hard-human-cornea-stringer-cloth,0.,1.);
        float strands=layer.b*.43+cap.b*.41+fine.b*.16;
        float falloff=(.57+.43*hollow)*(.46+.39*cap.r+.54*strands+.122*layer.a);
        vec3 organic=baseTone*falloff*vec3(1.+flow*.35,.72+.17*fluid,.89+.12*fluid);
        float fasciaTint=smoothstep(.57,.842,layer.b*.76+cap.r*.31+.08*fine.r);
        float incision=smoothstep(.43,.92,layer.g+.61*cap.g);
        organic=mix(organic,vec3(.39,.147,.089),fasciaTint*(.21+.23*skin));
        organic+=vec3(.032,.009,.011)*wet*(.91-fluid*.71);
        organic=mix(organic,vec3(.032,.009,.021),freckles*.69);
        organic=mix(organic,vec3(.026,.0021,.009),blood*(.69+.22*skin));
        organic=mix(organic,vec3(.155,.103,.08),(.44-.43*uFallow.y)*(.27+fluid*.42));
        organic*=mix(vec3(.69,.58,.54),vec3(1.37,1.,1.),layer.r);
        organic=mix(organic,vec3(.038,.004,.014),incision*.77);
        diffuseColor.rgb=mix(baseTone,organic,muscle);
        vec3 borrowed=baseTone*(.57+.267*fine.r+.138*cap.b+.129*layer.r);
        borrowed=mix(borrowed,vec3(.162,.042,.029),freckles*.53+cap.g*.147);
        borrowed=mix(borrowed,vec3(.142,.017,.024),smoothstep(.59,.84,layer.r)*.67);
        diffuseColor.rgb=mix(diffuseColor.rgb,borrowed,human);
        diffuseColor.rgb*=1.-cloth*(.13+.22*layer.r+.19*cap.b);
        diffuseColor.rgb*=1.-hard*.29*cap.r;
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.424-.161*fluid-.051*wet-.057*skin+.046*hard+.108*blood-.036*flow
                               +.146*human-.048*uRelease.x,.214,.62);
        roughnessFactor=mix(roughnessFactor,.167,cornea+stringer);
        roughnessFactor=mix(roughnessFactor,.77,cloth);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float ridges=cap.b*.56-blood*.51+fluid*.28+layer.b*.36+fine.r*.134;
        vec3 dU=dFdx(-vViewPosition),dV=dFdy(-vViewPosition);
        vec3 ax=cross(dV,normal),ay=cross(normal,dU);
        float jac=dot(dU,ax);
        vec3 relief=sign(jac)*(ax*dFdx(ridges)+ay*dFdy(ridges));
        float strength=.00229*muscle+.00076*hard+.00114*human+.00101*cloth;
        normal=normalize(normal-relief*strength/max(abs(jac),.0000001));
      `)
      .replace('#include <opaque_fragment>',`
        float edgeLight=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.1);
        vec3 transmitted=vec3(.42,.075,.039)*(.39+uFallow.y*.58);
        outgoingLight+=edgeLight*(.061+totalDiffuse*1.44+reflectedLight.indirectDiffuse)
                       *transmitted*(.72*muscle+skin*1.46+.47*human);
        outgoingLight+=flow*vec3(.011,.0007,.0011)*uFallow.y*(.6*muscle+skin+uFallow.z*muscle);
        outgoingLight+=skin*fluid*vec3(.034,.005,.003)*uFallow.z;
        outgoingLight+=edgeLight*(cornea+stringer*.68)*vec3(.081,.109,.13);
        outgoingLight+=totalSpecular*(.122*wet+.31*stringer+.34*cornea-.056*muscle);
        #include <opaque_fragment>`);
  };
  return m;
}
