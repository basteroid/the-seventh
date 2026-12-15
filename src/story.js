import { crew } from './crew.js';
import { threads } from './channels.js';
import { document as read, linksOfEvidence, comparisons, archive, phrase, descriptions } from './evidence.js';
import { byId, links } from './layout.js';
import {
  hydrate,capturePositions,socialTick,remember,news,playerDecision,knownProof,
  shock,breakAside,canFollow,resistsGather,voice,heard,witnesses
} from './collective.js';
import { greeting,account,testimony,council } from './debate.js';
import {hydratePressure,tickPressure,checkStash,comfortPressure} from './pressure.js'
import {prepare,advanceExam,offerExam,commence,dressing,tension,hurt,flashback} from './quarantine.js'
import {initFight,supply,award} from './gear.js'
import {prey,clearPrey} from './hunt.js'
import {harmCrew,defend} from './fight.js'
export function upgrade(s){
  hydrate(s);prepare(s);hydratePressure(s);initFight(s)
  if(s.exposure)resumeChannel(s);
  return s
}
export { crew };
export const items = {
  fuel: 'Канистра', medkit: 'Аптечка', heater: 'Калорифер',
  battery: 'Батарейки', food: 'Сухой паёк', relay: 'Реле стартера'
};
const frequencies = [4125, 6215, 8291];
const lines = ['А', 'Б', 'В'];
const circuits = ['верхний', 'нижний', 'средний'];
const clamp = (x, a=0, b=100) => Math.min(b, Math.max(a, x));
const pick = (s, a) => a[Math.floor(rng(s) * a.length)];
function rng(s) {
  s.rand = (Math.imul(s.rand, 1664525) + 1013904223) >>> 0;
  return s.rand / 4294967296;
}
const person = (s,id) => s.npcs[id-1];
const twinId = (s,id) => id===s.twin || id===6;
const double = (s,n) => n.id===(s.labOriginal ? s.twin : 6);
const witness = (s) => s.npcs.filter(n=>!twinId(s,n.id) && n.alive && n.visible);
const friendly = n => !!n.mem.promise || n.trust>=65;
const has = (s,item) => s.inventory.includes(item);
const drop = (s,item) => {if (has(s,item)) s.inventory.splice(s.inventory.indexOf(item), 1)};
const name = (s,id) => crew[person(s,id).person].name;
export function nameOf(s,id) {
  if(typeof id==='object') id=id.id;
  return name(s,id) + (s.stage>=2 && twinId(s,id) ? ' · ' + descriptions[+(id===6)] : '');
}
const greetings = s => s.npcs.filter(n=>n.mem.greet).length;
const label = r => byId[r].name;
const emit = (s,text,sound) => s.events.push({text,sound});
const record = (s,id,title,body) => {s.journal[id]={title,body}};
const shiftTime = s => {
  const minute = (19*60+10+Math.floor(s.time/60))%1440;
  return [Math.floor(minute/60), minute%60].map(x=>String(x).padStart(2,'0')).join(':');
};
function stage(s,i) {
  s.stage=i;
  s.since=s.time;
}
export function newGame(seed=(Math.random()*4294967296)>>>0) {
  const s = {
    seed, rand:seed, stage:0, since:0, time:0, room:'mess', power:true,
    fuel:73, flash:false, battery:92, health:100, temp:36.7, stamina:100,
    storm:.15, inventory:[], hidden:false, barricade:false, frozen:true,
    npcs:[], taken:{}, dialog:null, ending:null, events:[], journal:{}, personal:{},
    creature:{room:'cave', active:false, state:'idle', speed:0, reveal:0,
      next:0, memory:0, target:'cave', contact:0, moved:0},
    pulse:1, nextWind:85, wind:.35, nextSurprise:155, outage:950,
    frostAt:0, restAt:0, rescueAt:0, noise:0, decoyUntil:0,
    missed:0, risk:0, rescues:0, socialAt:40, hits:0
  };
  // Mix the high bits too, so neighboring integer seeds give different casts.
  for(let i=0;i<5;i++) rng(s);
  s.twin=pick(s,[1,2,3,4,5]);
  s.labOriginal=rng(s)<.5;
  s.word=pick(s,[0,1]); s.arm=pick(s,[0,1]); s.key=pick(s,[0,1,2]);
  s.bus=pick(s,lines); s.section=pick(s,[1,2,3]);
  s.freq=pick(s,frequencies); s.valve=pick(s,circuits);
  s.incident=pick(s,['cold','garage']);
  let start=['mess','mess','radio','shop'];
  for(let i=1;i<=6;i++){
    const p = i===6?s.twin:i;
    const c=crew[p];
    s.npcs.push({id:i, person:p, room:i===6?'lab':i===s.twin?'gen':start.shift(),
      alive:true,visible:i!==6,trust:49+Math.floor(rng(s)*10),fear:.04,stress:5,
      isolated:false,follow:false,mem:{},suspicion:{},relations:{[c.friend]:75,[c.rival]:20},
      next:100+rng(s)*60,habit:pick(s,['quarters','radio','mess']), task:'work'});
  }
  // 14:10 is the last instant they have in common.
  Object.assign(person(s,6),{trust:person(s,s.twin).trust, habit:person(s,s.twin).habit});
  s.missing=pick(s,witness(s)).id;
  record(s,'bio','Илья Рудин • 19 ноября 1996',crew[0].bio);
  return upgrade(s);
}
const chapters=['Вечерняя вахта','Холодный пуск','На той же частоте','Двое','Один не отвечает','Девять метров','Подо льдом','Список пассажиров','Последний борт'];
export const chapter = s => chapters[s.stage];
const pending = s => !!s.missed && person(s,s.missing).alive;
const routes = {
  keys:['radio','Снять оттиски с регистратора в рубке'],
  video:['garage','Просмотреть плёнку в гараже'],
  tracks:['walk','Проверить следы на переходе'],
  ice:['cold','Сравнить образцы в холодильнике'],
  film:['med','Изучить снимок в медпункте'],
  letter:['quarters','Прочесть письмо в жилом блоке'],
};
function goal(s) {
  if(s.exam)return [s.room,'Удерживать до конца проверки']
  if (!s.power && s.stage>=2 && s.stage!==6) return ['gen','Восстановить питание на щите в дизельной'];
  if (s.stage===0) {
    if(!s.journal.shift) return ['mess','Прочесть вахтенный журнал в столовой'];
    if(greetings(s)<2) return ['mess','Поговорить с зимовщиками в столовой · '+greetings(s)+'/2'];
    return ['shop','Взять реле на верстаке в мастерской'];
  }
  if(s.stage===1) return ['gen','Запустить дизель по записи из вахтенного журнала'];
  if(s.stage===2) {
    if(s.frozen && !has(s,'heater')) return ['shop','Взять калорифер в мастерской'];
    if(s.frozen) return ['med','В медпункте подключить калорифер к негатоскопу'];
    return ['lab','Осмотреть пробу под микроскопом в лаборатории'];
  }
  if(s.stage<=4) {
    if(pending(s)) return [s.incident,'Искать у '+(s.incident==='cold'?'морозильной камеры':'монитора в гараже')+' · '+Math.ceil((s.rescueAt-s.time)/60)+' мин'];
    const count=comparisons(s);
    if(count<2) {
      // Prefer half-finished investigations over a fixed checklist.
      const sets=linksOfEvidence.map(([keys])=>keys.filter(k=>!s.journal[k])).filter(k=>k.length).sort((a,b)=>a.length-b.length);
      const k=sets[0][0], id=k.endsWith('1')?s.twin:6;
      if(!routes[k]&&person(s,id).exposed)return ['lab','В лаборатории восстановить запись имитации']
      const [room,title]=routes[k]||[person(s,id).room,'Поговорить лично · '+nameOf(s,id)];
      return [room,title+' · сопоставления '+count+'/2',routes[k]?({keys:'log',video:'garage',tracks:'tracks',ice:'cold',film:'med',letter:'quarters'})[k]:id];
    }
    if(!s.journal.weather) return ['walk','Узнать частоту берега на метеопосту'];
    return ['radio','Передать сводку на берег из рубки связи'];
  }
  if(s.stage===5) {
    if(!s.journal.tape) return ['lab','Прослушать диктофон в лаборатории'];
    return ['drill','Разблокировать спуск на пульте буровой'];
  }
  if(s.stage===6) {
    if(s.barricade) return ['drill','Открыть заслонку спуска у южной стены буровой','barricade'];
    if(!s.valveSet) return ['tunnel','Открыть нужный контур в тоннеле · запись на диктофоне'];
    return ['cave','Спуститься к воде и решить судьбу скважины'];
  }
  if(s.stage===7) return ['radio','Составить посадочный список в рубке связи'];
  return ['pad','Подтвердить эвакуацию у маяка на площадке'];
}
export const objective = s => goal(s)[1];
export const target = s => goal(s)[0];
export function focus(s) {
  const [room,,specific]=goal(s);
  if(specific) return specific;
  if(!s.stage && room==='mess' && s.journal.shift) return null;
  if(s.stage===2 && room==='shop') return 'heater';
  if(s.stage===5 && room==='lab') return 'tape';
  return room;
}
export function notes(s) {
  const front=[];
  if(s.stage>=3) {
    front.push({title:'Сопоставления • '+comparisons(s)+' из 4',body:linksOfEvidence.map(([keys,title,hint])=>
      title+'   '+keys.filter(k=>s.journal[k]).length+'/'+keys.length+'\n'+hint).join('\n\n')+'\n\nДля берега хватит двух независимых сопоставлений. '+(s.exposure?'Уцелевшие записи с дверных камер в лаборатории заменят недостающие показания того, кто изменился. Второго нужно опросить и осмотреть лично.':'Для раздельной посадки обоих нужны три. Решать, кому лететь, придётся мне.')});
  }
  if(s.stage>=3) front.push({title:'Личные каналы • '+completed(s)+' из 5',body:channelsReport(s)});
  return [...front,...Object.values(s.journal).reverse()];
}
export function canEnter(s,from,to) {
  if(to==='lab' && s.frozen) return s.stage<2?'На двери лёд. Сначала нужно принять вахту и запустить дизель.':'Замёрз замок. Подключить калорифер в медпункте.';
  if(to==='tunnel' && from==='drill' && s.stage<6) return 'Клеть заблокирована. Нужен приказ из рубки.';
  if(to==='tunnel' && from==='drill' && s.barricade) return 'Спуск перекрыт заслонкой. Её можно открыть в буровой.';
  if(to==='cave' && !s.valveSet) return 'Опасный перепад давления. Открыть контур в тоннеле.';
  return '';
}

