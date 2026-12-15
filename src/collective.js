// Individual knowledge is intentionally separate from the player's journal.
// No global "learned" bit. An episode has a source, delivery channel, path,
// time of acquisition and a room. Rumours can never become direct testimony.
import {crew} from './crew.js';
import {byId} from './layout.js';
import {voices,sharedEvidence} from './voices.js';

export const npc=(s,id)=>s.npcs[id-1];
export const location=n=>n.lastRoom||n.room;
export const available=n=>n?.visible&&n.alive&&!n.exposed&&!n.isolated;
export const cast=n=>crew[n.person];
export const voice=n=>voices[n.person];
export const clamp=(val,max=100)=>Math.max(0,Math.min(max,val));
export const heard=(n,key)=>n.mind?.facts[key];
export const relation=(n,m)=>n.relations[m.id]??48;
export const imitation=(s,n)=>n.id===(s.labOriginal?s.twin:6);
export const timecode=t=>{
  const v=1150+Math.floor(t/60);
  return [Math.floor(v/60)%24,v%60].map(x=>String(x).padStart(2,'0')).join(':');
};
export const roleName=(s,n)=>cast(n).short+(s.stage>=3&&n.person===s.twin?(n.id===6?' из лаборатории':' у дизеля'):'');
export function chance(s) {
  // Independent stream: a conversation cannot change weather or spawn rolls.
  const a=s.collective;
  a.seed=(Math.imul(a.seed,22695477)+1)>>>0;
  return a.seed/4294967296;
}
export const one=(s,list)=>list[Math.floor(chance(s)*list.length)];
export function hydrate(s) {
  if(s.collective?.version===1 && s.npcs.every(n=>n.mind)) return;
  s.collective||={version:1,seed:((s.seed^0x93bf41a7)>>>0),nextAside:s.time+10,aside:null,lastLines:[],round:0};
  for(const n of s.npcs) {
    if(n.mind) continue;
    const c=cast(n),p=voice(n);
    const variation=chance(s)*.18-.09;
    n.speakingUntil=0; n.listener=0; n.startledUntil=0; n.anomaly=0;
    n.mind={facts:{},contacts:{},last:[],outspoken:0,fatigue:0,judgments:{},
      steady:clamp(p.steady+variation,1),purpose:p.motive,mode:'listen',
      lastPulse:s.time,seenAt:-200,watch:[],nextTell:s.time+12+chance(s)*24,
      ticUntil:0,amplitude:0,disputed:{},mood:0,turn:0,refusedUntil:0,
      initial:{friend:c.friend,rival:c.rival}};
    // People knew five colleagues before the incident. Person 6 inherits
    // old ties but becomes a distinct social contact only on actual contact.
    if(n.id===6) n.relations[s.twin]??=45;
    n.relations[6]??=(n.person===s.twin?45:n.relations[s.twin]??48);
    if(n.mem.call && (n.mem.call==='help'||n.person===s.twin)) remember(s,n,'call','radio',0);
    if(n.mem.lockWitness) remember(s,n,'lock'+n.mem.lockWitness,'seen',0);
    if(n.mem.saved) remember(s,n,'rescued','self',n.id);
    if(n.mem.abandon) remember(s,n,'abandon','radio',0);
    if(n.mem.missing) remember(s,n,'missing','radio',n.mem.missing);
    if(n.mem.suspect) remember(s,n,'lock'+n.id,'self',0);
    if(n.mem.seen) remember(s,n,'encounter','seen',0);
    if(n.mem.history) remember(s,n,'pledge'+n.id,'self',0);
  }
}
function recall(n,entry) {
  n.mind.last.push(entry);
  if(n.mind.last.length>10) n.mind.last.shift();
}
export function remember(s,n,key,mode,from,prior=null,place=location(n)) {
  if(!n?.alive || !n.mind || prior?.path.includes(n.id)) return false;
  const old=heard(n,key);
  const direct=['seen','self','shown'].includes(mode);
  if(old && (old.direct || !direct)) return false;
  const path=prior?[...prior.path,n.id]:[n.id];
  const entry={key,mode,from,room:place,at:s.time,path,direct,origin:prior?.origin??from};
  n.mind.facts[key]=entry;
  recall(n,{key,at:s.time,from,mode});
  return !old;
}
export function news(s,key,from=0,via='radio',ids=null) {
  const members=s.npcs.filter(n=>n.alive && (ids?ids.includes(n.id):n.visible));
  for(const n of members) {
    if(!remember(s,n,key,via,from)) continue;
    if(key==='missing') {
      n.mem.missing=s.missing;
      const affinity=relation(n,npc(s,s.missing))/100;
      n.stress=clamp(n.stress+11+affinity*28);
      n.fear=clamp(n.fear+.14+affinity*.21,1);
    }
    if(key==='loss'||key==='abandon') {
      n.trust=clamp(n.trust-(key==='loss'?7:18));
      n.stress=clamp(n.stress+(key==='loss'?23:30));
      if(key==='abandon') n.mem.abandon=true;
    }
    if(key==='rescued') {
      n.trust=clamp(n.trust+6);
      n.stress=clamp(n.stress-12);
    }
  }
}
export function shock(s,room=null) {
  if(!s.collective) return;
  for(const n of s.npcs) {
    if(!n.alive||!n.visible||(room && location(n)!==room)) continue;
    const intensity=(1-n.mind.steady)*.8+chance(s)*.45;
    n.startledUntil=s.time+.65+intensity*1.6;
    n.fear=clamp(n.fear+.05+intensity*.15,1);
    n.stress=clamp(n.stress+intensity*11);
    n.speakingUntil=s.time;
  }
  if(!room||room===s.room) {
    s.collective.aside=null;
    s.collective.nextAside=s.time+6+chance(s)*13;
  }
}
function sees(n,m) {
  return location(n)===location(m) && (!n.sight?.others || n.sight.others.includes(m.id));
}
const hears=(n,m)=>sees(n,m)||location(n)===location(m)&&n.sight?.audible?.includes(m.id);
export function witnesses(s,initiator,spoken=false) {
  if(!available(initiator)) return [initiator];
  return [initiator,...s.npcs.filter(n=>n!==initiator && available(n)
    && location(n)===s.room && (spoken
      ? (n.sight?.player!==false||n.sight?.hearPlayer)&&hears(n,initiator)
      : n.sight?.player!==false&&sees(n,initiator)))];
}
export function playerDecision(s,n,key) {
  const family=key==='lock'||key==='unlock'||key==='pledge'||key==='share';
  const event=key+n.id;
  remember(s,n,event,'self',0);
  if(!family) return;
  for(const m of witnesses(s,n).slice(1)) {
    if(!remember(s,m,event,'seen',0))continue;
    const ally=relation(m,n)>=65;
    const approving=(m.suspicion[n.id]||0)>35;
    if(key==='lock'){
      m.mem.lockWitness=n.id;
      m.trust=clamp(m.trust+(approving?5:ally?-15:-6));
      m.stress=clamp(m.stress+(ally?14:7));
      m.suspicion[n.id]=clamp((m.suspicion[n.id]||0)+(ally?-3:6));
    } else if(key==='unlock') {
      m.trust=clamp(m.trust+(ally?7:approving?-4:1));
      if(m.mem.lockWitness===n.id) m.mem.released=n.id;
    } else {
      m.trust=clamp(m.trust+(ally?4:1));
    }
  }
}
export function capturePositions(s,ctx) {
  for(const n of s.npcs) {
    if(!n.visible||!n.alive||n.exposed) continue;
    n.lastRoom=ctx.npcRooms?.[n.id]||n.room;
    if(ctx.npcSight) n.sight=ctx.npcSight[n.id]||{player:false,creature:false,others:[]};
    // Animation is a noisy expression of the same mental and physical state
    // for every actor. No stable timer specific to the copied person.
    const m=n.mind;
    const phase=1-(m.ticUntil-s.time)/(m.span||1);
    n.anomaly=phase>0&&phase<1?m.amplitude*Math.sin(Math.PI*phase)**2:0;
  }
}
function recordContact(s,n,m) {
  if(n.person===m.person && remember(s,n,'counterpart','seen',m.id)){
    n.startledUntil=s.time+2.3;
    n.fear=clamp(n.fear+.23,1);
    n.stress=clamp(n.stress+22);
  }
  const seen=n.mind.contacts[m.id];
  if(!seen || seen.room!==location(n) || s.time-seen.at>8){
    n.mind.contacts[m.id]={room:location(n),at:s.time,task:m.task,injured:!!m.mem.hurt};
  }
}
function learnPattern(n,m) {
  const sample={id:m.id,fear:m.fear,mode:m.mind.mode,task:m.task,
    subjects:[]};
  // Reading gestures reveals no private judgements. Only a public remark
  // delivered to its listeners can insert a sample naming a third party.
  n.mind.watch.push(sample);
  if(n.mind.watch.length>7) n.mind.watch.shift();
}
export function suspect(n,id,amount,source) {
  if(id===n.id) return;
  n.suspicion[id]=clamp((n.suspicion[id]||0)+amount);
  n.relations[id]=clamp((n.relations[id]??48)-amount*.45);
  if(source) n.mind.judgments[id]=source;
}
function relay(s,talker,other) {
  if(relation(talker,other)<34 || !sees(talker,other) || !sees(other,talker))return;
  const candidates=Object.values(talker.mind.facts).filter(f=>
    /^(proof[0-3]|lock[1-6]|rescued|encounter|missing|loss|abandon|flight|call)$/.test(f.key)
    && f.path.length<3 && !heard(other,f.key) && !f.path.includes(other.id));
  const fact=one(s,candidates);
  if(!fact)return;
  remember(s,other,fact.key,'heard',talker.id,fact);
  if(fact.key==='rescued') other.trust=clamp(other.trust+3);
  if(fact.key==='abandon') other.trust=clamp(other.trust-9);
  if(fact.key.startsWith('lock') && relation(other,npc(s,Number(fact.key.slice(-1))))>=65) other.trust=clamp(other.trust-5);
}
function exchange(s,n,group) {
  const other=one(s,group);
  n.mem.spoke=other.id;
  n.mem.together=timecode(s.time)+'   '+byId[location(n)].name+'   /   '+group.map(o=>roleName(s,o)).join(', ');
  n.relations[other.id]=clamp(relation(n,other)+(n.fear>.64?-3:2));
  if(relation(n,other)>60) n.stress=clamp(n.stress-7);
  for(const m of group)learnPattern(n,m);
  const echoed=imitation(s,n);
  const watch=n.mind.watch;
  const adopted=one(s,watch);
  if(adopted && (echoed||chance(s)<.18)){
    n.mind.mode=adopted.mode;
    n.fear=clamp(.65*n.fear+.35*adopted.fear,1);
  }
  // Statements made to the player are not telepathically copied to other rooms.
  // An explicit exchange and a traceable route are required for later retelling.
  if(location(n)!==s.room) relay(s,n,other);
  const candidates=watch.flatMap(w=>w.subjects).filter(id=>id!==n.id&&id!==other.id&&npc(s,id)?.alive);
  if(candidates.length && (echoed?chance(s)<.48:chance(s)<n.fear*.38)) {
    const target=one(s,candidates);
    n.mind.disputed[target]=true;
    if(location(n)!==s.room && sees(other,n) && target!==other.id) {
      suspect(other,target,relation(other,n)>60?9:4,n.id);
      other.mem.rumor=target;
      other.mem.rumorSource=n.id;
    }
  }
}
function decideDestination(s,n) {
  if(n.task==='cache' && s.pressure?.runner?.id===n.id && !n.follow&&!n.mem.gather&&s.stage<7)return;
  if(n.task==='panic' && n.pressure?.shakenUntil>s.time&&s.stage<8)return;
  if(n.follow) {n.room=s.room; n.task='follow'; return}
  if(s.stage<2 || s.time<n.next || (n.person===s.twin && s.stage<4&&!n.mem.gather)) return;
  n.next=s.time+44+chance(s)*96;
  if(s.stage===8){n.room='pad';n.task='wait';return}
  n.mem.gather=false;
  const mind=n.mind, c=cast(n);
  const contacts=Object.entries(mind.contacts).filter(([id,o])=>
    relation(n,npc(s,+id))>58 && s.time-o.at<125 && ['mess','radio','quarters','shop','med','garage','gen'].includes(o.room));
  const familiar=one(s,contacts)?.[1]?.room||n.habit;
  const outside=byId[location(n)].outside;
  const anxious=n.fear>.54 || mind.fatigue>.66;
  const missing=heard(n,'missing')&&!heard(n,'rescued')&&!heard(n,'loss')&&!heard(n,'abandon');
  const wounded=Object.values(mind.contacts).find(o=>o.injured&&s.time-o.at<70);
  const duty={
    order:missing?'radio':n.mem.lockWitness?familiar:c.home,
    care:wounded?.room||'med',
    repair:!s.power?'gen':c.home,
    listen:missing||heard(n,'call')?'radio':c.home,
    verify:knownProof(n)===1?'cold':c.home
  }[mind.purpose];
  const needs=n.mem.hurt?'med':anxious?(voice(n).protect>.75?familiar:'quarters'):duty;
  const back=location(n)==='lab'?'med':'mess';
  if(outside&&s.storm>.7){n.room='mess';n.task='shelter'}
  else if(imitation(s,n)&&mind.watch.length>1&&chance(s)<.37) {
    // The last observed person or activity may be long gone.
    const m=one(s,mind.watch);
    n.room=mind.contacts[m.id]?.room||familiar;
    n.task=chance(s)<.5?'observe':m.task==='work'?'work':'rest';
  } else {
    n.room=n.mem.hurt?'med':one(s,[needs,needs,duty,n.habit,familiar,'mess']);
    n.task=n.room===duty?'work':anxious?'withdraw':'rest';
  }
  if(n.room==='lab'&&s.frozen || ['cave','tunnel','pad'].includes(n.room)) n.room=back;
}
function physiology(s,ctx,n) {
  const room=location(n), m=n.mind;
  const dt=Math.max(.1,Math.min(3,s.time-m.lastPulse));
  m.lastPulse=s.time;
  const frightened=s.creature.active && ctx.creatureRoom===room && n.sight?.creature!==false;
  const exposure=byId[room].outside?s.storm:room==='cold'?.7:0;
  const resting=n.task==='rest'||room==='quarters'&&!n.follow;
  if(n.mem.hurt&&room==='med'&&s.power) {
    m.treatment=(m.treatment||0)+dt;
    if(m.treatment>=24){n.mem.hurt=false;m.treatment=0;n.stress=clamp(n.stress-12);}
  }
  m.fatigue=clamp(m.fatigue+dt*(resting?-.005:.00065+.002*exposure+.0008*n.fear),1);
  if(frightened && !heard(n,'encounter')){
    remember(s,n,'encounter','seen',n.id);
    n.startledUntil=s.time+2.7;
  }
  if(room===s.room&&!s.hidden&&n.sight?.player!==false){
    n.mem.lastSeen=s.room; n.mem.lastContact=timecode(s.time);
    m.seenAt=s.time;
    if(frightened) n.mem.seen=true;
    if(ctx.run)m.ran=true;
  }
  const stressor=(s.power?-.115:.225)+exposure*.24+(frightened?3.5:0)+(n.isolated?.21:0);
  n.stress=clamp(n.stress+dt*stressor*(stressor>0?1.3-m.steady*.8:1));
  const baseline=n.stress/100+.08*m.fatigue+(frightened?.42:0);
  n.fear=clamp(n.fear+(baseline-n.fear)*(1-Math.exp(-dt*(frightened?.4:.018))),1);
  if(s.time>=m.nextTell && s.stage>=2){
    const peers=m.watch.length;
    const unsettled=n.fear+exposure*.45+m.fatigue*.25;
    m.span=1.6+chance(s)*2.9;
    m.ticUntil=s.time+m.span;
    const imperfect=imitation(s,n)?(.28-.025*peers):0;
    m.amplitude=clamp(.08+chance(s)*(.44+imperfect)+unsettled*.33,.91);
    m.nextTell=s.time+12+chance(s)*32;
  }
}
export function socialTick(s,ctx) {
  const contact=s.time>=s.socialAt && s.stage>=2;
  if(contact) s.socialAt=s.time+24+chance(s)*27;
  const people=s.npcs.filter(available);
  for(const n of s.npcs) {
    if(!n.alive||!n.visible||n.exposed)continue;
    physiology(s,ctx,n);
    if(n.isolated) continue;
    const group=people.filter(m=>m!==n && sees(n,m));
    for(const m of group)recordContact(s,n,m);
    if(group.length&&contact) exchange(s,n,group);
    decideDestination(s,n);
  }
  ambient(s,people);
}

