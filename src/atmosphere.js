import * as T from 'three'
import {byId} from './layout.js'
import {distance} from './navigation.js'
const {sin,cos,min,max}=Math
const {clamp,smoothstep}=T.MathUtils

// The station has a separate random stream. It cannot change the suspect or evidence.
function roll(a){
  a.random=(Math.imul(a.random,1664525)+1013904223)>>>0
  return a.random/4294967296
}
export function stationAir(scene,world){
  const u={progress:{value:0},flip:{value:1}}
  const shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform float progress,flip;
    void main(){
      vec2 p=coord;
      float age=progress;
      p.x=(p.x-.5)*flip+.5;
      float grain=fract(52.982*fract(dot(floor(p*vec2(690.,290.)),vec2(.06711056,.00583715))))-.5;
      p.x=(p.x+0.29-age*1.58)*2.19+.016*grain;
      p.y+=.018*sin(age*34.)+.023*grain;
      float hood=length((p-vec2(.042,.49))*vec2(1.,.86))-.153;
      float coat=length((p-vec2(-.059,.028))*vec2(1.,.79))-.323;
      float shoulder=length((p-vec2(.002,.259))*vec2(.84,1.))-.194;
      float d=min(min(hood,coat),shoulder);
      gl_FragColor=vec4(.014,.028,.04,(1.-smoothstep(-.075,.114,d))*(.51+.12*grain));
    }`
  }))
  shade.visible=false;shade.renderOrder=4;scene.add(shade)
  const dust=new T.BufferGeometry(),data=new Float32Array(960*3)
  for(let i=0;i<data.length;i++)data[i]=((i+1)*.753344+sin(i*557.12)*.2)%1
  dust.setAttribute('position',new T.BufferAttribute(data,3))
  const motes=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{secs:{value:0},lamp:{value:new T.Vector3()},dir:{value:new T.Vector3()}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`uniform float secs; uniform vec3 lamp,dir; varying float intensity;
    void main(){
      vec3 p=position*vec3(9.,3.,9.);
      p+=vec3(.11*secs+.2*sin(secs*.66+p.z*8.),-.056*secs,.18*cos(secs*.58+p.x*8.));
      p=mod(p-lamp,vec3(9.,3.,9.))-vec3(4.5,1.5,4.5);
      intensity=smoothstep(.93,.99,dot(normalize(p),dir))*(1.-smoothstep(2.,4.35,length(p)))*.32;
      vec4 v=modelViewMatrix*vec4(p+lamp,1.);
      gl_PointSize=clamp(7./max(.1,-v.z),1.,4.);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`varying float intensity;
    void main(){gl_FragColor=vec4(.95,.88,.71,intensity*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
  }))
  motes.frustumCulled=false;scene.add(motes)
  return function update(game,dt,freeze){
    const {s,p,t,bulk,options}=game,room=byId[s.room],now=s.time
    const a=s.air??={random:(s.seed??s.rng??2531)>>>0,visits:{},leaves:{},next:now+27,until:0,last:-100}
    if(a.room!==s.room){
      a.room=s.room
      const seen=a.visits[s.room]||0;a.visits[s.room]=seen+1
      if(seen&&s.stage>=2&&now-a.last>30&&roll(a)<.46)a.next=now+1.6+roll(a)*3
    }
    const swell=.5+.24*sin(t*.71+.5*sin(t*.6))+.17*cos(t*1.71)+.09*sin(t*3.1)
    a.gust=clamp(s.storm*(.46+1.03*swell),0,1)
    for(const d of bulk.all)a.leaves[d.key]=d.open
    if(!freeze&&now>a.next&&!s.dialog&&s.stage>=1){
      a.next=now+36+roll(a)*72
      const doors=bulk.all.filter(d=>distance(p,d)>3.5&&distance(p,d)<10&&!d.seal&&d.open<.01)
      const panes=world.windows.filter(w=>w.room===s.room)
      const choice=roll(a),pick=list=>list[Math.floor(roll(a)*list.length)]
      a.last=now;a.until=now+8+roll(a)*10;a.ajar=null;a.window=-1
      let position={x:room.x+(roll(a)-.5)*9,y:room.y+2.63,z:room.z+4.4},sound='duct'
      if(doors.length&&choice<.28){
        const door=pick(doors)
        a.ajar=door.key;position={x:door.x,y:door.y,z:door.z};sound='relay'
      }else if(panes.length&&s.stage>1&&choice<.77){
        const w=pick(panes)
        a.window=world.windows.indexOf(w);a.flip=roll(a)<.5?-1:1
        position={x:w.x,y:w.y,z:w.z};sound='glass'
      }else if(choice>.83&&s.stage>2)sound='inhale'
      a.source=position
      s.events.push({sound,position})
    }
    const age=now-a.last
    a.disturbance=options.calm?0:max(0,1-age/1.76)
    const w=world.windows[a.window]
    shade.visible=!!(w&&age>.68&&age<3.51&&w.room===s.room)
    if(shade.visible){
      shade.position.set(w.x+sin(w.yaw)*.009,w.y,w.z+cos(w.yaw)*.009)
      shade.rotation.y=w.yaw;shade.scale.set(w.w,w.h,1)
      u.progress.value=(age-.68)/2.83;u.flip.value=a.flip
    }
    motes.visible=!!(s.flash&&!room.outside&&options.quality>0&&!game.flying)
    if(motes.visible){
      const v=motes.material.uniforms
      v.secs.value=t;v.lamp.value.set(p.x,p.y+1.39-p.duck*.41,p.z)
      v.dir.value.set(-sin(p.yaw)*cos(p.pitch),sin(p.pitch),-cos(p.yaw)*cos(p.pitch))
    }
    game.jolt=options.calm?0:a.disturbance*(1-smoothstep(distance(a.source||p,p),4,13))
  }
}
