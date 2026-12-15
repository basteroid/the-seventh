// A separate seeded stream keeps symptoms and private decisions independent of
// the case generator. None of these observations can complete an evidence pair.
import {byId} from './layout.js';
import {habits} from './voices.js';
import {hydrate,npc,cast,available,location,remember,suspect,roleName,clamp,timecode} from './collective.js';

const unit=x=>clamp(x,1);
const blend=(a,b,dt,t)=>a+(b-a)*(1-Math.exp(-dt/t));
const zero=()=>({numb:0,slowBlink:0,panic:0,wound:0});
const living=n=>n?.alive&&!n.exposed;
const here=(ctx,n)=>ctx.npcRooms?.[n.id]||location(n);
const sight=(ctx,n)=>ctx.npcSight?.[n.id]||n.sight;
const sex=n=>cast(n).female?'а':'';
const rand=q=>((q.seed=(Math.imul(q.seed,1664525)+1013904223)>>>0)/4294967296);
const choose=(q,a)=>a[Math.floor(rand(q)*a.length)];
const dose=stage=>[0,2,9,19,30,39,47,55,59][stage]??0;

export function isCarrier(s,id){
  return id===(s.labOriginal?s.twin:6);
}
export function hydratePressure(s) {
  if(s.pressure?.version===1 && s.npcs.every(n=>n.pressure))return;
  hydrate(s);
  s.pressure||={version:1,seed:((s.seed||0)^0x4ae1457b)>>>0,stash:null,runner:null,
    nextEpisode:s.time+48,nextSign:s.time+15,nextCheck:s.time,seen:{}};
  for(const n of s.npcs) {
    if(n.pressure)continue;
    const p=n.pressure={seed:((s.seed||0)^Math.imul(n.id,0x9e3779b1))>>>0};
    for(let i=0;i<4;i++)rand(p);
    Object.assign(p,{
      infection:isCarrier(s,n.id)?Math.min(96,dose(s.stage)+Math.min(18,s.time*.023)+1):0,
      reached:s.stage,rate:.73+.49*rand(p),phase:rand(p)*6.28,clock:0,
      insomnia:.12+.26*rand(p),enclosed:0,cold:0,burden:0,
      threshold:.30+.18*rand(p),flare:0,cut:0,illness:zero(),
      nextSnap:s.time+35+rand(p)*55,nextSlip:s.time+12+rand(p)*19,
      shakenUntil:0,breaks:0,latest:null,history:[],retired:!living(n)
    });
  }
}
export function tells(s,id){
  const n=npc(s,id);
  if(!living(n)||!n.visible)return zero();
  if(!n.pressure)hydratePressure(s);
  return {...n.pressure.illness};
}
function body(s,n,dt,ctx) {
  const p=n.pressure, room=here(ctx,n), outside=byId[room]?.outside;
  const recovery=n.task==='rest'&&room==='quarters'&&s.power&&!n.isolated;
  const tight=n.isolated||room==='cold'||room==='tunnel';
  const air=outside?.63+.37*s.storm:room==='cold'?.86:['cave','tunnel'].includes(room)?.67:!s.power?.30:0;
  p.clock+=dt;
  p.cold=blend(p.cold,air,dt,air>p.cold?11:34);
  p.enclosed=blend(p.enclosed,outside?0:tight?1:room==='mess'?.17:.54,dt,tight?31:outside?16:128);
  p.insomnia=unit(p.insomnia+dt*(recovery?-.005:.00044+n.fear*.00061));
  const fatigue=unit(p.insomnia*.79+n.mind.fatigue*.36);
  const uneasy=(n.mind.accused&&!n.mind.apology?.14:0)+(!s.power?.115:0)+(n.mem.hurt?.12:0);
  const stress=unit(n.fear*.31+n.stress*.0038+p.enclosed*.23+fatigue*.30+uneasy);
  p.burden=blend(p.burden,stress,dt,stress>p.burden?9:30);
  if(!isCarrier(s,n.id))p.infection=0;
  else {
    // The carrier existed before the first playable minute. Entering a new
    // chapter adds pressure once, including when restoring an older save.
    const delta=Math.max(0,dose(s.stage)-dose(p.reached));
    const pace=s.stage<2?.003:s.stage<4?.029:.045;
    p.infection=Math.min(99,p.infection+delta+dt*p.rate*(pace+.018*stress));
  }
  p.reached=Math.max(p.reached,s.stage);
  const load=unit((p.infection-8)/78);
  const wave=.5+.5*Math.sin(p.phase+p.clock*.124+.43*Math.cos(p.clock*.036));
  p.flare=Math.max(0,p.flare-dt*.043);
  p.cut=Math.max(0,p.cut-dt*.006);
  const panic=unit(.49*n.fear+.5*p.burden+.13*p.enclosed+.57*p.flare);
  const shock=unit(panic*.48+p.cold*.21+fatigue*.15+p.flare*.55);
  const old=p.illness;
  old.panic=panic;
  old.numb=unit(Math.max(shock*(.31+.64*wave),Math.pow(load,1.3)*(.64+.36*wave)));
  old.slowBlink=unit(Math.max((fatigue*.57+panic*.29+p.flare*.41)*(.52+.48*(1-wave)),load*(1-.39*wave)));
  old.wound=unit(Math.max(p.cut,n.mem.hurt?.89:0));
}
function nearPlayer(s,ctx,n,audible=false){
  if(s.room!==here(ctx,n))return false;
  const dist=ctx.npcDistances?.[n.id]??0;
  const eyes=sight(ctx,n);
  if(audible)return dist<=7&&(eyes?.hearPlayer||eyes?.player||ctx.playerSight?.[n.id]===true);
  return dist<=5.4&&(ctx.playerSight?.[n.id]??eyes?.player??false);
}
function viewers(s,ctx,n,audible=false) {
  return s.npcs.filter(m=>{
    if(!available(m)||m===n||here(ctx,m)!==here(ctx,n))return false;
    const eyes=sight(ctx,m);
    return eyes?.others?.includes(n.id)||(audible&&eyes?.audible?.includes(n.id));
  });
}
function keep(s,n,entry,mode,from){
  const history=n.pressure.history;
  history.push({...entry,mode,from,when:timecode(s.time)});
  if(history.length>6)history.shift();
  remember(s,n,'incident'+entry.kind+from,mode,from);
}
function observe(s,ctx,n,episode,audible=false){
  const audience=viewers(s,ctx,n,audible), sees=nearPlayer(s,ctx,n,audible);
  keep(s,n,episode,'self',n.id);
  for(const m of audience) {
    const visual=sight(ctx,m)?.others?.includes(n.id);
    keep(s,m,episode,visual?'seen':'spoken',n.id);
    m.stress=clamp(m.stress+(episode.kind==='panic'?14:5));
    if(episode.kind==='frame'){
      const id=episode.target;
      if(id===m.id)m.relations[n.id]=clamp((m.relations[n.id]??48)-22);
      else suspect(m,id,(m.relations[n.id]??48)>45?15:6,n.id);
    }else suspect(m,n.id,episode.kind==='cache'?13:5,n.id);
  }
  if(sees){
    const who=roleName(s,n);
    if(audible){
      n.speakingUntil=s.time+4;n.listener=episode.target||0;
      s.events.push({text:who+' — '+episode.line,line:episode.line,speaker:n.id,interrupt:true});
    }else s.events.push({text:episode.line});
    if(Number.isFinite(s.panic))s.panic=clamp(s.panic+(episode.kind==='panic'?7:2));
    s.collective.aside=null;
    s.collective.nextAside=s.time+19;
  }
  return sees;
}
function visibleSlip(s,n,ctx) {
  const p=n.pressure, f=p.illness, h=habits[n.person], q=s.pressure;
  const who=roleName(s,n), room=here(ctx,n);
  const possible=[];
  if(byId[room]?.outside&&p.cold>.38&&f.numb>.34) possible.push('still');
  if(f.slowBlink>.28) possible.push('blink');
  if(n.mem.hurt&&f.numb>.32) possible.push('pain');
  if(['shop','garage','gen','drill'].includes(room)){
    if(f.numb>.24) possible.push('cut');
    if(f.panic>.21||f.numb>.16)possible.push('skill');
  }
  if(f.panic>.28||f.numb>.23)possible.push('old');
  const list=possible.filter(kind=>kind!==p.latest?.kind);
  if(!list.length)return false;
  const kind=choose(p,list);
  const body={
    still:[who+' стоит на ветру. С капюшона сыплется иней. Руки больше не дрожат.','Пальцы давно не чувствую. Не знаю, хорошо это или плохо.'],
    blink:[who+' медленно закрывает глаза. Проходят две секунды, прежде чем веки поднимаются.',h.rest],
    pain:[who+' спокойно прижимает ладонь к ране. Повязка темнеет. Никакой реакции.','Сначала я чувствовал'+sex(n)+' пульс под бинтом. Теперь только холод.'],
    cut:[who+' задевает костяшками край кожуха. На коже проступает кровь. Рука даже не вздрагивает.','Это мой порез? Я думал'+sex(n)+', на рукаве просто краска.'],
    old:[h.slip,h.reply],
    skill:[h.tool,h.excuse]
  }[kind];
  if(kind==='cut')p.cut=.68;
  p.latest={kind,line:body[0],reply:body[1],when:timecode(s.time)};
  const seen=observe(s,ctx,n,p.latest);
  if(seen){
    const intro=kind==='old'?h.old+'\n\n':'';
    const key='glimpse'+n.id;
    delete s.journal[key];
    s.journal[key]={title:'На полях • '+who,body:timecode(s.time)+'   /   '+byId[room].name+'\n\n'+intro+body[0]};
    q.seen[n.id]=kind;
  }
  p.nextSlip=s.time+54+rand(p)*79;
  q.nextSign=s.time+19+rand(q)*32;
  return true;
}
function halt(n,s,seconds){
  n.follow=false;n.task='panic';n.room=location(n);
  n.pressure.shakenUntil=s.time+seconds;
  n.next=Math.max(n.next,n.pressure.shakenUntil+3);
  n.mind.refusedUntil=n.pressure.shakenUntil;
  n.startledUntil=s.time+2.4;
}
function rupture(s,n,ctx,kind,others) {
  const p=n.pressure, h=habits[n.person];
  p.flare=1;p.breaks++;p.nextSnap=s.time+140+rand(p)*117;
  n.stress=clamp(n.stress+13);n.fear=unit(n.fear+.29);
  if(kind==='frame'||kind==='locker'){
    const target=[...others].sort((a,b)=>(n.relations[a.id]??48)-(n.relations[b.id]??48))[0];
    const framed=kind==='frame';
    const line=framed?h.suspicion+' Я знаю, кто это сделал. '+roleName(s,target)+'!':
      'Да, это я спрятал'+sex(n)+' патроны! А ты скажи при всех, зачем вчера за оружие схватил'+(cast(target).female?'ась':'ся')+'! Скажи!';
    p.allegation={target:target.id,kind,line,corrected:false};
    n.mind.disputed[target.id]=true;
    suspect(n,target.id,17,n.id);
    halt(n,s,framed?12:20);
    const witnessed=observe(s,ctx,n,{kind,target:target.id,line},true);
    p.allegation.disclosed=witnessed;
    if(witnessed)s.noise=Math.max(s.noise||0,s.time+5);
  }else{
    halt(n,s,22+8*rand(p));
    const witnessed=observe(s,ctx,n,{kind:'panic',line:h.hysteria},true);
    if(witnessed)s.noise=Math.max(s.noise||0,s.time+8);
  }
}
function stock(s) {
  return !s.taken.fuel&&!s.inventory.includes('fuel')&&!s.pressure.stash;
}
function dispatch(s,n) {
  const q=s.pressure;
  q.runner={id:n.id,deadline:s.time+115,arrived:0};
  n.task='cache';n.room='garage';n.next=q.runner.deadline;
}
function runErrand(s,ctx,dt) {
  const q=s.pressure, trip=q.runner;
  if(!trip)return;
  const n=npc(s,trip.id);
  if(!available(n)||n.task!=='cache'||n.follow||n.mem.gather||n.mem.hurt||n.room!=='garage'||
      s.time>trip.deadline||s.stage>=7||!stock(s)){
    if(n.task==='cache'){n.next=s.time+8;n.task='rest';}
    q.runner=null;return;
  }
  if(here(ctx,n)!=='garage'||(ctx.npcFuelDistance?.[n.id]??Infinity)>2.35){
    trip.arrived=0;return;
  }
  trip.arrived+=dt;
  if(trip.arrived<1.6)return;
  q.runner=null;
  n.task='rest';n.next=s.time+8;
  n.pressure.breaks++;
  n.pressure.nextSnap=s.time+200;
  const line=roleName(s,n)+' снимает канистру с крюка и задвигает её за шкаф. Потом долго вытирает руки.';
  const witnessed=observe(s,ctx,n,{kind:'cache',line});
  q.stash={hidden:true,discovered:false,who:n.id,witnessed};
  if(witnessed)s.journal.fuelTrace={title:'Канистра • гараж',body:timecode(s.time)+'   '+line};
}
export function checkStash(s,spot){
  if(spot!=='fuel')return false;
  const cache=s.pressure?.stash;
  if(!cache?.hidden)return false;
  if(cache.discovered) {
    // Restore the real pickup. The ordinary inventory code decides whether
    // the player has space. A cancelled swap never destroys the canister.
    cache.hidden=false;
    s.events.push({text:'Вытягиваю канистру из-за шкафа. Пломба цела.',sound:'item'});
    return false;
  }
  cache.discovered=true;
  const start=cache.witnessed?'Я видел, как канистру задвинули за шкаф.':'Крюк пустой. В пыли две свежие полосы. На стенке шкафа краснеет царапина.';
  const body=start+'\n\nПод нижней полкой виден край ручки. Нужно потянуть на себя.\n\nОсмотрите это место ещё раз, чтобы достать канистру.';
  s.journal.fuelFind={title:'Пустой крюк • гараж',body};
  s.dialog={kind:'note',title:'Пустой крюк',body,choices:[{id:'close',label:'Отойти'}]};
  return true;
}

