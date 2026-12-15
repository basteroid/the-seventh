import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,crew} from '../src/story.js';
import {prey,clearPrey,offend} from '../src/hunt.js';

function scene(seed=7){
  const s=newGame(seed);
  s.npcs[5].visible=true;
  const ctx={seen:true,distance:2,toFoes:{}};
  for(const n of s.npcs)ctx.toFoes[n.id]={seen:true,d:9-n.id};
  return {s,ctx,a:s.creature};
}

test('Seven distinct visible actors are equally eligible, independent of order, distance and identity',()=>{
  const {s,ctx}=scene();
  const before=JSON.stringify([s.rand,s.collective,s.pressure,s.journal]);
  const counts=Array(7).fill(0);
  for(let i=0;i<14000;i++){
    clearPrey(s);
    const pick=prey(s,.02,ctx);
    counts[pick.id]++;
    assert.equal(pick.name,crew[pick.id===0?0:s.npcs[pick.id-1].person].short);
    assert(pick.seen&&pick.d<=9);
    assert(s.creature.preyUntil>=3&&s.creature.preyUntil<=6);
  }
  assert(counts.every(count=>Math.abs(count-2000)<160),counts.join(', '));
  assert.equal(JSON.stringify([s.rand,s.collective,s.pressure,s.journal]),before);
  const copy=JSON.parse(JSON.stringify(s));
  for(let i=0;i<64;i++){
    clearPrey(s);clearPrey(copy);
    assert.deepEqual(prey(copy,.016,ctx),prey(s,.016,ctx));
    assert.equal(s.creature.preyUntil,copy.creature.preyUntil);
  }
});

test('Life, isolation, hiding, line of sight, valid distances and the inclusive nine-metre boundary govern eligibility',()=>{
  const {s,ctx}=scene();
  s.hidden=true;
  s.npcs[0].alive=false;s.npcs[1].visible=false;s.npcs[2].isolated=true;
  s.npcs[3].exposed=true;
  ctx.toFoes[5].seen=false;ctx.toFoes[6].d=9.01;
  assert.equal(prey(s,.5,ctx),null);
  assert.equal(s.huntSeed,undefined);
  ctx.toFoes[6].d=9;
  assert.equal(prey(s,.5,ctx).id,6);
  s.npcs[5].alive=false;s.hidden=false;
  assert.equal(prey(s,.016,ctx).id,0);
  s.health=0;
  assert.equal(prey(s,.016,ctx),null);
  s.health=100;
  for(const d of [NaN,-.1,undefined,Infinity,9.1]){
    ctx.distance=d;
    assert.equal(prey(s,.5,ctx),null);
  }
  assert.equal(prey(s,.2,{}),null);
});

test('A short obstruction holds the choice without sight, a long one releases it, and only a changed victim resets contact',()=>{
  const {s,ctx,a}=scene();
  const solo={seen:true,distance:1.6};
  a.contact=.3;
  assert.equal(prey(s,.1,solo).id,0);
  assert.equal(a.contact,.3);
  const deadline=a.preyUntil,stream=s.huntSeed;
  for(let i=0;i<90;i++) {
    s.time+=.02;
    assert.equal(prey(s,.02,ctx).id,0);
  }
  assert.equal(a.preyUntil,deadline);assert.equal(s.huntSeed,stream);
  ctx.seen=false;
  assert.equal(prey(s,.2,ctx),null);
  assert.equal(a.prey,0);
  ctx.seen=true;
  assert.equal(prey(s,.2,ctx).id,0);
  s.time=deadline+.05;
  assert.equal(prey(s,.2,solo).id,0);assert.equal(a.contact,.3);
  ctx.seen=false;
  assert.equal(prey(s,.3,ctx),null);
  assert(prey(s,.2,ctx).id>0);
  assert.equal(a.contact,0);
  clearPrey(s);assert.equal(a.prey,null);
});

test('Each creature prioritizes its own last aggressor, including Ilya as zero, for precisely eight seconds',()=>{
  const {s,a,ctx}=scene();
  const small={prey:3,preyUntil:4,contact:.4};
  s.time=13;a.prey=2;a.contact=.65;
  offend(s,a,0);offend(s,small,5);
  assert.equal(a.prey,null);assert.equal(a.contact,0);
  assert.equal(small.prey,null);assert.equal(small.contact,0);
  assert.equal(prey(s,.016,ctx).id,0);
  assert.equal(prey(s,.016,ctx,small).id,5);
  assert.equal(s.huntSeed,undefined);
  s.time=20.99;
  clearPrey(s,small);
  assert.equal(prey(s,.016,ctx).id,0);
  assert.equal(prey(s,.016,ctx,small).id,5);
  assert.equal(a.preyUntil,21);
  s.time=21;
  prey(s,.016,ctx);prey(s,.016,ctx,small);
  assert.equal(a.aggressor,null);assert.equal(small.aggressor,null);
  assert(Number.isInteger(s.huntSeed));
});

test('An unavailable aggressor yields a random visible fallback and takes priority again on return',()=>{
  const {s,a,ctx}=scene();
  offend(s,a,0);
  assert.equal(prey(s,.02,ctx).id,0);
  ctx.seen=false;
  const fallback=prey(s,.02,ctx);
  assert(fallback.id>0);
  a.contact=.21;s.time+=.8;ctx.seen=true;
  assert.equal(prey(s,.02,ctx).id,0);
  assert.equal(a.contact,0);
  a.contact=.31;offend(s,a,0);
  assert.equal(prey(s,.02,ctx).id,0);assert.equal(a.contact,.31);
  offend(s,a,1);
  assert.equal(prey(s,.02,ctx).id,1);
  s.npcs[0].isolated=true;
  assert.notEqual(prey(s,.02,ctx).id,1);
  s.npcs[0].isolated=false;
  assert.equal(prey(s,.02,ctx).id,1);
  s.npcs[0].alive=false;
  assert.notEqual(prey(s,.02,ctx).id,1);
});
