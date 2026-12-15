import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, interact, act, canEnter, objective, target, tick, notes, radio, useItem, crew, chapter, focus } from '../src/story.js';
import { badge, comparisons, phrase, places } from '../src/evidence.js';
import { byId, spots } from '../src/layout.js';
import {threads} from '../src/channels.js';

function choose(s,id) {
  assert(s.dialog?.choices.some(c=>c.id===id),id+' / '+JSON.stringify(s.dialog));
  act(s,id);
}
function close(s) { if(s.dialog) choose(s,'close'); }
function doAt(s,spot,...choices) {
  assert(!s.dialog,'Open dialog '+s.dialog?.title);
  interact(s,spot);
  for(const id of choices) choose(s,id);
  close(s);
  assert(byId[target(s)],'Bad target in '+chapter(s)+' '+objective(s));
  const marker=focus(s);
  if(typeof marker==='string') {
    const spot=spots.find(b=>b.id===marker);
    assert(spot && !s.taken[marker],'Invalid target marker '+marker);
    assert.equal(spot.room,target(s));
  } else if(marker!==null) {
    const n=s.npcs[marker-1];
    assert(n?.visible && n.alive,'Missing actor '+marker);
    assert.equal(n.room,target(s));
  }
}
function intro(seed) {
  const s=newGame(seed);
  assert.equal(s.npcs.length,6);
  assert.equal(s.npcs.filter(n=>n.visible).length,5);
  assert(canEnter(s,'med','lab'));
  doAt(s,'mess');
  for(const n of s.npcs.filter(n=>n.room==='mess')) doAt(s,n.id,'ask:'+n.id+':memory','ask:'+n.id+':yes');
  doAt(s,'shop','relay');
  assert.equal(s.stage,1);
  doAt(s,'gen','section:'+s.section,'bus:'+s.bus,'respond:help');
  assert.equal(s.stage,2);
  assert.equal(s.npcs[s.twin-1].room,'gen');
  doAt(s,'heater');
  doAt(s,'med','thaw');
  assert.equal(canEnter(s,'med','lab'),'');
  doAt(s,'lab');
  assert.equal(s.stage,3);
  assert.equal(s.npcs[5].room,'lab');
  assert.equal(s.npcs[5].person,s.twin);
  assert(s.npcs[5].visible);
  return s;
}
function rescue(s,choice='hand') {
  assert.equal(s.stage,4);
  assert(!s.power);
  doAt(s,'gen','start');
  if(choice==='kit') doAt(s,'medkit');
  doAt(s,s.incident,'save:'+choice);
  assert.equal(s.npcs[s.missing-1].alive,choice!=='leave');
}
function ask(s,key) {
  for(const id of [s.twin,6]) {
    if(key!=='wrist')doAt(s,id,'ask:'+id+':exam','ask:'+id+':'+key);
    else hold(s,id,'inspect');
  }
}
function hold(s,id,kind) {
  const n=s.npcs[id-1],room=n.lastRoom||n.room;
  const ctx={room,seen:false,distance:36,npcRooms:{[id]:room},npcDistances:{[id]:1}};
  for(let i=0;i<180&&(s.stamina<99||s.room!==room);i++)tick(s,.2,ctx);
  doAt(s,id,'ask:'+id+':exam',kind==='inspect'?'ask:'+id+':wrist':'test:'+id+':blood','commit:'+id+':'+kind);
  assert.equal(s.exam?.kind,kind);
  for(let i=0;s.exam&&i<50;i++)tick(s,.2,{...ctx,grip:true});
  assert(!s.exam);
  assert(kind==='inspect'?n.mem.inspected:n.exposed||n.mem.negative);
}
function investigate(s,all=false,save='hand') {
  doAt(s,'log');
  doAt(s,'garage');
  rescue(s,save);
  doAt(s,'cold');
  doAt(s,'tracks');
  assert.equal(comparisons(s),2);
  if(all) {
    doAt(s,'quarters');
    doAt(s,'med');
    ask(s,'word'); ask(s,'wrist');
    assert.equal(comparisons(s),4);
  }
  return s;
}
function abyss(s,choice='hand') {
  doAt(s,'walk');
  doAt(s,'radio','freq:'+s.freq,'count:6');
  assert.equal(s.stage,5);
  assert(canEnter(s,'drill','tunnel'));
  doAt(s,'tape');
  doAt(s,'drill','lift');
  assert.equal(canEnter(s,'drill','tunnel'),'');
  assert.equal(s.stage,6);
  assert(canEnter(s,'tunnel','cave'));
  doAt(s,'tunnel','valve:'+['верхний','нижний','средний'].indexOf(s.valve));
  assert.equal(canEnter(s,'tunnel','cave'),'');
  if(choice==='pump') doAt(s,'fuel');
  doAt(s,'cave','seal:'+choice);
  assert.equal(s.stage,7);
  assert(s.creature.active);
  doAt(s,'barricade');
  assert(canEnter(s,'drill','tunnel'));
  return s;
}
function fly(s,plan,option='go') {
  const copy=JSON.parse(JSON.stringify(s));
  if(typeof plan==='number') doAt(copy,'radio','hold','holdOne:'+plan);
  else doAt(copy,'radio','board:'+plan);
  assert.equal(copy.stage,8);
  assert.equal(copy.ending,null);
  doAt(copy,'pad','end:'+option);
  assert(copy.ending);
  return copy.ending;
}

