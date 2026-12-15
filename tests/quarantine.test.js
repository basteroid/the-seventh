import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newGame,act,interact,upgrade} from '../src/story.js'
import {advanceExam,commence,statusLine,tension} from '../src/quarantine.js'
import {isCarrier} from '../src/pressure.js'

const local=()=>({grip:true,npcRooms:{1:'radio',2:'mess',3:'mess',4:'shop',5:'lab',6:'mess'},
  npcPositions:{2:{x:1,y:0,z:0},3:{x:2,y:0,z:0},6:{x:0,y:0,z:0,yaw:3}},
  npcDistances:{2:.8,3:1.55,6:.85},player:{x:0,y:0,z:1}})
const run=(s,t,ctx=local())=>{
  for(let i=0;i<Math.round(t*20);i++){s.time+=.05;advanceExam(s,.05,ctx)}
}
function click(s,id){
  assert(s.dialog?.choices.some(c=>c.id===id),id)
  act(s,id)
}
test('An examination costs a blade and fuel, including an interrupted attempt',()=>{
  const s=newGame(38)
  interact(s,2);click(s,'ask:2:exam');click(s,'ask:2:wrist')
  assert.equal(s.dialog.kind,'quarantine')
  assert(!s.npcs[1].mem.inspected)
  click(s,'commit:2:inspect')
  assert.equal(s.fuel,69)
  assert.equal(s.blades,1)
  run(s,3)
  run(s,.6,{...local(),grip:false})
  assert(!s.exam)
  assert(!s.npcs[1].mem.inspected)
  assert.equal(s.blades,1)
  commence(s,2,'blood')
  run(s,.1,{moving:true})
  assert(!s.exam)
  assert.equal(s.blades,0)
  assert.equal(s.fuel,62)
  interact(s,2);click(s,'ask:2:exam');click(s,'test:2:blood')
  assert.deepEqual(s.dialog.choices.map(c=>c.id),['close'])
  click(s,'close')
  s.room='med';interact(s,'med');click(s,'blades')
  assert.equal(s.blades,3)
  s.blades=0;interact(s,'med');click(s,'blades')
  assert.equal(s.blades,1)
  assert.equal(s.fuel,59)
})
test('An autopsy can be completed in one uninterrupted hold and cannot target a living NPC',()=>{
  const s=newGame(38)
  commence(s,2,'post');assert(!s.exam)
  Object.assign(s.npcs[1],{visible:false,alive:false})
  interact(s,'remains:2');click(s,'commit:2:post')
  run(s,10.8);assert(s.exam);assert(!s.npcs[1].mem.autopsy)
  run(s,.4)
  assert(s.npcs[1].mem.autopsy);assert(!s.exam)
  assert(s.stamina>0);assert.equal(s.fuel,64)
})
test('A hostile healthy witness must actually reach the player and have line of sight',()=>{
  for(const [dist,seen] of [[1,true],[3,true],[1,false]]){
    const s=newGame(38),ctx=local()
    assert(!isCarrier(s,2)&&!isCarrier(s,3))
    ctx.npcDistances[3]=dist
    ctx.npcSight={3:{hearPlayer:true,player:seen}}
    s.npcs[2].stress=88
    commence(s,2,'blood');run(s,4,ctx)
    assert(s.exam.violent)
    const saved=upgrade(JSON.parse(JSON.stringify(s)))
    run(saved,4.2,ctx)
    assert(saved.npcs[1].mem.negative)
    assert(!saved.exposure)
    assert.equal(saved.health,dist<1.86&&seen?88:100)
    assert.equal(saved.blades,1)
  }
})
test('First reaction injures everyone present but nobody behind the other bulkheads',()=>{
  const s=newGame(38),ctx=local()
  assert(isCarrier(s,6))
  s.npcs[5].visible=true;s.stage=3
  commence(s,6,'blood');run(s,7.85,ctx)
  assert(!s.exposure);assert.equal(s.health,100)
  run(s,.25,ctx)
  assert.equal(s.exposure.id,6)
  assert.equal(s.panic,100)
  assert(s.creature.active)
  assert.equal(s.creature.state,'hunt')
  assert.equal(s.health,76)
  assert(s.npcs[1].mem.hurt&&s.npcs[2].mem.hurt)
  for(const i of [0,3,4])assert(!s.npcs[i].mem.hurt)
  assert(s.bloodstains.length>=4)
  assert(!s.npcs[5].visible)
})
test('Telemetry has seven fields, keeps counters private and persists injuries',()=>{
  const s=newGame(38)
  s.injuries.push('рваная рана плеча')
  const line=statusLine(s,'19:10')
  assert.equal(line.split(' | ').length,7)
  assert(line.includes('рваная рана плеча'))
  for(const n of s.npcs)n.pressure.infection=91.236
  assert.equal(statusLine(s,'19:10'),line)
  s.heat=true;s.fuel=.25
  tension(s,1,{})
  assert(!s.heat);assert.equal(s.fuel,0)
  assert.equal(s.battery,92)
})
