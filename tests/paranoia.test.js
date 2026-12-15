import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,interact,tick,notes,radio,crew} from '../src/story.js';
import {heard} from '../src/collective.js';
import {phrase,comparisons} from '../src/evidence.js';

const clone=s=>JSON.parse(JSON.stringify(s));
function choose(s,id) {
  assert(s.dialog?.choices.some(c=>c.id===id),id+' / '+JSON.stringify(s.dialog));
  act(s,id);
  if(s.dialog) {
    assert(s.dialog.choices.length<=9);
    assert(!JSON.stringify(s.dialog).includes('undefined'));
  }
}
function close(s) { if(s.dialog)choose(s,'close'); }
function use(s,id,...args) {
  assert(!s.dialog);
  interact(s,id);
  for(const key of args)choose(s,key);
  close(s);
}
function start(seed=103,answer='silence') {
  const s=newGame(seed);
  use(s,'mess');
  for(const n of s.npcs.filter(n=>n.room==='mess'))use(s,n.id);
  use(s,'shop','relay');
  use(s,'gen','section:'+s.section,'bus:'+s.bus,'respond:'+answer);
  use(s,'heater');use(s,'med','thaw');use(s,'lab');
  assert.equal(s.stage,3);
  return s;
}
function investigated(seed) {
  const s=start(seed);
  use(s,'log');use(s,'garage');use(s,'gen','start');use(s,s.incident,'save:hand');
  assert.equal(s.stage,4);assert(comparisons(s)===1);
  return s;
}
function scene(s,ids,{room='mess',blind=[],player='mess',dt=1,monster=false}={}) {
  const npcRooms={},npcSight={};
  for(const n of s.npcs){
    const visible=ids.includes(n.id)&&!blind.includes(n.id);
    npcRooms[n.id]=ids.includes(n.id)?room:'quarters';
    npcSight[n.id]={player:visible&&room===player,creature:visible&&monster,
      others:visible?ids.filter(x=>x!==n.id&&!blind.includes(x)):[]};
  }
  tick(s,dt,{room:player,creatureRoom:monster?room:'drill',seen:false,distance:36,npcRooms,npcSight});
}
function beginMeeting(s,id) {
  interact(s,id);choose(s,'circle:'+id+':open');
}
function share(s,id,index=0) {
  beginMeeting(s,id);choose(s,'circle:'+id+':show');choose(s,'circle:'+id+':proof:'+index);
}
function accuse(s,who,target) {
  beginMeeting(s,who);choose(s,'circle:'+who+':choose');choose(s,'circle:'+who+':name:'+target);
}

test('Closed call, private channels and unshown journal entries stay private',()=>{
  const s=start(71);
  for(const n of s.npcs) {
    assert.equal(!!heard(n,'call'),n.person===s.twin);
    if(n.person!==s.twin)assert.equal(n.mem.call,undefined);
    assert.equal(heard(n,'proof0'),undefined);
  }
  const whole=start(71,'help');
  assert(whole.npcs.every(n=>heard(n,'call')?.mode==='radio'));
  const t=investigated(71);
  assert(t.npcs.every(n=>!heard(n,'proof0')));
  radio(t);choose(t,'channels');choose(t,'channel:2');close(t);
  use(t,'shop','thread:2');use(t,'med','thread:2','thread:2:a');
  assert(heard(t.npcs[1],'private2'));
  assert(t.npcs.filter(n=>n.id!==2).every(n=>!heard(n,'private2')&&!n.mem.heard2));
});

test('Proof reaches only physically present listeners and survives a mid-interruption save',()=>{
  const s=investigated(8);
  // Intended destinations have no bearing on the ability to hear the room.
  s.npcs[3].room='mess';s.npcs[4].isolated=true;
  scene(s,[1,2,3,5],{blind:[3]});
  share(s,1);
  for(const n of s.npcs)assert.equal(!!heard(n,'proof0'),[1,2].includes(n.id));
  const saved=clone(s);
  for(const state of [s,saved]) {
    choose(state,'circle:1:next');
    assert.equal(state.dialog.person,2);
    assert.equal(state.dialog.address,1);
    assert(state.dialog.interrupt);
    choose(state,'circle:1:next');
    close(state);
  }
  assert.deepEqual(clone(s),saved);
  assert(s.journal.discussion0.body.includes('перебивает'));
});

