import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,interact,act,notes,upgrade} from '../src/story.js';
import {hydratePressure,tickPressure,isCarrier,tells,checkStash} from '../src/pressure.js';
import {comparisons} from '../src/evidence.js';
import {canFollow,resistsGather,heard,roleName,socialTick} from '../src/collective.js';

const clone=x=>JSON.parse(JSON.stringify(x));
function step(s,dt,ctx={}) {
  s.time+=dt;
  tickPressure(s,dt,ctx);
}
function select(s,id) {
  assert(s.dialog.choices.some(c=>c.id===id),id+' / '+JSON.stringify(s.dialog));
  act(s,id);
}
function ask(s,n,which) {
  interact(s,n.id);
  const c='circle:'+n.id+':';
  select(s,c+'open');select(s,c+'condition');
  if(!which)return s.dialog.choices.map(o=>o.id);
  select(s,c+'probe:'+which);
  const reply=s.dialog.body;
  select(s,'close');
  return reply;
}
function stress(seed=25) {
  const s=newGame(seed), q=s.pressure;
  s.stage=4;s.npcs[5].visible=true;s.fuel=40;
  q.nextEpisode=0;q.nextSign=1e5;
  const [a,b,c]=s.npcs.filter(n=>n.person!==s.twin);
  for(const n of s.npcs)n.pressure.nextSnap=1e5;
  a.fear=.95;a.stress=96;a.trust=40;
  Object.assign(a.pressure,{burden:.97,threshold:.2,nextSnap:0});
  const ctx={npcRooms:{},npcSight:{},npcDistances:{},npcFuelDistance:{},playerSight:{}};
  for(const n of [a,b,c]){
    n.lastRoom=n.room='garage';
    ctx.npcRooms[n.id]='garage';
    ctx.npcSight[n.id]={others:[],audible:[],player:false};
    ctx.npcDistances[n.id]=1;
    ctx.playerSight[n.id]=false;
  }
  ctx.npcSight[b.id].others=[a.id];
  ctx.npcSight[a.id].others=[b.id];
  return {s,q,a,b,c,ctx};
}