function breakPower(s,msg) {
  s.power=false; s.outage=s.time+780+Math.floor(rng(s)*430);
  shock(s);
  emit(s,msg,'power');
}
function progress(s) {
  if(s.stage===3 && (comparisons(s)>=1||s.exposure)) {
    stage(s,4);
    s.missed=s.time||.01;
    const away=witness(s).filter(a=>!a.isolated&&!a.follow);
    const distant=away.filter(a=>(a.lastRoom||a.room)!==s.room);
    const candidates=distant.length?distant:away;
    if(candidates.length&&!candidates.some(a=>a.id===s.missing)) s.missing=pick(s,candidates).id;
    const n=person(s,s.missing);
    n.room=s.incident; n.visible=false; n.follow=false; n.isolated=false; n.task='missing';
    s.rescueAt=s.time+660;
    if(!s.exposure){
      s.creature.active=true; s.creature.room='drill'; s.creature.state='watch';
      s.creature.next=Math.max(s.time+55,s.decoyUntil||0);
    }
    const body=shiftTime(s)+'   '+name(s,n.id)+' не отвечает. В открытом эфире скребут по металлу.\n\n«…я иду на твой голос, Илья. Ты звал меня сюда. Ты ведь звал?»\n\nСлышно '+(s.incident==='garage'?'заедание магнитофона в гараже. Искать у монитора.':'как пускается компрессор холодильника. Искать у морозильной камеры.')+'\n\nБез обогрева осталось около одиннадцати минут. Сначала вернуть свет.';
    record(s,'lost','Незаконченная передача',body);
    breakPower(s,'Обрыв внизу! '+name(s,n.id)+' не отвечает. Подробности в записях.');
    if(s.dialog) s.dialog.body+='\n\n'+body;
    news(s,'missing',n.id);
  }
}

