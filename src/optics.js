import * as T from 'three'
import {powder} from './snow.js'
import {weatherMap} from './climate.js'
import {rooms,byId} from './layout.js'
const clamp=T.MathUtils.clamp
const postCode=`
varying vec2 uv0;
uniform sampler2D col,zmap,glow,defocused,climate;
uniform vec2 pixel,projection;
uniform vec3 upAxis,emitter,beam;
uniform float height,wet,flashlight,squall,yaw;
uniform float tension,slit,blackout;
uniform float time, cold, hurt, expo, focus, motion, grain, high;
float noise(vec2 p){return fract(52.982*fract(dot(vec2(.06711056,.00583715),p)));}
float dist(vec2 p){return .045 / max(.00045,1.-.99955*texture2D(zmap,p).x);}
vec3 sampleSoft(vec2 p){return min(vec3(6.),texture2D(col,p).rgb);}
float contrast(vec3 c){return sqrt(max(.0,dot(c,vec3(.269,.61,.121))));}
// Resolve high-contrast subpixel edges along the local luma tangent.
vec3 resolve(vec2 uv,vec3 center){
 vec2 v=pixel*.69;
 float a=contrast(sampleSoft(uv-v)),b=contrast(sampleSoft(uv+vec2(v.x,-v.y)));
 float c=contrast(sampleSoft(uv+vec2(-v.x,v.y))),d=contrast(sampleSoft(uv+v));
 float lo=min(min(a,b),min(c,d)),hi=max(max(a,b),max(c,d));
 if(hi-lo<max(.023,.132*hi))return center;
 vec2 dir=vec2(c+d-a-b,a+c-b-d);
 dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.031*(a+b+c+d)+.008),vec2(-5.),vec2(5.))*pixel;
 vec3 pair=(sampleSoft(uv-dir*.1667)+sampleSoft(uv+dir*.1667))*.5;
 vec3 wide=pair*.5+(sampleSoft(uv-dir*.5)+sampleSoft(uv+dir*.5))*.25;
 float luma=contrast(wide);
 return mix(center,luma<lo||luma>hi?pair:wide,.81);
}
void main(){
 vec2 uv=uv0;vec2 r=uv-.5;
 float depth=dist(uv);
 float v=dot(r,r);
 vec3 c=resolve(uv,sampleSoft(uv));
 float occ=0.;
 if(high>.0){
   // A screen-stable horizon kernel with reduced self-darkening on slopes.
   vec2 dir=vec2(.3624,.932);
   for(int i=1;i<=8;i++){
     dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
     vec2 q=uv+dir*pixel*float(i)*clamp(7.5/depth,.85,3.8);
     float delta=depth-dist(q);
     occ+=smoothstep(.012*float(i),.155,delta)*(1.-smoothstep(.17,.8,delta));
   }
   c*=1.-occ*.063;
 }
 if(focus>.01&&depth>1.63){
   vec2 off=vec2(0.,pixel.y*3.1);
   vec4 layer=.227027*texture2D(defocused,uv)
     +.316216*(texture2D(defocused,uv-off*1.384615)+texture2D(defocused,uv+off*1.384615))
     +.07027*(texture2D(defocused,uv-off*3.230769)+texture2D(defocused,uv+off*3.230769));
   c=mix(c,layer.rgb/max(.001,layer.a),smoothstep(1.63,3.8,depth)*smoothstep(.0,.32,layer.a));
 }else if(motion>.12){
   vec2 dx=vec2(motion*pixel.x,0.);
   c=c*.56+(sampleSoft(uv-dx)+sampleSoft(uv+dx))*.22;
 }
 c+=texture2D(glow,uv).rgb*.134;
 // Reflect only the metal deck, using view-space depth for occlusion.
 vec3 ray=vec3(r*2./projection,-1.);
 vec3 here=ray*depth;
 if(wet>.0 && abs(dot(here,upAxis)+height)<.035 && depth<13.){
   vec3 refl=reflect(normalize(ray),upAxis);
   float march=.114;
   for(int i=0;i<14;i++){
     vec3 nextPt=here+refl*march;
     vec2 hit=.5-nextPt.xy/nextPt.z*projection*.5;
     if(any(greaterThan(abs(hit-.5),vec2(.499))))break;
     float offset=-nextPt.z-dist(hit);
     if(offset>0.){
       if(offset<.9){
         float edge=1.-smoothstep(.31,.5,max(abs(hit.x-.5),abs(hit.y-.5)));
         vec2 radial=pixel*min(3.,.6+march*.46);
         vec3 sheen=(sampleSoft(hit+radial)+sampleSoft(hit-radial)+2.*sampleSoft(hit))*.25;
         c+=wet*edge*min(vec3(1.05),sheen)*(.042+.173*pow(1.-max(0.,dot(refl,upAxis)),3.));
       }
       break;
     }
     march=march*1.26+.087;
   }
 }
 // Accumulate forward scatter in the cone only up to the nearest visible surface.
 if(flashlight>.0){
    float lengthZ=min(14.,depth);
    float jitter=noise(gl_FragCoord.xy);
    float fog=0.;
    for(int i=0;i<12;i++){
      vec3 delta=ray*(float(i)+jitter)*(lengthZ/12.)-emitter;
      float z=dot(delta,beam);
      fog+=smoothstep(.91,.995,z/max(.001,length(delta)))*smoothstep(.05,.45,z)/(1.+z*z*.22);
    }
    c+=vec3(.95,.91,.77)*fog*lengthZ*flashlight*.0018;
 }
 float lum=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(lum),c,.908);
 c*=mix(vec3(.918,1.007,1.117),vec3(1.051,1.012,.967),smoothstep(.018,.58,lum));
 c+=vec3(.006,.013,.024)*smoothstep(2.,16.,depth);
 float f=noise(gl_FragCoord.xy+time*300.);
 if(squall>.01){
   vec2 drift=vec2(uv.x*.88-yaw*.21-time*.13*cos(yaw),uv.y*1.41+time*.032);
   float cloud=texture2D(climate,drift).r*.69+texture2D(climate,drift*vec2(1.63,3.8)-vec2(time*.061,0.)).r*.31;
   c=mix(c,vec3(.26,.39,.51),squall*smoothstep(1.3,8.,depth)*smoothstep(.2,.82,cloud)*.48);
 }
 if(cold>.002||squall>.2){
   vec3 ice=texture2D(climate,uv*vec2(2.42,1.53)).rgb;
   float frost=smoothstep(.168,.53,v+.084*(ice.r+ice.b-1.));
   c=mix(c,vec3(.39,.63,.79),clamp(cold+.21*squall,0.,1.)*frost*(.34+ice.g*.95+ice.b*.21));
 }
 c*=clamp(1.09-v*1.52,.3,1.);
 c+=vec3(.37,.023,.009)*hurt*v*2.7;
 if(blackout>.01){
   c*=1.-blackout*smoothstep(3.,10.,depth)*.87;
 }
 if(tension>.0){
   float tunnel=smoothstep(.03,.41,v+sin(time*5.4)*.009);
   c*=1.-tension*tunnel*.77;
   c=mix(c,vec3(dot(c,vec3(.27,.63,.1))),tension*.22);
 }
 if(slit>.005){
   float y=abs(uv.y-.516+.013*(uv.x-.5));
   float edge=1.-smoothstep(.049,.058,y);
   float rim=(1.-smoothstep(.0,.011,abs(y-.059)))*(.19+.41*noise(floor(uv*637.)));
   vec3 inside=vec3(.005,.007,.009)*(.18+rim+noise(gl_FragCoord.xy)*.21);
   c=mix(c,inside,slit*(1.-edge));
 }
 gl_FragColor=vec4(max(c*expo,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(f-.5)*.021*grain;
}`
// Separable prefiltered bloom. No screen-space random taps on light edges.
function diffusion(lens,type){
  const chain=[0,1,2].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type}))
  const scene=new T.Scene(),u={image:{value:null},zmap:{value:null},stepUV:{value:new T.Vector2()},threshold:{value:false},lens:{value:false}}
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D image,zmap;uniform vec2 stepUV;uniform bool threshold,lens;
      vec3 pick(vec2 p){return min(vec3(5.),texture2D(image,p).rgb);}
      void main(){
        if(lens){
          if(threshold){
            float z=.045/max(.00045,1.-.99955*texture2D(zmap,v).x);
            float weight=smoothstep(1.62,2.1,z);
            gl_FragColor=vec4(pick(v)*weight,weight);
          }else{
            gl_FragColor=.227027*texture2D(image,v)
              +.316216*(texture2D(image,v-stepUV*1.384615)+texture2D(image,v+stepUV*1.384615))
              +.07027*(texture2D(image,v-stepUV*3.230769)+texture2D(image,v+stepUV*3.230769));
          }
          return;
        }
        vec3 result;
        if(threshold){
          vec2 off=stepUV*vec2(1.,-1.);
          result=(pick(v-stepUV)+pick(v+stepUV)+pick(v-off)+pick(v+off))*.25;
          result*=smoothstep(.43,1.61,max(result.r,max(result.g,result.b)));
        }else{
          result=.227027*pick(v)+.316216*(pick(v-stepUV*1.384615)+pick(v+stepUV*1.384615))
            +.07027*(pick(v-stepUV*3.230769)+pick(v+stepUV*3.230769));
        }
        gl_FragColor=vec4(result,1.);
      }`
  })))
  return (renderer,target,focus)=>{
    const w=Math.ceil(target.width/4),h=Math.ceil(target.height/4)
    u.zmap.value=target.depthTexture
    for(let k=0;k<(focus?5:3);k++){
      const i=k%3
      u.lens.value=k>=3
      chain[i].setSize(w,h)
      u.image.value=i?chain[i-1].texture:target.texture
      u.threshold.value=!i
      u.stepUV.value.set(i===0?1/target.width:i===1?(k>=3?.78:1.32)/w:0,i===0?1/target.height:i===2?1.32/h:0)
      renderer.setRenderTarget(chain[i]);renderer.render(scene,lens)
    }
    return [chain[2].texture,chain[1].texture]
  }
}
function probe(scene,renderer){
  const c=document.createElement('canvas');c.width=512;c.height=256
  const g=c.getContext('2d'),grad=g.createLinearGradient(0,0,0,256)
  ;['#b7d6e5','#5f7c8e','#5c6270','#2b2626','#62696d'].forEach((col,i)=>grad.addColorStop(i/4,col))
  g.fillStyle=grad;g.fillRect(0,0,512,256)
  for(let i=0;i<8;i++){
    g.fillStyle=i%3?'#d3efff':'#ffb672'
    g.fillRect(i*64+8,78+i%3*13,37,8);g.fillRect(i*64+8,78+i%3*13+10,37,2)
  }
  const map=new T.CanvasTexture(c);map.mapping=T.EquirectangularReflectionMapping;map.colorSpace=T.SRGBColorSpace
  const filter=new T.PMREMGenerator(renderer)
  scene.environment=filter.fromEquirectangular(map).texture
  filter.dispose();map.dispose()
}
export function cameraSystem(canvas,scene){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false})
  renderer.info.autoReset=false
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  const camera=new T.PerspectiveCamera(59,1,.045,100)
  const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
  const u={col:{value:target.texture},zmap:{value:target.depthTexture},pixel:{value:new T.Vector2()}}
  u.climate={value:weatherMap()}
  for(const name of ['time','cold','hurt','expo','focus','motion','grain','high','squall','yaw','slit','tension','blackout'])u[name]={value:0}
    for(const name of ['height','wet','flashlight'])u[name]={value:0}
  for(const name of ['upAxis','emitter','beam'])u[name]={value:new T.Vector3()}
  u.projection={value:new T.Vector2()}
  const pass=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  pass.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,vertexShader:'varying vec2 uv0; void main(){ uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:postCode})))
  const glow=diffusion(lens,target.texture.type);u.glow={value:null};u.defocused={value:null}
  probe(scene,renderer)
  let res=0
  function resize(options){
    const scale=Math.min(1,[960,1366,1920][options.quality]/innerWidth)*Math.min(1,1.85*innerWidth/innerHeight)
    const w=Math.round(scale*innerWidth),h=Math.round(scale*innerHeight)
    if(res===w+h*10000&&canvas.width===w)return
    res=w+h*10000;renderer.setSize(w,h,false);target.setSize(w,h)
    u.pixel.value.set(1/w,1/h);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  }
  let ev=1
  function draw(dt,s,t,p,options,focus=false,spin=0){
    resize(options)
    const exposure=byId[s.room].outside?.79-.14*(s.air?.gust||0):s.room==='cave'?1.32:s.power?(focus?1.24:1.09):s.flash?1.4:1.83
    ev=T.MathUtils.damp(ev,exposure,exposure>ev?.93:3.27,dt)
    u.time.value=t;u.cold.value=clamp((35.8-s.temp)*.28,0,1)
    u.yaw.value=p.yaw
    u.tension.value=options.calm?0:clamp(((s.panic||0)-36)/64,0,1)
    u.slit.value=T.MathUtils.damp(u.slit.value,s.hidden?1:0,26,dt)
    u.blackout.value=T.MathUtils.damp(u.blackout.value,!s.power&&!byId[s.room].outside&&!s.flash&&!s.heat?1:0,8,dt)
    u.squall.value=T.MathUtils.damp(u.squall.value,byId[s.room].outside?(s.air?.gust??s.storm):0,5,dt)
    u.hurt.value=clamp((75-s.health)/54,0,1);u.expo.value=ev*options.brightness
    u.focus.value=focus?1:0;u.motion.value=options.calm?0:Math.min(1.8,Math.abs(spin)*18)
    u.grain.value=options.grain?1:0;u.high.value=options.quality?1:0
    camera.updateMatrixWorld()
    const proj=camera.projectionMatrix.elements, eye=camera.matrixWorld.elements
    u.projection.value.set(proj[0],proj[5]);u.upAxis.value.set(eye[1],eye[5],eye[9])
    u.height.value=camera.position.y-byId[s.room].y
    u.wet.value=byId[s.room].outside||options.quality===0?0:options.quality===2?1:.72
    u.flashlight.value=s.flash&&options.quality>0?1:0
    if(u.flashlight.value){
      const lamp=scene.getObjectByName('Фонарь инженера')
      u.emitter.value.copy(lamp.position).applyMatrix4(camera.matrixWorldInverse)
      u.beam.value.subVectors(lamp.target.position,lamp.position).transformDirection(camera.matrixWorldInverse)
    }
    renderer.info.reset()
    renderer.setRenderTarget(target);renderer.render(scene,camera)
    const [lights,background]=glow(renderer,target,focus)
    u.glow.value=lights;u.defocused.value=background
    renderer.setRenderTarget(null);renderer.render(pass,lens)
  }
  // Draw material variants once into the existing HDR buffer while loading.
  // This includes the first skinned draw and the instanced particles on ANGLE.
  function prime(objects){
    const reset=[]
    const saved=renderer.getViewport(new T.Vector4())
    for(const root of objects)root.traverse(o=>{
      reset.push([o,o.visible,o.frustumCulled])
      o.visible=true;o.frustumCulled=false
    })
    try{
      renderer.setRenderTarget(target)
      renderer.setViewport(0,0,24,24)
      renderer.render(scene,camera)
    }finally{
      for(const [o,visible,cull] of reset){o.visible=visible;o.frustumCulled=cull}
      renderer.setRenderTarget(null)
      renderer.setViewport(saved)
    }
  }
  return {renderer,camera,draw,resize,prime,climate:u.climate.value}
}

export function lights(scene,world){
  const sky=new T.HemisphereLight(0xdbedff,0xa9968d,1.1),sun=new T.DirectionalLight(0xa6c9fc,1.5)
  sun.position.set(-7,12,-16)
  const pool=Array.from({length:6},()=>new T.PointLight(0xffce88,0,9,2))
  const torch=new T.SpotLight(0xfff0d7,0,25,.41,.76,1.68)
  torch.name='Фонарь инженера';torch.castShadow=true;torch.shadow.mapSize.set(512,512);torch.shadow.bias=-.00043;torch.shadow.normalBias=.023
  torch.shadow.camera.near=.18
  const key=new T.SpotLight(0xffe6c1,0,10,1.12,.68,2)
  key.shadow.mapSize.set(768,768);key.shadow.bias=-.00066;key.shadow.normalBias=.022;key.castShadow=true
  const fill=new T.PointLight(0xb5e0ff,1,3.8,2)
  scene.add(sky,sun,...pool,key,key.target,torch,torch.target,fill)
  scene.background=new T.Color(0x56718a)
  scene.fog=new T.FogExp2(0x738a9f,.026)
  let dominant=null,weight=0
  const atmosphere=new T.Color(),flareTint=new T.Color(0x75cdff),flareOrigin=new T.Vector3()
  function update(p,s,dt,time,dir,options,doors=[]){
    const loc=byId[s.room]
    const open=loc.outside,failure=!s.power,cave=s.room==='cave',dark=failure||cave
    const gust=s.air?.gust??s.storm
    const blink=options.calm?1:failure?.77+.19*Math.sin(time*3.1)+.04*Math.sin(time*8.8):1-Math.max(0,Math.sin(time*1.31)-.94)*2*(.5+.5*Math.sin(time*47))-(s.air?.disturbance||0)*(.23+.14*Math.sin(time*26))
    const damp=(a,b)=>T.MathUtils.damp(a,b,3.8,dt)
    scene.environmentIntensity=damp(scene.environmentIntensity,open?.5:dark?.069:.26)
    sky.intensity=damp(sky.intensity,open?1.25:dark?.165:.46)
    sun.intensity=damp(sun.intensity,open?1.48:dark?.045:.115)
    const whiteout=T.MathUtils.smoothstep(s.storm,.66,.97)
    scene.fog.density=damp(scene.fog.density,open?.038+s.storm**2*.149+gust**3*.187+.195*whiteout:dark?.063:.027)
    scene.fog.color.lerp(atmosphere.setHex(open?0x7493ad:dark?0x101d2d:0x3e5361),1-Math.exp(-dt*5))
    scene.background.copy(scene.fog.color)
    const nearest=world.lights.map(l=>({l,d:(l.x-p.x)**2+(l.z-p.z)**2+(l.room===loc.id?0:29)})).sort((a,b)=>a.d-b.d)
    const candidate=nearest[0],previous=nearest.find(a=>a.l===dominant)
    if(!previous)dominant=candidate.l
    const swap=previous&&candidate.d+5<previous.d
    weight=T.MathUtils.damp(weight,swap?0:1,swap?14:7,dt)
    if(swap&&weight<.06)dominant=candidate.l
    key.intensity=0
    pool.forEach((lamp,i)=>{
      const {l,d}=nearest[i];lamp.position.set(l.x,l.y,l.z)
      const emergency=failure&&l.room!=='cave'&&!byId[l.room]?.outside
      lamp.color.setHex(emergency?0xf93d23:l.color)
      const boundary=l.room===loc.id?null:doors.find(d=>(d.from===loc.id&&d.to===l.room)||(d.to===loc.id&&d.from===l.room))
      const passage=l.room===loc.id?1:boundary?boundary.open**2:.58
      lamp.intensity=l.intensity*blink*(emergency?.111:1)*clamp((155-d)/73,0,1)*passage
      if(l===dominant){
        key.position.copy(lamp.position);key.target.position.copy(key.position);key.target.position.y-=3
        key.color.copy(lamp.color);key.intensity=lamp.intensity*1.09*weight
        lamp.intensity*=1-.64*weight
      }
    })
    key.castShadow=options.quality>0
    torch.position.set(p.x+.32*Math.cos(p.yaw),p.y+1.4-p.duck*.41,p.z-.32*Math.sin(p.yaw)).addScaledVector(dir,.52)
    torch.target.position.copy(torch.position).addScaledVector(dir,14)
    torch.intensity=s.flash&&s.battery>0?(cave?38:55):0
    torch.castShadow=options.quality>0
    torch.shadow.autoUpdate=!!s.flash
    const interview=s.dialog?.kind==='talk',testing=s.exam?.kind==='blood'
    const hot=s.heat||testing
    const spill=s.exposure&&s.exposure.room===s.room?1-T.MathUtils.smoothstep(s.time-s.exposure.at,.34,3.8):0
    fill.color.setHex(spill?0xffaf79:hot?0xff963f:interview?0xffe5ce:0xb5e0ff)
    if(spill&&!s.heat){
      const {x,y,z,yaw}=s.exposure
      fill.position.set(x-.89*Math.sin(yaw)-.76*Math.cos(yaw),y+1.58,z-.89*Math.cos(yaw)+.76*Math.sin(yaw))
      fill.intensity=3.45*spill+(dark?.25:1.06)
    }else if(hot){
      fill.position.set(p.x+.32*Math.cos(p.facing)-.54*Math.sin(p.facing),p.y+1.21,p.z-.32*Math.sin(p.facing)-.54*Math.cos(p.facing))
      fill.intensity=(s.heat?3.56:.41+.96*s.exam.progress/8)*(options.calm?1:1+.087*Math.sin(time*17)+.052*Math.cos(time*31))
    }else if(interview){
      fill.position.set(p.x+.83*Math.cos(p.facing),p.y+1.98,p.z-.83*Math.sin(p.facing))
      fill.intensity=dark?.86:1.81
    }else{
      fill.position.set(p.x-dir.x,p.y+1.84,p.z-dir.z)
      fill.intensity=dark?.25:1.06
    }
    // Reuse the local fill, preserving the light and shadow shader variants.
    fill.distance=3.8
    const plume=s.fight?.flame
    const heatAge=plume?s.time-plume.at:-1
    if(heatAge>=0&&heatAge<.35){
      const pulse=1-T.MathUtils.smoothstep(heatAge,.264,.35)
      const flicker=options.calm?.67:1+.076*Math.sin(time*28)+.039*Math.cos(time*43)
      flareOrigin.set(plume.x,plume.y,plume.z).lerp(torch.position,.63)
      fill.position.lerp(flareOrigin,Math.min(1,pulse*2))
      fill.color.lerp(flareTint,pulse)
      fill.distance+=.89*pulse
      fill.intensity+=5.82*pulse*flicker
    }
    const bolt=s.fight?.bolt
    const elapsed=bolt?s.time-bolt.at:-1
    if(elapsed>=0&&elapsed<.215){
      const pulse=(1-T.MathUtils.smoothstep(elapsed,.012,.215))*(options.calm?.32:1)
      flareOrigin.set(p.x+.32*Math.cos(p.facing),p.y+1.29-.39*p.duck,p.z-.32*Math.sin(p.facing))
      flareOrigin.addScaledVector(dir,.89)
      fill.position.lerp(flareOrigin,Math.min(1,pulse*3))
      fill.color.lerp(flareTint,Math.min(1,pulse*1.6))
      fill.intensity+=7.16*pulse
    }
    const blast=s.fight?.blast
    const age=blast?s.time-blast.at:-1
    if(age>=0&&age<.44){
      const pulse=1-T.MathUtils.smoothstep(age,.026,.44)
      const from=fill.intensity
      fill.position.set(blast.x,blast.y+.51+.67*age,blast.z)
      fill.distance=6.9
      fill.color.setHex(blast.slot===10?0x84cdff:blast.slot===9?0xffbc76:0xff7c39)
      fill.intensity=(from+(blast.slot===9?32:24))*(options.calm?.32:1)*pulse
    }
  }
  return update
}
export function drifts(scene){
  const flakes=new Float32Array(11200*3)
  let seed=127
  for(let i=0;i<flakes.length;i++)flakes[i]=(seed=Math.imul(seed,48271)>>>0)/4294967296
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(flakes,3))
  const vars={time:{value:0},wind:{value:0},travel:{value:0},eye:{value:new T.Vector3()}}
  const blizzard=new T.Points(geo,new T.ShaderMaterial({
    uniforms:vars,transparent:true,depthWrite:false,
    vertexShader:`uniform float time,wind,travel;uniform vec3 eye;varying float alpha,stretch;varying vec2 along;
    void main(){
      float speed=.67+position.z*.6;
      float t=time*speed;
      float spin=sin(t*2.7+position.y*95.);
      vec3 p=position*vec3(19.,7.,19.)+vec3(travel*speed+spin*.68,-t*1.41+.38*sin(t+position.x*50.),t*.59+spin*.23);
      p=mod(p-eye,vec3(19.,7.,19.))-vec3(9.5,3.5,9.5)+eye;
      float border=min(max(abs(p.x-16.),abs(p.z)),max(abs(p.z-16.),abs(p.x)));
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      vec3 flow=mat3(modelViewMatrix)*vec3(2.+wind*14.+spin,-1.47+.4*spin,.9+spin);
      vec2 trail=flow.xy-flow.z*v.xy/min(-.1,v.z);
      along=normalize(trail+vec2(.0001));
      stretch=clamp(.17*length(trail),.65,3.6);
      gl_PointSize=clamp((8.+position.y*12.)*(1.+stretch)/max(.4,-v.z),1.25,28.);
      alpha=step(.02,p.y)*(.24+.44*wind)*smoothstep(.41,1.31,-v.z)*(1.-smoothstep(5.83,6.17,border));
      if(alpha<.01)gl_Position=vec4(3.,3.,3.,1.);
    }`,
    fragmentShader:`varying float alpha,stretch;varying vec2 along;
      void main(){
        vec2 p=(gl_PointCoord-.5)*vec2(1.,-1.);
        float d=length(vec2(dot(p,along),dot(p,vec2(-along.y,along.x))*(1.+stretch)));
        gl_FragColor=vec4(.83,.94,1.,(1.-smoothstep(.04,.5,d))*alpha);
      }`
  }))
  blizzard.frustumCulled=false;scene.add(blizzard)
  const track=powder(scene)
  const update=(s,p,t,dt,motion,crew)=>{
    const ext=byId[s.room].outside
    blizzard.visible=ext||rooms.some(r=>r.outside&&Math.hypot(p.x-r.x,p.z-r.z)<8.6)
    vars.time.value=t;vars.eye.value.set(p.x,1.5,p.z);vars.wind.value=s.air?.gust??s.storm
    vars.travel.value+=dt*(2.1+vars.wind.value*14)
    track(s,p,dt,motion,crew)
  }
  update.clear=track.clear
  return update
}
