// World-space effects are sampled from simulation time. A pause, an uneven
// render interval or a save reload need no extra particle simulation ticks.
import * as T from 'three';
import {Tailor,TAU,clamp,randomSource} from './costume.js';
import {floorAt} from './navigation.js';

const {sqrt,cos,sin,min,max,exp,abs,atan2,hypot}=Math;
const gravity=9.81,liveHits=6,remnants=3,spray=129,iceCount=14,poolSize=21;
const along=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i));

function surface(g){
  const geo=new T.BufferGeometry();
  geo.setIndex(g.ix);
  geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(g.rgb,3));
  geo.computeVertexNormals();
  return geo;
}

// Match the long front hand on the detached creature. Bake its resting
// posture once, with the underside of the knuckles resting on local y=0.
function forelimb(){
  const g=new Tailor(0xa6c0);
  const bone=0xe6c398,clot=0x5e0817,fibre=0xbe3025,marrow=0xd98a63;
  const axis=(u,a,r)=>[u*.444-.284,.065+.058*sin(u*3.14)+r*cos(a),
    .047*sin(u*4.17)+r*sin(a)];
  g.cord(along(12,u=>[...axis(u,0,0),.049-.021*u+.013*sin(u*3.14)]),.034,clot,10);
  for(let i=0;i<8;i++){
    const theta=i*TAU/8,cut=.15*g.rand();
    const path=along(10,(v,j)=>{
      const u=cut+v*(1-cut);
      return [...axis(u,theta+u*1.68,.041+.016*sin(u*4.1)+.004*sin(j*3.2)),
        .009+.022*sin(v*2.7+.3)+.008*g.rand()];
    });
    g.cord(path,.026,i%3?fibre:marrow,6);
    g.cord(path.map(([x,y,z])=>[x,y+.017,z+.012,.004]),.004,i%2?clot:0x571838,4);
    const [x,y,z]=path[0];
    g.cord([[x+.043,y,z,.021],[x-.027,y+.008,z,.014],[x-.061*g.rand()-.042,y-.018,z+.031,.002]],
      .016,i%2?clot:fibre,5);
  }
  g.ball(-.227,.092,.012,.058,.068,.084,0x911224,11,7);
  g.cord([[-.17,.094,.027,.039],[-.284,.092,.019,.027],
    [-.334,.104,.026,.037],[-.361,.115,.033,.011]],.03,bone,8);
  g.cord([[-.315,.096,.029,.019],[-.365,.08,.019,.006],[-.393,.071,.022,.001]],.012,bone,6);
  g.ball(-.339,.11,.031,.013,.012,.017,clot,7,5);
  g.ball(.162,.057,-.038,.082,.046,.078,0x9b6554,12,7,.9);
  for(let i=-2;i<=2;i++){
    const x=.362-.029*abs(i),z=-.043+.066*i;
    g.cord([[.149,.054,-.031,.024],[.221,.079,-.036+i*.028,.022],
      [x-.059,.076,z,.016],[x,.026,z+.012,.013]],.017,i===2?marrow:0xcf9674,7);
    g.cord([[x-.012,.036,z+.009,.012],[x+.017,.018,z+.013,.009],
      [x+.029,.004,z+.017,.001]],.008,bone,5);
  }
  const geo=surface(g);
  geo.computeBoundingBox();
  geo.translate(0,-geo.boundingBox.min.y,0);
  return geo;
}