function nextRoom(from,to,barrier) {
  if(from===to) return to;
  const queue=[[from,null]], seen=new Set([from]);
  for(let k=0;k<queue.length;k++) {
    const [here,step]=queue[k];
    for(const pair of links) {
      if(!pair.includes(here) || (barrier && pair.includes('tunnel') && pair.includes('drill'))) continue;
      const r=pair[0]===here?pair[1]:pair[0];
      if(r===to) return step||r;
      if(!seen.has(r)){seen.add(r);queue.push([r,step||r]);}
    }
  }
  return from;
}
function retreat(s) {
  const a=s.creature;
  clearPrey(s);
  a.state='retreat'; a.memory=0; a.target=s.sealed?'cold':'tunnel';
  if(s.room===a.target) a.target='garage';
  a.room=nextRoom(a.room,a.target,s.barricade);
  a.speed=3.1; a.moved=s.time+4.5;
  a.next=s.time+68+rng(s)*65; a.contact=0;
}
function threat(s,dt,ctx) {
  const a=s.creature,f=s.fight;
  const same=(ctx.creatureRoom||a.room)===s.room;
  const d=ctx.distance??(same?4:100);
  if(!a.active) return;
  if(!f.owned[0]){
    clearPrey(s);a.speed=0;a.contact=0;return;
  }
  if(s.exposure&&s.time-s.exposure.at<1.6){
    a.reveal=1;a.speed=0;a.memory=24;a.contact=0;return
  }
  if(s.sealed && s.barricade && s.stage>=7 && ['cave','tunnel'].includes(ctx.creatureRoom||a.room)){
    a.active=false; a.trapped=true; a.state='idle'; a.speed=0;
    clearPrey(s);a.contact=0;
    emit(s,'За заслонкой глухой удар. Ещё один. Тишина.','knock');
    return;
  }
  a.reveal=s.exposure?1:clamp(.17+.16*(s.stage-4)+(a.state==='hunt'?.22:0)+s.risk*.04,.12,1);
  if(f.stun>s.time){a.speed=0;a.contact=0;return;}
  a.memory=Math.max(0,a.memory-dt);
  if(a.state==='retreat') {
    clearPrey(s);a.contact=0;a.speed=3.1;
    // A broken shell sends the creature back under the station. Respect
    // the recovery deadline even if it is still visible by the doorway.
    if(f.broken>s.time||f.broken>0&&s.time<Math.min(a.next,f.broken+15))return;
    if(s.time>=a.moved){
      if(a.room===a.target || s.time>a.next-42) {a.state='watch'; a.speed=0;}
      else {a.room=nextRoom(a.room,a.target,s.barricade); a.moved=s.time+5.4;}
    }
    return;
  }
  const close=ctx.seen??same;
  if(a.state==='watch') {
    a.speed=0;
    const nearby=!s.hidden&&close&&d<=5.8||s.npcs.some(n=>{
      const sight=ctx.toFoes?.[n.id];
      return n.visible&&n.alive&&!n.isolated&&!n.exposed&&sight?.seen&&sight.d>=0&&sight.d<=5.8;
    });
    if(s.time<a.next&&!nearby&&!(a.grudgeUntil>s.time))return;
    a.state='stalk'; a.speed=1.45; a.target=pick(s,['mess','walk','cold','med',s.room]);
    a.moved=s.time; a.next=s.time+57+rng(s)*53;
  }
  const selected=prey(s,dt,ctx);
  const quarry=selected?.id?person(s,selected.id):null;
  const hearing=ctx.run?24:ctx.moving?(ctx.crouch?2.3:9):1.6;
  const lit=s.heat||(ctx.flash??s.flash);
  const heard=d<hearing || (s.noise>s.time&&d<26);
  const seen=close && d<(lit?20:ctx.crouch?3.8:s.power?11:7);
  const detect=selected||!s.hidden && (heard||seen);
  if(detect) {
    a.memory=10+(!quarry&&ctx.run?7:0);
    a.target=quarry?(ctx.npcRooms?.[quarry.id]||quarry.lastRoom||quarry.room):s.room;
    if(a.state!=='hunt' && (selected||d<15)) {
      a.state='hunt'; a.next=s.time+26;
      emit(s,quarry?'':lit?'Оно смотрит на свет. Погаси фонарь и уйди за угол.':'Тише. Идёт на звук. Пригнись или спрячься.','growl');
    }
  }
  a.speed=a.state==='hunt'?(s.exposure?2.86:2.65+.08*s.risk):1.45;
  if(!a.memory && a.state==='hunt' || s.time>=a.next) {retreat(s); return;}
  if(s.time>=a.moved){
    if(!a.memory && (a.room===a.target || rng(s)<.43)) a.target=pick(s,['shop','walk','drill',s.room]);
    a.room=nextRoom(a.room,a.target,s.barricade);
    a.moved=s.time+(a.state==='hunt'?4.5:9.2);
  }
  const contact=a.state==='hunt'&&selected?.seen&&selected.d<1.6;
  if(contact&&!a.contact)s.events.push({sound:'leap',position:ctx.creaturePosition});
  a.contact=contact?a.contact+dt:0;
  if(a.contact>=.72) {
    if(quarry)harmCrew(s,quarry.id,'boss');
    else if(!defend(s,a)) {
      hurt(s,s.stage>=6?32:25,'прокол бока');s.hits++;f.lastHurt=s.time;
      flashback(s,'Что-то твёрдое рвёт бок под рёбрами. На вдохе из раны выходит воздух с кровью. Я зажимаю куртку, но ладонь скользит.','hurt',null,5.8)
    }
    if(f.stun>s.time){clearPrey(s);a.speed=0;a.contact=0;return;}
    retreat(s);
  }
}
function fatal(s) {
  s.dialog=null;s.exam=null;
  s.ending={title:s.temp<32?'Тёплый снег':'Пустая частота',
    body:s.temp<32?'Мне больше не холодно. Я расстёгиваю куртку, ложусь на снег и долго смотрю, как вверх падают звёзды.':'Мне кажется, я ещё держу тангенту. В наушнике мой голос спокойным тоном просит остальных идти по одному.'};
}
export function tick(s,dt,ctx={}) {
  if(s.dialog||s.ending||dt<=0) return;
  upgrade(s);
  s.time+=dt;
  s.room=ctx.room||s.room;
  capturePositions(s,ctx);
  tension(s,dt,ctx);
  tickPressure(s,dt,ctx);
  if(s.time>=s.nextWind) {
    s.wind=s.wind>.65?.08+rng(s)*.31:.68+rng(s)*.32;
    s.nextWind=s.time+85+rng(s)*145;
    if(s.wind>.65) emit(s,'Ветер усиливается. Переход скоро занесёт.','ice');
  }
  s.storm+=(s.wind-s.storm)*(1-Math.exp(-dt*.077));
  if(s.power){
    s.fuel=Math.max(0,s.fuel-dt*(s.stage<2?.012:.036+s.storm*.007));
    if(s.fuel===0) breakPower(s,'В баке сухо. Нужна канистра из гаража.');
    else if(s.stage>=3 && s.stage!==6 && s.time>=s.outage) breakPower(s,'Сработала защита. Вернись к щиту дизеля.');
  }
  if(ctx.flash??s.flash){
    s.battery=Math.max(0,s.battery-dt*.102);
    if(!s.battery && s.flash) {s.flash=false; emit(s,'Фонарь сел. В мастерской есть зарядное устройство.','switch');}
  }
  const outside=ctx.outside??byId[s.room]?.outside;
  const cold=['cold','tunnel','cave'].includes(s.room);
  const thermal=outside?-.024-.018*s.storm:cold?-.014:!s.power?-.0045:.021;
  s.temp=clamp(s.temp+dt*(thermal+(ctx.run?.005:0)),28,36.8);
  s.stamina=clamp(s.stamina+dt*(s.exam?0:ctx.run?-6.5:(s.temp<34?3:ctx.moving?5:9)));
  if(s.temp<33) s.health=clamp(s.health-dt*(.33+(33-s.temp)*.42));
  if(s.temp<34.5 && s.time>=s.frostAt){
    s.frostAt=s.time+50; emit(s,'Не чувствую рук. Нужно тепло или сухой паёк.','breathe');
  }
  if(s.time>=s.pulse) {
    s.pulse=s.time+1;
    socialTick(s,ctx);
    for (const [p,q] of Object.entries(s.personal||{})) {
      if(q.step===2 || q.reminded===q.step || !person(s,q.id).visible) continue;
      const task=threads[p];
      if(s.room===(byId[task.where[q.step]]?.id||'radio')) {
        q.reminded=q.step;
        emit(s,crew[p].short+' • '+task.lead[q.step]+'.','radio');
      }
    }
    if(pending(s) && s.time>=s.rescueAt) {
      const n=person(s,s.missing); n.alive=false; n.task='lost'; s.missed=0;
      record(s,'loss','Конец передачи',shiftTime(s)+'   '+name(s,n.id)+'. Дыхание в наушнике оборвалось. Дальше только несущая.');
      emit(s,name(s,n.id)+' больше не дышит. В эфире тишина.','radio');
      news(s,'loss',n.id);
    }
    if(s.time>=s.nextSurprise) {
      s.nextSurprise=s.time+112+rng(s)*164;
      const text=s.stage<2?'Под полом щёлкает остывающая труба.':pick(s,[
        'В наушнике кто-то считает вдохи. Сбивается на седьмом.',
        'На секунду стихает ветер. Теперь слышно, как скребут под полом.',
        'Мой позывной. Потом долгий гудок.',
        'За стеной затихают шаги. Я тоже стою.'
      ]);
      emit(s,text,pick(s,['knock','ice','steps','radio']));
      shock(s,s.room);
    }
  }
  const exam=s.exam,manifest=s.plan
  advanceExam(s,dt,ctx)
  if(exam&&!s.exam&&s.health>0){
    if(s.exposure?.at===s.time){
      resumeChannel(s);
      if(manifest&&!s.plan){
        // The coast has voided the manifest. Release only holds imposed
        // by that order, leaving unrelated individual decisions intact.
        for(const n of s.npcs){
          if(!n.alive||!['held','wait'].includes(n.task))continue;
          if(n.task==='held')n.isolated=false;
          n.task='rest';n.next=s.time+15;
        }
        record(s,'void','Берег • список отозван','После пробы диспетчер отменил посадку по прежнему списку. Все, кого должны были оставить на станции, освобождены. Перед сигналом маяка вернуться в рубку и подтвердить имена.');
      }
    }
    progress(s)
  }
  threat(s,dt,ctx);
  if(s.health<=0) fatal(s);
}