test('Only the original case carrier progresses, with ambiguous bounded physical signs and no forensic shortcut',()=>{
  const choices=new Set();
  for(let seed=0;seed<64;seed++){
    const s=newGame(seed),rand=s.rand;
    choices.add(s.twin+'/'+s.labOriginal);
    const carrier=s.npcs[(s.labOriginal?s.twin:6)-1];
    assert(isCarrier(s,carrier.id));
    const seen=new Set();
    for(let i=0;i<8;i++) {
      s.stage=i;
      if(i===3)s.npcs[5].visible=true;
      const before=carrier.pressure.infection;
      for(let j=0;j<12;j++)step(s,2);
      assert(carrier.pressure.infection>before);
      for(const n of s.npcs){
        const info=tells(s,n.id);
        assert.deepEqual(Object.keys(info).sort(),['numb','panic','slowBlink','wound']);
        assert(Object.values(info).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
        if(n!==carrier)assert.equal(n.pressure.infection,0);
        seen.add(n.pressure.phase);
      }
    }
    assert.equal(comparisons(s),0);
    assert.equal(seen.size,6);
    assert.equal(s.rand,rand);
    assert(!JSON.stringify(notes(s)).match(/slowBlink|infection|nextSnap|carrier/i));
    assert(tells(s,carrier.id).numb>.27);
  }
  assert.equal(choices.size,10);
});

test('Pre-pressure saves recover progress without resetting the mystery or consuming world randomness',()=>{
  const s=newGame(99);
  s.stage=5;s.time=410;s.npcs[5].visible=true;
  delete s.pressure;
  for(const n of s.npcs)delete n.pressure;
  const rand=s.rand,cast=s.npcs.map(n=>n.person);
  hydratePressure(s);upgrade(s);
  assert.equal(s.rand,rand);assert.deepEqual(s.npcs.map(n=>n.person),cast);
  assert(s.npcs.find(n=>isCarrier(s,n.id)).pressure.infection>40);
  const resumed=clone(s);
  for(const state of [s,resumed]){
    for(let i=0;i<240;i++)step(state,.5);
  }
  assert.deepEqual(resumed,s);
});

test('A canister moves only after actual arrival; only a witness or the later search reveals it',()=>{
  const {s,q,a,b,c,ctx}=stress();
  ctx.npcRooms[a.id]='shop';
  step(s,.6,ctx);
  assert.equal(q.runner.id,a.id);assert.equal(a.task,'cache');
  socialTick(s,ctx);assert.equal(a.room,'garage');
  ctx.npcFuelDistance[a.id]=1;
  step(s,4,ctx);assert(!q.stash);
  ctx.npcRooms[a.id]='garage';
  ctx.npcFuelDistance[a.id]=3.5;
  step(s,4,ctx);assert(!q.stash);
  ctx.npcFuelDistance[a.id]=.8;
  step(s,1,ctx);assert(!q.stash);
  const resumed=clone(s);
  step(s,1,ctx);step(resumed,1,ctx);
  assert.deepEqual(s.pressure,resumed.pressure);
  assert(q.stash.hidden&&!q.stash.witnessed&&!q.stash.discovered);
  assert(!s.taken.fuel&&!s.journal.fuelTrace&&!s.events.length);
  assert(heard(b,'incidentcache'+a.id)?.direct);
  assert(!heard(c,'incidentcache'+a.id));
  assert(!ask(s,c).some(k=>k.endsWith('garage')));
  select(s,'close');
  assert(!ask(s,c,'witness').includes('канистру'));
  assert(ask(s,b,'witness').includes(roleName(s,a)));
  assert(ask(s,c,'garage').includes('не видел'));
  assert(ask(s,a,'garage').includes('на месте'));
  a.trust=75;
  assert(ask(s,a,'garage').includes('спрятал'));
  assert.equal(comparisons(s),0);
  interact(resumed,'fuel');
  assert(resumed.dialog.title.includes('Пустой крюк'));
  assert(!resumed.dialog.body.includes(roleName(resumed,a)));
  assert(resumed.pressure.stash.discovered);
  select(resumed,'close');
  interact(resumed,'fuel');
  assert.deepEqual(resumed.inventory,['fuel']);
  assert(resumed.taken.fuel&&!resumed.pressure.stash.hidden);
  interact(resumed,'fuel');
  assert.deepEqual(resumed.inventory,['fuel']);
});

test('Seeing the concealment allows a direct question, and cancelling a full pack swap never destroys fuel',()=>{
  const {s,q,a,ctx}=stress();
  s.room='garage';
  ctx.playerSight[a.id]=true;ctx.npcFuelDistance[a.id]=1;
  step(s,1,ctx);step(s,2,ctx);
  assert(q.stash.witnessed&&s.journal.fuelTrace.body.includes(roleName(s,a)));
  assert(ask(s,a,'garage').includes('спрятал'));
  assert(!checkStash(s,'garage'));
  s.inventory=['battery','medkit','food','heater'];
  interact(s,'fuel');select(s,'close');
  interact(s,'fuel');select(s,'close');
  assert(!q.stash.hidden&&!s.taken.fuel);
  interact(s,'fuel');select(s,'swap:fuel:food');
  assert(s.taken.fuel&&s.inventory.includes('fuel'));
});

test('Taking the fuel, losing the runner, or calling the crew cancels a trip before it happens',()=>{
  for(const reason of ['taken','injury','missing','gather','dead','flight']){
    const {s,q,a,ctx}=stress();
    step(s,1,ctx);
    assert(q.runner);
    if(reason==='taken')interact(s,'fuel');
    if(reason==='injury'){a.mem.hurt=true;a.room='med';}
    if(reason==='missing'){a.task='missing';a.visible=false;}
    if(reason==='gather')a.mem.gather=true;
    if(reason==='dead'){a.alive=false;a.visible=false;}
    if(reason==='flight')s.stage=8;
    ctx.npcFuelDistance[a.id]=1;
    step(s,3,ctx);
    assert(!q.runner&&!q.stash,reason);
    assert.equal(!!s.taken.fuel,reason==='taken');
  }
});

test('An innocent escort can panic, refuse orders and regain composure during an actual conversation',()=>{
  const {s,q,a,ctx}=stress();
  s.room='garage';a.follow=true;ctx.npcSight[a.id].others=[];
  ctx.playerSight[a.id]=true;
  step(s,1,ctx);
  assert(!isCarrier(s,a.id)&&!q.runner);
  assert.equal(a.task,'panic');assert(!a.follow);
  assert(s.events.some(e=>e.interrupt&&e.speaker===a.id));
  assert(resistsGather(s,a)&&!canFollow(s,a));
  assert(ask(s,a,'health').includes('Постой рядом'));
  interact(s,a.id);select(s,'circle:'+a.id+':open');select(s,'circle:'+a.id+':steady');select(s,'close');
  assert.equal(a.task,'rest');
  assert(!resistsGather(s,a)&&canFollow(s,a));
});

test('A false charge changes only listeners and can be retracted in private',()=>{
  const kinds=new Set();
  for(let seed=0;seed<40;seed++) {
    const {s,a,b,c,ctx}=stress(seed);
    s.room='garage';s.taken.fuel=true;
    s.pressure.seed=Math.imul(seed+31,0x45982a);
    ctx.playerSight[a.id]=true;
    const prior=b.relations[a.id]??48;
    step(s,1,ctx);
    const charge=a.pressure.allegation;
    if(!charge)continue;
    kinds.add(charge.kind);
    assert.equal(charge.target,b.id);
    assert(ask(s,b,'witness').includes(charge.line));
    assert(!ask(s,c,'witness').includes(charge.line));
    if(charge.kind==='frame')assert((b.relations[a.id]??48)<prior);
    assert(ask(s,a,'conflict').includes('спрашиваешь'));
    a.trust=70;
    assert(ask(s,a,'conflict').includes('додумал'));
    assert(charge.corrected);
    assert.equal(comparisons(s),0);
  }
  assert.deepEqual([...kinds].sort(),['frame','locker']);
});

test('Shock and sleeplessness can produce every apparent sign in a human; seeing the person is required',()=>{
  const {s,a,q,ctx}=stress();
  a.mem.hurt=true;a.mind.fatigue=1;
  q.nextEpisode=1e5;
  s.room='garage';
  a.pressure.insomnia=1;
  const signs=new Set();
  for(const room of ['garage','walk']) {
    a.room=a.lastRoom=s.room=ctx.npcRooms[a.id]=room;
    ctx.playerSight[a.id]=false;
    q.nextSign=0;
    step(s,36,ctx);
    assert(!s.events.length);
    ctx.playerSight[a.id]=true;
    for(let i=0;i<50;i++) {
      a.pressure.flare=1;a.pressure.nextSlip=q.nextSign=0;
      step(s,1,ctx);
      signs.add(a.pressure.latest.kind);
      assert(s.journal['glimpse'+a.id]);
      assert(ask(s,a,'health'));
      s.events=[];
    }
  }
  assert.deepEqual([...signs].sort(),['blink','cut','old','pain','skill','still']);
  assert.equal(a.pressure.infection,0);
  assert(tells(s,a.id).wound>.7);
  assert.equal(comparisons(s),0);
});

test('After a change the absent actor stops speaking and only recent eyewitnesses remember the change',()=>{
  const {s,b,c,ctx}=stress();
  const a=s.npcs.find(n=>isCarrier(s,n.id));
  s.exam={id:a.id};ctx.npcRooms[a.id]='garage';
  ctx.npcSight[b.id].others=[a.id];
  step(s,.2,ctx);
  s.exam=null;s.exposure={id:a.id,at:s.time};a.alive=a.visible=false;a.exposed=true;
  c.listener=a.id;
  s.collective.aside={queue:[{id:a.id,to:c.id}]};
  step(s,.1,ctx);
  assert(!s.collective.aside&&!c.listener);
  assert(heard(b,'incidentchange'+a.id));
  assert(!heard(c,'incidentchange'+a.id));
  assert.deepEqual(tells(s,a.id),{numb:0,slowBlink:0,panic:0,wound:0});
  step(s,3,ctx);
  assert.equal(b.pressure.history.filter(e=>e.kind==='change').length,1);
  assert(s.npcs.filter(n=>n.alive).every(n=>!n.pressure.infection));
});