test('A rupture before the laboratory opens preserves the shift, archive, rescue and sanitary flight',()=>{
  const cast=new Set();
  for(let seed=0;seed<100;seed++) {
    const s=newGame(seed);
    if(!s.labOriginal||cast.has(s.twin))continue;
    cast.add(s.twin);
    const gone=s.npcs[s.twin-1];
    if(seed%2)hold(s,s.twin,'blood');
    doAt(s,'mess');
    for(const n of s.npcs.filter(n=>n.room==='mess'))doAt(s,n.id);
    doAt(s,'shop','relay');
    if(!gone.exposed)hold(s,s.twin,'blood');
    assert(!gone.alive&&!gone.visible&&gone.exposed);
    assert.equal(s.stage,1);
    assert(s.creature.active);
    const danger={room:s.room,creatureRoom:s.room,distance:5,seen:true};
    tick(s,1.5,danger);
    assert.equal(s.creature.speed,0);
    tick(s,.2,danger);
    assert.equal(s.creature.state,'hunt');
    assert.equal(s.creature.speed,2.86);
    interact(s,'gen');
    assert(!s.dialog.body.includes('придерживает'));
    choose(s,'section:'+s.section); choose(s,'bus:'+s.bus);
    assert(!s.dialog.title.includes('Два голоса'));
    choose(s,seed%2?'respond:help':'respond:silence');
    close(s);
    assert(!gone.mem.call);
    doAt(s,'heater');doAt(s,'med','thaw');
    doAt(s,'lab','trace');
    assert(s.npcs[5].visible);
    assert.equal(s.stage,4);
    assert(s.creature.active);
    assert(s.journal.reply1.body.includes(phrase(s,false)));
    assert(!s.journal.check1.body.includes(['левой','правой'][s.arm]));
    assert(!s.journal.reply2&&!s.journal.check2);
    assert.equal(comparisons(s),0);
    rescue(s);
    doAt(s,'quarters');
    doAt(s,6,'ask:6:exam','ask:6:word');
    doAt(s,'med');
    hold(s,6,'inspect');
    assert.equal(comparisons(s),2);
    doAt(s,'lab','channels','channel:6');
    assert.equal(s.personal[s.twin].id,6);
    doAt(s,'log');doAt(s,'garage');doAt(s,'cold');doAt(s,'tracks');
    assert.equal(comparisons(s),4);
    abyss(s);
    const ending=fly(s,'all');
    assert.equal(ending.title,'Чёрный осадок');
    assert.equal(ending.boarded,6);
    assert(!ending.body.includes('Погибли на станции'));
    assert(!JSON.stringify(notes(s)).includes('undefined'));
  }
  assert.equal(cast.size,5);
});