// Choice identifiers, never callbacks, are kept in saves. A save taken halfway
// through a conversation can therefore be resumed in exactly the same place.
function show(s,kind,title,body,options=[],person,exit='Закрыть') {
  const choices=options.filter(Boolean).map(([id,label])=>({id,label}));
  if(exit) choices.push({id:'close',label:exit});
  s.dialog={kind,title,body,choices,person};
}
const panel=(s,title,body,options)=>show(s,'panel',title,body,options);
const note=(s,title,body)=>show(s,'note',title,body);
const talk=(s,id,body,options)=>{
  person(s,id).listener=0;
  show(s,'talk',nameOf(s,id),body,options,id,'Закончить разговор');
};
function inspect(s,k,kind='note',options=[]) {
  const [title,body]=read(s,k);
  record(s,k,title,body);
  show(s,kind,title,body,options);
  if(kind==='tape') emit(s,'','tape');
  progress(s);
}
function equip(s,key) {
  if(s.taken[key]) return emit(s,'Здесь уже пусто.');
  if(s.inventory.length===4) {
    return panel(s,'Рюкзак полон','Четыре отделения заняты. Что оставить, чтобы взять предмет «'+items[key]+'»?',
      s.inventory.filter(k=>!['relay','heater'].includes(k)).map(k=>['swap:'+key+':'+k,'Оставить · '+items[k]]));
  }
  s.taken[key]=true;
  s.inventory.push(key);
  emit(s,items[key]+' · в рюкзаке '+s.inventory.length+'/4','item');
  if(key==='relay'){
    stage(s,1);
    breakPower(s,'В щитке щёлкнуло. Дизель встал. Нужно менять реле.');
  }
}
export function useItem(s,key) {
  if(s.ending || s.exam || !has(s,key)) return;
  if(key==='relay') return emit(s,'Установить на щите в дизельной.');
  if(key==='heater') return emit(s,'Подключить к силовой розетке у негатоскопа в медпункте.');
  if(key==='fuel' && s.room!=='gen') return emit(s,'Донести до бака в дизельной.');
  if((key==='fuel'&&s.fuel>=95)||(key==='medkit'&&s.health>=99)||(key==='battery'&&s.battery>=95)) return emit(s,'Пока не нужно.');
  const effects={
    medkit:()=>{s.health=clamp(s.health+55);dressing(s)},
    battery:()=>{s.battery=100},
    food:()=>{s.temp=Math.min(36.8,s.temp+2.7);s.stamina=100;s.health=clamp(s.health+8)},
    fuel:()=>{s.fuel=clamp(s.fuel+56)}
  };
  effects[key](); drop(s,key);
  emit(s,items[key]+' · использовано','item');
}
function conversation(s,id,topic='start') {
  const n=person(s,id);
  if(!n?.alive||!n.visible) return;
  const c=crew[n.person], first=!n.mem.greet;
  const ask=(q,t)=>['ask:'+id+':'+q,t];
  const menu=ask('start','Спросить ещё');
  const twin=twinId(s,id), tag=id===6?'2':'1';
  if(first) {
    n.mem.greet=true;
    record(s,'bio'+id,nameOf(s,id)+' • '+c.role,c.bio);
  }
  n.mem.lastContact=shiftTime(s); n.mem.lastSeen=s.room;
  switch(topic) {
    case 'start': {
      let line=first&&s.stage<2?c.greeting:n.fear>.45?c.panic:c.line;
      if(s.stage===2 && twin) line='Не смотри на меня так, пожалуйста. Когда дверь откроется, держись подальше от того, кто выйдет.';
      if(s.stage>=3) line=greeting(s,n,line);
      if(s.stage>=3 && twin && first) line=id===6?'Думал'+(c.female?'а':'')+', что ты уже не придёшь. Что случилось там у дизеля?':s.exposure?'Ты на меня весь вечер так смотришь. Что случилось в лаборатории?':'Давно ты работаешь за двоих? Не думай, что мне это смешно.';
      if(n.isolated) line='Дверь подпёрта снаружи.\n\n— Ради бога, не забывай, что я здесь.';
      return talk(s,id,line,[
        !n.mem.history&&ask('memory',c.question),
        s.stage>=2&&ask('accounts','Что здесь произошло?'),
        s.stage>=3&&ask('testify','Что помнишь о нашей вахте?'),
        ask('exam',s.stage>=3&&twin?'Проверить кровь, тело и воспоминания':'Проверить кровь или осмотреть тело'),
        s.stage>=3&&['circle:'+id+':open',witnesses(s,n,true).length>1?'Обсудить при всех':'Обсудить подозрения'],
        s.stage>=2&&ask('secret','Что ты скрываешь?'),
        s.stage>=3&&['channel:'+id,'Личное дело · «'+threads[n.person].title+'»'],
        s.stage>=3&&ask('orders','Договориться о действиях')
      ]);
    }
    case 'memory':
      return talk(s,id,c.memory+'\n\n'+c.request,[ask('yes',c.agree),ask('no',c.decline)]);
    case 'yes':
    case 'no':{
      const yes=topic==='yes'; n.mem.history=true; n.mem.promise=yes;
      n.trust=clamp(n.trust+(yes?18:-12));
      playerDecision(s,n,yes?'pledge':'decline');
      record(s,'promise'+id,'Разговор • '+nameOf(s,id),c.memory+'\n\nЯ — '+(yes?c.agree:c.decline)+'.');
      return talk(s,id,yes?c.thanks:c.slight,[menu]);
    }
    case 'accounts': {
      const t=account(s,n);
      record(s,'account'+id,'Показания • '+nameOf(s,id),shiftTime(s)+'   '+t);
      return talk(s,id,t,[menu]);
    }
    case 'testify': {
      const t=testimony(s,n);
      record(s,'testimony'+id,'Свидетель • '+nameOf(s,id),shiftTime(s)+'   '+t);
      return talk(s,id,t,[menu]);
    }
    case 'secret':{
      const honest=n.mem.confided || friendly(n) || n.mem.saved || (knownProof(n)>=0 && n.trust>=45);
      const t=honest?c.secret:c.denial;
      const changed=n.mem.denial && honest;
      n.mem.denial=!honest;
      if(honest)n.mem.confided=true;
      record(s,'secret'+id,'Личный разговор • '+nameOf(s,id),(changed?'Сначала показания были другими.\n\n':'')+t);
      return talk(s,id,(changed?'Ладно, это была ложь.\n\n':'')+t,[!honest&&ask('comfort','Успокоить и выслушать'),menu]);
    }
    case 'comfort':
      n.trust=clamp(n.trust+16); n.fear*=.7; n.stress=clamp(n.stress-12);
      comfortPressure(s,n);
      return talk(s,id,'Я стою рядом, пока дыхание не становится ровнее. Несколько минут назад мы оба изо всех сил старались не поворачиваться друг к другу спиной.',[ask('secret','Попробовать ещё раз'),menu]);
    case 'exam':{
      const study=s.stage>=3&&twin
      return talk(s,id,(study?'Сначала сверю показания. Если ошибусь с пробой, мы все окажемся рядом.':'— Хочешь проверить меня? А кто потом проверит тебя?')+
        '\n\nСкальпели '+s.blades+'   ·   ДТ '+Math.floor(s.fuel)+' %   ·   пополнение в медпункте',[
        ['test:'+id+':blood','Проба крови  ·  7 % ДТ  /  8 с'],
        ask('wrist','Осмотр тела  ·  4 % ДТ  /  6 с'),
        study&&ask('private',c.private),study&&ask('word','Какой сейчас пароль для связи с домом?'),menu])
    }
    case 'wrist':return offerExam(s,id,'inspect')
    case 'private':
      record(s,'shared'+tag,nameOf(s,id)+' • давняя память',c.private+'\n\n'+c.answer);
      return talk(s,id,c.answer,[ask('exam','Продолжить проверку')]);
    case 'word':{
      const text='— '+phrase(s,!double(s,n))+'. Не повторяй в общем канале. Это только для своих.'
      record(s,'reply'+tag,nameOf(s,id)+' • пароль',text)
      talk(s,id,text,[ask('exam','Продолжить проверку'),menu]);
      progress(s); return;
    }
    case 'orders':
      return talk(s,id,'— Что делаем, Илья?',[
        !n.isolated&&ask('follow',n.follow?'Разойтись':'Пойдём со мной'),
        ask('isolate',n.isolated?'Отпереть дверь':'Оставить под замком'),
        ask('support','Поделиться пайком'),menu]);
    case 'support':
      if(!has(s,'food')) return talk(s,id,'В рюкзаке нет еды. Поищи сухой паёк в столовой.',[menu]);
      drop(s,'food'); n.trust=clamp(n.trust+28); n.mem.hurt=false; n.mem.given=true; n.fear=.1; n.stress=5;
      comfortPressure(s,n);
      playerDecision(s,n,'share');
      return talk(s,id,'— Я же говорил'+(c.female?'а':'')+', что не хочу есть.\n\nЧерез минуту пакет пуст.',[menu]);
    case 'follow':
      if(!canFollow(s,n)) return talk(s,id,n.mem.hurt?'Сначала перевязка. Я с такой раной далеко не уйду.':voice(n).refusal,[menu]);
      n.follow=!n.follow; n.room=s.room;
      if(!n.follow) n.next=s.time+110;
      return talk(s,id,n.follow?'Я за тобой. Только не беги.':'Сделаем привал. Дальше пойду своим ходом.',[menu]);
    case 'isolate':
      if(n.isolated) {
        n.isolated=false; n.next=s.time+30;
        playerDecision(s,n,'unlock');
        return talk(s,id,'Засов выходит из паза. С той стороны никто не торопится открывать.',[menu]);
      }
      playerDecision(s,n,'lock');
      n.isolated=true; n.follow=false; n.room=s.room; n.mem.suspect=true;
      n.trust=clamp(n.trust-22); n.fear=.75; n.stress=70;
      return talk(s,id,'Закрываю внутренний отсек. Разговоры за перегородкой стихают.\n\n— Ты придёшь за мной, когда всё кончится?', [menu]);
  }
}
export function radio(s) {
  if(s.ending || s.dialog || s.exam) return;
  hydrate(s);breakAside(s);
  const list=s.npcs.filter(n=>n.visible&&n.alive);
  const report=list.map(n=>nameOf(s,n.id)+'   /   '+label(n.lastRoom||n.room)+(n.isolated?' · взаперти':n.follow?' · со мной':n.lastRoom && n.lastRoom!==n.room?' → '+label(n.room):'')).join('\n');
  const missing=pending(s)?'\n\n'+name(s,s.missing)+' · нет ответа. Запас тепла около '+Math.ceil((s.rescueAt-s.time)/60)+' мин.':'';
  const jam=s.storm>.84 && !s.power && !decided(s,4,'a');
  show(s,'radio','Переносная рация',jam?'Усилитель обесточен. За треском снега ни слова. Вернуть питание или дождаться затишья.':report+missing,
    jam?[]:[s.stage>=3&&['channels','Личные каналы · '+completed(s)+'/5'],s.stage>=3&&['gather','Собрать смену в столовой'],s.stage>=3&&['release','Отменить общий сбор'],['hail','Дать общий вызов']]);
  emit(s,'','radio');
}

