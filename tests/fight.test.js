import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newGame,act,interact,tick,upgrade} from '../src/story.js'
import {checkpoint} from './encounter.js'
import {distance,navigation} from '../src/navigation.js'
import {award,charges,gear,setCharges} from '../src/gear.js'
import {fightCommand,stepFight,spawn,harmCrew,playerPose} from '../src/fight.js'
import {prey} from '../src/hunt.js'

function choose(s,id){
  assert(s.dialog?.choices.some(c=>c.id===id),id+' / '+JSON.stringify(s.dialog?.choices))
  act(s,id)
}
function use(s,id,option){
  interact(s,id)
  if(option)choose(s,option)
  if(s.dialog)choose(s,'close')
}
function create(){
  const s=newGame(38)
  const p={x:0,y:0,z:2,yaw:0,facing:0,duck:0}
  const g={s,p,nav:navigation([]),enemy:{x:1,y:0,z:0,active:false},actors:s.npcs.map(n=>({x:13,y:0,z:0,id:n.id})),steer(){}}
  return g
}
function battlefield(n=1,slot=0){
  const g=create(),s=g.s
  use(s,'mess');award(s,slot)
  assert.equal(spawn(g,n),n)
  s.fight.foes.forEach((v,i)=>Object.assign(v,{x:i*.41,z:.49,born:s.time+5}))
  fightCommand(g,'slot'+Math.min(slot,8),new Set())
  return g
}
function advance(g,dt,keys=new Set()){
  while(dt>.0001){
    const step=Math.min(1/60,dt)
    stepFight(g,step,keys)
    tick(g.s,step,{room:'mess',distance:30,seen:false})
    dt-=step
  }
}
function press(g,id='attack'){fightCommand(g,id,new Set())}

test('Unarmed, locked and found choices. No ambush before an actual find',()=>{
  const g=create(),s=g.s,f=s.fight
  press(g,'call');press(g,'slot6');press(g)
  assert.equal(f.slot,-1);assert.equal(f.foes.length,0)
  assert.equal(playerPose(s).slot,-1)
  advance(g,.84);use(s,'mess')
  press(g,'call');press(g,'call')
  assert.equal(f.foes.length,1);assert.equal(f.slot,0)
  assert(!f.owned[6])
})
test('Station jobs require their own milestones even on returning to the same control',()=>{
  const s=checkpoint(37,3)
  for(const [spot,key] of [['drill',6],['radio',7],['lab',8],['shop',10]]){
    interact(s,spot);assert(!s.dialog?.choices.some(c=>c.id==='takeKit:'+key));if(s.dialog)choose(s,'close')
  }
  use(s,'shop','winchBelt');use(s,'drill','takeKit:6')
  use(s,'tape');use(s,'radio','takeKit:7')
  s.fight.kills=3;use(s,'lab','takeKit:8')
  s.fight.breaks=1;use(s,'shop','takeKit:10')
  for(const i of [6,7,8,10])assert(s.fight.owned[i]&&s.journal['kit'+i])
})
test('Attack respects orientation, cover, block timing and dash collision',()=>{
  const g=battlefield(),s=g.s,f=s.fight,a=f.foes[0]
  g.p.yaw=Math.PI;press(g);advance(g,.6)
  assert.equal(a.hp,61)
  g.nav=navigation([{x:0,y:0,z:1.28,w:6,d:.18,h:3,wall:true}])
  g.p.yaw=0;press(g);advance(g,.6);assert.equal(a.hp,61)
  fightCommand(g,'dodge',new Set(['forward']))
  advance(g,.4);assert(g.p.z>1.63);assert.equal(f.dash,null)
  for(const slot of [3,5,7,8,9,10]){
    award(s,slot)
    press(g,'slot'+Math.min(slot,8))
    assert.equal(f.slot,slot)
    press(g);advance(g,2.4)
    assert.equal(a.hp,61,'cover for '+slot)
  }
})
test('Melee and automatic impacts use the intended arcs and independent charge counters',()=>{
  for(const slot of [0,1,2,3,4,5,6,7,8,9,10]){
    const g=battlefield(2,slot),s=g.s,f=s.fight
    assert.equal(f.slot,slot)
    press(g);advance(g,slot===9?2.45:1.2)
    assert(f.foes[0].hp<61,'damage '+slot)
    assert.equal(f.foes[1].hp<68,[2,3,5,7,8,9,10].includes(slot),'arc '+slot)
    if([1,3,8,9,10].includes(slot))assert(f.foes[0].sever)
    if(slot===5){assert.equal(charges(s),2.8);assert(f.foes[0].burn>s.time)}
    assert(s.bloodstains.length>0&&f.fx.length)
    assert.equal(f.attack?.slot===slot&&f.attack.done||!f.attack,true)
  }
})
test('No duplicated impact after reload. Detonations persist across saves',()=>{
  for(const slot of [0,9]){
    const g=battlefield(1,slot)
    press(g);advance(g,slot===9?.96:.22)
    const before=g.s.fight.foes[0].hp
    if(slot===9)assert.equal(before,61)
    g.s=upgrade(JSON.parse(JSON.stringify(g.s)));advance(g,1.9)
    assert.equal(g.s.fight.foes[0].hp,slot===9?0:before)
    assert.equal(g.s.fight.kills,slot===9?1:0)
  }
})
test('Single actor defence and retaliation do not use another survivor’s grudge',()=>{
  const g=battlefield(2),s=g.s,[a,b]=s.fight.foes
  const n=s.npcs[0],m=s.npcs[1]
  Object.assign(g.actors[0],{x:.22,z:.2});Object.assign(g.actors[1],{x:-.4,z:.1})
  harmCrew(s,n.id,b.uid);harmCrew(s,m.id,a.uid)
  advance(g,.74)
  assert.equal(a.aggressor,m.id);assert.equal(b.aggressor,n.id)
  assert.equal(b.hp,52);assert.equal(a.hp,45)
  const sight={seen:true,distance:1.2,toFoes:{1:{d:.9,seen:true},2:{d:.91,seen:true}}}
  assert.equal(prey(s,.02,sight,b).id,n.id)
  press(g);advance(g,.25)
  assert.equal(prey(s,.02,sight,a).id,0)
  assert.equal(prey(s,.02,sight,b).id,n.id)
})
test('Telegraphed leaps can be dodged or parried. A clean hit wounds Ilya',()=>{
  for(const id of ['dodge','guard','wait']){
    const g=battlefield(),s=g.s,f=s.fight,a=f.foes[0]
    Object.assign(a,{born:-2,ready:0})
    advance(g,.65);assert(f.warning)
    if(id!=='wait')press(g,id)
    advance(g,.22,new Set([id]))
    if(id==='guard')assert(f.parry>0&&a.stun>s.time)
    if(id==='dodge')assert(distance(a,g.p)>1.44)
    assert.equal(s.health,id==='wait'?88:100)
  }
})
test('Empty devices stay empty until the third kill. Unfound items are never gifted',()=>{
  const g=battlefield(3,2),s=g.s,f=s.fight
  award(s,5);setCharges(s,5,0)
  press(g,'slot5');press(g);assert.equal(f.attack,null)
  press(g,'slot2');advance(g,1.4,new Set(['attack']))
  assert.equal(f.kills,3)
  assert.equal(charges(s,5),3);assert.equal(charges(s,3),0)
  assert.equal(f.owned.filter(Boolean).length,3);assert.equal(gear.length,11)
})
