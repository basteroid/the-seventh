import test from 'node:test';
import assert from 'node:assert/strict';
import {MathUtils,Vector3} from 'three';
import {makeHuman,makeCreature} from '../src/characters.js';

const dt=1/60;
const vec=()=>new Vector3();
const point=b=>b.getWorldPosition(vec());
function frame(actor,state={},step=dt) {
  actor.update(step,state);
  actor.root.updateMatrixWorld(true);
  actor.mesh.skeleton.update();
}

test('every mesh binds normalized weights to real bones and remains finite after a teleport',()=>{
  const floor=(x,z)=>.054*x+.11*z;
  const gaze=new Vector3(1,1.52,-2.16);
  for(let id=0;id<7;id++){
    const actor=id===6?makeCreature():makeHuman(id);
    const {geometry,skeleton}=actor.mesh;
    const attrs=geometry.attributes;
    for(const [name,attr] of Object.entries(attrs)) {
      assert.equal(attr.count,attrs.position.count,name);
      assert.ok(attr.array.every(Number.isFinite),name);
    }
    assert.ok(geometry.index.array.every(v=>v<attrs.position.count));
    assert.ok(attrs.skinIndex.array.every(j=>j<skeleton.bones.length));
    const weights=attrs.skinWeight.array;
    for(let i=0;i<weights.length;i+=4){
      assert.ok(Math.abs(1-weights[i]-weights[i+1]-weights[i+2]-weights[i+3])<1e-5);
    }
    for(let i=0;i<105;i++){
      const z=5-i*.036,x=i<53?1:27;
      actor.root.position.set(x,floor(x,z),z);
      actor.root.rotation.y=Math.sin(i/15)+.025*i;
      frame(actor,{ground:floor,wind:.88,speed:2.16,cold:.91,wet:.8,fear:.69,injury:.35,
        exhaustion:.55,gaze,anomaly:.86,hunt:i>65,reveal:i/104,flash:id===0,
        startle:i===38?1:0,crouch:i>29&&i<61?1:0,climb:i>74?.5:0},i===53?.42:dt);
      assert.ok(skeleton.boneMatrices.every(Number.isFinite));
    }
    actor.mesh.computeBoundingBox();
    assert.ok(actor.mesh.boundingBox.getSize(vec()).length()<6,'no detached geometry');
    geometry.dispose();
  }
});

test('Cold causes a visible tremor that fades with numbness even under pressure',()=>{
  const a=makeHuman(2)
  function amplitude(cold,numb,panic){
    let low=Infinity,high=-Infinity
    for(let i=0;i<270;i++){
      frame(a,{time:i*dt,cold,numb,panic})
      if(i<110)continue
      const z=a.arms[0].wrist.rotation.z
      low=Math.min(low,z);high=Math.max(high,z)
    }
    return high-low
  }
  assert(amplitude(1,0,0)>.03)
  assert(amplitude(1,.55,.49)<.001)
  assert(amplitude(0,0,0)<.001)
  a.mesh.geometry.dispose()
})

test('weight-bearing boots stay planted as the player walks, runs and changes direction',()=>{
  for(const [speed,dx,dz] of [[1.56,0,-1],[3.58,0,-1],[1.08,-1,0],[.9,0,1]]){
    const hero=makeHuman(0), last=[null,null];
    let samples=0,worst=0;
    for(let i=0;i<140;i++){
      hero.root.position.x+=speed*dx*dt;
      hero.root.position.z+=speed*dz*dt;
      frame(hero,{speed});
      for(let leg=0;leg<2;leg++){
        const a=point(hero.arms[leg].ankle),b=last[leg];
        if(i>20&&a.y<.112&&b.y<.112){
          worst=Math.max(worst,a.distanceTo(b));
          samples++;
        }
        last[leg]=a;
      }
    }
    assert.ok(hero.motion.contact>=3);
    assert.ok(samples>90);
    assert.ok(worst<.006,'contact drift under 6 mm per rendered step, got '+worst);
  }
});

test('boots follow height, pitch and bank over a sloped floor',()=>{
  const ground=(x,z)=>x*.13-z*.19;
  const h=makeHuman(0);
  for(let i=0;i<70;i++)frame(h,{ground,crouch:1});
  for(const leg of h.arms){
    const p=point(leg.ankle);
    assert.ok(Math.abs(p.y-ground(p.x,p.z)-.111)<.003);
    const up=new Vector3(0,1,0).transformDirection(leg.ankle.matrixWorld);
    assert.ok(up.dot(new Vector3(-.13,1,.19).normalize())>.998);
  }
});

test('left and right gloves reach chest controls and floor clues during the actual press interval',()=>{
  for(const rightHand of [false,true])for(const height of [.055,.15,1.18]){
    const low=height<.3, h=makeHuman(0);
    h.root.position.set(13,-3,31);
    h.root.rotation.y=(rightHand?1:-1)*.30;
    const target=new Vector3(13,-3+height,30.51);
    for(let i=0;i<=22;i++){
      const press=MathUtils.smoothstep(i*dt,0,.29);
      frame(h,{action:press,kneel:low?press:0,crouch:low?press:0,handTarget:target,rightHand});
    }
    const l=h.arms[+rightHand],glove=l.wrist.localToWorld(new Vector3(0,-.112,0));
    assert.ok(glove.distanceTo(target)<.023,'glove at intended contact in world space');
    if(low)assert.ok(Math.abs(point(l.knee).y+3-.095)<.035,'kneeling on the ground');
  }
});

test('a startle closes the eyelid and the speaker can recover and change focus',()=>{
  const h=makeHuman(4);
  const a=new Vector3(1.7,1.57,-1.7),b=new Vector3(-1.7,1.57,-1.7);
  for(let i=0;i<23;i++)frame(h,{gaze:a});
  const firstYaw=h.head.rotation.y;
  for(let i=0;i<5;i++)frame(h,{gaze:b,startle:1});
  assert.ok(h.face.eyelids.scale.y<.35);
  for(let i=0;i<26;i++)frame(h,{gaze:b,talking:true});
  assert.ok(h.face.eyelids.scale.y>.8);
  assert.ok(h.head.rotation.y-firstYaw>.55);
  assert.ok(h.face.jawBone.rotation.x<0);
});

test('the same skeleton unfolds through three distinct silhouettes, with dynamic sensory filaments',()=>{
  const a=makeCreature(),bounds=[];
  const tendrils=a.mesh.skeleton.bones.filter(b=>b.name==='Волокно');
  const end=tendrils.at(-1),origin=tendrils.at(-7);
  assert.ok(end&&origin);
  for(const [i,reveal] of [.13,.52,1].entries()){
    for(let j=0;j<90;j++)frame(a,{reveal,hunt:i===2,wind:.38});
    a.mesh.computeBoundingBox();
    bounds.push(a.mesh.boundingBox.getSize(vec()));
    assert.equal(a.motion.stage,i);
  }
  assert.ok(bounds[1].x>bounds[0].x*2.35);
  assert.ok(bounds[2].y>bounds[1].y*1.35);
  const old=point(end);
  for(let j=0;j<36;j++){
    a.root.rotation.y+=.018;
    frame(a,{wind:.94,speed:2,reveal:1,hunt:true});
    const p=point(end);
    assert.ok(p.y>=.017);
    assert.ok(p.distanceTo(point(origin))<1.6);
  }
  assert.ok(point(end).distanceTo(old)>.08);
});
