import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {byId,links} from '../src/layout.js';
import {navigation,seals,route,roomAt,distance,floorAt} from '../src/navigation.js';
import {makeLocks} from '../src/bulkhead.js';
import {stationAir} from '../src/atmosphere.js';
import {Sound} from '../src/sound.js';
import {newGame,canEnter} from '../src/story.js';

// The only stub is the door's cosmetic paint surface. Production geometry,
// sensors, colliders, atmospheric simulation and acoustic path all run in Node.
function connectedStation(){
  const scene=new Scene(),nav=navigation([]);
  const old=Object.getOwnPropertyDescriptor(globalThis,'document');
  globalThis.document={createElement(type){
    assert.equal(type,'canvas');
    return {getContext(){return {fillRect(){},fillText(){}}}};
  }};
  let bulk;
  try {bulk=makeLocks(scene,nav)}
  finally {if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document}
  const p={x:0,y:0,z:0,pitch:0,yaw:0,duck:0};
  const game={s:newGame(83),nav,bulk,p,actors:[],enemy:{...byId.cave},options:{quality:1,calm:false},t:0};
  bulk.update(game,0,true);
  return game;
}
const moveTo=(p,point)=>Object.assign(p,{x:point.x,z:point.z,y:floorAt(point.x,point.z)});

test('All station links support two-way capsule traversal, including the three-metre ramp',()=>{
  const nav=navigation([]);
  for(const [a,b] of links)for(const [from,to] of [[a,b],[b,a]]) {
    const p={...byId[from]};
    assert.deepEqual(route(from,to),[from,to]);
    const path=nav.path(p,byId[to]);
    for(const point of path){
      const startY=p.y;
      nav.move(p,point.x-p.x,point.z-p.z);
      assert(distance(p,point)<.001,from+' → '+to);
      assert(Math.abs(p.y-startY)<.31,'floor discontinuity');
    }
    assert.equal(roomAt(p).id,to);
    assert.equal(p.y,byId[to].y);
  }
  assert.equal(floorAt(32,24),-1.5);
});

test('Physical seals pair with the locked routes in either map-link orientation',()=>{
  const g=connectedStation(),{s,nav,bulk,p}=g;
  for(const seal of seals) {
    const door=bulk.all.find(d=>d.seal===seal);
    assert(door,'Missing door mesh for '+seal.from+' → '+seal.to);
    assert(canEnter(s,door.from,door.to));
    nav.closed.add(seal);
    moveTo(p,door);bulk.update(g,1);
    assert.equal(door.open,0);
    assert(door.root.visible);
    const path=nav.path(byId[seal.from],byId[seal.to]);
    assert.notEqual(roomAt(path.at(-1)).id,seal.to);
    nav.closed.delete(seal);
  }
  Object.assign(s,{frozen:false,stage:6,valveSet:true});
  for(const d of bulk.all.filter(d=>d.seal)){
    assert.equal(canEnter(s,d.from,d.to),'');
    moveTo(p,d);bulk.update(g,1);
    assert.equal(d.open,1);
    assert(!nav.hit(d.x,d.z));
  }
  s.barricade=true;
  const drill=bulk.all.find(d=>d.from==='drill'&&d.to==='tunnel');
  moveTo(p,byId.drill);bulk.update(g,2);
  assert.equal(drill.open,0);
  assert(nav.hit(drill.x,drill.z)?.sliding);
});

test('Sliding doors block movement and sight, hold for living occupants, coast shut and restore from saves',()=>{
  const g=connectedStation(),{bulk,nav,p}=g;
  const d=bulk.all.find(d=>d.key==='mess-walk');
  const eye={x:0,y:1.55,z:0},out={x:16,y:1.55,z:0};
  assert(!nav.visible(eye,out));
  nav.move(p,16,0);
  assert(p.x<d.x && Math.abs(p.x-d.x)<.65);
  bulk.update(g,.2);
  assert(d.open>0 && d.open<1);
  const fraction=d.open;
  moveTo(p,byId.mess);
  g.s.air={leaves:{[d.key]:fraction}};
  bulk.update(g,0,true);
  assert.equal(d.open,fraction);
  g.actors=[{id:1,x:d.x,z:d.z}];
  bulk.update(g,1);
  assert.equal(d.open,1);
  assert(nav.visible(eye,out));
  nav.move(p,16,0);
  assert.equal(roomAt(p).id,'walk');
  g.s.npcs[0].visible=false;
  bulk.update(g,1);
  assert.equal(d.open,1);
  bulk.update(g,2);
  assert.equal(d.open,0);
  assert(!nav.visible(eye,out));
  assert(g.s.events.some(e=>e.sound==='slide'));
  assert(g.s.events.some(e=>e.sound==='latch'));
});

test('Hearing responds continuously to aperture, distance and listener heading',()=>{
  const g=connectedStation(),sound=new Sound();
  sound.game=g;sound.player=g.p;sound.room=byId.mess;
  const source={...byId.walk,y:1.52};
  const shut=sound.acoustics(source);
  const door=g.bulk.all.find(d=>d.key==='mess-walk');
  g.actors=[{id:1,x:door.x,z:door.z}];
  g.bulk.update(g,.27);
  const partial=sound.acoustics(source);
  g.bulk.update(g,1);
  const open=sound.acoustics(source);
  assert(shut.level>0 && shut.level<partial.level && partial.level<open.level);
  assert(shut.hz<partial.hz && partial.hz<open.hz);
  assert(shut.delay>partial.delay && partial.delay>open.delay);
  assert(open.level<sound.acoustics({x:2,y:1.52,z:0}).level);
  assert(open.pan>.9);
  g.p.yaw=Math.PI;
  const turned=sound.acoustics(source);
  assert(turned.pan<-.9);
  assert.equal(turned.level,open.level);
});

test('Weather and disturbances replay after loading without changing evidence, freeze suppresses events',()=>{
  const air=stationAir(new Scene(),{windows:[]});
  const g=connectedStation(),s=g.s;
  s.stage=3;s.storm=.91;
  const storyKey=({twin,labOriginal,key,word,arm,rand})=>[twin,labOriginal,key,word,arm,rand];
  const truth=storyKey(s);
  air(g,.01,false);
  assert.equal(s.air.visits.mess,1);
  s.time=g.t=45;
  air(g,.1,true);
  assert.equal(s.events.length,0);
  const copy={...g,s:JSON.parse(JSON.stringify(s))};
  air(g,.1,false);air(copy,.1,false);
  assert.deepEqual(copy.s.air,s.air);
  assert.deepEqual(copy.s.events,s.events);
  assert.equal(s.events.length,1);
  assert(s.events[0].position);
  assert(s.air.disturbance>0);
  g.options.calm=true;
  const gusts=[];
  for(let i=0;i<60;i++){
    g.t+=.07;s.time+=.07;air(g,.07,false);
    assert.equal(g.jolt,0);
    assert.equal(s.air.disturbance,0);
    assert(s.air.gust>=0&&s.air.gust<=1);
    gusts.push(s.air.gust);
  }
  assert(Math.max(...gusts)-Math.min(...gusts)>.1);
  for(const r of ['walk','mess']){s.room=r;moveTo(g.p,byId[r]);air(g,.1,false);}
  assert.equal(s.air.visits.mess,2);
  assert.deepEqual(storyKey(s),truth);
});