test('Evidence travels as attributed hearsay over real contacts, with a bounded path',()=>{
  const s=investigated(20);
  scene(s,[1]);share(s,1);close(s);
  s.npcs[0].relations[2]=80;
  s.npcs[1].relations[3]=80;
  s.npcs[2].relations[4]=80;
  for(let id=1;id<=3;id++){
    for(let i=0;i<8;i++){
      s.socialAt=s.time;
      scene(s,[id,id+1],{room:'radio',player:'gen'});
    }
    const next=heard(s.npcs[id],'proof0');
    if(id<3){
      assert(next);
      assert.equal(next.mode,'heard');
      assert(!next.direct);
      assert.equal(next.from,id);
      assert.deepEqual(next.path,id===1?[1,2]:[1,2,3]);
      assert.equal(next.room,'radio');
    }else assert(!next);
  }
  scene(s,[2]);share(s,2);close(s);
  const proof=heard(s.npcs[1],'proof0');
  assert(proof.direct);assert.deepEqual(proof.path,[2]);
});

test('A private contradiction needs a disclosure, blaming and defending change real relationships',()=>{
  const s=investigated(45);
  scene(s,[1,2,3]);
  const chief=s.npcs[0], medic=s.npcs[1], far=s.npcs[3];
  const old=medic.trust, distant=far.trust;
  accuse(s,1,1);
  assert(medic.trust<old);assert.equal(far.trust,distant);
  assert(heard(medic,'accused1'));assert(!heard(far,'accused1'));
  const aborted=clone(s);
  close(aborted);
  assert(!aborted.discussion);
  assert(!aborted.npcs[1].mind.disputed[1]);
  const friendship=chief.relations[2];
  choose(s,'circle:1:next');
  assert.equal(s.dialog.person,2);
  assert(s.dialog.interrupt);assert(chief.relations[2]>friendship);
  while(s.discussion)choose(s,'circle:1:next');
  const low=chief.trust;
  choose(s,'circle:1:repair');close(s);
  assert(chief.trust>low);assert(chief.mind.apology);
  assert(heard(medic,'apology1'));assert(!heard(far,'apology1'));
  assert(!JSON.stringify(notes(s)).includes('labOriginal'));
});

test('People who did not witness a promise, isolation or release do not react to them',()=>{
  const s=start(17);
  scene(s,[1,2,3],{blind:[2]});
  const hidden=s.npcs[1], t=hidden.trust;
  use(s,1,'ask:1:memory','ask:1:yes');
  use(s,1,'ask:1:orders','ask:1:isolate');
  use(s,1,'ask:1:orders','ask:1:isolate');
  assert.equal(hidden.trust,t);
  assert(!heard(hidden,'lock1'));assert(!heard(hidden,'pledge1'));
  assert(heard(s.npcs[2],'lock1'));assert(heard(s.npcs[2],'unlock1'));
  use(s,2,'ask:2:testify');
  assert(!s.journal.testimony2.body.includes('запер дверь'));
});

test('Frightened and alienated people refuse orders, care and rest allow recovery',()=>{
  const s=start(13);
  const actor=s.npcs.find(n=>n.person!==s.twin),id=actor.id;
  actor.trust=23;actor.stress=94;actor.fear=.86;actor.room='shop';
  radio(s);choose(s,'gather');
  assert.equal(actor.room,'shop');
  use(s,id,'ask:'+id+':orders','ask:'+id+':follow');
  assert(!actor.follow);
  use(s,'food');use(s,id,'ask:'+id+':orders','ask:'+id+':support');
  use(s,id,'ask:'+id+':orders','ask:'+id+':follow');
  assert(actor.follow);
  assert(actor.fear<.2);
});