// Three fraying strands, one vertex buffer and one additive pass. Computing
// the ribbons in view space keeps a grazing line thin in perspective.
function flare(){
  const points=[],indices=[];
  for(let strand=0;strand<3;strand++){
    for(let i=0;i<=26;i++){
      const k=points.length/3;
      points.push(i/26,-1,strand,i/26,1,strand);
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const start=new T.Vector3(),end=new T.Vector3();
  const material=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,blending:T.AdditiveBlending,
    uniforms:{start:{value:start},end:{value:end},age:{value:0},gain:{value:1}},
    vertexShader:`
      uniform vec3 start,end;
      uniform float age;
      varying vec3 v;
      void main(){
        float u=position.x, s=position.z;
        vec3 a=(viewMatrix*vec4(start,1.)).xyz,b=(viewMatrix*vec4(end,1.)).xyz;
        vec3 p=mix(a,b,u);
        vec2 d=b.xy*a.z-a.xy*b.z;
        vec2 side=vec2(-d.y,d.x)/max(.0001,length(d));
        float f=sin(u*3.141593);
        float ripple=sin(u*23.+age*4.7+s*2.2)+.55*cos(37.*u+3.1*s-age*3.);
        float width=mix(.055,.016,step(.5,s))*(1.-age*.68);
        width+=.063*pow(1.-f,9.)*(1.-age);
        float offset=f*(.009+.021*s)*ripple;
        p.xy+=side*(position.y*width+offset);
        v=position;
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float age,gain;
      varying vec3 v;
      void main(){
        float x=abs(v.y);
        float core=1.-smoothstep(.0,.22,x);
        float fringe=(1.-x)*(1.-x);
        float life=(1.-age)*(1.-age)*gain*(v.z<.5?1.:.34);
        vec3 light=vec3(.34,1.9,3.8)*fringe+vec3(3.2,2.1,1.4)*core;
        gl_FragColor=vec4(light,life);
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name='Холодная нить';
  mesh.visible=mesh.frustumCulled=false;
  mesh.renderOrder=4;
  let event=null,at=-1;
  function draw(g,bolt,now){
    const elapsed=bolt?now-bolt.at:-1;
    const tip=g.hero?.scuffle?.tip;
    if(elapsed<0||elapsed>=.24||!tip){
      event=null;mesh.visible=false;
      return;
    }
    if(event!==bolt||at!==bolt.at){
      event=bolt;at=bolt.at;
      tip.getWorldPosition(start);
      end.set(bolt.x,bolt.y,bolt.z);
    }
    mesh.visible=start.distanceToSquared(end)>.001;
    material.uniforms.age.value=elapsed/.24;
    material.uniforms.gain.value=g.options?.calm?.43:1;
  }
  return {mesh,draw};
}

function batch(root,name,count,geo,material){
  const mesh=new T.InstancedMesh(geo,material,count);
  mesh.name=name;mesh.visible=mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count=0;root.add(mesh);
  return mesh;
}

// A single instanced pass draws the airborne cores, fading trails, countdown
// rings, sparks and turbulent fire. The luminous layers all test scene depth.
function pulses(root){
  const capacity=96,data=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
  data.setUsage(T.DynamicDrawUsage);
  const geo=new T.PlaneGeometry(2,2);
  geo.setAttribute('signal',data);
  const rand=randomSource(18912),pixels=Uint8Array.from({length:128*128},()=>rand()*255);
  const noise=new T.DataTexture(pixels,128,128,T.RedFormat);
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.needsUpdate=true;
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,
    uniforms:{mist:{value:noise},intensity:{value:1}},
    vertexShader:`
      attribute vec4 signal;
      varying vec4 mode;
      varying vec2 uv0;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        float radius=instanceMatrix[0].x;
        mode=signal;
        uv0=position.xy;
        vec4 p;
        if(signal.x==2.){
          vec3 q=center+radius*vec3(position.x,position.y*signal.w,-position.y);
          p=viewMatrix*vec4(q,1.);
        }else{
          p=viewMatrix*vec4(center,1.);
          p.xy+=position.xy*radius;
        }
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float intensity;
      uniform sampler2D mist;
      varying vec2 uv0;
      varying vec4 mode;
      float sampleCloud(vec2 p){
        return texture2D(mist,p/128.).r;
      }
      void main(){
        vec2 p=uv0;
        float radius=length(p);
        if(radius>1.)discard;
        float type=mode.x,age=mode.y,slot=mode.z;
        vec3 hue=slot>9.5?vec3(.195,.625,1.):slot>8.5?vec3(1.,.51,.17):vec3(1.,.225,.041);
        vec3 rgb;
        if(type<.5){
          // Project a rising, rotating shell of hot gas and tear its rim
          // with four scales of advected noise.
          float z=sqrt(max(.0,1.-radius*radius));
          vec2 q=p*(4.6-.99*z)+vec2(mode.w,-3.6*age);
          float body=sampleCloud(q+age);
          q+=vec2(.73,-.84)*body;
          float field=.44*body+.275*sampleCloud(2.29*q-.5*age)
            +.194*sampleCloud(5.83*q+2.*body)+.091*sampleCloud(14.75*q);
          float d=radius+.91*(field-.52);
          float mantle=1.-smoothstep(.41,.69,d);
          float fire=1.-smoothstep(.0,.63,d+.37*age);
          float corona=(1.-radius)*(1.-radius);
          float front=1.-smoothstep(.0,.049,abs(d-.612));
          rgb=(hue*(.86*corona+mantle*(1.9+1.6*field)+.49*front)
            +vec3(3.21,2.77,2.4)*fire*fire)*(1.-smoothstep(.12,1.,age))*intensity;
          rgb*=1.-smoothstep(.77,1.,radius);
        }else if(type<1.5){
          float halo=pow(1.-radius,3.);
          rgb=(hue*4.2*halo+vec3(3.8)*(1.-smoothstep(.02,.26,radius)))*mode.w;
        }else{
          float arc=atan(p.x,p.y)/6.283185+.5;
          float rim=1.-smoothstep(.013,.052,abs(radius-.84));
          float core=1.-smoothstep(.0,.13,abs(radius-.84));
          float section=step(age,arc);
          rgb=hue*(rim*(.33+section*1.52)+core*.31+.13*(1.-radius));
        }
        gl_FragColor=vec4(rgb,1.);
      }`
  });
  const mesh=batch(root,'Разряды и вспышки',capacity,geo,material);
  mesh.renderOrder=3;
  const matrix=new T.Matrix4();
  function add(x,y,z,r,type,age,slot,gain){
    if(mesh.count>=capacity)return;
    matrix.makeScale(r,r,r).setPosition(x,y,z);
    data.setXYZW(mesh.count,type,age,slot,gain);
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  const sparks=Array.from({length:18},()=>({
    azimuth:TAU*rand(),speed:.96+4*rand(),up:.7+3.46*rand(),r:.021+.062*rand()
  }));
  function draw(g,fight,now){
    mesh.count=0;
    const b=fight?.blast,age=b?(now-b.at)/.44:-1;
    const gain=material.uniforms.intensity.value=g.options?.calm?.45:1;
    if(age>=0&&age<1){
      const size=b.slot===9?1.98:b.slot===10?1.49:1.75;
      const radius=size*(.35+.65*(1-(1-age)**4));
      add(b.x,b.y+.24+.59*age,b.z,radius,0,age,b.slot,b.at%47);
      for(const d of sparks){
        const t=age*.44,angle=d.azimuth+b.at;
        add(b.x+t*d.speed*cos(angle),b.y+.16+t*(d.up-4.9*t),b.z+t*d.speed*sin(angle),
          d.r*(1-.63*age),1,age,b.slot,(1-age)*gain);
      }
    }
    const objects=fight?.projectiles;
    for(let i=(objects?.length||0)-1;i>=0&&mesh.count<capacity;i--){
      const q=objects[i];
      if(now<q.at||now>=q.boom||!q.start)continue;
      const t=clamp((now-q.at)/max(.001,q.land-q.at)),a=q.start;
      const arc=q.slot===10?.13:q.slot===9?.83:1.13;
      if(now>=q.land){
        const age=clamp((now-q.land)/max(.001,q.boom-q.land));
        const slope=(floorAt(q.x,q.z-.1)-floorAt(q.x,q.z+.1))*5;
        add(q.x,floorAt(q.x,q.z)+.018,q.z,.49+.18*age,2,age,q.slot,slope);
      }
      for(let j=0;j<(t===1?1:6);j++){
        const u=t-j*.013;
        if(u<0)break;
        const x=a.x+(q.x-a.x)*u,y=a.y+(q.y-a.y)*u+4*u*(1-u)*arc,z=a.z+(q.z-a.z)*u;
        add(x,y+.045,z,.185-j*.024,1,t,q.slot,j?(.46-j*.075):1);
      }
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;data.needsUpdate=true;}
    return mesh.visible;
  }
  material.addEventListener('dispose',()=>noise.dispose());
  return draw;
}

export function combatFX(scene){
  const root=new T.Group();
  root.name='Следы столкновений';
  root.visible=false;
  scene.add(root);
  const arc=flare();root.add(arc.mesh);
  const blood=batch(root,'Капли',(liveHits+remnants)*spray+remnants*poolSize,
    new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.183,metalness:.017}));
  const ice=batch(root,'Ледяная крошка',(liveHits+remnants)*iceCount,
    new T.OctahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.214,metalness:.117,emissive:0x325473}));
  const hands=batch(root,'Оторванные отростки',remnants,forelimb(),
    new T.MeshStandardMaterial({roughness:.35,vertexColors:true}));
  const flash=pulses(root);
  // Colour attributes are present during shader warm-up too.
  const tint=new T.Color(),up=new T.Vector3(0,1,0),velocity=new T.Vector3(),pose=new T.Object3D();
  for(const mesh of [blood,ice]){
    mesh.setColorAt(0,tint);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  }
  const batches=[blood,ice,hands],random=randomSource(0xe71ce);
  const seeds=Array.from({length:spray+iceCount},(_,i)=>{
    const a=TAU*random();
    return {a,spread:.68+2.55*random(),vy:-1.64+random()*4.44,delay:i%4?.061*random():0,
      r:(i%9?.005:.017)+random()*.013,tail:.29+random()*.76,
      red:[0xb81719,0xcf271d,0x8c0814,0x65071a,0xc41c1d][i%5],
      cold:i%2?0xa9d6ff:0x6bb2d9};
  });
  // Old hits may leave the short event list while the arm is still lying on
  // the deck. Retain at most the three newest, independently of the save.
  const slots=Array.from({length:remnants},()=>({event:null,until:-1}));
  let owner=null,previous=-1;
  function retain(e,g){
    let spare=slots[0];
    for(const slot of slots){
      if(slot.event===e||slot.event&&slot.event.at===e.at&&slot.event.x===e.x&&slot.event.z===e.z)return;
      if(slot.until<spare.until)spare=slot;
    }
    if(spare.until>=e.at+7)return;
    spare.event=e;spare.until=e.at+7;
    const facing=atan2(e.x-(g.p?.x??0),e.z-(g.p?.z??0));
    const floor=e.floor??floorAt(e.x,e.z);
    const angle=facing+.61*sin(e.at*14.37);
    spare.dx=-cos(angle);spare.dz=sin(angle);spare.angle=angle;
    spare.range=1.36+.32*cos(e.at*7);
    // Clip the skid before bulkheads or fixed props.
    if(g.nav?.hit)for(let r=.27;r<spare.range;r+=.127){
      if(g.nav.hit(e.x+spare.dx*r,e.z+spare.dz*r,.21,floor+.054,.23)){
        spare.range=max(.14,r-.12);break;
      }
    }
  }
  function put(mesh,color){
    if(color)mesh.setColorAt(mesh.count,tint.setHex(color));
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++,pose.matrix);
  }
  function sprayHit(e,age){
    const floor=e.floor??floorAt(e.x,e.z);
    const count=e.sever?spray:e.heavy?87:49;
    const force=e.sever?1.38:e.heavy?1.21:1.04;
    const spread=(e.at*41.51+e.x*2.91+e.z*3.26)%TAU;
    const fade=e.sever?clamp(7-age):clamp((.55-age)*5.5);
    const frost=e.ice&&age<.55?iceCount:0;
    for(let i=0;i<count+frost;i++){
      const cold=i>=count,d=seeds[cold?spray+i-count:i];
      const t=age-d.delay;
      if(t<0)continue;
      const angle=d.a+spread,v=d.spread*force,vy=d.vy*force;
      const vx=cos(angle)*v,vz=sin(angle)*v;
      const h=max(.01,e.y-floor);
      const hit=(vy+sqrt(vy*vy+2*gravity*h))/gravity;
      const dt=min(t,hit),x=e.x+vx*dt,z=e.z+vz*dt;
      const r=d.r*force*(cold?clamp((.55-age)*5.5):fade);
      const dy=vy-gravity*dt;
      const y=e.y+dt*(vy-gravity*.5*dt);
      const deck=floor+floorAt(x,z)-floorAt(e.x,e.z);
      if(t>=hit||y<=deck+.005){
        if(cold)continue;
        pose.rotation.set(0,-angle,0);
        pose.position.set(x,deck+.004,z);
        pose.scale.set(r*(2.5+.43*v),.003*fade,r*1.57);
        put(blood,i%2?0x790613:0x500512);
      }else{
        pose.position.set(x,y,z);
        if(cold){
          pose.rotation.set(12*t+angle,13*t,7*t-angle);
          pose.scale.set(r*.74,r*(2+d.tail),r*.59);
          put(ice,d.cold);
        }else{
          velocity.set(vx,dy,vz).normalize();
          pose.quaternion.setFromUnitVectors(up,velocity);
          pose.scale.set(r,r*(1+d.tail*hypot(v,dy)),r*.88);
          put(blood,d.red);
        }
      }
    }
  }
  function severed(slot,age){
    const {event:e,range,dx,dz,angle}=slot;
    const floor=e.floor??floorAt(e.x,e.z);
    const h=max(.09,e.y-floor),upward=1.19;
    const contact=(upward+sqrt(upward*upward+2*gravity*h))/gravity;
    const t=min(contact,age),after=max(0,age-contact),fade=clamp(7-age);
    const distance=range*(.13+.71*t/contact+.16*(1-exp(-after*7)));
    const x=e.x+dx*distance,z=e.z+dz*distance;
    const deck=floor+floorAt(x,z)-floorAt(e.x,e.z);
    const bounce=.063*max(0,sin(after*21))*exp(-after*9);
    const size=(h>.87?1.18:.91)*fade;
    const angleLeft=contact-t;
    pose.rotation.set(-angleLeft*9,angle+t*4+.24*(1-exp(-after*9)),angleLeft*14+bounce*2);
    pose.position.set(x,deck+(1-t/contact)*(floor-deck)+h+t*(upward-4.905*t)+bounce+.003,z);
    pose.scale.setScalar(size);
    put(hands);
    if(!after)return;
    for(let i=0;i<poolSize;i++){
      const d=seeds[i],radius=i===0?.025:.083*d.spread;
      const a=angle+d.a,px=x+radius*cos(a),pz=z+radius*sin(a);
      const r=(i===0?.192:.023+d.r*4.7)*fade*clamp(after*3.6);
      pose.rotation.set(0,a,0);
      pose.position.set(px,deck+.004+.002*d.tail,pz);
      pose.scale.set(r*1.3,.005*fade,r*.79);
      put(blood,i%4?0x620718:0x830d15);
    }
  }
  function update(g){
    const {s}=g,now=s.time,fight=s.fight;
    if(owner!==s||now<previous||!fight){
      for(const slot of slots){slot.event=null;slot.until=-1;}
      owner=s;
    }
    previous=now;
    for(const mesh of batches)mesh.count=0;
    arc.draw(g,fight?.bolt,now);
    const events=fight?.fx;
    let shown=0;
    for(let i=(events?.length||0)-1;i>=0;i--){
      const e=events[i],age=now-e.at;
      if(age<0)continue;
      if(e.sever&&age<7)retain(e,g);
      else if(age<.55&&shown<liveHits){sprayHit(e,age);shown++;}
    }
    for(const slot of slots){
      if(slot.until<=now){slot.event=null;continue;}
      const age=now-slot.event.at;
      sprayHit(slot.event,age);
      severed(slot,age);
    }
    root.visible=flash(g,fight,now)||arc.mesh.visible;
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      root.visible=true;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
  update.root=root;
  update.dispose=()=>{
    scene.remove(root);
    for(const mesh of root.children){
      mesh.geometry.dispose();mesh.material.dispose();mesh.dispose?.();
    }
    owner=null;
    for(const slot of slots)slot.event=null;
  };
  return update;
}
