import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {makeShard} from '../src/shard.js';
import {makeCreature} from '../src/organism.js';

const dt=1/60;
function frame(a,state){
  a.update(dt,state);
  a.root.updateMatrixWorld(true);
  a.mesh.skeleton.update();
}
function bounds(a){
  a.mesh.computeBoundingBox();
  return a.mesh.boundingBox.clone();
}

test('each detached piece uses one fully bound skin and keeps its host transform',()=>{
  for(let i=0;i<3;i++){
    const a=makeShard(i),{geometry:g,skeleton:s}=a.mesh;
    let count=0;
    a.root.traverse(o=>{if(o.isMesh)count++});
    assert.equal(count,1);
    assert(g.index.count/3<16000);
    const attrs=g.attributes;
    assert.equal(attrs.skinWeight.count,attrs.position.count);
    assert(g.index.array.every(v=>v<attrs.position.count));
    assert(attrs.skinIndex.array.every(j=>j<s.bones.length));
    const w=attrs.skinWeight.array;
    for(let k=0;k<w.length;k+=4)assert(Math.abs(1-w[k]-w[k+1]-w[k+2]-w[k+3])<1e-5);
    a.root.position.set(-15,-3,19);
    a.root.rotation.y=.72;
    a.root.visible=false;
    for(const state of [{},{windup:1},{leap:1},{stun:1},{dead:1}]){
      frame(a,state);
      assert.deepEqual(a.root.position.toArray(),[-15,-3,19]);
      assert.equal(a.root.rotation.y,.72);
      assert.equal(a.root.visible,false);
      assert(s.boneMatrices.every(Number.isFinite));
    }
    g.dispose();
  }
});

test('load, extension, recoil and collapse have distinct silhouettes',()=>{
  for(let i=0;i<3;i++){
    const a=makeShard(i);
    const hand=a.root.getObjectByName('Запястье'),face=a.root.getObjectByName('Оттиск');
    const point=bone=>bone.getWorldPosition(new Vector3());
    frame(a,{time:1});
    const rest=bounds(a),atRest=point(face);
    assert(rest.min.y>=-.008&&rest.max.y<.86);
    frame(a,{time:1,windup:1});
    assert(point(hand).y>.28);
    assert(bounds(a).min.y>-.011);
    frame(a,{time:1,leap:1});
    assert(bounds(a).min.y>.72);
    assert(point(face).z<atRest.z-.075);
    frame(a,{time:1,hurt:1});
    assert(point(face).z>atRest.z+.071);
    for(let j=0;j<20;j++)frame(a,{stun:1});
    assert(bounds(a).max.y<rest.max.y*.8);
    for(let j=0;j<20;j++)frame(a,{dead:(j+1)/20});
    assert(bounds(a).max.y<.41);
    const final=a.mesh.skeleton.boneMatrices.slice();
    frame(a,{time:100,dead:1});
    assert.deepEqual(a.mesh.skeleton.boneMatrices,final);
    a.mesh.geometry.dispose();
  }
});

test('diagonal contacts stay on a sloped deck and resume after relocation',()=>{
  const a=makeShard(2),ground=(x,z)=>.074*x-.18*z;
  const hands=a.mesh.skeleton.bones.filter(b=>b.name==='Запястье');
  assert.equal(hands.length,4);
  let samples=0;
  const planted=new Map();
  for(let i=0;i<128;i++){
    const speed=i>45?4.8:1.75,z=-i*speed*dt,x=i<45?0:16;
    a.root.position.set(x,ground(x,z),z);
    frame(a,{time:i*dt,speed,ground});
    assert(a.mesh.skeleton.boneMatrices.every(Number.isFinite));
    if(i===45||i===46)planted.clear();
    for(const b of hands){
      const p=b.getWorldPosition(new Vector3());
      const height=p.y-ground(p.x,p.z);
      assert(height>.034);
      if(height>.0361){planted.delete(b);continue;}
      if(planted.has(b)){
        assert(p.distanceTo(planted.get(b))<.003);
        samples++;
      }
      planted.set(b,p);
    }
  }
  assert(samples>90);
  a.mesh.geometry.dispose();
});

test('an adult thrust carries its crest forward while shock folds the thorax',()=>{
  const a=makeCreature(),crest=a.root.getObjectByName('Слуховой венец');
  const pose=state=>{
    for(let i=0;i<36;i++)frame(a,{time:1,reveal:1,hunt:true,...state});
    return crest.getWorldPosition(new Vector3());
  };
  const ready=pose({windup:1}),strike=pose({leap:1}),hurt=pose({hurt:1}),down=pose({stun:1});
  assert(strike.z<ready.z-.38);
  assert(hurt.z>strike.z+.33);
  assert(down.y<ready.y*.84);
  a.mesh.geometry.dispose();
});