test('Bystander silence, interruptions and organic exchanges respect sight and rooms',()=>{
  const s=newGame(89);
  const ids=s.npcs.filter(n=>n.room==='mess').map(n=>n.id);
  scene(s,ids,{dt:12});
  const aside=s.events.find(e=>e.speaker);
  assert(aside&&ids.includes(aside.speaker));
  assert.equal(typeof aside.line,'string');
  const leave=clone(s);
  scene(leave,ids,{player:'gen',dt:7});
  assert.equal(leave.events.filter(e=>e.speaker).length,1);
  scene(s,ids,{dt:7});
  assert.equal(s.events.filter(e=>e.speaker).length,2);
  assert.notEqual(s.events.filter(e=>e.speaker)[1].speaker,aside.speaker);
  const t=investigated(62);
  scene(t,[1,2],{blind:[2],monster:true});
  assert(heard(t.npcs[0],'encounter'));
  assert(!heard(t.npcs[1],'encounter'));
  assert(t.npcs[0].startledUntil>t.time);
});

test('Legacy save upgrades retain previous decisions, crew identities and mandatory clues',()=>{
  const s=investigated(56);
  const candidate=s.npcs[0];
  candidate.mem.lockWitness=2;
  for(const n of s.npcs) {
    delete n.mind;delete n.listener;delete n.anomaly;delete n.speakingUntil;delete n.startledUntil;
  }
  delete s.collective;
  const old=clone(s);
  scene(old,[1,2]);
  assert(heard(old.npcs[0],'lock2'));
  assert.equal(old.twin,s.twin);assert.equal(old.labOriginal,s.labOriginal);
  for(const id of [old.twin,6])use(old,id,'ask:'+id+':exam','ask:'+id+':word');
  use(old,'quarters');
  assert.equal(comparisons(old),2);
});

test('Across every identity and origin, social pressure cannot corrupt or mark the checkable evidence',()=>{
  const coverage=new Set();
  for(let seed=0;seed<64;seed++){
    const s=investigated(seed);
    coverage.add(s.twin+'/'+s.labOriginal);
    scene(s,[1,2,3,4,5,6]);
    accuse(s,s.twin,6);while(s.discussion)choose(s,'circle:'+s.twin+':next');close(s);
    for(const id of [s.twin,6]){
      use(s,id,'ask:'+id+':exam','ask:'+id+':word');
      const ctx={room:'mess',creatureRoom:'drill',seen:false,distance:36,npcDistances:{[id]:1}};
      for(let i=0;s.stamina<99&&i<60;i++)tick(s,.2,ctx);
      use(s,id,'ask:'+id+':exam','ask:'+id+':wrist','commit:'+id+':inspect');
      assert.equal(s.exam?.id,id);
      for(let i=0;s.exam&&i<36;i++)tick(s,.2,{...ctx,grip:true});
      assert(s.npcs[id-1].mem.inspected);
    }
    use(s,'quarters');use(s,'med');
    const before=[s.journal.reply1.body,s.journal.reply2.body];
    share(s,2,2);
    assert(!s.dialog.body.includes(phrase(s,true)));
    assert(!s.dialog.body.includes(phrase(s,false)));
    close(s);
    for(const id of [s.twin,6]) use(s,id,'ask:'+id+':exam','ask:'+id+':word');
    assert.deepEqual(before,[s.journal.reply1.body,s.journal.reply2.body]);
    assert(before[+s.labOriginal].includes(phrase(s,true)));
    assert(before[1-+s.labOriginal].includes(phrase(s,false)));
    assert.equal(comparisons(s),3);
    assert(s.npcs.every(n=>crew[n.person].name.length>0));
  }
  assert.equal(coverage.size,10);
});

