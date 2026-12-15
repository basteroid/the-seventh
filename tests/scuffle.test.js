import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,ShaderLib} from 'three';
import {makeHuman} from '../src/characters.js';

const step=1/60;
function frame(hero, combat, extra={}){
  hero.update(step,{combat,...extra});
  hero.root.updateMatrixWorld(true);
  hero.mesh.skeleton.update();
  assert.ok(hero.mesh.skeleton.boneMatrices.every(Number.isFinite));
}
const palm=arm=>arm.wrist.localToWorld(new Vector3(0,-.112,0));

test('all original silhouettes share the glove and stow when an interaction needs it',()=>{
  const hero=makeHuman(0),{items,grip,tip}=hero.scuffle;
  assert.equal(makeHuman(2).scuffle,null);
  assert.deepEqual(items.map(i=>i.name),['Скол','Гул','Венец','Вспышка','Клык','Прибой','Зубр','Град','Разлом','Иней','Буран']);
  assert.ok(items.every(i=>!i.visible));
  const radii=[];
  for(const [slot,mesh] of items.entries()){
    const geometry=mesh.geometry;
    const n=geometry.attributes.position.count;
    assert.ok(geometry.index.array.every(v=>v<n));
    for(const attr of Object.values(geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    frame(hero,{slot,phase:.48,impact:.48},{flash:true});
    assert.equal(items.filter(i=>i.visible).length,1);
    assert.ok(mesh.visible&&grip.visible);
    assert.ok(grip.getWorldPosition(new Vector3()).distanceTo(palm(hero.arms[1]))<.012);
    const p=tip.getWorldPosition(new Vector3());
    assert.ok(p.z<-.91);
    radii.push(tip.position.length().toFixed(2));
  }
  assert.equal(new Set(radii).size,items.length);
  const target=new Vector3(.25,1.15,-.51);
  for(let i=0;i<60;i++)frame(hero,{slot:3,phase:-1},{action:1,handTarget:target,rightHand:true});
  assert.ok(!grip.visible&&items.every(i=>!i.visible));
  assert.ok(target.distanceTo(palm(hero.arms[1]))<.023);
});

test('all sequences preserve finite poses, raised guard and side dodges with and without a prop',()=>{
  const hero=makeHuman(0);
  for(let slot=-1;slot<hero.scuffle.items.length;slot++){
    const combat={slot,impact:.45,phase:-1,variant:0,dodge:-1,time:0,guard:false};
    for(let i=0;i<38;i++)frame(hero,combat);
    const rest=palm(hero.arms[1]);
    for(let n=0;n<3;n++)for(let f=0;f<=40;f++){
      combat.variant=n;combat.phase=f/40;combat.time+=step;
      frame(hero,combat,{flash:true,pitch:.055});
      if(f===18&&n===0){
        assert.ok(rest.distanceTo(palm(hero.arms[1]))>.23);
        if(slot===-1){
          assert.ok(!hero.scuffle.grip.visible);
          assert.ok(hero.arms.every(a=>palm(a).z<-.65));
        }
      }
    }
    combat.phase=-1;combat.guard=true;
    for(let i=0;i<20;i++)frame(hero,combat);
    assert.ok(palm(hero.arms[1]).y>1.12);
    combat.guard=false;
    combat.dodge=.5;combat.side=1;
    frame(hero,combat);
    const side=hero.head.getWorldPosition(new Vector3());
    combat.side=-1;
    frame(hero,combat);
    assert.ok(side.x-hero.head.getWorldPosition(new Vector3()).x>.21);
    frame(hero,null);
    assert.ok(!hero.scuffle.grip.visible);
    assert.ok(!hero.root.getObjectByName('Шлейф').visible);
  }
});

test('pulsator indicators track the optional charge count and default to three',()=>{
  const hero=makeHuman(0),mesh=hero.scuffle.items[3];
  const shader={...ShaderLib.standard,uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  for(const charges of [undefined,3,2,1,0]){
    frame(hero,{slot:3,phase:-1,charges});
    assert.equal(shader.uniforms.uPulse.value.w,charges??3);
  }
});
