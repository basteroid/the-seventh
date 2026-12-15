import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,interact,act,tick,upgrade} from '../src/story.js';
import {checkpoint} from './encounter.js';
import {offend} from '../src/hunt.js';
import {award,gear,charges,setCharges,equipmentName,sources} from '../src/gear.js';
import {statusLine} from '../src/quarantine.js';

const clone=s=>JSON.parse(JSON.stringify(s));
function choose(s,id){
  assert(s.dialog?.choices.some(c=>c.id===id),id+' / '+JSON.stringify(s.dialog));
  act(s,id);
}
function use(s,id,...choices){
  assert(!s.dialog&&!s.exam);
  interact(s,id);
  for(const key of choices)choose(s,key);
  if(s.dialog)choose(s,'close');
}
function encounter(){
  const s=checkpoint(37,4);
  const c=s.creature,f=s.fight;
  const crew=s.npcs.find(n=>n.alive&&n.visible&&n.person!==s.twin);
  return {s,c,f,crew};
}
const near={seen:true,distance:1.13,creatureRoom:'garage'};

test('A fresh shift has no equipment or contact damage before the actual journal discovery',()=>{
  const s=newGame(19),f=s.fight,c=s.creature;
  assert.equal(f.slot,-1);assert(!f.ready&&!f.owned.some(Boolean));
  assert(statusLine(s,'19:10').includes('пустые руки'));
  Object.assign(c,{active:true,state:'watch',next:72});
  tick(s,.9,near);
  assert.equal(c.speed,0);assert.equal(c.contact,0);assert.equal(s.health,100);
  assert(!f.owned.some(Boolean));
  interact(s,'mess');
  assert(s.dialog.body.includes('Скол')&&s.journal.kit0);
  assert(f.owned[0]&&f.ready&&f.slot===0);
  assert(statusLine(s,'19:10').includes('Скол'));
  choose(s,'close');use(s,'mess');upgrade(s);
  assert.equal(s.events.filter(ev=>ev.sound==='equip').length,1);
});

test('A positive test before the journal yields exactly one fragment and preserves the rupture delay',()=>{
  let s;
  for(let i=0;i<32;i++){s=newGame(i);if(s.labOriginal)break;}
  const id=s.twin;
  tick(s,.1,{room:'gen'});
  use(s,id,'ask:'+id+':exam','test:'+id+':blood','commit:'+id+':blood');
  for(let i=0;i<80;i++)tick(s,.1,{...near,room:'gen',grip:true,npcDistances:{[id]:1}});
  if(s.exam)tick(s,.1,{...near,room:'gen',grip:true,npcDistances:{[id]:1}});
  assert(s.exposure&&!s.journal.shift);
  assert(s.fight.owned[0]&&s.journal.kit0.body.includes('обломков'));
  assert(s.journal.positive.body.includes('Скол'));
  tick(s,1.4,near);
  assert.equal(s.creature.speed,0);assert.equal(s.creature.contact,0);
  use(s,'mess');
  assert.equal(s.events.filter(e=>e.sound==='equip').length,1);
  assert(s.journal.kit0.body.includes('обломков'));
});

test('Optional finds follow the shift and analysis, and only a successful rescue earns the reward',()=>{
  const s=checkpoint(6,1);
  use(s,'shop','takeKit:1');
  assert.equal(s.fight.slot,1);
  interact(s,'shop');assert(!s.dialog.choices.some(c=>c.id==='takeKit:1'));choose(s,'close');
  interact(s,'cold');assert(!s.dialog.choices.some(c=>c.id==='takeKit:2'));choose(s,'close');
  const t=checkpoint(17,3);
  use(t,'cold','takeKit:2');assert.equal(t.fight.slot,2);
  assert(t.journal.ice&&t.journal.kit2);
  for(const answer of ['hand','kit','leave']){
    const r=checkpoint(28,4);
    interact(r,r.incident);
    assert(!r.dialog.choices.some(c=>c.id==='takeKit:2'));
    choose(r,'save:'+answer);
    assert.equal(r.fight.owned[3],answer!=='leave');
    assert.equal(charges(r,3),answer==='leave'?0:3);
    if(answer!=='leave')assert(r.dialog.body.includes('Вспышка'));
  }
});

test('Legacy saves recover earned equipment once and preserve partial reserves on reload',()=>{
  const s=checkpoint(63,5);
  delete s.fight;delete s.journal.shift;delete s.journal.kit0;delete s.journal.kit3;
  const rand=s.rand;
  upgrade(s);
  assert(s.fight.owned[0]&&s.fight.owned[3]);
  assert.equal(s.rand,rand);
  setCharges(s,3,1);
  s.fight.owned.length=4;delete s.fight.ammo;
  const saved=clone(s);
  upgrade(saved);upgrade(saved);
  assert.equal(charges(saved,3),1);
  assert.equal(saved.fight.owned.length,gear.length);
  assert.deepEqual(saved.fight.ammo,{});
  assert.equal(saved.events.filter(e=>e.sound==='equip').length,2);
});