test('Either identity can lose an outstanding personal call without losing progress or the actual testimony',()=>{
  const cast=new Set();
  for(let seed=0;seed<100;seed++) {
    const probe=newGame(seed),key=probe.twin+'/'+probe.labOriginal;
    if(cast.has(key))continue;
    cast.add(key);
    const s=intro(seed);
    const who=s.labOriginal?s.twin:6, survivor=s.labOriginal?6:s.twin;
    const p=s.twin, [first,last]=threads[p].where;
    doAt(s,who,'channel:'+who);
    doAt(s,first,'thread:'+p);
    doAt(s,who,'ask:'+who+':exam','ask:'+who+':word');
    const reply='reply'+(who===6?'2':'1');
    const saved=JSON.stringify(s.journal[reply]);
    hold(s,who,'blood');
    assert.equal(s.stage,4);
    assert.equal(s.personal[p].id,survivor);
    assert.equal(s.personal[p].step,1);
    assert(!s.npcs[survivor-1].mem.channel);
    rescue(s);
    doAt(s,'lab','trace');
    assert.equal(JSON.stringify(s.journal[reply]),saved);
    assert.equal(comparisons(s),0);
    doAt(s,last,'thread:'+p,'thread:'+p+':a');
    assert.equal(s.npcs[survivor-1].mem.channel,'a');
    assert(!s.npcs[who-1].mem.channel);
    interact(s,who); assert(!s.dialog);
    radio(s);
    assert(!s.dialog.body.includes(who===6?'из лаборатории':'у дизеля'));
    close(s);
  }
  assert.equal(cast.size,10);
});

test('A late rupture voids the old manifest, retains the seal and accounts for a prior loss',()=>{
  for(const plan of ['split','stay','all','hold']) {
    const s=investigate(intro(139),true,plan==='stay'?'leave':'hand');
    abyss(s,plan==='all'?'open':'hand');
    if(plan==='hold')doAt(s,'radio','hold','holdOne:'+(s.labOriginal?6:s.twin));
    else doAt(s,'radio','board:'+plan);
    doAt(s,'med','blades');
    hold(s,s.labOriginal?s.twin:6,'blood');
    assert.equal(s.stage,7);assert(!s.journal.flight&&!s.hold&&!s.plan);
    assert(s.journal.void);
    assert(s.npcs.filter(n=>n.alive).every(n=>!n.isolated&&n.task!=='held'));
    assert.equal(comparisons(s),4);
    assert.equal(target(s),'radio');
    assert.equal(fly(s,'all','abort').boarded,0);
    const result=fly(s,'all');
    assert.equal(result.title,plan==='all'?'Открытая вода':'Чёрный осадок');
    assert.equal(result.boarded,plan==='stay'?5:6);
  }
});

test('All five identities, both origins, all investigations and boarding decisions',()=>{
  const casts=new Set(),ends=new Set(),incidents=new Set();
  for(let seed=0;seed<140;seed++) {
    const s=investigate(intro(seed),true,seed%2?'hand':'kit');
    const echo=s.labOriginal?s.twin:6;
    const human=s.labOriginal?6:s.twin;
    const suffix=human===6?2:1, other=3-suffix;
    const txt=id=>s.journal[id].body;
    assert(txt('video').includes(badge[s.key]));
    assert(txt('keys').includes(places[+s.labOriginal]+'. Насечка '+badge[s.key]));
    assert(txt('tracks').includes(places[+s.labOriginal]+'. Снег'));
    assert(txt('letter').includes(phrase(s,true)));
    assert(txt('reply'+suffix).includes(phrase(s,true)));
    assert(txt('reply'+other).includes(phrase(s,false)));
    const arm=['левой','правой'][s.arm];
    assert(txt('film').includes(arm));
    assert(txt('check'+suffix).includes(arm));
    assert(!txt('check'+other).includes(arm));
    assert(!JSON.stringify(notes(s)).includes('undefined'));
    abyss(s,seed%2?'pump':'hand');
    casts.add(s.twin+':'+s.labOriginal);
    incidents.add(s.incident);
    const good=fly(s,echo);
    assert(['Своя сторона','По списку'].includes(good.title));
    assert.equal(good.boarded,6);
    assert.equal(fly(s,human).title,'Попутчик');
    assert.equal(fly(s,'all').title,'Попутчик');
    assert.equal(fly(s,'split').title,'Шесть пульсов');
    assert.equal(fly(s,'stay').title,'Хранители');
    assert.equal(fly(s,'all','abort').title,'До весны');
    ends.add(good.title);
  }
  assert.equal(casts.size,10);
  assert.equal(incidents.size,2);
});

test('Lost winterer, evacuation with insufficient records, open water and quarantine',()=>{
  const s=abyss(investigate(intro(55),false,'leave'),'open');
  const echo=s.labOriginal?s.twin:6;
  assert.equal(fly(s,echo).title,'Открытая вода');
  assert.equal(fly(s,echo).boarded,5);
  assert.equal(fly(s,'stay').title,'Нижняя вахта');
  interact(s,'radio');
  assert(!s.dialog.choices.some(c=>c.id==='board:split'));
  close(s);
  const t=abyss(investigate(intro(7),true,'leave'));
  assert.equal(fly(t,'split').title,'Карантин');
  assert.equal(fly(t,'split').boarded,5);
});

