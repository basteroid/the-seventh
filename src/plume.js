import * as T from 'three';
import {randomSource,TAU} from './costume.js';

const capacity=5;
const {smoothstep}=T.MathUtils;

// Each flow is a deforming annulus, a much narrower core, and six independently
// rolling tongues. Angular seams share the same noise coordinates. All streams,
// including the ones rising from wounded creatures, share one instanced draw.
function envelope(){
  const vertices=[],indices=[];
  for(let branch=0;branch<8;branch++){
    const n=branch<2?24:15,m=branch<2?11:5;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const k=vertices.length/3;
      vertices.push(i/n,TAU*j/m,branch);
      if(i&&j)indices.push(k-m-2,k-m-1,k-1,k-1,k-m-1,k);
    }
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  for(const name of ['source','course','heat']){
    const attr=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3);
    attr.setUsage(T.DynamicDrawUsage);
    geo.setAttribute(name,attr);
  }
  geo.instanceCount=0;
  return geo;
}

const vertexShader=`
  attribute vec3 source,course,heat;
  uniform float tick;
  varying vec3 v;
  varying vec3 tint;
  void main(){
    float u=position.x,phi=position.y,branch=position.z;
    float ember=heat.y;
    float t=tick+heat.z;
    float len=length(course);
    vec3 travel=course/max(.001,len);
    vec3 up=abs(travel.y)>.96?vec3(0.,0.,1.):vec3(0.,1.,0.);
    vec3 right=normalize(cross(travel,up));
    vec3 top=cross(travel,right);
    float tongue=step(1.5,branch);
    float twist=branch*2.39+u*3.43+sin(t*3.47+branch+u*8.)*.61;
    float stretch=.72+.21*sin(branch*14.1+t*5.7)+.058*sin(t*9.3+branch);
    float start=mix(.11+.12*cos(t*4.8+branch),0.,ember);
    float x=mix(u,mix(start,stretch,u),tongue);
    float coiling=x*15.-t*12.+heat.z;
    float rough=.82+.17*sin(coiling*1.67+2.*phi)+.11*sin(phi*3.-coiling*.92);
    float taper=pow(max(.0,sin(u*3.141593)),.48);
    float width=mix((.043+.119*len*x),len*(.56-.17*x),ember);
    float thickness=mix(branch<.5?1.:.53,.279,tongue);
    vec3 radial=right*cos(phi)+top*sin(phi);
    vec3 p=source+course*x;
    p+=width*(right*.139*sin(coiling*.67)+top*.113*cos(coiling*.83))*taper;
    p.y+=(1.-ember)*len*.057*x*x*(1.-x)*3.;
    p+=tongue*(cos(twist)*right+sin(twist)*top)*width*(.63+.29*taper);
    p+=radial*thickness*width*(.002+taper*rough);
    v=vec3(u,phi,branch);
    tint=heat;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;

const fragmentShader=`
  uniform sampler2D turbulent;
  uniform float tick,gain;
  varying vec3 v;
  varying vec3 tint;
  void main(){
    float u=v.x,a=v.y,b=v.z;
    float ember=tint.y;
    float t=tick+tint.z;
    vec2 uv=vec2(23.*u-18.*t,4.7*b+2.6*sin(a))+.92*vec2(cos(a),sin(19.*u-8.3*t));
    float n=texture2D(turbulent,uv/96.).r;
    float n2=texture2D(turbulent,(uv*1.98+vec2(1.2*n,4.*n))/96.).r;
    float wisps=texture2D(turbulent,(uv*4.61-vec2(2.5*t,n))/96.).r;
    float flame=n*.52+n2*.32+wisps*.16;
    float edge=1.-smoothstep(.76,1.,u);
    float shell=1.-smoothstep(.5,.8,flame+.19*u);
    float body=smoothstep(.04,.31,u)*edge;
    vec3 blue=vec3(.039,.25,.97);
    vec3 warm=vec3(1.,.092,.009);
    vec3 hot=vec3(1.,.69,.13);
    vec3 light;
    if(b<.5){
      light=mix(blue,warm,ember)*(.13+.51*shell)*body;
    }else if(b<1.5){
      vec3 core=mix(vec3(.13,.74,1.3),vec3(.95,1.71,2.4),shell);
      light=mix(core,mix(warm,hot,shell),ember)*edge*(.23+.82*shell);
    }else{
      float glow=smoothstep(.09,.79,1.-flame);
      light=mix(warm,hot,glow)*smoothstep(.0,.11,u)*edge*(.18+1.66*glow)*shell;
    }
    float strength=tint.x*mix(1.,.58,ember)*gain;
    gl_FragColor=vec4(light,strength);
  }
`;

export function plume(scene){
  const rand=randomSource(0x71a81);
  const noise=new T.DataTexture(Uint8Array.from({length:96*96},()=>rand()*255),96,96,T.RedFormat);
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.needsUpdate=true;
  const uniforms={tick:{value:0},gain:{value:1},turbulent:{value:noise}};
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,depthTest:true
  });
  const geo=envelope(),root=new T.Mesh(geo,material);
  const {source,course,heat}=geo.attributes;
  root.name='Полярное пламя';
  root.frustumCulled=false;
  root.renderOrder=3;
  root.visible=false;
  scene.add(root);
  const start=new T.Vector3(),delta=new T.Vector3();
  let first=0,last=-1,owner=null;
  function add(x,y,z,dx,dy,dz,amount,ember,seed){
    if(geo.instanceCount>=capacity)return;
    const i=geo.instanceCount++;
    source.setXYZ(i,x,y,z);
    course.setXYZ(i,dx,dy,dz);
    heat.setXYZ(i,amount,ember,seed);
  }
  function embers(a,until,now,boss){
    if(!a||!(until>now))return;
    const strength=smoothstep(until-now,0,.47);
    const h=(boss?.84:.468)*(.42+.58*strength);
    const k=boss?4.71:(a.id||0)*.63;
    add(a.x,a.y+(boss?1.12:.54)-h*.43,a.z,h*.09*Math.cos(now*3+k),h,h*.14*Math.sin(now*2+k),
      strength,1,k);
  }
  function update(g){
    const s=g.s,now=s.time,f=s.fight,jet=f?.flame;
    const age=jet?now-jet.at:-1;
    const tip=g.hero?.scuffle?.tip;
    geo.instanceCount=0;
    if(tip&&age>=0&&age<.35){
      // Only a new stream has to grow to its full reach. Refreshed hit
      // events keep the current phase even across a slow frame.
      if(owner!==s||jet.at<last||jet.at-last>.326)first=jet.at;
      owner=s;last=jet.at;
      tip.getWorldPosition(start);
      delta.set(jet.x,jet.y,jet.z).sub(start);
      const flow=1-smoothstep(age,.264,.35);
      const length=.11+.89*smoothstep(now-first,0,.089);
      if(delta.lengthSq()>.006){
        add(start.x,start.y,start.z,delta.x*length,delta.y*length,delta.z*length,flow,0,0);
      }
    }else owner=null;
    if(f){
      embers(g.enemy,f.burn,now,true);
      if(f.foes)for(const a of f.foes)embers(a,a.burn,now,false);
    }
    root.visible=geo.instanceCount>0;
    if(root.visible){
      source.needsUpdate=course.needsUpdate=heat.needsUpdate=true;
      uniforms.tick.value=now%96;
      uniforms.gain.value=g.options?.calm?.69:1;
    }
  }
  update.root=root;
  update.dispose=()=>{
    scene.remove(root);
    geo.dispose();material.dispose();noise.dispose();owner=null;
  };
  return update;
}