export function knownProof(n) {
  return sharedEvidence.findIndex((_,i)=>heard(n,'proof'+i));
}
export function canFollow(s,n) {
  const mood=n.mind;
  if(n.follow) return true;
  if(n.pressure?.shakenUntil>s.time||n.trust<35 || n.mem.hurt || n.fear>.76&&n.trust<70 || mood.fatigue>.8&&n.trust<58){
    mood.refusedUntil=s.time+50;
    return false;
  }
  return true;
}
export function resistsGather(s,n){
  if(n.pressure?.shakenUntil>s.time)return true;
  if(n.person===s.twin) return false;
  if(n.mem.hurt||n.trust<27||(n.fear>.82 && n.trust<45)) {
    n.mind.refusedUntil=s.time+45; return true;
  }
  return false;
}

const mundaneReplies=[null,
  ['У неё трещина у самой ручки.','Проверь по сигналу в эфире.','Подпись-то я поставлю. А число какое?'],
  ['Загляни под стол.','Две пары за ночь не просохнут.','Убери пока. Потом разберёмся.'],
  ['На всех не хватит.','Тебе бы на рынок, а не на Север.','Может, Илья забыл?'],
  ['Вот только бы опять не загудел.','Только не про море.','Оставь там немного для сводки.'],
  ['Посмотри за ухом.','С крышкой или без?','Даже у стекла сквозит.']
];
function sideTopics(s,a,b,c) {
  const phase=s.stage<2;
  const i=Math.floor(chance(s)*3);
  const topics=[['normal'+a.person+i,voice(a).ordinary[i],mundaneReplies[a.person][i]]];
  if(!s.power) topics.unshift(['failure','Опять стоим. Как теперь считать время?','На руке смотри. Стенные встанут.','Оставь, ты их уже два раза заводишь.']);
  if(phase)return topics;
  topics.push(['cold','Слышишь, как скрипит?','Это под полом. Не топай, послушаем.','Да дайте вы хоть минуту тишины.']);
  if(a.stress>40||b.stress>40)topics.unshift(['stress','Можно я просто постою здесь?','Конечно. Только дверь оставь приоткрытой.','Закройте. Мне дует в спину.']);
  if(heard(a,'call')&&heard(b,'call')) topics.unshift(['call','Один голос кончился, а вдох остался.','По рации мало ли чего услышишь.','Вдох был прямо перед словами.']);
  if(heard(a,'missing')&&heard(b,'missing')&&s.missed)
    topics.unshift(['missing',roleName(s,npc(s,s.missing))+' до сих пор не отвечает.','Попробуем ещё раз. Вдруг не слышно?','Тише. В эфире скребут.']);
  if(heard(a,'loss')||heard(a,'abandon'))
    topics.unshift(['loss','Я больше не хочу слушать этот канал.','Отдай наушники сюда. Я послушаю.']);
  if(heard(a,'rescued')&&heard(b,'rescued'))topics.unshift(['rescue','У нас ещё все на ногах. Пока все.','А сколько пар сапог сейчас у двери?','Хватит уже считать.']);
  if(heard(a,'encounter'))topics.unshift(['seen','Держись подальше от решётки. Прошу тебя.','А что там?','Ты тоже слышишь?']);
  if(s.plan&&heard(a,'flight')&&heard(b,'flight'))topics.unshift(['flight','Сколько у нас мест на борту?','Столько, сколько скажет Илья.']);
  if(a.pressure?.history.some(e=>e.kind==='change'&&e.mode==='seen'))
    topics.unshift(['change','Погоди. У тебя нитка на воротнике.','Ну и что?','Я тоже её вижу. Просто нитка.']);
  const k=knownProof(a);
  if(k>=0&&heard(b,'proof'+k)) topics.unshift(['proof'+k,sharedEvidence[k].line,sharedEvidence[k].caution,c&&heard(c,'proof'+k)?sharedEvidence[k].response:null]);
  return topics;
}
function say(s,n,listener,line,interrupt) {
  const span=clamp(1.05+line.length*.054,6.4);
  n.speakingUntil=s.time+span; n.listener=listener.id;
  listener.listener=n.id;
  if(interrupt) listener.speakingUntil=s.time;
  s.events.push({speaker:n.id,line,interrupt,text:cast(n).short+(interrupt?' перебивает — ':' — ')+line});
  return span;
}
function ambient(s,people) {
  const a=s.collective;
  if(s.exam){a.aside=null;a.nextAside=s.time+6;return;}
  if(s.time<a.nextAside)return;
  const here=people.filter(n=>location(n)===s.room && !['panic','cache'].includes(n.task) && (n.sight?.player!==false||n.sight?.hearPlayer));
  if(s.creature.state==='hunt' || s.hidden || s.room==='cave' || here.length<2) {
    a.aside=null;a.nextAside=s.time+3;return;
  }
  if(a.aside) {
    const {queue,room}=a.aside;
    const turn=queue.shift(),speaker=npc(s,turn.id),listener=npc(s,turn.to);
    if(room!==s.room || !here.includes(speaker) || !here.includes(listener) || !hears(speaker,listener)) {
      a.aside=null;a.nextAside=s.time+16;return;
    }
    const span=say(s,speaker,listener,turn.line,!!turn.cut);
    if(queue.length) a.nextAside=s.time+span-.6;
    else {a.nextAside=s.time+48+chance(s)*75;a.aside=null;}
    return;
  }
  const first=one(s,here);
  const rest=here.filter(n=>n!==first && hears(first,n)&&hears(n,first));
  if(!rest.length){a.nextAside=s.time+6;return;}
  const second=one(s,rest);
  const third=one(s,rest.filter(n=>n!==second&&hears(n,second)));
  const fresh=sideTopics(s,first,second,third).filter(row=>!a.lastLines.includes(row[0]));
  if(!fresh.length){a.nextAside=s.time+20;return;}
  const [key,line,reply,objection]=fresh[0];
  const queue=[{id:second.id,to:first.id,line:reply}];
  if(third&&objection&&chance(s)<.48+third.fear*.45)
    queue.push({id:third.id,to:second.id,line:objection,cut:true});
  a.lastLines.push(key); if(a.lastLines.length>4)a.lastLines.shift();
  a.aside={room:s.room,queue};
  a.nextAside=s.time+say(s,first,second,line,false)+.2;
}
export function breakAside(s) {
  if(s.collective.aside) {
    s.collective.aside=null;s.collective.nextAside=s.time+18;
    for(const n of s.npcs)n.speakingUntil=0;
  }
}