test('Dialogue-led case can bypass CCTV and footprints. Saves preserve ongoing choices.',()=>{
  const s=intro(777);
  doAt(s,'quarters'); ask(s,'word'); rescue(s);
  doAt(s,'med'); ask(s,'wrist');
  assert.equal(comparisons(s),2);
  assert(!s.journal.video);
  interact(s,'radio');
  const loaded=JSON.parse(JSON.stringify(s));
  choose(loaded,'freq:'+s.freq);
  choose(loaded,'count:6');
  assert.equal(loaded.stage,5);
  assert.equal(s.stage,4);
});

test('Gear swaps, wrong inputs, blackout recovery, no consumable soft lock',()=>{
  const s=newGame(10);
  doAt(s,'mess');
  for(const n of s.npcs.filter(n=>n.room==='mess')) doAt(s,n.id);
  for(const x of ['food','fuel','battery','medkit']) doAt(s,x);
  doAt(s,'shop','relay','swap:relay:medkit');
  assert(!s.taken.medkit);
  assert.equal(s.inventory.length,4);
  doAt(s,'gen','section:'+(s.section%3+1));
  assert.equal(s.stage,1);
  doAt(s,'gen','section:'+s.section,'bus:'+(s.bus==='А'?'Б':'А'));
  assert.equal(s.stage,1);
  doAt(s,'gen','section:'+s.section,'bus:'+s.bus);
  doAt(s,'heater');
  assert.equal(s.inventory.length,4);
  s.fuel=0; tick(s,1);
  assert.equal(s.power,false);
  doAt(s,'gen','pump'); doAt(s,'gen','start');
  assert(s.power);
  s.room='gen';
  useItem(s,'fuel');
  assert(!s.inventory.includes('fuel'));
  assert(s.fuel>50);
  s.battery=.01;s.flash=true; tick(s,1);
  assert(!s.flash);
  useItem(s,'battery');
  assert.equal(s.battery,100);
});

test('Radio calls, isolation, trust, friendship, missed rescue and deterministic simulation',()=>{
  const s=intro(4);
  radio(s); choose(s,'gather');
  assert(s.npcs.every(n=>n.room==='mess'));
  const id=s.npcs.find(n=>n.mem.promise).id;
  doAt(s,id,'ask:'+id+':orders','ask:'+id+':isolate');
  assert(s.npcs[id-1].isolated);
  doAt(s,id,'ask:'+id+':orders','ask:'+id+':isolate');
  assert(!s.npcs[id-1].isolated);
  doAt(s,'tracks');doAt(s,'cold');doAt(s,'gen','start');
  const saved=JSON.parse(JSON.stringify(s));
  for(let i=0;i<665;i++) for(const game of [s,saved]) tick(game,1,{room:'mess',distance:100,seen:false});
  assert.equal(JSON.stringify(saved),JSON.stringify(s));
  assert(!s.npcs[s.missing-1].alive);
  assert(s.journal.loss);
  assert(s.npcs.some(n=>n.mem.spoke));
  assert.equal(crew.length,6);
});

test('Cold, stamina, pursuit, hearing, hiding, injury, retreat and death',()=>{
  const s=investigate(intro(26));
  s.creature.next=0;
  tick(s,.1,{seen:false,distance:11,run:true,moving:true});
  assert.equal(s.creature.state,'hunt');
  assert(s.stamina<100);
  doAt(s,'hide');
  const before=s.health;
  for(let i=0;i<25;i++) tick(s,1,{seen:true,distance:1});
  assert.equal(s.health,before);
  assert.equal(s.creature.state,'retreat');
  doAt(s,'hide');
  Object.assign(s.creature,{state:'watch',next:0});
  tick(s,1,{seen:true,distance:.5});
  assert(s.health<before);
  for(let i=0;i<310;i++)tick(s,1,{outside:true,room:'pad',distance:100});
  assert(s.ending);
  assert.equal(s.health,0);
});