function retire(s,n,ctx) {
  const p=n.pressure;
  if(p.retired)return;
  p.retired=true;
  n.follow=false;n.speakingUntil=0;n.anomaly=0;
  p.illness=zero();
  // Rendering removes the actor the instant the change completes. Only the
  // immediately preceding sight sample is relevant, not the actor's destination.
  const sighting=p.lastView;
  if(n.exposed&&sighting&&s.time-sighting.at<1.25){
    for(const id of sighting.ids){
      const witness=npc(s,id);
      if(!available(witness)||here(ctx,witness)!==sighting.room)continue;
      keep(s,witness,{kind:'change',line:'На секунду стало видно, как под воротником шевелится что-то ещё. Потом ткань опала.'},'seen',n.id);
      witness.stress=clamp(witness.stress+36);witness.fear=unit(witness.fear+.43);
      witness.startledUntil=s.time+3;
      witness.pressure.flare=.88;
    }
  }
  if(s.collective.aside?.queue.some(turn=>turn.id===n.id||turn.to===n.id))s.collective.aside=null;
  for(const other of s.npcs) {
    if(other.listener===n.id){other.listener=0;other.speakingUntil=0;}
  }
}
function incidents(s,ctx) {
  const q=s.pressure;
  const pool=s.npcs.filter(n=>available(n)&&!n.exposed&&n.task!=='cache'&&!n.mem.gather
    &&n.pressure.shakenUntil<=s.time&&n.speakingUntil<=s.time);
  if(s.time>=q.nextSign) {
    q.nextSign=s.time+3;
    const visible=pool.filter(n=>n.pressure.nextSlip<=s.time&&nearPlayer(s,ctx,n));
    if(visible.length)visibleSlip(s,choose(q,visible),ctx);
  }
  if(s.stage<3||s.time<q.nextEpisode||s.missed)return;
  q.nextEpisode=s.time+5;
  const risk=pool.filter(n=>{
    const p=n.pressure;
    return s.time>=p.nextSnap&&p.burden>=p.threshold&&!(n.mind.calmUntil>s.time);
  });
  if(!risk.length)return;
  const hiding=risk.filter(n=>!n.follow&&!n.mem.hurt&&n.task!=='wait'&&n.trust<80);
  if(stock(s)&&!q.runner&&s.stage>=4&&s.stage<7&&hiding.length&&
      (s.fuel<45||hiding.some(n=>here(ctx,n)==='garage')||rand(q)<.54)){
    const local=hiding.filter(n=>here(ctx,n)==='garage');
    dispatch(s,choose(q,local.length?local:hiding));
    q.nextEpisode=s.time+33;
    return;
  }
  const watched=risk.filter(n=>nearPlayer(s,ctx,n,true));
  const n=choose(q,watched.length?watched:risk);
  const contacts=viewers(s,ctx,n,true).filter(m=>sight(ctx,n)?.others?.includes(m.id));
  const kind=contacts.length?choose(q,['frame','panic','locker','frame']):'panic';
  rupture(s,n,ctx,kind,contacts);
  q.nextEpisode=s.time+58+rand(q)*62;
}
export function tickPressure(s,dt,ctx={}) {
  if(s.ending||s.dialog||!(dt>0))return;
  hydratePressure(s);
  const q=s.pressure;
  for(const n of s.npcs){
    if(!living(n)){retire(s,n,ctx);continue;}
    const p=n.pressure;
    body(s,n,dt,ctx);
    if(!n.visible)continue;
    if(n.task==='panic'&&p.shakenUntil<=s.time)n.task='rest';
    if((s.time>=q.nextCheck||s.exam?.id===n.id)&&isCarrier(s,n.id)){
      p.lastView={at:s.time,room:here(ctx,n),ids:viewers(s,ctx,n).map(m=>m.id)};
    }
  }
  if(s.exam)return;
  runErrand(s,ctx,dt);
  if(s.time<q.nextCheck)return;
  q.nextCheck=s.time+.5;
  if(s.stage>=2&&s.stage<8&&s.creature.state!=='hunt')incidents(s,ctx);
}