test('Eleven finds retain independent reserves, fractional duration, active item and status across saves',()=>{
  const s=newGame(64);
  use(s,'mess');
  assert.equal(gear.length,11);assert.equal(sources.length,gear.length);
  for(let slot=1;slot<gear.length;slot++){
    const held=s.fight.slot;
    award(s,slot);
    assert(s.journal['kit'+slot].title.includes(gear[slot].name));
    if(slot>=8)assert(s.fight.feed.endsWith('[9]'));
    if([3,5,7,8,9,10].includes(slot)){
      assert.equal(charges(s,slot),3);assert.equal(s.fight.slot,held);
      setCharges(s,slot,slot===5?2.8:1);
      award(s,slot);
      assert.equal(charges(s,slot),slot===5?2.8:1);
    }else assert.equal(s.fight.slot,slot);
  }
  const restored=upgrade(clone(s));
  restored.fight.slot=5;
  assert(equipmentName(restored).includes('2,8 с'));
  for(let i=0;i<14;i++)setCharges(restored,5,charges(restored)-.2);
  assert.equal(charges(restored),0);
  for(const slot of [3,7,8,9,10])assert.equal(charges(restored,slot),1);
});

test('Watching at 5.8 m starts pursuit, uninterrupted contact hurts the player and a follower cannot replace the chosen target',()=>{
  const {s,c,f,crew}=encounter();
  crew.follow=true;
  tick(s,.1,{...near,distance:5.81});
  assert.equal(c.state,'watch');
  tick(s,.1,{...near,distance:5.8});
  assert.equal(c.state,'hunt');assert.equal(c.prey,0);
  tick(s,.5,{...near,distance:1.6});assert.equal(c.contact,0);
  tick(s,.6,near);
  tick(s,.1,{...near,seen:false});
  assert.equal(c.contact,0);
  tick(s,.7,near);assert.equal(s.health,100);
  tick(s,.03,near);
  assert.equal(s.health,75);assert.equal(f.lastHurt,s.time);
  assert.equal(c.state,'retreat');assert.equal(c.prey,null);
  assert(!crew.mem.hurt&&crew.follow);
});

test('A crew target in a different room is pursued and remembers the actual attacker',()=>{
  const {s,c,crew}=encounter();
  const id=crew.id;
  s.hidden=true;
  const ctx={distance:25,seen:false,room:'garage',npcRooms:{[id]:'med'},toFoes:{[id]:{seen:true,d:1.19}}};
  tick(s,.3,ctx);
  assert.equal(c.state,'hunt');assert.equal(c.prey,id);assert.equal(c.target,'med');
  assert(!crew.mem.hurt);
  tick(s,.43,ctx);
  assert(crew.mem.hurt);assert.equal(crew.woundedAt,s.time);
  assert.equal(crew.offender,'boss');assert.equal(crew.grudgeUntil,s.time+8);
  assert.equal(crew.counterAt,s.time+.62);
  assert.equal(c.state,'retreat');assert.equal(s.health,100);
});

test('Retaliation changes the intended target and cannot carry contact across people',()=>{
  const {s,c,crew}=encounter();
  const ctx={...near,toFoes:{[crew.id]:{seen:true,d:1}}};
  offend(s,c,crew.id);
  tick(s,.63,ctx);assert.equal(c.prey,crew.id);
  offend(s,c,0);
  tick(s,.11,ctx);assert.equal(c.prey,0);
  assert.equal(s.health,100);assert(!crew.mem.hurt);
  tick(s,.62,ctx);assert.equal(s.health,75);assert(!crew.mem.hurt);
});

test('Guard, parry and absolute stun use separate injury and movement rules',()=>{
  const light=encounter();
  light.f.guard=true;
  tick(light.s,.78,near);
  assert.equal(light.s.health,95);
  assert.equal(light.f.clash,light.s.time);
  assert.equal(light.c.state,'retreat');
  const {s,c,f}=encounter();
  tick(s,.56,near);
  f.guard=true;f.guardAt=s.time;
  tick(s,.18,near);
  assert.equal(f.parry,s.time);assert.equal(s.health,100);
  assert.equal(c.speed,0);assert.equal(c.contact,0);assert.equal(c.prey,null);
  tick(s,1.4,near);
  assert.equal(c.speed,0);assert.equal(c.contact,0);
  tick(s,.2,{...near,distance:3});
  assert(c.speed>0);assert.equal(c.prey,0);
});

test('A broken creature can withdraw once stun ends, with no second attack before its chase timer',()=>{
  const {s,c,f}=encounter();
  Object.assign(c,{state:'retreat',target:'tunnel',room:'tunnel',moved:s.time+5,next:s.time+21});
  f.broken=s.time+6;f.stun=s.time+.86;
  tick(s,.5,near);assert.equal(c.speed,0);
  tick(s,.5,near);assert(c.speed>0);
  for(let i=0;i<19;i++)tick(s,1,near);
  assert.equal(c.state,'retreat');assert.equal(s.health,100);
  tick(s,1.1,near);tick(s,.1,near);
  assert.equal(c.state,'hunt');assert.equal(c.prey,0);
});