function powerPanel(s) {
  const title='Распределительный щит';
  if(s.stage===0) return panel(s,title,'Старое реле пахнет горелым лаком. Запасное в мастерской. Сначала принять вахту.');
  if(s.stage===1) {
    const sound=s.exposure?'Мне приходится держать дверцу плечом. С той стороны раздаётся стук. Дизель ещё стоит.':crew[s.twin].short+' придерживает дверцу щита.\n— Чувствуешь? По корпусу что-то стучит. Дизель ещё стоит.';
    return panel(s,title,'Реле защёлкивается в гнезде. Стрелка амперметра дрогнула.\n\n'+sound+'\n\nВыбрать секцию по вахтенному журналу.',[1,2,3].map(i=>['section:'+i,'Секция '+i]));
  }
  const empty=s.fuel<1;
  panel(s,title,'В баке '+Math.floor(s.fuel)+' %. '+(s.power?'Нагрузка стабильна.':empty?'Нужна канистра из гаража или ручная подкачка из отстойника.':'Автомат разомкнут. Дребезжит провод обогрева скважины.'),
    [!s.power&&!empty&&['start','Замкнуть автомат'],has(s,'fuel')&&['refuel','Долить из канистры'],s.fuel<12&&['pump','Подкачать из отстойника · очень шумно'],s.power&&['cut','Остановить дизель для экономии топлива']]);
}
function bench(s) {
  panel(s,'Слесарный верстак','В ящике новое реле. У тисков гудит зарядник. Чуть дальше у стены калорифер с целым кабелем.'+
    (s.stage===0&&(!s.journal.shift||greetings(s)<2)?'\n\nПеред заменой надо принять вахту и поговорить с двумя зимовщиками.':''),
    [s.stage===0&&s.journal.shift&&greetings(s)>=2&&['relay','Забрать реле'],
      s.power&&s.battery<95&&['charge','Зарядить фонарь · расход топлива 3 %']]);
}
function rescue(s) {
    const n=person(s,s.missing);
  show(s,'note',name(s,n.id),'За шкафом лежит человек. От куртки до водостока тянется лента, прозрачная, как сырая рыбья кожа. Когда я касаюсь шкафа, лента вздрагивает.\n\n— Только не уходи. Когда ты молчишь, оно опять начинает меня звать…',
    [has(s,'medkit')&&['save:kit','Перевязать раны и вывести'],
      ['save:hand','Вытянуть руками · можно пораниться'],
      ['save:leave','Оставить здесь и заблокировать дверь']],n.id,'Вернуться позже');
}
function transmit(s) {
  if(s.stage===7||s.stage===8) return listFlight(s);
  if(s.stage>=5) return panel(s,'Берег • ожидание','Вертолёт держится над грядой. Диспетчер требует проверить обратный клапан под буровой и вернуться на эту частоту.');
  if(s.stage<3 || comparisons(s)<2 || pending(s)) {
    return panel(s,'Рубка • аварийная связь',s.stage<2?'Приём ведётся по расписанию. До вечернего сеанса в эфире только сводка ледовой разведки.':
      'Диспетчер не даёт разрешения на вылет без переклички и двух независимых сопоставлений. Проверь записи и выясни, кто не отвечает.');
  }
  panel(s,'Передать сигнал бедствия','За стеклом шкалы ползёт рыжий свет. Синоптики оставили текущую частоту на метеопосту.',frequencies.map(f=>['freq:'+f,f+' кГц']));
}
function listFlight(s) {
  if(s.exposure)return panel(s,'Диспетчер • санитарный рейс','— Принял. Борт заберёт всех, кто ещё отвечает. Кровь на одежде не трогать. Подтверди список.',[['board:all','Вывезти оставшихся в живых']])
  const q=s.hold?'Останется на станции — '+nameOf(s,s.hold)+'.':'Сейчас в списке все, кого удалось найти.';
  panel(s,'Диспетчер • поимённый список','— У нас только один борт. Если подозреваешь кого-то, можешь снять с рейса одного. Для двух изолированных капсул нужны три сопоставления. Ещё успеем сбросить их с лебёдки.\n\n'+q+'\n\nВ журнале '+comparisons(s)+' из 4 сопоставлений.',[
    ['hold','Снять одного с рейса…'],
    ['board:all','Вывозить всех вместе'],
    comparisons(s)>=3&&['board:split','Двоих по отдельности, в капсулах'],
    ['board:stay','Оставить меня с обоими, остальных вывезти']]);
}
function board(s,plan,id) {
  s.hold=id||0;
  s.plan=plan;
  stage(s,8);
  news(s,'flight');
  for(const n of s.npcs) {
    if(!n.visible||!n.alive) continue;
    n.follow=false;
    n.isolated=n.id===id || plan==='stay' && twinId(s,n.id);
    n.room=n.isolated?'cold':'pad';
    n.task=n.isolated?'held':'wait';
  }
  const msg=plan==='hold'?'В холодильнике останется '+nameOf(s,id)+'.':plan==='stay'?'Я остаюсь на станции вместе с обоими.':plan==='split'?'Обоих поднимут на внешней подвеске, в разных капсулах.':'Все на борт, общая кабина.';
  record(s,'flight','Посадочный список',msg);
  show(s,'radio','Берег • принято',msg+'\n\n— Зажги маяк на площадке. До этого можешь поменять список в рубке. Все прежние распоряжения об изоляции отменены.');
}
function departure(s,option) {
  const split=s.plan==='split', stay=s.plan==='stay', abandon=option==='abort';
  const excluded=person(s,s.hold);
  const mistake=!s.exposure&&(s.plan==='all'||(excluded&&!double(s,excluded)));
  const left=stay?2:excluded&&!double(s,excluded)?1:0;
  const alive=s.npcs.filter(n=>n.alive&&!double(s,n));
  const boarded=abandon?0:1+alive.length-left;
  const loyal=alive.filter(n=>n.trust>=55 && !n.mem.hurt).length;
  const thorough=comparisons(s)===4;
  let title,body;
  if(abandon){
    title='До весны';
    body=s.sealed&&s.fuel>=25?'Вертолёт уходит без нас. Я заколачиваю люк. Топлива хватит дожить до первого солнца. У нас будет время разобраться. По ночам я переписываю журнал набело, шесть фамилий раз за разом.':'Вертолёт делает круг и пропадает в облаках. Когда в последний раз глохнет дизель, у дверей столовой выстраиваются семь пар зимних ботинок. Одну пару я узнаю. Я всё ещё в ней.';
  }else if(decided(s,5,'b') && !mistake) {
    title='До первого листа';
    body='Ящик уходит в грузовой отсек. На встрече с врачом я спрашиваю про образец.\n\n— Какой образец? Мы только саженцы получили. Уже и раздали всё.\n\nК маю ольха распускается на всех улицах портового посёлка. После заката с деревьев слышен короткий детский смех.';
  }else if(s.exposure && s.sealed) {
    title='Чёрный осадок'
    body='Когда нас поднимают, я всё ещё сжимаю пустую чашку. Под ногтем засохла кровь, и я не знаю, чья она. Врач на борту смотрит мне в глаза. Просит остальных отойти к кабине. Ставит на стол передо мной такую же чашку.'
  }else if(mistake) {
    title='Попутчик';
    body='На взлёте кто-то в салоне кладёт руку мне на плечо.\n\n— Илюш, запиши ещё раз, как заводится.\n\nГолос отца совсем рядом. В овальном стекле за моей спиной проходит волна. Я считаю наши отражения до самого берега.';
  }else if(stay){
    title=s.sealed?'Хранители':'Нижняя вахта';
    body=s.sealed?'Я смотрю, как уносят остальных. Нас трое. Мы по очереди передаём погоду, принимаем посылки, слушаем музыку. Довольно скоро я уже не могу вспомнить, кто из двоих первым научился улыбаться, не разжимая губ.':'Трое садятся за стол. Мы будем дежурить по восемь часов. Когда через неделю я пытаюсь передать сводку, из воды мне отвечает станция с таким же названием.';
  }else if(!s.sealed) {
    title='Открытая вода';
    body='Дежурный на берегу молча укрывает нас одеялами. Мы успели. К полудню приходит сводка от геологов. У подножия гряды бьёт горячий ключ. Над ним стоит лес из белых, едва заметно дышащих деревьев.';
  }else if(split) {
    title=thorough && boarded===6?'Шесть пульсов':'Карантин';
    body=thorough && boarded===6?'Из двух капсул открыли только одну. На столе у врача шесть лент кардиографа. Шесть разных ритмов. Мне дают наушники, и впервые за эту ночь в них ничего, кроме моря.\n\nЧерез месяц отец напишет мне сам. Одно слово — «Слышу».':'На промёрзшем причале нас разводят по разным домикам. Две капсулы уносят в тёмный ангар. Врач читает мой журнал. Когда доходит до последней записи, просит показать руки.';
  }else {
    title=boarded===6&&loyal>=2?'Своя сторона':'По списку';
    body=boarded===6&&loyal>=2?'В пилотской кабине кто-то шутит про наградной лист за пять лет. Впервые смеются все шестеро. Внизу «Кромка» гаснет по секциям. Когда погас последний свет, я вдруг понял, что могу заснуть.':'На берегу долго слушают наши показания. Одни помнят, как я закрыл дверь холодильника. Другие — как оттуда просили выпустить. Никто не сомневается в том, что мы спаслись. Никто не хочет написать об этом первым.';
  }
  if(boarded===6 && !mistake && s.sealed && !decided(s,5,'b') && completed(s)===5) {
    body+='\n\nЧерез год я получу конверт с пятью разными почерками. Внутри кассета. В самом начале, до того как запоёт дождь, кто-то ровно трижды звонит в трамвайный звонок.';
  }
  const lost=s.npcs.filter(n=>!n.alive&&!double(s,n)).map(n=>name(s,n.id));
  const ledger='\n\n'+shiftTime(s)+'   /   Людей на борту — '+boarded+' из 6. Сопоставлений — '+comparisons(s)+' из 4.'+
    (lost.length?'\nПогибли на станции — '+lost.join(', ')+'.':'')+'\n'+(s.sealed?'Обратный клапан закрыт.':'Скважина осталась открыта.');
  s.dialog=null;
  s.ending={title,body:body+ledger,boarded};
}