// Player-facing inquiry has the same options for all six people. Memories
// only include what the speaker could see, hear or do. The journal is updated
// when Ilya actually receives the account, not when an unseen incident occurs.
export function pressureMemory(s,n) {
  const p=n.pressure;
  if(!p)return '';
  for(const rec of [...p.history].reverse()){
    const who=npc(s,rec.from);
    if(rec.mode==='self'){
      if(rec.kind==='cache')continue;
      if(rec.kind==='panic')return habits[n.person].shame;
      if(rec.kind==='frame'||rec.kind==='locker'){
        if(p.allegation?.corrected)return 'Я зря тогда обвинил'+sex(n)+' человека. Мне нужен был кто-то виноватый.';
        if(p.allegation)p.allegation.disclosed=true;
        return 'Я до сих пор не понимаю, что тогда произошло. В голове остался только мой собственный крик.';
      }
      continue;
    }
    const name=roleName(s,who);
    if(rec.kind==='change')return rec.when+'. Я стоял'+sex(n)+' рядом. '+rec.line;
    if(rec.kind==='cache'){
      s.pressure.heardCache=true;
      return rec.when+'. '+name+' прячет канистру за шкафом в гараже. Я видел'+sex(n)+' это своими глазами.';
    }
    if(['frame','locker','panic'].includes(rec.kind)){
      const claim=who.pressure?.allegation;
      if(claim&&claim.line===rec.line)claim.disclosed=true;
      return rec.when+'. Я слышал'+sex(n)+', как '+name+' кричит. «'+rec.line+'»';
    }
    if(rec.line)return rec.when+'. '+rec.line;
  }
  return '';
}
export function comfortPressure(s,n) {
  const p=n.pressure;
  if(!p)return;
  p.flare*=.3;p.burden*=.65;
  p.nextSnap=Math.max(p.nextSnap,s.time+95);
  if(p.shakenUntil>s.time) {
    p.shakenUntil=s.time;n.mind.refusedUntil=s.time;
    if(n.task==='panic')n.task='rest';
  }
}
export function pressureInquiry(s,n,topic){
  hydratePressure(s);
  const p=n.pressure, h=habits[n.person];
  if(topic==='health'){
    if(p.shakenUntil>s.time)return 'Я не могу сейчас говорить. Постой рядом, хорошо? Только не трогай меня.';
    if(n.mem.hurt) return p.illness.numb>.39?'Не болит. Это странно, да? Если бы я не видел'+sex(n)+' повязку, я бы про неё и не вспомнил'+sex(n)+'.':'Болит на каждом шагу. Дай мне добраться до медпункта.';
    if(p.latest&&s.pressure.seen[n.id]===p.latest.kind)return p.latest.reply;
    if(p.cold>.51)return 'Ты варежки не снимай. Я теперь еле чувствую, что держу в руках.';
    return h.rest;
  }
  if(topic==='garage'){
    const cache=s.pressure.stash;
    if(!(cache?.discovered||cache?.witnessed||s.pressure.heardCache))return 'Давай вернёмся к этому позже.';
    const saw=p.history.some(f=>f.kind==='cache'&&f.mode==='seen');
    if(cache.who===n.id){
      if(n.trust<50&&!cache.witnessed&&!p.admitted)return 'Когда я уходил'+sex(n)+', в гараже всё было на месте. Спроси ещё кого-нибудь.';
      p.admitted=true;
      return 'Я спрятал'+sex(n)+' её за шкафом. Думал'+sex(n)+', если погаснет свет и вы уедете, у меня останется хоть немного тепла. Вот и всё.';
    }
    if(saw)return 'Я видел'+sex(n)+' это. '+roleName(s,npc(s,cache.who))+' задвигает её за шкаф и вытирает руки. Зачем, не знаю.';
    return 'Я не видел'+sex(n)+', кто трогал канистру. Не буду гадать.';
  }
  if(topic==='conflict'){
    const a=p.allegation;
    if(!a)return 'В последнее время мне легко перепутать собственные мысли с чужими словами.';
    if(a.corrected)return 'К тому, что я уже сказал'+sex(n)+', мне нечего добавить.';
    if(n.trust<48 && !(n.mind.calmUntil>s.time))return 'А почему ты спрашиваешь меня? Спроси тех, кто стоял рядом.';
    a.corrected=true;
    suspect(n,a.target,-15,n.id);
    // A retraction given in private cannot erase another witness's belief.
    if(a.kind==='locker')return 'Я слышал'+sex(n)+' только, как хлопнула дверца шкафа. Остальное додумал'+sex(n)+' со страху. Патроны я верну. Только побудь со мной, когда я буду извиняться.';
    return 'Я знаю только, кто стоял рядом. Всё остальное додумал'+sex(n)+' потом. Мне стало страшно. Я не мог'+(cast(n).female?'ла':'')+' это признать.';
  }
  const rec=p.history.find(x=>x.kind==='cache'&&x.mode==='seen');
  if(rec)s.pressure.heardCache=true;
  return rec?'В гараже. '+roleName(s,npc(s,rec.from))+' прячет канистру за шкафом. Я не стал'+sex(n)+' вмешиваться.':pressureMemory(s,n)||'Я здесь пока ничего не заметил'+sex(n)+'. Если что-нибудь услышу, скажу.';
}
