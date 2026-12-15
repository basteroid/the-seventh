import {gear,unarmed,charges,setCharges,sources} from './gear.js'
import {distance,roomAt,floorAt} from './navigation.js'
import {prey,offend,clearPrey,draw} from './hunt.js'
import {hurt,flashback} from './quarantine.js'
import {crew} from './crew.js'

const {max,min,sin,cos,hypot,atan2,PI}=Math
const unit=x=>max(0,min(1,x))
const ranged=i=>i===3||i===5||i>=7
const point=(p,h=0)=>({x:p.x,y:p.y+h,z:p.z})
const victim=(g,id)=>id===0?g.p:g.actors[id-1]
const canAct=g=>!(g.s.hidden||g.s.exam||g.s.ending||g.s.dialog||g.operation?.pending||g.vault||g.flying)
const see=(g,a,b,ha,hb)=>g.nav.visible(point(a,ha),point(b,hb),.04)
const say=(s,text,d=2)=>{s.fight.feed=text;s.fight.until=s.time+d}
const cue=(s,sound,a)=>s.events.push({sound,position:a?point(a):undefined})
const wind=slot=>gear[slot]||unarmed
const living=n=>n.visible&&n.alive&&!n.isolated&&!n.exposed

function splash(s,a,h,r,slot=-1,sever=false){
  const f=s.fight
  const fx=f.fx??=[]
  fx.push({...point(a,h),at:s.time,slot,floor:a.y,heavy:r>=1.15,ice:slot===3,sever})
  if(fx.length>16)fx.shift()
  s.bloodstains.push({...point(a),r,at:s.time})
  if(s.bloodstains.length>14)s.bloodstains.shift()
}

export function harmCrew(s,id,by){
  const n=s.npcs[id-1]
  if(!n||!living(n))return
  n.mem.hurt=true;n.stress=min(100,n.stress+36);n.fear=1
  n.offender=by;n.grudgeUntil=s.time+8;n.counterAt=s.time+.62;n.startledUntil=s.time+.55
  n.woundedAt=s.time
  const who=crew[n.person].short
  say(s,who+' · ранение')
  s.events.push({sound:'scream',speaker:id})
}

export function defend(s,a){
  const f=s.fight,t=s.time
  if(t<f.invuln)return true
  if(!f.guard||s.exam||s.hidden)return false
  const boss=a===s.creature
  if(t-f.guardAt<=.24){
    f.parry=t;f.invuln=t+.28;f.guardAt=-10
    if(boss)f.stun=t+1.58
    else {a.stun=t+1.42;a.windAt=null}
    a.contact=0;offend(s,a,0)
    cue(s,'parry');say(s,'Парирование · тварь оглушена')
    return true
  }
  if(s.stamina<13){f.guard=false;say(s,'Защита пробита');return false}
  f.clash=t;f.invuln=t+.34;s.stamina-=13
  hurt(s,boss?5:2,'ушиб предплечья')
  cue(s,'guard');say(s,'Удар смягчён')
  return true
}