function atSpot(s,id) {
  if(s.dialog||s.ending) return;
  if(typeof id==='number') return conversation(s,id);
  if(id.startsWith('remains:'))return offerExam(s,Number(id.split(':')[1]),'post')
  if(id==='fuel'&&checkStash(s,'fuel'))return
  if(['medkit','battery','food','fuel','heater'].includes(id)) return equip(s,id);
  if(id===s.incident && pending(s)) return rescue(s);
  if(!s.power && ['garage','radio','med','lab','drill','pad'].includes(id)) return panel(s,'Нет питания','Сначала нужно вернуть свет на щите в дизельной.');
  switch(id) {
    case 'mess': return inspect(s,'shift');
    case 'shop': return bench(s);
    case 'gen': return powerPanel(s);
    case 'quarters':
      if(s.stage<3) return note(s,'Письма из дома','Письма по ячейкам. Под моей фамилией пусто. Никто здесь не вскрывает чужих конвертов без причины.');
      return inspect(s,'letter');
    case 'log':
    case 'tracks':
    case 'garage':
    case 'cold':
      if(s.stage<3) return note(s,'Вечерняя вахта',({
        log:'Лента идёт, часы спешат на секунду. Рядом простым карандашом нарисован заяц в валенках.',
        tracks:'Свежий снег под навесом. В наши ботинки набивается ледяная крошка. На ночь их оставляют у печки в столовой.',
        garage:s.exposure?'В левом нижнем углу пустая дизельная. На экране вспыхивает надпись «Обрыв». Архив откроется после проверки пробы 17.':'На экране дежурный ракурс. В левом нижнем углу маленькая фигурка у дизеля. Механики перематывают архив только после аварии.',
        cold:'На дверце написано «Не открывать до анализа пробы 17». Сталь холодит даже сквозь варежку.'})[id]);
      return inspect(s,({log:'keys',tracks:'tracks',garage:'video',cold:'ice'})[id],id==='garage'?'tape':'note');
    case 'med':
      if(s.stage===2&&s.frozen) return panel(s,'Негатоскоп • силовая розетка','Отсюда можно подать тепло в обмерзший короб замка.'+(has(s,'heater')?'':' Нужен калорифер из мастерской.'),[has(s,'heater')&&['thaw','Включить калорифер · 3 % топлива']]);
      if(s.stage>=3) return inspect(s,'film','note',[s.health<99&&['dress','Обработать рану под лампой'+(decided(s,2,'a')?'':' · 4 % топлива')]]);
      return panel(s,'Негатоскоп','Врач убирает чужие снимки в конверты. Над лампой силовая розетка с надписью «Обогрев».',[s.health<99&&['dress','Обработать рану под лампой · 4 % топлива']]);
    case 'lab':
      if(s.stage===2&&!s.frozen) {
        stage(s,3); const n=person(s,6); n.visible=n.alive&&!n.exposed; n.fear=.42;
        emit(s,'','knock');
      }
      if(s.stage>=3) return inspect(s,'field','note',[['channels','Проверить личные каналы смены']]);
      return;
    case 'walk': return inspect(s,'weather');
    case 'tape': return inspect(s,'tape','tape');
    case 'radio': return transmit(s);
    case 'tea':
      if(s.time<s.restAt) return emit(s,'Вода ещё греется.');
      s.panic=Math.max(0,s.panic-30);s.restAt=s.time+110; s.temp=36.8; s.stamina=100; s.health=clamp(s.health+(decided(s,2,'b')?22:6));
      return emit(s,'Крепкий чай с сахаром. В пальцы возвращается тепло.','breathe');
    case 'hide':
    case 'hide2':
      s.hidden=!s.hidden; s.flash=false;s.heat=false;
      return emit(s,s.hidden?'Я в укрытии. Движение выдаст меня.':'Выбираюсь из укрытия.','door');
    case 'barricade':
      if(s.stage<6) return emit(s,'Заслонка опломбирована. Сначала открыть спуск.');
      s.barricade=!s.barricade; s.noise=s.time+6;
      if(!s.barricade && s.creature.trapped) {
        Object.assign(s.creature,{active:true,trapped:false,state:'watch',target:'drill',room:'tunnel',next:s.time+2,memory:22});
      }
      return emit(s,s.barricade?'Заслонка перекрыла спуск с обеих сторон.':'Заслонка поднята. Путь свободен.','door');
    case 'drill':
      if(s.stage===5&&s.journal.tape) return panel(s,'Подъёмник • аварийный ход','Внизу никого не должно быть. Стрелка веса медленно ползёт от нуля к восьмидесяти килограммам.\n\nЕсли сниму блокировку, питание с верхних этажей уйдёт на клеть.',[['lift','Поднять клеть и открыть спуск']]);
      return panel(s,'Подъёмник',s.stage>=6?'Проход на юг открыт. У лестницы ручная заслонка. Она удержит то, что останется внизу.':s.stage===5?'Сначала найти запись о давлении на диктофоне в лаборатории.':'Тумблер под стеклом. Спуск только по разрешению берега.');
    case 'tunnel':
      if(s.valveSet) return emit(s,'Давление выровнено.');
      return panel(s,'Коллектор • напорная линия','Все три манометра зашкаливают. Какой контур открыть первым? Свериться с записью из лаборатории.',circuits.map((x,i)=>['valve:'+i,x[0].toUpperCase()+x.slice(1)+' контур']));
    case 'cave':
      if(s.stage===6) return inspect(s,'depth','note',[
        has(s,'fuel')&&['seal:pump','Запустить запасной насос · одна канистра'],
        ['seal:hand','Закрыть клапан вручную · риск травмы'],
        ['seal:open','Отойти от воды, оставить скважину открытой']]);
      return inspect(s,'depth');
    case 'pad':
      if(s.stage<8) return panel(s,'Маяк • ожидание','Для запуска нужен утверждённый по радио посадочный список. На ветру мачта дрожит, как натянутая струна.');
      return panel(s,'Прожектор • последний сигнал',s.journal.flight.body+'\n\nВ сером небе качаются два жёлтых глаза. Мне нужно только повернуть ручку. После сигнала пути назад не будет.',[['end:go','Включить маяк и начать посадку'],['end:abort','Отменить вылет, остаться всем']]);
  }
}