test('A heard question does not grant visual knowledge of a nearby detention',()=>{
  const s=start(63);
  const sight={
    1:{player:true,others:[],audible:[2],hearPlayer:true},
    2:{player:false,others:[],audible:[1],hearPlayer:true}
  };
  tick(s,1,{room:'mess',npcSight:sight,npcRooms:{1:'mess',2:'mess'}});
  beginMeeting(s,1);choose(s,'circle:1:hear');
  choose(s,'circle:1:next');
  assert.equal(s.dialog.person,2);
  assert.equal(s.dialog.interrupt,true);
  close(s);
  use(s,1,'ask:1:orders','ask:1:isolate');
  assert(!heard(s.npcs[1],'lock1'));
});

test('A frightened innocent may conceal a secret, then retract the denial after being listened to',()=>{
  const s=start(94);
  const n=s.npcs.find(t=>t.person!==s.twin);
  const id=n.id;
  assert(n.trust<65);
  interact(s,id);choose(s,'ask:'+id+':secret');
  assert.equal(s.dialog.body,crew[n.person].denial);
  choose(s,'ask:'+id+':comfort');choose(s,'ask:'+id+':secret');
  assert(s.dialog.body.includes('ложь'));
  assert(s.dialog.body.includes(crew[n.person].secret));
  close(s);
  n.trust=4;
  use(s,id,'ask:'+id+':secret');
  assert(s.journal['secret'+id].body.includes(crew[n.person].secret));
  assert.equal(comparisons(s),0);
});

test('Social sampling adapts to visible behavior, keeps secret beliefs private and never targets unseen player movement',()=>{
  const s=start(20);
  const echo=s.npcs[(s.labOriginal?s.twin:6)-1];
  const peers=s.npcs.filter(m=>m.id!==echo.id).slice(0,2);
  for(const n of peers) {
    n.mind.mode='steady';
    n.mind.disputed[4]=true;
    n.suspicion[4]=68;
  }
  s.socialAt=0;
  scene(s,[echo.id,...peers.map(n=>n.id)],{room:'lab',player:'garage'});
  assert.equal(echo.mind.mode,'steady');
  assert(echo.mind.watch.length===2);
  assert(echo.mind.watch.every(q=>q.subjects.length===0));
  assert(!echo.mem.lastSeen);
  assert(!echo.suspicion[4]);
  assert(!heard(echo,'proof0'));
});

test('Missing person, rescue and loss produce distinct reports via the open channel',()=>{
  const s=start(95);
  use(s,'log');use(s,'garage');
  const id=s.npcs.find(n=>n.visible&&n.person!==s.twin).id;
  const n=s.npcs[id-1];
  assert.equal(heard(n,'missing').mode,'radio');
  use(s,'gen','start');
  const failure=clone(s);
  use(s,s.incident,'save:hand');
  assert(heard(n,'rescued'));
  use(s,id,'ask:'+id+':testify');
  assert(s.journal['testimony'+id].body.includes('вытащил'));
  use(failure,failure.incident,'save:leave');
  assert(heard(failure.npcs[id-1],'abandon'));
  use(failure,id,'ask:'+id+':testify');
  assert(failure.journal['testimony'+id].body.includes('отошёл'));
});

test('Both people can challenge each other with shared memories for every identity, with neither answer marked',()=>{
  const casts=new Set();
  for(let seed=0;seed<64;seed++){
    const s=start(seed), primary=seed%2?6:s.twin;
    const other=primary===6?s.twin:6;
    scene(s,[primary,other]);
    assert(heard(s.npcs[primary-1],'counterpart'));
    beginMeeting(s,primary);choose(s,'circle:'+primary+':hear');
    assert.equal(s.dialog.person,primary);
    assert.equal(s.dialog.address,other);
    choose(s,'circle:'+primary+':next');
    assert.equal(s.dialog.person,other);
    assert.equal(s.dialog.address,primary);
    assert(s.dialog.interrupt);
    assert(!s.dialog.body.includes(phrase(s,true)));
    choose(s,'circle:'+primary+':next');close(s);
    assert(s.npcs[primary-1].mind.mirrorSpoken);
    assert(s.npcs[other-1].mind.mirrorSpoken);
    assert.equal(comparisons(s),0);
    casts.add(s.twin+'/'+s.labOriginal);
  }
  assert.equal(casts.size,10);
});
