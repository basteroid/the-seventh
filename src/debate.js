// A discussion advances one statement at a time. Only spoken statements enter
// memory. Leaving early discards the remaining turns, including their effects.
import {byId} from './layout.js';
import {linksOfEvidence} from './evidence.js';
import {sharedEvidence,mirroredMemories} from './voices.js';
import {pressureMemory,pressureInquiry,comfortPressure} from './pressure.js';
import {
  npc,cast,voice,clamp,heard,remember,witnesses,one,chance,roleName,timecode,
  relation,imitation,suspect,knownProof
} from './collective.js';

const ending=n=>cast(n).female?'а':'';
const isLost=n=>heard(n,'loss')||heard(n,'abandon');
const notFound=n=>heard(n,'missing')&&!heard(n,'rescued')&&!isLost(n);
const personName=(s,n)=>cast(n).name+(n.person===s.twin?(n.id===6?' · из лаборатории':' · у дизеля'):'');
function directOrRelayed(s,n,key,firsthand,indirect) {
  const fact=heard(n,key);
  if(!fact)return '';
  return fact.mode==='heard'?roleName(s,npc(s,fact.from))+' говорит, что '+indirect:firsthand;
}
function missingLine(s,n) {
  const target=npc(s,s.missing);
  if(n===target&&n.mem.saved) return 'Я узнал'+ending(n)+' тебя по тому, что ты ругался. Тот голос ни разу не выругался.';
  if(heard(n,'abandon')) return directOrRelayed(s,n,'abandon',
    'В открытом канале были твои шаги. Ты отошёл от двери, когда оттуда ещё звали.',
    'ты ушёл и оставил человека за дверью. Мне нужно услышать это от тебя.');
  if(heard(n,'loss'))return directOrRelayed(s,n,'loss',
    'Связь оборвалась на вдохе. Я всё жду, когда в наушнике наконец выдохнут.',
    'передача оборвалась. Я не решаюсь переспросить.');
  if(heard(n,'rescued'))return directOrRelayed(s,n,'rescued',
    'Спасибо, что вытащил. Мне теперь легче поверить, что ты за мной тоже вернёшься.',
    'тебе удалось вытащить человека. Это правда?');
  if(notFound(n))return directOrRelayed(s,n,'missing',
    roleName(s,target)+' пропадает в шуме. Попробуем ещё один вызов?',
    'пропала связь. Кто ещё не отозвался?');
  return '';
}
export function greeting(s,n,ordinary) {
  const m=n.mind;
  const lines=[
    n.pressure?.shakenUntil>s.time&&'Не подходи. Я слышу твой голос, Илья. Вижу тебя. Только дай мне перевести дух.',
    n.mem.suspect&&'Ты меня уже запирал. Я помню, как звучит с той стороны твой ключ.',
    m.accused&&!m.apology&&'Ты тогда сказал, что мне верить нельзя. С какой стати мне теперь верить тебе?',
    m.apology&&'Спасибо за то, что взял слова обратно. Мне было важно это услышать.',
    m.refusedUntil>s.time&&'Не проси меня опять идти за тобой. Дай мне время.',
    n.mem.hurt&&'Бок всё ещё саднит. В следующий раз придётся тебе меня вытаскивать.',
    heard(n,'counterpart')&&'Теперь я знаю, как выгляжу со стороны. Даже дыхание такое же.',
    missingLine(s,n),
    heard(n,'flight')&&s.plan&&'Теперь всё решится на площадке. Ты уверен в своём списке?',
    heard(n,'encounter')&&'С этой минуты я держу руки подальше от вентиляции.',
    heard(n,'gate')&&'Слышишь, как внизу гуляет вода? Не оставляй спуск открытым.',
    n.mem.confided&&voice(n).secret,
    n.mem.given&&'Я бы сейчас ещё один такой паёк съел'+ending(n)+'. Хоть с этикеткой.',
    n.mem.history&&!n.mem.promise&&'Тогда ты отказался помочь. Ну а теперь тебе самому чего надо?',
    n.mem.promise&&'Я не забыл'+ending(n)+' о нашем уговоре.',
    ordinary
  ].filter(Boolean);
  const recent=m.previousGreeting;
  const variation=lines.slice(0,3).filter(line=>line!==recent);
  const result=variation[0]||ordinary;
  m.previousGreeting=result;
  return result;
}
function suspicionName(s,n) {
  const f=Object.entries(n.suspicion).filter(([id,val])=>+id!==n.id&&val>=17&&npc(s,+id)?.alive);
  const top=f.sort((a,b)=>b[1]-a[1])[0];
  return top?roleName(s,npc(s,+top[0])):'';
}
export function account(s,n) {
  const c=cast(n),p=voice(n),m=n.mind;
  const hint=knownProof(n), tension=missingLine(s,n);
  const social=m.watch.flatMap(w=>w.subjects).filter(id=>id!==n.id&&npc(s,id)?.alive);
  const copied=imitation(s,n);
  // A frightened human can also try to redirect the conversation. A confident
  // imitator uses grievances it has heard, and will not invent unseen events.
  let avoidance=n.fear*.35+(n.mem.denial?.24:0);
  if(copied&&m.watch.length) avoidance+=.18;
  const replies=[];
  if(social.length&&chance(s)<avoidance){
    const who=one(s,social);
    const target=npc(s,who);
    if(target&&who!==n.id) {
      m.disputed[who]=true;
      suspect(n,who,7,n.id);
      replies.push('Мне не даёт покоя одно имя. '+roleName(s,target)+'. Не ходи туда один. Поговорим наедине, ладно?');
    }
  }
  if(m.ran)replies.push('Ты тогда пробежал мимо. От кого? Я чуть за тобой не бросил'+(c.female?'ась':'ся')+'.');
  if(n.mem.rumor&&n.mem.rumorSource&&npc(s,n.mem.rumor)?.alive&&npc(s,n.mem.rumorSource)?.alive)replies.push(roleName(s,npc(s,n.mem.rumorSource))+' просит приглядеться кое к кому. '+roleName(s,npc(s,n.mem.rumor))+'. Я ничего такого не видел'+ending(n)+'.');
  if(n.mem.seen)replies.push('Я видел'+ending(n)+' это рядом с тобой. У него нет головы. Оно смотрит всей кожей.');
  if(tension)replies.push(tension);
  if(hint>=0)replies.push(sharedEvidence[hint].caution);
  if(n.person===s.twin){
    replies.push(n.id===6?'Уже темнело, когда заперлась дверь. С тех пор зову по всем каналам. Рация ожила вместе с генератором.':'С трёх часов жду тебя в дизельной. Сам же сказал, что реле на последнем издыхании.');
  }
  if(heard(n,'call'))replies.push(directOrRelayed(s,n,'call','Я помню, как в наушнике прозвучало твоё имя.','кто-то звал тебя по рации. Что произошло?'));
  replies.push(p.concern,p.suspicion,p.duty);
  if(chance(s)<avoidance)replies.splice(1,0,p.alone);
  const line=replies.find(x=>!m.recentAnswers?.includes(x)) || one(s,replies.slice(-3));
  m.recentAnswers=[...(m.recentAnswers||[]).slice(-2),line];
  return line;
}
export function testimony(s,n) {
  const m=n.mem;
  const lines=[];
  const incident=pressureMemory(s,n);
  if(incident)lines.push(incident);
  if(m.lockWitness) {
    lines.push('Когда ты запер дверь, за ней был человек. Помнишь, кто? '+roleName(s,npc(s,m.lockWitness))+'. '+(m.released===m.lockWitness?'Потом я видел'+ending(n)+', как ты отпер замок.':'Теперь любой из нас может оказаться на том месте.'));
  }
  if(m.saved) lines.push('Когда ты вытащил меня, оно ещё говорило из решётки. Тем самым голосом, которым ты звал меня на помощь.');
  else if(isLost(n)||notFound(n)||heard(n,'rescued'))lines.push(missingLine(s,n));
  if(m.call==='help')lines.push('В эфире я слышал'+ending(n)+', как ты обещал прийти на помощь.');
  else if(m.call==='silence'&&n.person===s.twin)lines.push('Когда завёлся дизель, ты ушёл на закрытый канал. Мы говорили одними цифрами. Помнишь?');
  if(m.together)lines.push('Вот кто тогда был рядом. '+m.together+'.');
  if(m.given)lines.push('Ты поделился пайком. Тогда я впервые за сутки захотел'+ending(n)+' есть.');
  if(m.promise)lines.push('Ты обещал мне помочь. Я это помню.');
  if(n.mind.accused)lines.push(n.mind.apology?'Ты забрал своё обвинение обратно. Я запомню и это.':'Ты меня обвинил, не выслушав до конца.');
  const info=Object.values(n.mind.facts).findLast(f=>f.key.startsWith('proof'));
  if(info){
    const label=linksOfEvidence[+info.key.slice(-1)][1];
    const prefix=info.mode==='heard'?'Мне об этом рассказал'+ending(npc(s,info.from))+' '+roleName(s,npc(s,info.from)):'Я помню, что ты показал мне тогда';
    lines.push(prefix+'. «'+label+'».');
  }
  const who=suspicionName(s,n);
  if(who)lines.push('А вот кто меня тревожит сильнее всех — '+who+'. Не могу этого доказать, конечно.');
  if(!lines.length)return 'Я не хочу гадать. Если тебе нужны точные показания, спроси меня после того, как я сверюсь со своими записями.';
  return lines.join('\n\n');
}
function open(s,n,text,choices,address=0,interrupt=false) {
  n.listener=address;
  s.dialog={kind:'talk',person:n.id,title:personName(s,n),body:text,address,interrupt,
    choices:[...choices.filter(Boolean).map(([id,label])=>({id,label})),{id:'close',label:'Закончить разговор'}]};
}
function journal(s,d,line) {
  const key='discussion'+d.slot;
  const title='Разговор • '+timecode(s.time)+' • '+byId[s.room].name;
  if(!d.started) {
    d.started=true;
    delete s.journal[key];
    s.journal[key]={title,body:d.intro};
  }
  s.journal[key].body+='\n\n'+line;
}
const command=(id,menu,extra='')=>'circle:'+id+':'+menu+(extra===''?'':':'+extra);
const returning=id=>[command(id,'open'),'Ещё один вопрос'];
function menu(s,n) {
  const id=n.id,group=witnesses(s,n,true),alone=group.length===1;
  const inventory=linksOfEvidence.some(([keys])=>keys.every(k=>s.journal[k]));
  const prompt=alone?'Я тебя слушаю. Говори.':'Давайте все послушаем, что скажет Илья.';
  const companions=group.slice(1).map(m=>roleName(s,m)).join(', ');
  open(s,n,prompt+(alone?'':'\n\nРядом — '+companions+'.'),[
    [command(id,'hear'),alone?'Что нам делать дальше?':'Дать каждому высказаться'],
    [command(id,'condition'),'Спросить о самочувствии и происшествиях'],
    inventory&&[command(id,'show'),'Показать сопоставления из блокнота'],
    [command(id,'choose'),alone?'Потребовать объяснений':'Назвать того, кому не доверяю'],
    n.mind.accused&&!n.mind.apology&&[command(id,'repair'),'Взять обвинение обратно'],
    [command(id,'steady'),'Предложить передышку'],
    ['ask:'+id+':start','Вернуться к личному разговору']
  ]);
}
const turn=(n,line,to=0,cut=false,stance='listen')=>({speaker:n.id,line,to,cut,stance});
function start(s,n,group,intro,turns,subject=0) {
  const round=s.collective.round++;
  s.discussion={who:n.id,subject,group:group.map(m=>m.id),turns,intro,slot:round%8};
  speak(s);
}
function speak(s) {
  const d=s.discussion;
  const entry=d.turns.shift();
  const n=npc(s,entry.speaker);
  const inRoom=witnesses(s,npc(s,d.who),true);
  if(!inRoom.includes(n)){s.discussion=null;return;}
  n.mind.mode=entry.stance;
  if(entry.stance==='recognize')n.mind.mirrorSpoken=true;
  n.mind.outspoken++;
  if(d.subject&&d.subject!==n.id&&['accuse','defend'].includes(entry.stance)) n.mind.disputed[d.subject]=true;
  n.listener=entry.to;
  for(const other of inRoom){
    if(n===other || !d.group.includes(other.id)) continue;
    other.listener=n.id;
    other.mem.spoke=n.id;
    const target=d.subject;
    if(entry.stance==='defend'&&target) {
      if(other.id===target) other.relations[n.id]=clamp(relation(other,n)+9);
      else if(relation(other,n)>55)suspect(other,target,-5,n.id);
    }
    if(entry.stance==='accuse'&&target) {
      if(other.id===target) other.relations[n.id]=clamp(relation(other,n)-11);
      else if(relation(other,n)>48)suspect(other,target,8,n.id);
    }
    if(entry.stance==='steady') {
      other.stress=clamp(other.stress-3);
      other.fear=clamp(other.fear-.04,1);
    }
    if(entry.stance==='defend'||entry.stance==='accuse'){
      other.mind.watch.push({id:n.id,mode:entry.stance,fear:n.fear,task:n.task,subjects:target?[target]:[]});
      if(other.mind.watch.length>7)other.mind.watch.shift();
    }
  }
  journal(s,d,personName(s,n)+(entry.cut?' перебивает. ':' — ')+entry.line);
  const more=d.turns.length>0;
  const options=more?[[command(d.who,'next'),'Слушать дальше']]:[
    d.subject&&[command(d.subject,'repair'),'Взять обвинение обратно'],
    returning(d.who),['ask:'+d.who+':start','Продолжить разговор вдвоём']
  ];
  open(s,n,entry.line,options,entry.to,entry.cut);
  if(!more)s.discussion=null;
}
function dispute(s,n,group,target) {
  const m=target.mind;
  if(!group.includes(target))return;
  const first=!m.accused;
  m.accused=true; m.apology=false;
  target.trust=clamp(target.trust-(first?18:6));
  target.fear=clamp(target.fear+.18,1);
  target.stress=clamp(target.stress+17);
  for(const listener of group) {
    const ally=relation(listener,target)>=63;
    const fresh=remember(s,listener,'accused'+target.id,'spoken',0);
    if(listener===target || !fresh)continue;
    listener.trust=clamp(listener.trust+(ally?-10:listener.trust>48?2:-2));
    suspect(listener,target,ally?-4:listener.trust>=55?16:6,0);
  }
  const reply=first?voice(target).deny:'Ты уже спрашивал. Сколько раз мне нужно ответить, прежде чем ты поверишь?';
  const lines=[turn(target,reply,0,false,'defend')];
  const rank=m=>relation(m,target)+voice(m).protect*18-m.fear*25;
  const others=group.filter(m=>m!==target).sort((a,b)=>rank(b)-rank(a));
  for(const actor of others.slice(0,2)) {
    const side=rank(actor);
    const history=actor.mind.watch.find(w=>w.subjects.includes(target.id));
    const skeptical=side<40 || (actor.suspicion[target.id]||0)>35;
    const opportunist=imitation(s,actor)&&history&&chance(s)<.48;
    const defend=opportunist?history.mode==='defend':!skeptical;
    const emotional=actor.fear>.45 || relation(actor,target)>65;
    let words;
    if(defend)words=voice(actor).defend;
    else if(actor.fear>.71)words='Нет, я не буду с тобой в одной комнате. Даже если ты ни в чём не виноват'+ending(target)+'!';
    else words='Подожди. Где ты оставил'+ending(target)+' свой ключ? Скажи при всех.';
    if(!defend && !emotional)words='Мне тоже нужен ответ. Где ты сейчас держишь ключи?';
    lines.push(turn(actor,words,defend?0:target.id,emotional||actor!==others[0],defend?'defend':'accuse'));
  }
  if(others.length)lines.push(turn(target,target.fear>.64?cast(target).panic:voice(target).challenge,0,false,'defend'));
  start(s,n,group,'Я назвал имя. '+personName(s,target)+'.',lines,target.id);
}
function share(s,n,group,index) {
  const [keys,title]=linksOfEvidence[index],proof=sharedEvidence[index];
  if(!keys.every(k=>s.journal[k]))return;
  const turns=[];
  for(const who of group) {
    const fresh=remember(s,who,'proof'+index,who.sight?.player===false?'spoken':'shown',0);
    if(fresh){
      who.trust=clamp(who.trust+(who.fear>.62?1:4));
      who.stress=clamp(who.stress+(index===3?10:4));
    }
  }
  const method=voice(n).motive;
  const doubt=n.fear*.3+(imitation(s,n)&&n.mind.watch.length?.20:.08);
  const reject=chance(s)<doubt;
  const line=reject?proof.deflect:proof.caution;
  turns.push(turn(n,line,0,false,reject?'redirect':'verify'));
  const other=group.find(o=>o!==n && relation(o,n)<42)||group[1];
  if(other) {
    turns.push(turn(other,reject?proof.response:proof.deflect,n.id,true,reject?'verify':'redirect'));
    const last=group.find(o=>o!==n&&o!==other)||n;
    turns.push(turn(last,reject?voice(last).calm:proof.response,other.id,false,'verify'));
  }else if(!reject && method==='verify') turns.push(turn(n,proof.response,0,false,'verify'));
  start(s,n,group,'Я показал запись «'+title+'». '+proof.line,turns);
}
function discuss(s,n,group) {
  const first=missingLine(s,n)||voice(n).concern;
  const lines=[turn(n,first,0,false,'verify')];
  const pair=group.filter(m=>m.person===s.twin);
  const recognition=pair.length===2 && !pair.some(m=>m.mind.mirrorSpoken);
  if(recognition) {
    const [a,b]=pair, [question,memory,reaction]=mirroredMemories[s.twin];
    if(n===a)lines.length=0;
    lines.push(turn(a,question,b.id,n!==a,'verify'),turn(b,memory,a.id,true,'recognize'),turn(a,reaction,b.id,false,'recognize'));
  }
  const sorted=group.slice(1).filter(m=>!recognition||!pair.includes(m)).sort((x,y)=>y.fear-x.fear);
  for(const [idx,m] of sorted.entries()){
    const interrupted=idx===0||m.fear>.52;
    const other=lines.at(-1).speaker;
    const replies=relation(m,n)<39?[voice(m).suspicion,voice(m).interrupt]:[voice(m).duty,voice(m).calm];
    const line=heard(m,'encounter')?'После того, что я видел'+ending(m)+', у меня только одна просьба. Держитесь подальше от решёток.':
      m.fear>.69?cast(m).panic:one(s,replies);
    lines.push(turn(m,line,other,interrupted,relation(m,n)<39?'verify':'steady'));
  }
  start(s,n,group,'Я попросил каждого рассказать, что у него на уме.',lines);
}
export function council(s,id,mode,value) {
  const n=npc(s,id);
  if(!n?.visible||!n.alive)return;
  const group=witnesses(s,n,true);
  switch(mode){
    case 'open':return menu(s,n);
    case 'next':if(s.discussion)return speak(s);return menu(s,n);
    case 'hear':return discuss(s,n,group);
    case 'condition': {
      const cache=s.pressure?.stash;
      return open(s,n,'— Ты о чём хочешь спросить?',[
        [command(id,'probe','health'),'Как ты себя чувствуешь?'],
        [command(id,'probe','witness'),'Что ты заметил'+ending(n)+' за последнее время?'],
        (cache?.witnessed||cache?.discovered||s.pressure?.heardCache)&&[command(id,'probe','garage'),'Кто трогал канистру в гараже?'],
        n.pressure?.allegation?.disclosed&&[command(id,'probe','conflict'),'Ты уверен'+ending(n)+' в своих обвинениях?'],
        returning(id)
      ]);
    }
    case 'probe': {
      const reply=pressureInquiry(s,n,value);
      const key='incident'+id+value;
      delete s.journal[key];
      s.journal[key]={title:'Разговор • '+personName(s,n),body:timecode(s.time)+'   /   '+byId[s.room].name+'\n\n'+reply};
      return open(s,n,reply,[[command(id,'condition'),'Ещё о происшествиях'],returning(id)]);
    }
    case 'choose':return open(s,n,'— Мне нужно знать, кому именно ты не доверяешь.',
      [...group.map(t=>[command(id,'name',t.id),personName(s,t)]),returning(id)]);
    case 'name':return dispute(s,n,group,npc(s,+value));
    case 'show':return open(s,n,'— Что ты принёс? Покажи всем, кто здесь.',
      [...linksOfEvidence.map(([keys,title],i)=>keys.every(k=>s.journal[k])&&[command(id,'proof',i),title]),returning(id)]);
    case 'proof':return share(s,n,group,+value);
    case 'repair': {
      if(!n.mind.accused || n.mind.apology)return menu(s,n);
      n.mind.apology=true;
      if(remember(s,n,'apology','self',0))n.trust=clamp(n.trust+10);
      n.stress=clamp(n.stress-11);
      for(const listener of group.slice(1)){
        if(heard(listener,'accused'+n.id) && remember(s,listener,'apology'+n.id,'seen',0)){
          suspect(listener,n.id,-7,0);listener.trust=clamp(listener.trust+5);
        }
      }
      return open(s,n,'— Хорошо. Я принимаю извинение. Только не думай, что мне легко это забыть.',[returning(id)]);
    }
    case 'steady': {
      for(const listener of group) {
        if(s.time<(listener.mind.calmUntil||0))continue;
        listener.mind.calmUntil=s.time+110;
        comfortPressure(s,listener);
        listener.fear*=.65;listener.stress=clamp(listener.stress-14);
        listener.trust=clamp(listener.trust+3);
      }
      return open(s,n,voice(n).calm,[returning(id)]);
    }
  }
}