export function act(s,key) {
  if(s.ending || !s.dialog || !s.dialog.choices.some(c=>c.id===key)) return;
  upgrade(s);
  s.dialog=null;
  const [cmd,arg,extra,detail]=key.split(':');
  switch(cmd){
    case 'close': s.discussion=null;return;
    case 'winchBelt': {
      const message='Ремень соскальзывает с крюка. На обратной стороне прилипла бирка от груза. «Из скважины не поднимать. Стучит изнутри». Если подать питание на пульт буровой, можно достать мешок.'
      record(s,'belt','Лебёдка · ремень найден',message)
      return note(s,'Груз на глубине',message)
    }
    case 'takeKit': {
      award(s,+arg);
      if(arg==='6')record(s,'belt','Лебёдка · груз поднят','Ремень остался на лебёдке. Из мешка я достал пилу «Зубр».')
      const entry=s.journal['kit'+arg];
      return note(s,entry.title,entry.body);
    }
    case 'test':return offerExam(s,+arg,extra)
    case 'commit':return commence(s,+arg,extra)
    case 'blades':{
      if(!s.cabinet){s.blades+=3;s.cabinet=true}
      else if(s.fuel>=3&&s.blades<2){s.blades++;s.fuel-=3}
      return emit(s,'Скальпели в медицинском футляре · '+s.blades,'item')
    }
    case 'trace':{
      if(!s.exposure)return
      const tag=s.exposure.id===6?'2':'1'
      const [voice,frame]=archive(s);
      s.journal['reply'+tag]??=voice;
      s.journal['check'+tag]??=frame;
      const body=voice.body+'\n\n'+frame.body;
      record(s,'archive','Архив • '+nameOf(s,s.exposure.id),body);
      progress(s)
      return note(s,'Архив • дверная камера',body)
    }
    case 'circle':return council(s,+arg,extra,detail);
    case 'channels': return openChannels(s);
    case 'channel': return privateCall(s,+arg);
    case 'thread': return privateScene(s,+arg,extra);
    case 'ask': return conversation(s,+arg,extra);
    case 'gather':
    case 'release': {
      const gather=cmd==='gather';
      const refusals=[];
      for(const n of s.npcs) {
        if(!n.visible||!n.alive||n.isolated) continue;
        if(gather&&resistsGather(s,n)){refusals.push(nameOf(s,n.id));continue;}
        n.follow=false;
        n.next=gather?s.time+180:0;
        if(gather) n.room='mess';
        n.mem.gather=gather;
      }
      if(refusals.length) return emit(s,'Сбор в столовой. Отказались идти — '+refusals.join(', ')+'.','radio');
      return emit(s,gather?'Передал общий сбор. Три минуты в столовой.':'Отменил сбор. Все возвращаются к работе.','radio');
    }
    case 'hail': {
      s.noise=s.time+6;
      const n=pick(s,witness(s));
      if(!n) return emit(s,'В ответ треск помех.','radio');
      const words=pending(s)&&heard(n,'missing')?.mode==='radio'?'Слышишь, как скребёт? '+(s.incident==='cold'?'У морозильной камеры.':'В гараже, за монитором.')+' Торопись.':(s.stage<2?crew[n.person].greeting:account(s,n));
      return show(s,'radio',nameOf(s,n.id),words,[],n.id);
    }
    case 'swap':
      drop(s,extra);
      // A discarded supply can be picked up again at its original shelf.
      delete s.taken[extra];
      return equip(s,arg);
    case 'relay': return equip(s,'relay');
    case 'charge':
      s.fuel=Math.max(0,s.fuel-3);s.battery=100;
      return emit(s,'Фонарь заряжен.','switch');
    case 'section':
      if(+arg!==s.section) {
        s.fuel=Math.max(2,s.fuel-1);
        emit(s,'','alarm');
        return panel(s,'Защита','Секцию выбивает. Проверь вахтенный журнал в записях.');
      }
      return panel(s,'Шины нагрузки','Секция '+arg+' принята. Какую шину подключить?',lines.map(x=>['bus:'+x,'Шина «'+x+'»']));
    case 'bus':
      if(arg!==s.bus) {
        s.fuel=Math.max(2,s.fuel-1);
        emit(s,'','alarm');
        return panel(s,'Обрыв','Пахнуло изоляцией. Пуск надо повторить с первой операции. Порядок в вахтенном журнале.');
      }
      drop(s,'relay'); stage(s,2); s.power=true; s.flash=false; s.fuel=Math.max(s.fuel,2);
      emit(s,'','radio'); if(!s.exposure)person(s,s.twin).fear=.52;
      news(s,'call',6,'radio',[s.twin,6]);
      inspect(s,'call','radio',[['respond:help','Обещать, что приду на помощь'],['respond:silence','Увести разговор на закрытый канал']]);
      return;
    case 'respond': {
      const help=arg==='help';
      for(const n of s.npcs) {
        if(!n.alive||(!help && !twinId(s,n.id)))continue;
        remember(s,n,'call','radio',6);
        n.mem.call=arg; n.stress=clamp(n.stress+(help?18:6));
        n.trust=clamp(n.trust+(n.id===6?(help?12:-9):help?3:-2));
      }
      if(s.exposure)return show(s,'radio','Дизельная • канал 19',help?'— Я иду. Держись подальше от двери.\n\nВ открытом канале слышно, как кто-то отстукивает по трубе четыре коротких удара.':'Я переключаю канал. Называю четыре цифры. Голос повторяет их по одной. Я слушаю тишину после последней цифры, пока в наушнике не щёлкает реле.');
      return show(s,'radio','Дизельная • канал 19',help?'— Я иду. Держись подальше от двери.\n\nЗа спиной с грохотом падает ключ. В открытом канале сразу четыре голоса спрашивают, с кем я говорю.':'Я переключаю канал. Молчание. Потом рядом со мной произносят четыре цифры. Те же самые четыре цифры повторяет голос в наушнике.');
    }
    case 'start':
      s.power=true; s.outage=s.time+810+rng(s)*390; s.noise=s.time+6;
      return emit(s,'Стрелки в зелёной зоне. Питание восстановлено.','power');
    case 'refuel': return useItem(s,'fuel');
    case 'pump':
      s.fuel=18; s.noise=s.time+30; s.stamina=0;
      if(s.creature.active) {s.creature.target='gen';s.creature.memory=28;s.creature.next=Math.min(s.creature.next,s.time+9);}
      return emit(s,'Наполнил расходный бак. Эхо идёт по всем трубам.','knock');
    case 'cut': return breakPower(s,'Сеть отключена вручную.');
    case 'thaw':
      s.frozen=false; drop(s,'heater'); s.fuel=Math.max(0,s.fuel-3);
      return emit(s,'Замок оттаял. Дверь в лабораторию открыта.','door');
    case 'dress':
      s.health=clamp(s.health+38);dressing(s); if(!decided(s,2,'a')) s.fuel=Math.max(0,s.fuel-4);
      return emit(s,'Новая повязка. Кровь остановилась.','breathe');
    case 'save': {
      const n=person(s,s.missing);
      s.missed=0;
      if(arg==='leave'){
        n.alive=false; n.task='lost'; s.risk++;
        news(s,'abandon',0);
        record(s,'loss','Запертая дверь',name(s,n.id)+'. Я вытащил ключ и оставил человека внутри. Остальные слышали, как я уходил.');
        return emit(s,'За дверью стук. Снова стук. Тихо.','knock');
      }
      if(arg==='kit') drop(s,'medkit');
      else {hurt(s,13,'разрез на ладони');s.health=Math.max(1,s.health)}
      n.alive=true; n.visible=true; n.room=s.incident; n.mem.saved=true;
      n.lastRoom=s.incident;
      n.trust=95; n.next=s.time+100; n.stress=40; n.task='rest'; s.rescues++;
      const text='Лента втягивается в щель. В руке остаётся только скользкий холод.\n\n— На том конце что-то дёргало за меня, как за ниточку. Ещё до вспышки у люка был человек с мерным тросом. Видишь, почему я испугал'+(crew[n.person].female?'ась':'ся')+'?';
      const call=text+'\n\nПередаю по общему каналу, что мы оба живы.';
      record(s,'saved','После спасения • '+name(s,n.id),call);
      award(s,3);
      remember(s,n,'rescued','self',n.id);
      news(s,'rescued',0);
      return talk(s,n.id,call+'\n\n'+s.journal.kit3.body);
    }
    case 'freq':
      if(+arg!==s.freq) {
        s.noise=s.time+8; emit(s,'','radio');
        return show(s,'radio','Нет ответа','На этой волне только слабое эхо наших слов. Частоту меняют ежедневно, запросить её на метеопосту.');
      }
      return show(s,'radio','Берег • вызов','— «Кромка», вас слышу. Сначала контрольный вопрос. Сколько человек в начале вахты по списку?', [5,6,7].map(x=>['count:'+x,String(x)]));
    case 'count':
      if(arg!=='6') return show(s,'radio','Берег • отказ','— Повторите вызов с правильным ответом. Сверьтесь с первой страницей журнала.');
      stage(s,5);
      s.creature.next=Math.min(s.creature.next,s.time+36);
      emit(s,'','knock');
      record(s,'clearance','Берег • разрешение','Проверить давление у озера. Блокировка подъёмника снята. Перед спуском прослушать рабочую запись в лаборатории. Затем вернуться в рубку и дать список.');
      return show(s,'radio','Берег • разрешение','— «Кромка», у вас по телеметрии вода уже на третьей отметке. Подъёмник разблокировали. Проверьте клапан у воды, иначе озеро выйдет в море. Борт вышел. Дайте список по возвращении.\n\nКто-то тяжело ударяет снизу в пол. Над головой сыплется белая крошка.');
    case 'lift':
      stage(s,6); s.noise=s.time+17; if(!decided(s,3,'a')) s.fuel=Math.max(0,s.fuel-4);
      news(s,'gate',0,'seen',s.npcs.filter(n=>n.visible&&!n.isolated&&(n.lastRoom||n.room)==='drill'&&n.sight?.player!==false).map(n=>n.id));
      if(s.creature.active){s.creature.target='drill'; s.creature.memory=28;}
      emit(s,'','door');
      return panel(s,'Забой','Клеть поднимается пустой. В лужице на полу лежат шесть мокрых окурков. Отец всегда затягивался перед спуском.\n\nНа юг уходит служебная лестница. Внизу, за вентилем, трещина во льду ведёт на запад.');
    case 'valve':
      if(circuits[+arg]!==s.valve){
        s.temp=Math.max(29,s.temp-.95);s.noise=s.time+20;
        emit(s,'','ice');
        return panel(s,'Ледяной пар','Давление растёт. Рукав мгновенно твердеет от холода. Проверить запись на диктофоне.');
      }
      s.valveSet=true;
      return emit(s,'Стрелка падает. Можно спуститься к озеру.','switch');
    case 'seal':
      s.sealed=arg!=='open'; s.risk+=s.sealed?0:2;
      if(arg==='pump') drop(s,'fuel');
      if(arg==='hand'){hurt(s,17,'разодраны пальцы');s.health=Math.max(1,s.health);s.stamina=0;}
      stage(s,7);
      s.creature.active=true; s.creature.state='watch'; s.creature.next=s.time+(s.sealed?14:7);
      s.creature.target='cave'; s.creature.room='cave'; s.creature.reveal=1;
      s.creature.memory=23; s.noise=s.time+18;
      emit(s,'','scream');
      return panel(s,s.sealed?'Обратный клапан закрыт':'Открытая скважина',(s.sealed?'Вода уходит из трубы. Голос отца срывается на короткий детский всхлип.':'Чёрная вода перебирается через край. За спиной заводится отцовский дизель.')+'\n\nВся гладь озера поворачивается ко мне. Уходить! Наверху можно задвинуть заслонку спуска. Потом в рубку связи.');
    case 'hold':
      return panel(s,'Кого оставить на станции?','Оставь одного под замком. До включения маяка список ещё можно исправить.',
        s.npcs.filter(n=>n.alive&&n.visible).map(n=>['holdOne:'+n.id,nameOf(s,n.id)]));
    case 'holdOne': return board(s,'hold',+arg);
    case 'board': return board(s,arg);
    case 'end': return departure(s,arg);
  }
}