test('Five personal channels, both decisions apiece, and cargo contamination',()=>{
  const paths=[[],['garage','log'],['shop','med'],['drill','quarters'],['walk','radio'],['lab','cold']];
  for(const answer of ['a','b']) {
    const s=investigate(intro(779),true);
    for(let i=1;i<=5;i++){
      radio(s);
      choose(s,'channels');
      choose(s,'channel:'+i);
      close(s);
      assert.equal(s.personal[i].step,0);
      doAt(s,paths[i][0],'thread:'+i);
      assert.equal(s.personal[i].step,1);
      doAt(s,paths[i][1],'thread:'+i);
      assert.equal(s.personal[i].step,1);
      doAt(s,paths[i][1],'thread:'+i,'thread:'+i+':'+answer);
      assert.equal(s.personal[i].answer,answer);
      assert.equal(s.npcs[i-1].mem.channel,answer);
      assert(s.journal['threadLast'+i]);
    }
    assert(notes(s).some(n=>n.title==='Личные каналы • 5 из 5'));
    const end=fly(abyss(s),'split');
    if(answer==='a') {
      assert.equal(end.title,'Шесть пульсов');
      assert(end.body.includes('конверт с пятью разными почерками'));
    }else{
      assert.equal(end.title,'До первого листа');
    }
  }
});

test('Control-room mistakes and seals have recoverable consequences',()=>{
  const s=investigate(intro(31));
  doAt(s,'walk');
  doAt(s,'radio','freq:'+(s.freq===4125?6215:4125));
  doAt(s,'radio','freq:'+s.freq,'count:7');
  assert.equal(s.stage,4);
  doAt(s,'radio','freq:'+s.freq,'count:6');
  doAt(s,'drill');
  assert.equal(s.stage,5);
  doAt(s,'tape');
  doAt(s,'drill','lift');
  doAt(s,'barricade');
  assert.equal(target(s),'drill');
  doAt(s,'barricade');
  assert.equal(target(s),'tunnel');
  const temp=s.temp;
  doAt(s,'tunnel','valve:'+(s.valve==='верхний'?1:0));
  assert(s.temp<temp);
  assert(canEnter(s,'tunnel','cave'));
});

test('Alternate endings include damaged trust and losing the shift under the ice',()=>{
  const s=abyss(investigate(intro(86),false,'leave'));
  for(const n of s.npcs) n.trust=8;
  const echo=s.labOriginal?s.twin:6;
  assert.equal(fly(s,echo).title,'По списку');
  s.health=2;
  Object.assign(s.creature,{active:true,state:'watch',next:0});
  tick(s,1,{seen:false,distance:36,creatureRoom:'cave'});
  assert(!s.creature.active);
  doAt(s,'barricade');
  assert(s.creature.active && !s.creature.trapped);
  tick(s,2,{seen:false,distance:36});
  tick(s,1,{seen:true,distance:.6});
  assert.equal(s.ending.title,'Пустая частота');
});

test('People remember a witnessed detention after save/load and corroborate a room',()=>{
  const s=intro(12);
  radio(s); choose(s,'gather');
  tick(s,45,{room:'mess',npcRooms:{1:'mess',2:'mess',3:'mess',4:'mess',5:'mess',6:'mess'}});
  doAt(s,1,'ask:1:orders','ask:1:isolate');
  const resumed=JSON.parse(JSON.stringify(s));
  doAt(resumed,3,'ask:3:testify');
  assert(resumed.journal.testimony3.body.includes('запер дверь'));
  assert(resumed.journal.testimony3.body.includes('Столовая'));
});

test('Ten distinct evacuation titles remain reachable through ordinary choices',()=>{
  const all=abyss(investigate(intro(1),true,'kit'),'pump');
  const echo=all.labOriginal?all.twin:6;
  const results=new Set([fly(all,echo),fly(all,'all'),fly(all,'stay'),fly(all,'split'),fly(all,'all','abort')].map(e=>e.title));
  const lost=abyss(investigate(intro(1),true,'leave'));
  results.add(fly(lost,'split').title);
  results.add(fly(lost,echo).title);
  const open=abyss(investigate(intro(1),true,'kit'),'open');
  results.add(fly(open,echo).title);
  results.add(fly(open,'stay').title);
  const cargo=investigate(intro(1),true,'kit');
  radio(cargo);choose(cargo,'channels');choose(cargo,'channel:5');close(cargo);
  doAt(cargo,'lab','thread:5');
  doAt(cargo,'cold','thread:5','thread:5:b');
  results.add(fly(abyss(cargo),'split').title);
  assert.deepEqual(results,new Set(['Своя сторона','По списку','Карантин','Шесть пульсов','До весны','Открытая вода',
    'Хранители','Нижняя вахта','Попутчик','До первого листа']));
});