function targets(g){
  const {s,enemy}=g,c=s.creature,f=s.fight
  const list=f.foes.filter(a=>a.hp>0).map(a=>({a,id:a.uid,h:.51}))
  if(c.active&&enemy.active&&s.time>=f.broken&&(!s.exposure||s.time-s.exposure.at>=1.6))
    list.push({a:enemy,id:'boss',h:1.21})
  return list
}
function damage(g,target,slot,source=0,ratio=1){
  const {s,nav}=g,{a,id,h}=target,f=s.fight,boss=id==='boss',t=s.time
  if(!boss&&a.hp<=0||boss&&f.broken>t)return
  const attacker=victim(g,source),w=wind(slot)
  const amount=source?16:w.damage*ratio
  const force=source?.21:w.push
  const stun=source?.19:w.stun
  offend(s,boss?s.creature:a,source)
  const r=max(.01,distance(a,attacker))
  nav.move(a,(a.x-attacker.x)*force/r,(a.z-attacker.z)*force/r)
  a.next=0;a.way=[];a.speed=0
  let down=false
  if(boss){
    const c=s.creature
    f.stagger+=amount;f.lastBlow=t;f.stun=max(f.stun,t+stun*.76)
    Object.assign(c,{room:roomAt(a).id,contact:0,state:'hunt',speed:0,memory:15,moved:t+.8,next:t+28})
    if(f.stagger>=162){
      f.stagger=0;f.breaks++;f.broken=t+6;f.stun=t+.86
      clearPrey(s)
      const away=['cave','tunnel','drill'].includes(s.room)?'garage':'tunnel'
      Object.assign(c,{state:'retreat',target:away,room:away,speed:3.1,memory:0,moved:t+5,next:t+21})
      say(s,'Существо отступает · путь свободен',3);down=true
    }else if(!source)say(s,'Натиск сбит · '+Math.ceil(f.stagger/1.62)+' %',1)
  }else{
    a.hp-=amount;a.hurt=t;a.stun=max(a.stun,t+stun);a.windAt=null
    if(a.hp<=0){
      a.deadAt=t;a.hp=0;clearPrey(s,a);f.kills++;down=true
      a.sever=[1,2,3,6,7,8,9,10].includes(slot)
      say(s,a.sever?'Осколок разорван':'Осколок замер',1.45)
      if(f.kills%3===0){
        let refilled=false
        f.owned.forEach((v,i)=>{if(v&&ranged(i)&&charges(s,i)<3){setCharges(s,i,3);refilled=true}})
        if(refilled)say(s,'Три осколка · запас восстановлен')
      }
    }
  }
  if(slot===5)(boss?f:a).burn=t+1.45
  if(!source)f.clash=t
  const severe=down||amount>=65
  splash(s,a,h,severe?1.87:slot===-1?.42:.93,slot,boss?false:!!a.sever)
  cue(s,down?'shatter':severe?'shed':'crack',a)
}
function burst(g,at,slot,radius){
  const list=targets(g)
  for(const item of list){
    const d=distance(at,item.a)
    if(d<=radius&&see(g,at,item.a,0,item.h))damage(g,item,slot,0,1-.28*d/radius)
  }
}
function strike(g,attack){
  const {s,p,nav}=g,f=s.fight,{slot,yaw,variant}=attack,w=wind(slot)
  const start=point(p,1.14-p.duck*.4)
  const front=targets(g).map(v=>{
    const d=distance(p,v.a)
    const dot=((p.x-v.a.x)*sin(yaw)+(p.z-v.a.z)*cos(yaw))/max(.001,d)
    return {...v,d,dot}
  }).filter(v=>v.d<=w.reach&&(v.dot>=w.arc||v.d<.64)&&see(g,start,v.a,0,v.h))
    .sort((a,b)=>a.d-b.d+(b.dot-a.dot)*(ranged(slot)?9:1))
  let end=point(start)
  for(let d=.16;d<=w.reach;d+=.14){
    const x=p.x-sin(yaw)*d,z=p.z-cos(yaw)*d,y=start.y
    if(nav.hit(x,z,.065,y,.1)||floorAt(x,z)>y-.1)break
    end={x,y,z}
  }
  const impact=front.length?point(front[0].a,front[0].h):end
  if(slot>=8){
    const land=s.time+(slot===10?.16:.43)
    ;(f.projectiles??=[]).push({...impact,start,slot,at:s.time,land,boom:land+(slot===9?1.4:0)})
    return
  }
  if(slot===3||slot===7)f.bolt={...impact,at:s.time}
  if(slot===3)return burst(g,impact,slot,2.1)
  if(slot===5)f.flame={...end,y:front.length?impact.y+.08:end.y,at:s.time,yaw}
  const multi=slot===2||slot===5||slot===7
  for(const target of front){
    damage(g,target,slot,0,variant===2?1.6:1)
    if(!multi)break
  }
}
function projectiles(g){
  const {s}=g,f=s.fight
  if(!f.projectiles?.length)return
  f.projectiles=f.projectiles.filter(v=>{
    if(s.time<v.boom)return true
    f.blast={...point(v),at:s.time,slot:v.slot};f.clash=s.time
    cue(s,'shatter',v);cue(s,'shed',v)
    burst(g,v,v.slot,v.slot===9?4.7:v.slot===10?4.1:3.3)
    return false
  })
}
export function fightCommand(g,id,keys){
  if(!canAct(g))return
  const {p,s}=g,f=s.fight,t=s.time
  if(id.startsWith('slot')){
    let i=Number(id.slice(4))
    if(i===8){
      const modes=[8,9,10].filter(x=>f.owned[x])
      i=modes[(modes.indexOf(f.slot)+1)%modes.length]??8
    }
    if(!f.owned[i]){say(s,gear[i].name+' · '+sources[i],3.2);return}
    if(f.attack&&!f.attack.done)return
    f.slot=i;f.attack=null;f.chain=0;f.lastAt=-10;f.ready=true
    say(s,gear[i].name+' · '+gear[i].desc);cue(s,'equip')
  }else if(id==='call'){
    if(!f.owned[0]){say(s,'Сначала найдите вахтенный журнал');return}
    if(f.nextCall>t){say(s,'Прислушайтесь · '+Math.ceil(f.nextCall-t)+' с');return}
    if(spawn(g,1)){
      f.nextCall=t+7;s.noise=t+7;cue(s,'knock');say(s,'За обшивкой что-то заскреблось')
    }else say(s,'Здесь тесно · отойдите к проходу')
  }else if(id==='dodge'){
    if(f.nextDash>t||f.dash||f.attack&&!f.attack.done)return
    if(s.stamina<16){say(s,'Переведите дух');return}
    let a=+keys.has('forward')-keys.has('back'),b=+keys.has('strafeR')-keys.has('strafeL')
    if(!a&&!b)a=-1
    const l=hypot(a,b)
    f.dash={at:t,x:(b*cos(p.yaw)-a*sin(p.yaw))/l,z:(-b*sin(p.yaw)-a*cos(p.yaw))/l,side:b}
    f.attack=null;f.guard=false;f.invuln=t+.3;f.nextDash=t+.8
    p.crouch=false;s.stamina-=16;cue(s,'dash')
  }else if(id==='guard'){
    if(f.attack||f.guard||f.dash||s.stamina<3)return
    f.guard=true;f.guardAt=t>=f.guardReady?t:-10;f.guardReady=t+.64
  }else if(id==='attack'){
    if(f.attack||f.dash||f.guard)return
    const slot=f.slot,w=wind(slot)
    if(ranged(slot)&&charges(s,slot)<(slot===5?.19:1)){
      say(s,'Запас иссяк · выберите ближний бой');return
    }
    if(s.stamina<w.cost){say(s,'Переведите дух',.8);return}
    f.chain=(slot===0||slot===4)&&t-f.lastAt<.96?(f.chain+1)%3:0
    f.attack={at:t,slot,yaw:p.yaw,variant:f.chain,done:false}
    p.facing=p.yaw;f.lastAt=t;s.stamina-=w.cost;s.noise=max(s.noise,t+(ranged(slot)?6:2))
    cue(s,slot===5?'torrent':slot===6?'teeth':ranged(slot)?'pulse':slot===1?'melee1':slot===2?'melee2':'melee0')
  }
}
export function playerPose(s){
  const f=s.fight,t=s.time,a=f.attack,w=wind(a?.slot)
  return {time:t,slot:f.slot,charges:charges(s),guard:f.guard,impact:w.hit,
    phase:a?unit((t-a.at)/w.cycle):-1,variant:a?.variant||0,
    dodge:f.dash?unit((t-f.dash.at)/.37):-1,side:f.dash?.side||0,hit:unit(1-(t-f.lastHurt)*3.2)}
}
function controls(g,dt,keys){
  const {s,p}=g,f=s.fight,t=s.time
  if(!canAct(g)){f.attack=f.dash=null;f.guard=false;return}
  if(f.dash){
    const d=f.dash,u=unit((t-d.at)/.37),v=unit((t+dt-d.at)/.37)
    const step=.91*(cos(PI*u)-cos(PI*v))
    g.nav.move(p,d.x*step,d.z*step)
    if(v>=1)f.dash=null
    return
  }
  const a=f.attack
  if(a){
    const w=wind(a.slot),u=(t-a.at)/w.cycle
    p.facing=a.yaw
    if(!a.done&&u>=w.hit){
      a.done=true
      if(ranged(a.slot))setCharges(s,a.slot,charges(s,a.slot)-(a.slot===5?.2:1))
      strike(g,a)
    }
    if(u>=1)f.attack=null
  }
  if(keys.has('guard')||keys.has('mouseGuard'))fightCommand(g,'guard',keys)
  else f.guard=false
  if(f.guard)p.facing=p.yaw
  if(keys.has('attack')||keys.has('mouseAttack'))fightCommand(g,'attack',keys)
}
// Separate the simulation clock from the renderer's animation clock. Nothing
// stored in a save retains a model, camera, material or input reference.
export function sights(g,a,h=1.1){
  const toFoes={}
  for(const n of g.s.npcs){
    if(!living(n)||g.s.exam?.id===n.id)continue
    const b=g.actors[n.id-1],d=distance(a,b)
    if(d<=9)toFoes[n.id]={d,seen:see(g,a,b,h,1.27)}
  }
  return toFoes
}
export function spawn(g,count=1){
  const {s,p,nav}=g,f=s.fight
  if(!f.owned[0]||s.hidden||s.ending||s.exam)return 0
  let added=0
  while(added<count&&f.foes.length<3){
    const id=[1,2,3].find(k=>!f.foes.some(a=>a.id===k))
    let pt
    for(const r of [5.1,4,3.15,2.52]){
      for(let j=0;j<24;j++){
        const yaw=p.yaw+Math.ceil(j/2)*(j%2?1:-1)*PI/12
        const x=p.x-r*sin(yaw),z=p.z-r*cos(yaw),v={x,y:floorAt(x,z),z}
        if(roomAt(v).id!==roomAt(p).id||nav.hit(x,z,.44)||!see(g,p,v,1.27,.45))continue
        if(f.foes.some(b=>distance(b,v)<1.36)||g.actors.some(b=>distance(b,v)<1))continue
        if(s.creature.active&&distance(v,g.enemy)<1.18)continue
        pt=v;break
      }
      if(pt)break
    }
    if(!pt)break
    const a={...pt,id,uid:++f.serial,yaw:atan2(pt.x-p.x,pt.z-p.z),way:[],speed:0,next:0,
      hp:61+(id-1)*7,contact:0,stun:0,hurt:-1,windAt:null,ready:s.time+1.23+added*.54,
      born:s.time,seenAt:s.time,skitter:s.time+1}
    f.foes.push(a);added++;cue(s,'skitter',a)
  }
  return added
}
function ambush(g){
  const {s,p}=g,f=s.fight,r=roomAt(p).id
  if(!canAct(g)||!f.owned[0]||f.waveAt>s.time||s.exposure&&s.time-s.exposure.at<6)return
  const waves={walk:[1,1],radio:[3,1],garage:[4,1],drill:[5,2],tunnel:[6,2],pad:[7,3]}
  const wave=waves[r]
  if(!wave||s.stage<wave[0]||f.waves[r]||f.foes.length>=3)return
  if(spawn(g,wave[1])){
    f.waves[r]=true;f.waveAt=s.time+10
    say(s,'Под ногами треснул настил · осколки',2.2)
  }else f.waveAt=s.time+1.25
}
function warn(s,id){
  const who=id===0?'на вас':crew[s.npcs[id-1].person].short
  if(id===0||!s.fight.warning)s.fight.warning='Бросок · '+who
}
function shardStep(g,a,dt){
  const {s,p,nav}=g,t=s.time
  if(!a.hp||a.stun>t||t-a.born<.66){a.speed=0;return}
  const dist=distance(p,a)
  const target=prey(s,dt,{distance:dist,seen:dist<=9&&see(g,a,p,.51,1.19-p.duck*.38),toFoes:sights(g,a,.51)},a)
  if(!target){a.speed=0;a.windAt=null;return}
  const {id,d}=target,b=victim(g,id)
  a.seenAt=t
  if(a.tracking!==id){a.next=0;a.windAt=null;a.way=[];a.tracking=id}
  if(a.windAt!=null){
    const elapsed=t-a.windAt
    if(!a.struck&&elapsed<.76&&dist<8&&see(g,p,a,1.32,.62))warn(s,id)
    if(elapsed<.63)return
    if(elapsed<.94){
      const step=min(dt*4.85,max(0,d-.78))
      nav.move(a,-sin(a.yaw)*step,-cos(a.yaw)*step)
      if(!a.struck&&elapsed>=.76&&distance(a,b)<1.4&&see(g,a,b,.65,1.05)){
        a.struck=true
        if(id>0)harmCrew(s,id,a.uid)
        else if(!defend(s,a)){
          hurt(s,12,'рваная рана бедра');s.hits++
          s.fight.lastHurt=t;s.fight.invuln=t+.48
          flashback(s,'Когти вспарывают штанину. По бедру толчками течёт горячая кровь.','hurt',null,2.3)
        }
      }
      return
    }
    a.windAt=null;a.ready=t+1.48;clearPrey(s,a);return
  }
  if(d<2.17&&t>=a.ready){
    a.windAt=t;a.struck=false;a.speed=0;a.yaw=atan2(a.x-b.x,a.z-b.z)
    cue(s,'leap',a)
  }else if(d>1.46){
    g.steer(a,b,2.45+.16*a.id,dt,true)
    if(t>a.skitter){a.skitter=t+1.68;cue(s,'skitter',a)}
  }else {a.speed=0;a.yaw=atan2(a.x-b.x,a.z-b.z)}
}
function crewStep(g){
  const {s}=g,f=s.fight,t=s.time
  const foes=targets(g)
  for(const n of s.npcs){
    if(!living(n))continue
    const b=g.actors[n.id-1]
    if(n.woundedAt!=null&&n.lastBleed!==n.woundedAt){
      splash(s,b,1.19,1.04);n.lastBleed=n.woundedAt
    }
    if(!foes.length||s.exam?.id===n.id||n.counterAt>t)continue
    const options=foes.filter(({a,h,id})=>(id==='boss'?s.creature.state==='hunt'||n.offender===id&&n.grudgeUntil>t:a.hp>0)&&distance(b,a)<2.33&&see(g,b,a,1.28,h))
    if(!options.length){n.alertAt=null;continue}
    if(n.alertAt==null&&!(n.grudgeUntil>t)){n.alertAt=t+.9;continue}
    if(n.alertAt>t&&!(n.grudgeUntil>t))continue
    const subject=options.find(v=>n.grudgeUntil>t&&v.id===n.offender)||options[Math.floor(draw(s)*options.length)]
    n.defending=point(subject.a,subject.h);n.striking=t+.45;n.counterAt=t+2.42
    damage(g,subject,-1,n.id)
  }
}
export function stepFight(g,dt,keys){
  const {s,p}=g,f=s.fight,t=s.time
  f.warning=''
  if(f.fx?.length)f.fx=f.fx.filter(v=>t-v.at<7.1)
  if(f.stagger>0&&t-f.lastBlow>5)f.stagger=max(0,f.stagger-9*dt)
  if(f.foes.length)f.foes=f.foes.filter(a=>a.hp?t-a.seenAt<16&&distance(a,p)<23:t-a.deadAt<6.9)
  controls(g,dt,keys);projectiles(g);ambush(g)
  for(const a of f.foes)shardStep(g,a,dt)
  if(s.creature.active||f.foes.length)crewStep(g)
  if(s.creature.active&&s.creature.contact>0&&s.creature.prey!=null&&distance(g.enemy,p)<9&&see(g,p,g.enemy,1.32,1.24))warn(s,s.creature.prey)
  if(t-f.lastHurt<.33&&f.bled!==f.lastHurt){splash(s,p,.86,1.07);f.bled=f.lastHurt}
  const close=s.creature.active&&distance(g.enemy,p)<9||f.foes.some(a=>a.hp&&distance(p,a)<9)
  f.danger=close?1:max(0,f.danger-dt*.42)
}
export function renderFoes(g,dt,freeze){
  const {s,p}=g,f=s.fight
  for(const model of g.shards)model.root.visible=false
  for(const a of f.foes){
    const model=g.shards[a.id-1],t=s.time
    if(distance(a,p)>16)continue
    const elapsed=a.windAt==null?-1:t-a.windAt
    model.root.visible=true;model.root.rotation.y=a.yaw;model.root.position.set(a.x,a.y,a.z)
    model.update(freeze?0:dt,{time:t,speed:a.speed,ground:floorAt,windup:unit(elapsed/.63)*unit((.73-elapsed)/.1),
      leap:sin(PI*unit((elapsed-.63)/.31)),hurt:unit(1-(t-a.hurt)*3.2),stun:unit((a.stun-t)*2.1),
      dead:a.hp?0:unit((t-a.deadAt)/.49),sever:a.sever?1:0})
  }
}