const completed = s => Object.values(s.personal||{}).filter(q=>q.step===2).length;
const decided = (s,p,a) => s.personal?.[p]?.answer===a;
const channelOwner=(s,p)=>s.npcs.find(n=>n.person===p&&n.visible&&n.alive&&!n.exposed);
function resumeChannel(s) {
  const q=s.personal?.[s.twin];
  if(!q||q.step===2||q.id!==s.exposure.id)return;
  const survivor=channelOwner(s,s.twin);
  if(!survivor)return;
  // The promise belongs to Ilya. Passing it on does not give the survivor
  // any memories of what the former caller said, saw or knew in private.
  q.id=survivor.id;
  q.reminded=null;
  q.transferred=true;
  record(s,'channelRestored','Личный канал • '+crew[s.twin].short,'После пробы на этой частоте остался один голос. Прочитаю ему свои записи. Обещание я всё равно дал.\n\n'+threads[s.twin].lead[q.step]+'.');
}
const lead = (s,p) => {
  const q=s.personal?.[p];
  if (!q) return channelOwner(s,p)?'Вызвать по рации':'Нет ответа';
  if(q.step<2 && !person(s,q.id).visible) return 'Нет ответа';
  return q.step===2?'Завершено':threads[p].lead[q.step];
};
function channelsReport(s) {
  return [1,2,3,4,5].map(p=>crew[p].short+'   /   '+threads[p].title+'\n'+lead(s,p)).join('\n\n');
}
function openChannels(s) {
  const text=s.exposure?'Теперь на каждой частоте только один голос. В паузах я слышу, как остывает металл.':'На личной частоте иногда отвечают сразу двое. Я не спрашиваю, кто держит вторую рацию.';
  show(s,'radio','Личные каналы',channelsReport(s)+'\n\n'+text,
    [1,2,3,4,5].map(p=>{
      const owner=channelOwner(s,p);
      return owner&&['channel:'+owner.id,crew[p].name+' · '+threads[p].title];
    }));
}
function privateCall(s,id) {
  const n=person(s,id), p=n.person, task=threads[p];
  if(!n.visible||!n.alive||n.exposed)return openChannels(s);
  s.personal ||= {};
  const q=s.personal[p] ||= {id,step:0};
  const text=q.step===2?(q.answer==='a'?task.good:task.other):q.step===1?task.first:task.intro;
  if(!q.step) record(s,'personal'+p,task.title+' • '+crew[p].short,task.intro);
  const title=crew[p].short+' • '+task.title;
  const preface=q.transferred&&q.step!==2?'Я читаю вслух запись первого разговора. На том конце долго молчат.\n\n':'';
  show(s,'radio',title,preface+text+'\n\n'+lead(s,p)+'.',[['channels','Другие каналы']]);
  emit(s,'','radio');
}
function privateScene(s,p,answer) {
  const task=threads[p],q=s.personal[p];
  const title=task.title+' • '+crew[p].short;
  if(q.step===0) {
    q.step=1;
    const body=task.first+'\n\n'+task.lead[1]+'.';
    record(s,'threadFirst'+p,title,body);
    emit(s,'',p===3?'tape':'item');
    return note(s,title,body);
  }
  if(!answer) {
    return show(s,'note',title,task.last,[['thread:'+p+':a',task.a],['thread:'+p+':b',task.b]],null,'Решить позже');
  }
  const a=answer==='a',n=person(s,q.id);
  q.step=2;q.answer=answer;
  n.trust=clamp(n.trust+(a?22:7)); n.stress=clamp(n.stress-18);
  n.mem.channel=answer;
  remember(s,n,'private'+p,'private',0);
  if(p===1&&!a) s.fuel=clamp(s.fuel+35);
  if(p===2&&a) s.health=clamp(s.health+38);
  if(p===3&&!a) {
    if(s.creature.active) retreat(s);
    s.creature.next=s.time+210;
    s.decoyUntil=s.time+210;
  }
  if(p===4&&!a){s.noise=s.time+25;s.risk++}
  if(p===5&&a) s.fuel=clamp(s.fuel-8);
  const result=(a?task.good:task.other)+'\n\n'+task.gain[+!a];
  record(s,'threadLast'+p,title+' • решение',task.last+'\n\n'+(a?task.a:task.b)+'.\n\n'+result);
  show(s,'radio',title,result,[['channels','Личные каналы']]);
  emit(s,'','radio');
}
export function interact(s,id) {
  if(s.ending||s.dialog||s.exam) return;
  upgrade(s);breakAside(s);
  const rescuing=id===s.incident&&pending(s);
  atSpot(s,id);
  if(rescuing || !s.dialog || s.dialog.title==='Нет питания') return;
  supply(s,id);
  if(id==='med'&&(!s.cabinet||(s.blades<2&&s.fuel>=3)))s.dialog.choices.splice(-1,0,
    {id:'blades',label:s.cabinet?'Подготовить запасной скальпель · 3 % ДТ':'Взять три скальпеля из шкафа'})
  if(id==='lab'&&s.exposure&&s.stage>=3)s.dialog.choices.splice(-1,0,{id:'trace',label:'Восстановить фотографию и запись имитации'})
  for(const [p,q] of Object.entries(s.personal||{})) {
    const task=threads[p];
    if(task.where[q.step]===id && person(s,q.id).visible) {
      s.dialog.choices.splice(-1,0,{id:'thread:'+p,label:task.lead[q.step]+' · '+crew[p].short});
    }
  }
}

