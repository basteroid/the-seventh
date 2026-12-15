import {crew} from './crew.js';

// Keep a single serializable stream for the creatures. Neither their number
// nor their decisions can consume draws from the investigation or weather.
export function draw(s){
  const start=s.huntSeed??((s.seed||0)^0x25cfad71);
  let x=s.huntSeed=(start+0x6d2b79f5)>>>0;
  x=Math.imul(x^(x>>>15),x|1);
  x^=x+Math.imul(x^(x>>>7),x|61);
  return ((x^(x>>>14))>>>0)/4294967296;
}
const person=id=>Number.isInteger(id)&&id>=0&&id<=6;
function present(s,id){
  if(id===0)return !s.hidden&&(s.health??100)>0;
  const n=s.npcs[id-1];
  return n?.alive&&n.visible&&!n.isolated&&!n.exposed;
}
function candidate(s,ctx,id){
  if(!person(id)||!present(s,id))return null;
  const row=id===0?ctx:ctx.toFoes?.[id];
  const d=id===0?ctx.distance:row?.d;
  if(!row?.seen||!Number.isFinite(d)||d<0||d>9)return null;
  const index=id===0?0:s.npcs[id-1].person;
  return {id,d,seen:true,name:crew[index].short};
}

export function clearPrey(s,actor=s.creature){
  // An interrupted lunge ends a lock, but the memory of an aggressor has
  // its own deadline. Never reset contact on the first assignment.
  if(person(actor.prey))actor.contact=0;
  actor.prey=null;
  actor.preyUntil=0;
  actor.preyLost=0;
}
export function offend(s,actor,id){
  if(!person(id))return;
  if(person(actor.prey)&&actor.prey!==id)clearPrey(s,actor);
  actor.aggressor=id;
  actor.grudgeUntil=s.time+8;
}
function lock(actor,target,until){
  if(person(actor.prey)&&actor.prey!==target.id)actor.contact=0;
  actor.prey=target.id;
  actor.preyUntil=until;
  actor.preyLost=0;
  return target;
}
export function prey(s,dt,ctx,actor=s.creature){
  if(person(actor.aggressor)){
    if(actor.grudgeUntil>s.time){
      const source=candidate(s,ctx,actor.aggressor);
      if(source)return lock(actor,source,actor.grudgeUntil);
    }else{
      actor.aggressor=null;
      actor.grudgeUntil=0;
    }
  }
  const old=actor.prey;
  if(person(old)&&s.time<actor.preyUntil&&present(s,old)){
    const target=candidate(s,ctx,old);
    if(target)return lock(actor,target,actor.preyUntil);
    // Keep an ordinary choice through a short sight-line interruption
    // without returning a target the creature cannot currently see.
    actor.preyLost=(actor.preyLost||0)+Math.max(0,dt);
    if(old!==actor.aggressor&&actor.preyLost<.45)return null;
  }
  const choices=[];
  for(let id=0;id<=6;id++){
    const target=candidate(s,ctx,id);
    if(target)choices.push(target);
  }
  if(!choices.length){clearPrey(s,actor);return null;}
  const selected=choices[Math.floor(draw(s)*choices.length)];
  return lock(actor,selected,s.time+3+draw(s)*3);
}
