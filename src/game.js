import * as T from 'three'
import {setupFlight,shotKind,sceneShot} from './sequences.js'
import {makeWorld} from './world.js'
import {makeHuman,makeCreature} from './characters.js'
import {cameraSystem,lights,drifts} from './optics.js'
import {navigation,distance,roomAt,floorAt,seals,route} from './navigation.js'
import {byId,spots} from './layout.js'
import {newGame,canEnter,tick,interact,act,nameOf,target,focus,upgrade} from './story.js'
import {tells} from './pressure.js'
import {evidenceFX} from './trauma.js'
import {makeShard} from './shard.js'
import {stepFight,sights,playerPose,renderFoes} from './fight.js'
import {plume} from './plume.js'
import {combatFX} from './combat-fx.js'
import {stashes} from './stashes.js'
import {abortExam} from './quarantine.js'

const {sin,cos,atan2,PI,min,max,abs,hypot}=Math
const {damp,clamp}=T.MathUtils
const turn=(v,to,rate,dt)=>v+atan2(sin(to-v),cos(to-v))*(1-Math.exp(-rate*dt))
import {makeLocks} from './bulkhead.js'
import {stationAir} from './atmosphere.js'
function stand(n,s){
  const b=byId[n.room]
  if(n.room==='gen'&&n.id===s.twin&&s.stage<=3)return {x:b.x+2.53,z:b.z-3.49}
  const i=s.npcs.filter(a=>a.room===n.room&&a.id<n.id&&a.alive&&a.visible).length
  if(n.room==='mess'&&i<2)return i?{x:1.75,z:-2.09}:{x:-.55,z:-2.6}
  const [x,z]=[[-1.12,-.86],[1.61,-2.16],[-2.2,2.2],[1.64,1.86],[-.26,3.35],[.24,-3.22]][i%6]
  return {x:b.x+x,z:b.z+z}
}
const fuelPoint=spots.find(a=>a.id==='fuel')
function eye(a,h=1.5){return {x:a.x,y:a.y+h,z:a.z}}
export class Expedition{
  constructor(canvas,options){
    this.options=options
    this.scene=new T.Scene()
    this.optics=cameraSystem(canvas,this.scene)
    this.world=makeWorld(this.scene)
    this.nav=navigation(this.world.solids)
    this.light=lights(this.scene,this.world)
    this.snow=drifts(this.scene);this.airlift=setupFlight(this.scene)
    this.bulk=makeLocks(this.scene,this.nav)
    this.air=stationAir(this.scene,this.world)
    this.effects=evidenceFX(this.scene)
    this.hero=makeHuman(0);this.scene.add(this.hero.root)
    this.creature=makeCreature();this.scene.add(this.creature.root)
    this.shards=[0,1,2].map(i=>{const m=makeShard(i);this.scene.add(m.root);return m})
    this.gore=combatFX(this.scene);this.plume=plume(this.scene)
    this.stashes=stashes(this.scene,this.nav)
    this.crew=[]
    this.t=0;this.next=0
    const c=document.createElement('canvas');c.width=c.height=128
    const ctx=c.getContext('2d'),fade=ctx.createRadialGradient(64,64,1,64,64,63)
    fade.addColorStop(0,'#000f');fade.addColorStop(.33,'#000b');fade.addColorStop(.6,'#0004');fade.addColorStop(1,'#0000')
    ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
    const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.83,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    this.shade=Array.from({length:11},(_,i)=>{
      const m=new T.Mesh(new T.PlaneGeometry(i===7?2.45:1.26,i===7?2.25:.91),material)
      m.rotation.order='YXZ';this.scene.add(m);return m
    })
    this.forward=new T.Vector3()
    this.points=[]
  }
  begin(data){
    this.airlift.stop();this.emergence=0;this.flying=false;this.sequence=null;this.shot=null;this.snow.clear?.();const s=this.s=data?.s||newGame()
    upgrade(s)
    for(const a of s.fight.foes){a.next=0;a.way=[]}
    this.gripPoint=null;this.lastExposure=s.exposure;this.examAssist=0;this.recoil=null
    this.p=data?.p||{x:0,y:0,z:2.33,yaw:.52,pitch:-.116,facing:.52,duck:0,crouch:false,wet:0}
    Object.assign(this.p,{speed:0,vx:0,vz:0,run:false})
    this.arm=2.27;this.combatView=0;this.lastYaw=this.p.yaw;this.vault=null;this.exhausted=false
    this.operation=null;this.lastControl=null;this.sightAt=0;this.stride=0;this.roll=0;this.sway=0;this.assist=0
    this.locks(true)
    this.actors=s.npcs.map((n,i)=>{
      let model=this.crew[i]
      if(model?.index!==n.person){
        if(model){this.scene.remove(model.root);model.mesh?.geometry.dispose();model.mesh?.material.dispose()}
        model=this.crew[i]=makeHuman(n.person);model.index=n.person;this.scene.add(model.root)
      }
      return this.actor(model,data?.people?.[i]||stand(n,s),n.id)
    })
    this.enemy=this.actor(this.creature,data?.enemy||byId[s.creature.room],0)
    this.enemy.active=!!s.creature.active;this.enemy.stage=s.stage
    this.current=null;this.lastRoom=s.room;this.bulk.update(this,0,true)
    this.frame(.016,new Set(),true)
    if(!this.warmed){
      this.optics.prime([this.hero.root,this.shards[0].root,this.creature.root,this.gore.root,this.plume.root,...this.effects.warm])
      this.warmed=true
    }
  }
  actor(model,at,id){
    const p=Number.isFinite(at.yaw)&&!this.nav.hit(at.x,at.z,.29)?{x:at.x,z:at.z}:this.nav.free(at)
    const a={...p,model,id,yaw:at.yaw??(PI-.12),speed:0,way:[],next:0}
    a.y=floorAt(a.x,a.z);return a
  }
  save(){
    const pos=({x,z,yaw})=>({x,z,yaw})
    return {v:1,s:this.s,p:this.p,people:this.actors.map(pos),enemy:pos(this.enemy),date:Date.now()}
  }
  locks(first=false){
    const {nav,s}=this
    seals.forEach(b=>{
      const locked=!!canEnter(s,b.from,b.to)
      
      if(locked)nav.closed.add(b);else nav.closed.delete(b)
      if(!first&&locked&&distance(b,this.p)<2.06&&this.t>this.next){
        s.events.push({text:canEnter(s,b.from,b.to),sound:'door'});this.next=this.t+6
      }
    })
  }
  use(id=this.current?.id){
    if(this.s.exam||this.s.fight.dash||this.s.fight.attack&&!this.s.fight.attack.done)return
    if(id===undefined||this.operation?.pending||this.vault)return
    if(this.stashes.open(this,id))return
    const target=this.world.controls[id]
    this.lastControl=null
    if(!target){
      interact(this.s,id);this.locks()
      return
    }
    const {p,nav}=this
    // Trace an approach on the side the player is actually standing on.
    const poses=[]
    for(let i=0;i<32;i++){
      const angle=i*PI/16
      for(const r of [.435,.49,.535,.58,.64,.71]){
        const v={x:target.x+sin(angle)*r,z:target.z+cos(angle)*r}
        if(nav.hit(v.x,v.z,.324)||id==='cave'&&v.x<target.x+.31)continue
        poses.push({v,cost:distance(p,v)+Math.abs(.475-r)*4})
      }
    }
    const clear=(a,b)=>{
      const count=Math.ceil(distance(a,b)/.053)
      for(let j=1;j<=count;j++)if(nav.hit(a.x+(b.x-a.x)*j/count,a.z+(b.z-a.z)*j/count,.321))return false
      return true
    }
    poses.sort((a,b)=>a.cost-b.cost)
    let goal=poses.find(q=>clear(p,q.v))?.v,path=[]
    if(!goal){
      // A low cabinet can put the closest grid point behind the operating side.
      for(const {v} of poses.slice(0,12)){
        const points=nav.path(p,v)
        if(!points.length||points.length>10||!clear(points.at(-1),v))continue
        let a=p
        path=[]
        for(let i=0;i<points.length;i++){
          if(!clear(a,points[i]))break
          while(i+1<points.length&&clear(a,points[i+1]))i++
          a=points[i];path.push(a)
        }
        if(!clear(a,v))continue
        goal=v;break
      }
    }
    if(!goal){this.s.events.push({text:'Подойдите с другой стороны.'});return}
    const way=distance(p,goal)
    this.lastControl={id,target,right:!this.s.flash,low:target.y-p.y<.46}
    this.operation={...this.lastControl,goal,path,walked:0,remaining:way/2.42,age:0,pending:true,press:0}
  }
  operate(dt,keys,freeze){
    const op=this.operation,{p,s,nav}=this
    if(!op)return
    if(op.pending&&(s.ending||s.dialog||[...keys].some(k=>['forward','back','strafeL','strafeR'].includes(k)))){
      this.operation=null;return
    }
    const {goal,target,id}=op
    if(op.pending&&!freeze){
      const to=op.path[0]||goal
      const dx=to.x-p.x,dz=to.z-p.z,r=hypot(dx,dz)
      p.vx=p.vz=0;p.run=false
      const step=min(1,dt*2.42/max(.001,r))
      if(r>.012)nav.move(p,dx*step,dz*step)
      p.speed=r*step/dt
      op.walked+=dt
      if(op.walked>3.5){this.operation=null;s.events.push({text:'Подойдите с другой стороны.'});return}
      p.facing=turn(p.facing,op.path.length?atan2(-dx,-dz):atan2(p.x-target.x,p.z-target.z)+(op.right?.31:-.31),14,dt)
      if(op.path.length){if(r<.04)op.path.shift();return}
      op.remaining-=dt
      if(r>.038&&op.remaining>-.27)return
      if(distance(p,target)>.85){this.operation=null;return}
    }
    op.age+=dt
    op.press=T.MathUtils.smoothstep(op.age,0,.29)*(1-T.MathUtils.smoothstep(op.age,.56,.95))
    if(op.age>=.346&&!op.contact){
      op.contact=true
      s.events.push({sound:['quarters','mess'].includes(id)?'page':['tunnel','gen','drill','barricade','hide','hide2'].includes(id)?'lever':'switch',position:target})
    }
    if(op.pending&&op.age>=.53){
      op.pending=false;p.speed=0
      interact(s,id);this.locks()
    }
    if(op.age>.96)this.operation=null
  }
  choose(id){
    if(this.lastControl&&id!=='close')this.operation={...this.lastControl,age:.08,pending:false,press:.1}
    act(this.s,id);this.locks()
    if(this.s.exam){
      this.operation=null
      this.lastControl=null
      this.p.run=this.p.crouch=this.s.flash=false
      this.p.vx=this.p.vz=this.p.speed=0
      this.sightAt=0
    }
  }
  look(dx,dy){
    const p=this.p
    p.yaw-=dx; p.pitch=clamp(p.pitch-dy*(this.options.invert?-1:1),-.93,.65)
  }
  vaultStart(){
    if(this.s.exam||this.vault||this.p.crouch||this.operation?.pending)return
    const {p,nav}=this
    const dx=-sin(p.yaw),dz=-cos(p.yaw)
    let top=0
    for(let i=.15;i<=2.5;i+=.1){
      let x=p.x+i*dx,z=p.z+i*dz,b=nav.hit(x,z,.34)
      if(b){
        if(b.wall||b.y+b.h>p.y+1.12||i>1&&!top)return
        top=max(top,b.y+b.h-p.y)
      }else if(top){this.vault={x,z,sx:p.x,sz:p.z,top,u:0};return}
    }
  }
  walk(dt,keys){
    const {p,s,nav}=this
    this.look((+keys.has('right')-keys.has('left'))*dt*1.95,(+keys.has('down')-keys.has('up'))*dt*1.34)
    if(this.vault){
      const v=this.vault,u=v.u=min(1,v.u+dt*1.22),f=T.MathUtils.smoothstep(u,.13,.86)
      p.x=v.sx+(v.x-v.sx)*f;p.z=v.sz+(v.z-v.sz)*f;p.y=floorAt(p.x,p.z)+min(1,sin(u*PI)*2.8)*(v.top+.056)
      p.speed=1.6
      if(u>=1)this.vault=null
      return
    }
    const a=+keys.has('forward')-keys.has('back'),b=+keys.has('strafeR')-keys.has('strafeL')
    if(s.exam){
      if(a||b)abortExam(s)
      else {
        p.run=false;p.speed=0
        const n=this.actors[s.exam.id-1],r=distance(p,n)
        p.facing=turn(p.facing,atan2(p.x-n.x,p.z-n.z),13,dt)
        const step=clamp(r-.84,-1.3*dt,1.97*dt)
        if(r>.001){
          nav.move(p,step*(n.x-p.x)/r,step*(n.z-p.z)/r)
          p.speed=abs(step)/dt
        }
        return
      }
    }
    if(a||b)s.hidden=false
    if(s.stamina<1)this.exhausted=true
    if(s.stamina>28)this.exhausted=false
    p.run=!!(keys.has('run')&&!this.exhausted&&!p.crouch&&a>0)
    const speed=(p.crouch?.98:p.run?4.18:a<0?1.52:2.14)*(s.health<35?.76:1)/max(1,hypot(a,b))
    const dx=(b*cos(p.yaw)-a*sin(p.yaw))*speed,dz=(-a*cos(p.yaw)-b*sin(p.yaw))*speed
    const accel=!(a||b)?16:p.vx*dx+p.vz*dz<0?14:p.run?6.7:10.8
    p.vx=damp(p.vx,dx,accel,dt);p.vz=damp(p.vz,dz,accel,dt)
    if(s.hidden){p.vx=p.vz=0}
    const {x,z}=p
    nav.move(p,p.vx*dt,p.vz*dt,p.crouch||s.hidden)
    for(const a of this.actors){
      if(!s.npcs[a.id-1].alive||!a.model.root.visible||abs(a.y-p.y)>1.1)continue
      const r=distance(p,a)
      if(r<.535&&r>.001)nav.move(p,(p.x-a.x)*(.535/r-1),(p.z-a.z)*(.535/r-1))
    }
    p.speed=distance({x,z},p)/max(.0001,dt)
    p.duck=damp(p.duck,+(p.crouch||s.hidden),12,dt)
    const side=p.vx*cos(p.yaw)-p.vz*sin(p.yaw)
    this.sway=damp(this.sway,clamp(side/2,-1,1),7,dt)
    this.stride+=p.speed*dt*(p.run?3.4:4.7)
    if(!this.operation)p.facing=turn(p.facing,p.yaw-this.sway*(s.flash?.09:.54),12,dt)
    if(!p.speed)p.run=false
  }
  steer(a,dest,speed,dt,personal=false){
    const {nav,p}=this
    if(a.next<=this.t||(!a.way.length&&distance(a,dest)>1&&a.next-this.t<.15)){
      a.way=nav.path(a,dest)
      a.next=this.t+(personal?.39:2.75)+a.id*.039
    }
    let step=speed*dt,moving=0
    while(a.way.length&&step>0){
      const w=a.way[0],d=distance(a,w),go=min(step,d)
      if(d<.001){a.way.shift();continue}
      const angle=atan2(a.x-w.x,a.z-w.z),x=a.x-go*sin(angle),z=a.z-go*cos(angle)
      const block=nav.hit(x,z,.29)
      if(block){if(!block.sliding)a.way=[];break}
      a.yaw=turn(a.yaw,angle,9,dt)
      a.x=x;a.z=z;step-=go;moving+=go
      if(d<=go)a.way.shift()
    }
    a.y=floorAt(a.x,a.z)
    a.speed=damp(a.speed,moving/max(.001,dt),10,dt)
    if(!moving&&distance(p,a)<6&&this.sight?.[a.id]?.player)a.yaw=turn(a.yaw,atan2(a.x-p.x,a.z-p.z),3.7,dt)
  }
  observe(){
    if(this.t<this.sightAt)return this.sight
    this.sightAt=this.t+.24
    const {p,s,enemy,nav}=this
    const actors=this.actors.filter(a=>s.npcs[a.id-1].visible&&s.npcs[a.id-1].alive)
    const sight={}
    for(const a of actors){
      const canSee=(b,h=1.47)=>{
        const d=distance(a,b)
        return d<(!s.power&&!s.flash?6.8:15)&&(d<1.6||((a.x-b.x)*sin(a.yaw)+(a.z-b.z)*cos(a.yaw))>d*.11)&&
          nav.visible({x:a.x,y:a.y+1.53,z:a.z},{x:b.x,y:b.y+h,z:b.z},.031)
      }
      const audible=b=>distance(a,b)<=5.2&&nav.visible({x:a.x,y:a.y+1.54,z:a.z},{x:b.x,y:b.y+1.51-(b.duck||0)*.43,z:b.z},.036)
      sight[a.id]={audible:actors.filter(b=>a!==b&&audible(b)).map(b=>b.id),hearPlayer:!s.hidden&&audible(p),player:!s.hidden&&canSee(p,1.49-p.duck*.47),creature:s.creature.active&&canSee(enemy,1.17),
        others:actors.filter(b=>a!==b&&canSee(b)).map(b=>b.id)}
    }
    return this.sight=sight
  }
  characters(dt,freeze){
    const {s,p,t,hero}=this
    const cold=byId[s.room].outside?.94:['cold','tunnel','cave'].includes(s.room)?.72:!s.power?.3:0
    p.wet=damp(p.wet,cold,.084,dt)
    const pose=(a,model,opts)=>{
      model.root.position.set(a.x,a.y,a.z);model.root.rotation.y=a.facing??a.yaw
      model.update(dt,{time:t,speed:freeze?0:a.speed,cold,ground:floorAt,wind:byId[s.room].outside?s.air.gust:0,...opts})
    }
    const exam=s.exam,patient=exam&&this.actors[exam.id-1]
    let hands=this.operation
    this.gripPoint=null
    if(patient){
      const low=exam.kind==='post'
      this.gripPoint={x:(p.x+patient.x)*.5+.075*cos(p.facing),z:(p.z+patient.z)*.5-.075*sin(p.facing),y:p.y+(low?.33:1.16+.014*sin(t*9))}
      hands={press:clamp((s.time-exam.started)*3.2,0,1),target:this.gripPoint,low,right:true}
    }
    const subject=this.actors[(s.dialog?.person??0)-1]
    const eyes=a=>a&&({x:a.x,y:a.y+1.54-(a.duck||0)*.44,z:a.z})
    pose(p,hero,{combat:hands||this.vault||s.hidden||s.dialog||s.ending?null:playerPose(s),flash:s.flash||s.heat,pitch:p.pitch,panic:s.panic/100,wound:1-s.health/100,crouch:max(p.duck,(hands?.press||0)*clamp((1.1+p.y-(hands?.target.y??1))*1.76,0,1)),
      kneel:hands?.low?hands.press:0,rightHand:hands?.right,action:hands?.press||0,handTarget:hands?.target,gaze:hands?.target||eyes(subject),
      climb:this.vault?sin(this.vault.u*PI):0,wet:p.wet,fear:1-s.health/100,exhaustion:1-s.stamina/100,injury:1-s.health/100,startle:this.jolt})
    for(const a of this.actors){
      const n=s.npcs[a.id-1],talk=s.dialog?.person===a.id
      a.model.root.rotation.set(0,0,0,'YXZ')
      if(!n.alive&&!n.exposed){
        if(!a.dead){
          if(roomAt(a).id!==n.room)Object.assign(a,this.nav.free(byId[n.room]))
          a.y=floorAt(a.x,a.z);a.speed=0;a.dead=true
          pose(a,a.model,{blink:1,wound:1,exhaustion:1})
        }
        a.model.root.visible=distance(a,p)<14
        a.model.root.rotation.set(-PI/2,0,0,'YXZ')
        a.model.root.position.set(a.x,a.y+.245,a.z+.85)
        continue
      }
      if(n.exposed&&s.time-s.exposure.at<.49){
        const k=(s.time-s.exposure.at)/.49
        a.model.root.visible=true
        pose(a,a.model,{panic:1,wound:1,startle:1,anomaly:1,crouch:k})
        a.model.root.rotation.z=.48*k
        a.model.root.position.y-=k*k*.55
        continue
      }
      if(!n.visible||!n.alive){
        a.model.root.visible=false
        if(!n.visible&&a.job!==n.room)Object.assign(a,this.nav.free(stand(n,s)),{way:[],next:0,job:n.room,y:byId[n.room].y})
        continue
      }
      const defending=n.striking>s.time&&n.defending
      const restrained=exam?.id===a.id
      const charging=exam?.violent&&exam.watcher===a.id
      if(charging&&!a.charging){a.way=[];a.next=0}
      a.charging=charging
      if(restrained){
        a.speed=0;a.way=[];a.next=0
        a.yaw=turn(a.yaw,atan2(a.x-p.x,a.z-p.z),8,dt)
      }else if(defending&&!freeze){
        a.speed=0;a.yaw=turn(a.yaw,atan2(a.x-defending.x,a.z-defending.z),15,dt)
      }else if(charging&&!freeze){
        if(distance(p,a)>.94)this.steer(a,p,3.15,dt,true)
        else {a.speed=0;a.yaw=turn(a.yaw,atan2(a.x-p.x,a.z-p.z),8,dt)}
      }else if(!freeze){
        if(n.room!==a.job){a.next=0;a.job=n.room}
        const dest=n.task==='cache'?fuelPoint:n.follow&&distance(a,p)>2.2?p:n.follow?a:stand(n,s)
        this.steer(a,dest,n.follow?distance(a,p)>5?3.2:1.75:1.28,dt,n.follow)
      }else if(talk||shotKind(s)==='mirror'&&a.id===s.twin)a.yaw=turn(a.yaw,atan2(a.x-p.x,a.z-p.z),5,dt)
      a.model.root.visible=distance(a,p)<23
      if(a.model.root.visible){
        const speaking=talk||n.speakingUntil>s.time
        const listening=talk?s.dialog.address:n.listener
        const listener=listening?this.actors[listening-1]:p
        const focus=defending?null:speaking?listener:subject&&distance(a,subject)<5?subject:this.sight?.[a.id]?.player&&distance(p,a)<3.7?p:null
        if(focus&&focus!==a&&a.speed<.17)a.yaw=turn(a.yaw,atan2(a.x-focus.x,a.z-focus.z),3.7,dt)
        const hear=s.air.source&&distance(s.air.source,a)<8&&s.air.disturbance>.12
        const symptoms=tells(s,a.id)
        pose(a,a.model,{...symptoms,wound:max(symptoms.wound,n.mem.hurt?.8:0),talking:speaking,fear:n.fear,
          handTarget:restrained?this.gripPoint:charging?eye(p,1.44):defending||null,rightHand:false,
          action:restrained?hands.press:charging?.9:defending?sin(PI*(n.striking-s.time)/.45):!speaking&&n.task==='work'&&distance(p,a)>3?.27+.18*sin(t*1.7+a.id):0,
          anomaly:n.anomaly||0,gaze:hear?s.air.source:eyes(focus),startle:n.startledUntil>s.time?1:hear?s.air.disturbance:0,
          exhaustion:max(n.mind?.fatigue||0,clamp((a.speed-1.6)*.46,0,.9)),cold:byId[roomAt(a).id].outside?1:cold})
      }
    }
    const a=this.enemy,c=s.creature,f=s.fight
    if(s.exposure&&this.lastExposure!==s.exposure){
      const {x,z,y,yaw}=s.exposure
      Object.assign(a,{x,z,y,yaw,way:[],speed:0,active:true,next:0,stage:s.stage})
      const d=max(.01,hypot(p.x-x,p.z-z))
      this.recoil={x:(p.x-x)/d,z:(p.z-z)/d}
      this.lastExposure=s.exposure
    }
    if(this.recoil&&!freeze){
      const age=s.exposure?s.time-s.exposure.at:1
      if(age>=.48)this.recoil=null
      else{
        const push=3.86*dt*(1-age/.48)
        this.nav.move(p,push*this.recoil.x,push*this.recoil.z)
        p.y=floorAt(p.x,p.z)
      }
    }
    a.model.root.visible=c.active&&distance(p,a)<29
    if(c.active){
      if(a.stage!==7&&s.stage===7){
        Object.assign(a,this.nav.free(byId.cave),{way:[],next:0,yaw:-1.84,speed:0})
        this.emergence=this.t
      }
      a.stage=s.stage
      if(!a.active){Object.assign(a,this.nav.free(byId[c.room]));a.active=true}
      a.y=floorAt(a.x,a.z)
      a.model.root.visible=distance(p,a)<29
      const hunt=c.state==='hunt'&&c.prey!=null
      const dest=hunt?(c.prey===0?p:this.actors[c.prey-1]):byId[c.room]
      const job=c.room+c.state+c.prey
      if(a.job!==job){a.job=job;a.next=0;a.way=[]}
      if(!freeze){
        if(hunt&&distance(a,dest)<1.17){
          a.speed=0;a.yaw=turn(a.yaw,atan2(a.x-dest.x,a.z-dest.z),8,dt)
        }else this.steer(a,dest,c.speed,dt,hunt)
      }
      if(a.model.root.visible){
        const bloom=this.options.calm||!this.emergence?1:T.MathUtils.smoothstep(this.t-this.emergence,0,2.1)
        const burst=s.exposure?clamp((s.time-s.exposure.at)/1.6,0,1):1
        pose(a,a.model,{hunt,ground:floorAt,hurt:clamp(1-(s.time-f.lastBlow)*3.2,0,1),stun:clamp((f.stun-s.time)*2,0,1),
          windup:clamp(c.contact/.62,0,1),leap:sin(PI*clamp((c.contact-.52)/.22,0,1)),reveal:c.reveal*(.3+.7*bloom),burst,rupture:!!s.exposure})
      }
    }
  }
  aim(dt){
    const {p,s,nav,hero}=this,{camera}=this.optics
    const dir=this.forward.set(-sin(p.yaw)*cos(p.pitch),sin(p.pitch),-cos(p.yaw)*cos(p.pitch))
    const anchor=new T.Vector3(p.x,p.y+1.54-p.duck*.48,p.z)
    const talking=s.dialog?.kind==='talk'?this.actors[s.dialog.person-1]:null
    if(talking){
      const target=new T.Vector3(talking.x,talking.y+1.5*talking.model.root.scale.y,talking.z)
      const normal=new T.Vector3().subVectors(target,anchor).normalize()
      const pos=target.clone().addScaledVector(normal,-1.025)
      pos.y=target.y+.136
      const side=new T.Vector3(-normal.z,0,normal.x)
      pos.addScaledVector(side,-.23)
      if(nav.visible(target,pos,.13)&&!nav.hit(pos.x,pos.z,.14,pos.y,.1)){
        camera.position.copy(pos);camera.lookAt(target.addScaledVector(side,-.35))
        hero.root.visible=false;camera.updateMatrixWorld();return
      }
    }
    const amplitude=this.options.calm?0:1
    const breath=(hero.motion?.breath??.5)-.5
    const wind=byId[s.room].outside?s.air.gust:0
    const fatigue=clamp(1-s.stamina/100,0,1),hit=clamp(1-s.health/100,0,1)
    anchor.y+=amplitude*(sin(this.stride)*min(1,p.speed)*.014+breath*(.007+.019*fatigue)+sin(this.t*11)*this.jolt*.012)
    const op=this.operation
    this.examAssist=damp(this.examAssist,s.exam?1:0,7,dt)
    const reach=this.assist=damp(this.assist,op&&op.age>0?op.press:0,13,dt)
    // Keep the low, crawling enemies visible past the shoulder at arm's length.
    const combat=this.combatView=damp(this.combatView,!s.exam&&!s.hidden&&!op&&!s.dialog?s.fight.danger:0,6,dt)
    const trail=new T.Vector3(sin(p.yaw),0,cos(p.yaw)).multiplyScalar(2.07-.31*combat-reach*(op?.low?1.52:.91))
    trail.y=.28-.82*sin(p.pitch)+reach*.33+.37*combat
    const shoulder=.61+.07*this.sway+(op?.low?.85:.46)*reach+(s.room==='cave'?.32:0)+.76*combat
    trail.addScaledVector(new T.Vector3(cos(p.yaw),0,-sin(p.yaw)),shoulder)
    if(this.examAssist>.001){
      const offset=this.examAssist
      trail.multiplyScalar(1-.54*offset)
      trail.addScaledVector(new T.Vector3(cos(p.yaw),0,-sin(p.yaw)),offset*.62)
      trail.y+=offset*.2
    }
    const full=trail.length()
    trail.normalize()
    let arm=full
    for(let d=.08;d<=full;d+=.08){
      const x=anchor.x+trail.x*d,y=anchor.y+trail.y*d,z=anchor.z+trail.z*d
      if(nav.hit(x,z,.22,y-.13,.26)||y>floorAt(x,z)+3.19||y<floorAt(x,z)+.12){arm=max(0,d-.1);break}
    }
    this.arm=min(arm,damp(this.arm,arm,7,dt))
    camera.position.copy(anchor).addScaledVector(trail,this.arm)
    hero.root.visible=this.arm>.71
    if(s.hidden){camera.position.copy(anchor);hero.root.visible=false}
    const lean=wind*.009*sin(this.t*2.9)+hit*.006*cos(this.t*3.1)-.012*this.sway
    this.roll=damp(this.roll,amplitude*lean,4.7,dt)
    const aimOffset=atan2(shoulder*this.arm/full,2.38+1.76*this.arm/full)*combat
    camera.rotation.set(p.pitch-.066-.105*combat+wind*.003*amplitude*sin(this.t*4.4),p.yaw+aimOffset,this.roll,'YXZ')
    if(reach>.0001&&op){
      const base=camera.quaternion.clone()
      camera.lookAt(op.target.x,op.target.y+.12,op.target.z)
      camera.quaternion.slerp(base,1-reach*(this.options.calm?.54:.86))
    }
    if(this.gripPoint){
      const base=camera.quaternion.clone(),r=this.gripPoint
      camera.lookAt(r.x,r.y+.21,r.z)
      const facing=cos(p.yaw-p.facing)
      camera.quaternion.slerp(base,1-this.examAssist*.88*T.MathUtils.smoothstep(facing,.34,.97))
    }
    camera.updateMatrixWorld()
  }
  markers(){
    const {s,p,nav}=this,room=roomAt(p),{camera}=this.optics
    this.points.length=0;this.current=null
    let best=Infinity
    const goal=target(s),active=route(room.id,goal)[1]
    const point=(id,name,pt,y,primary=false,gate=false)=>{
      const d=distance(pt,p)
      if(d>13)return
      const v=new T.Vector3(pt.x,pt.y+y,pt.z)
      const ok=nav.visible({x:camera.position.x,y:camera.position.y,z:camera.position.z},v,.012)
      v.project(camera)
      const on=abs(v.x)<.97&&abs(v.y)<.9&&v.z>0&&v.z<1
      const facing=(sin(p.yaw)*(p.x-pt.x)+cos(p.yaw)*(p.z-pt.z))/max(.05,d)
      const cost=d+1.46*(1-facing)-(primary?.29:0)
      if(!gate&&d<(typeof id==='number'?2.45:2.3)&&cost<best&&(facing>-.1||d<1.17)){
        this.current={id,name,x:pt.x,z:pt.z};best=cost
      }
      const limited=room.outside&&s.storm>.62?3.7:!s.power&&!s.flash&&!s.heat?3.18:13
      if(on&&d<=limited&&(ok||primary&&gate)&&this.options.markers&&(primary||d<5.4)){
        this.points.push({id,name:primary||d<3.45?name:'',x:(v.x+1)*50,y:(1-v.y)*50,primary,d})
      }
    }
    const objectiveSpot=focus(s)
    this.stashes.update(this,point)
    for(const b of spots){
      if(s.taken[b.id]||room.id!==b.room)continue
      point(b.id,b.id==='fuel'&&s.pressure.stash?.hidden?'Место канистры':b.name,b,['tracks','fuel'].includes(b.id)?.61:1.28,objectiveSpot===b.id&&!(s.stage===0&&s.journal.shift&&goal==='mess'))
    }
    for(const a of this.actors){
      const n=s.npcs[a.id-1]
      if(n.alive&&n.visible&&roomAt(a).id===s.room)point(a.id,nameOf(s,a.id),a,2.05,objectiveSpot===a.id||s.stage===0&&s.journal.shift&&!n.mem.greet&&goal==='mess')
      if(!n.alive&&!n.exposed&&!n.mem.autopsy&&roomAt(a).id===s.room)point('remains:'+a.id,'Вскрытие · '+nameOf(s,a.id),a,.53)
    }
    if(active){
      const b=byId[active]
      point('way',b.name,{x:room.x+(b.x-room.x)*.346,z:room.z+(b.z-room.z)*.346,y:room.y},1.95,true,true)
    }
  }
  frame(dt,keys,freeze){
    this.t+=dt
    const {p,s,optics,enemy}=this
    this.air(this,dt,freeze)
    this.bulk.update(this,dt)
    this.operate(dt,keys,freeze)
    if(!freeze){
      if(!this.operation?.pending&&!s.dialog)this.walk(dt,keys)
      stepFight(this,dt,keys)
      const r=roomAt(p)
      this.lastRoom=r.id
      const npcDistances={},npcPositions={},npcRooms={},npcFuelDistance={},playerSight={}
      for(const a of this.actors){
        const d=distance(p,a)
        npcPositions[a.id]={x:a.x,y:a.y,z:a.z,yaw:a.yaw}
        npcDistances[a.id]=d;npcRooms[a.id]=roomAt(a).id;npcFuelDistance[a.id]=distance(a,fuelPoint)
        playerSight[a.id]=d<6&&!s.hidden&&((p.x-a.x)*sin(p.yaw)+(p.z-a.z)*cos(p.yaw))>d*.58&&this.nav.visible(eye(p),eye(a))
      }
      tick(s,dt,{room:r.id,outside:r.outside,moving:!s.exam&&p.speed>.2,run:p.run,crouch:p.crouch,flash:s.flash,
        grip:keys.has('climb')&&(!s.exam||npcDistances[s.exam.id]<1.13),player:p,npcDistances,npcPositions,npcRooms,npcFuelDistance,playerSight,
        seen:s.creature.active&&this.nav.visible(eye(p,1.28-p.duck*.45),eye(enemy,1.1)),
        toFoes:s.creature.active?sights(this,enemy):undefined,creaturePosition:{x:enemy.x,y:enemy.y,z:enemy.z},
        creatureRoom:roomAt(enemy).id,distance:distance(enemy,p),
        npcSight:this.observe()})
      this.locks()
    }
    this.jolt=max(this.jolt,clamp(1-(s.time-max(s.fight.clash,s.fight.lastHurt))*5,0,1))
    this.characters(dt,freeze);renderFoes(this,dt,freeze);this.aim(dt);this.effects(this);this.gore(this)
    this.shade.forEach((m,i)=>{
      const a=i===0?p:i===7?enemy:i>7?s.fight.foes.find(v=>v.id===i-7):this.actors[i-1]
      m.visible=i===0||(i>7?this.shards[i-8].root.visible:a.model.root.visible)
      if(!m.visible||!a)return
      const slope=a.z>22&&a.z<26&&a.x>30
      m.position.set(a.x,floorAt(a.x,a.z)+(slope?.066:byId[s.room].outside?.074:.018),a.z)
      m.rotation.set(-PI/2+(slope?.644:0),slope?0:a.facing??a.yaw,0)
    })
    this.world.update({x:p.x,z:p.z,power:s.power,time:this.t,storm:s.storm,calm:this.options.calm,taken:s.pressure.stash?.hidden?{...s.taken,fuel:true}:s.taken,gust:s.air.gust,disturbance:s.air.disturbance,operating:this.operation?.id,press:this.operation?.press||0})
    this.light(p,s,dt,this.t,this.forward,this.options,this.bulk.all)
    this.plume(this)
    this.snow(s,p,this.t,freeze?0:dt,this.hero.motion,this.actors)
    const shot=shotKind(s)
    if(this.shot!==shot){this.shot=shot;this.shotStart=this.t}
    if(shot)sceneShot(this,shot,this.t-this.shotStart)
    if(this.flying)this.sequence=this.airlift.shoot(this,this.airTime)
    if(!s.ending&&!s.dialog&&!s.exam&&!s.hidden)this.markers()
    else {this.stashes.update(this);this.points.length=0;this.current=null}
    optics.draw(dt,s,this.t,p,this.options,s.dialog?.kind==='talk'&&!shot,p.yaw-this.lastYaw)
    this.lastYaw=p.yaw
  }
}
