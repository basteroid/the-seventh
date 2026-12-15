import {crew} from './crew.js'
import {byId} from './layout.js'
import {isCarrier} from './pressure.js'
import {answerToCheck} from './evidence.js'
import {initFight,equipmentName} from './gear.js'
import {clearPrey} from './hunt.js'

const {min,max,round}=Math
const bounded=v=>min(100,max(0,v))
const name=n=>crew[n.person].short
export const methods={
  blood:{name:'Кровь на раскалённой проволоке',time:8,cost:7,verb:'пробу крови'},
  inspect:{name:'Осмотр тела',time:6,cost:4,verb:'осмотр'},
  post:{name:'Вскрытие',time:11,cost:9,verb:'вскрытие'}
}
const phaseText={
  blood:[
    'Чужой пульс бьётся в мою ладонь. За спиной по металлу скребёт подошва.',
    'На пальце разошлась кожа. Кровь бежит под ноготь, скапливается в складке перчатки.',
    'Проволока краснеет. От чашки тянет палёным волосом. Никто больше не говорит.'
  ],
  inspect:[
    'Под воротом влажно. В нос бьёт кислый запах рвоты и старой шерсти.',
    'Плечо дёргается. Под повязкой склеились волоски, через марлю проступает свежая кровь.',
    'Пальцы в перчатках немеют. Сверяю старые шрамы с картой дежурного врача.'
  ],
  post:[
    'Ткань кителя примёрзла к телу. Голову кренит набок, изо рта вытекает бурая вода.',
    'Сгустки крови под рёбрами смещаются в такт гулу дизеля. На секунду мне кажется, что это вдох.',
    'В лёгких чёрная крошка. Запах горелой плоти так густо стоит во рту, что я чувствую его на зубах.'
  ]
}

export function prepare(s){
  s.panic??=12
  s.blades??=2
  s.injuries??=[]
  s.bloodstains??=[]
  s.exam??=null
  s.heat??=false
  s.echoAt??=s.time+9
  s.horror??={line:'',until:0}
}
export function flashback(s,line,sound,point,duration=4.8){
  s.horror={line,until:s.time+duration}
  if(sound)s.events.push({sound,position:point})
}
export function hurt(s,amount,label){
  s.health=bounded(s.health-amount)
  if(!s.injuries.includes(label))s.injuries.push(label)
  s.panic=bounded(s.panic+amount*.85)
}
export function dressing(s){
  if(s.health>=96)s.injuries.length=0
  else s.injuries.shift()
  s.panic=max(0,s.panic-17)
}
export function bodyState(s){
  return [s.health<=0?'погиб':s.health<30?'в шоке':s.temp<34?'переохлаждение':s.health<65?'тяжело ранен':s.health<96?'ранен':'на ногах',...s.injuries].join(', ')
}
export function messageAt(s){
  if(s.exam)return s.exam.line
  if(s.horror?.until>s.time)return s.horror.line
  if(s.hidden)return 'Железо давит между лопаток. За щелью тянется липкий, прерывистый звук. Я стараюсь не глотать слюну.'
  if(s.exposure&&s.time-s.exposure.at<22)return 'От манжет несёт палёной плотью. Под ногтями чужая кровь. Мокрый хруст за спиной то стихает, то приближается.'
  if(s.health<50)return 'Вдох обрывается острой болью. Повязка под курткой пропиталась насквозь. Холодная кровь липнет к боку.'
  if(byId[s.room].outside)return 'Снег забивает рот. От следующего порыва зубы сводит до боли. В белой мути пропадает даже край настила.'
  if(!s.power)return 'Дизель молчит. В красных вспышках на секунду видно собственное дыхание. За перегородкой тяжело волокут что-то мокрое.'
  return ({
    mess:'Чай в жестяной кружке дрожит. Из-под ногтя вылезает тонкая нитка крови. В трубе за стеной что-то мокро кашляет, и разговор за столом обрывается.',
    gen:'У дизеля гудит грудная клетка. Масло на полу шевелится против вибрации мотора. Под кожей у меня ходят мурашки.',
    lab:'В вытяжке булькает талая вода. Под стеклом капля крови пульсирует с запозданием на один удар моего сердца.',
    cave:'Воздух обжигает глотку. Под прозрачным льдом натянулись багровые жилы. Одна за другой они сокращаются прямо под ботинками.',
    med:'От запаха йода щиплет глаза. На краю раковины засохли пять тёмных отпечатков. Шестой ещё блестит.',
    cold:'Ресницы смерзаются на каждом выдохе. За облицовкой камеры кто-то слабо царапает металл.'
  })[s.room]||'В горле вкус ржавчины. Слышно, как в трубе над головой стучит вода. За последним ударом следует ещё один, из-за двери.'
}
export function crewLine(s){
  const count=s.npcs.filter(n=>n.visible&&n.alive).length
  const following=s.npcs.filter(n=>n.visible&&n.alive&&n.follow).map(name)
  const lost=s.npcs.filter(n=>!n.alive&&!n.exposed).length
  return [count+' на связи',following.length?'рядом '+following.join(', '):'',s.missed&&s.npcs[s.missing-1].alive?name(s.npcs[s.missing-1])+' не отвечает':'',lost?'погибло '+lost:''].filter(Boolean).join(' · ')
}
export function statusLine(s,clock){
  return '['+[byId[s.room].name,clock,s.temp.toFixed(1).replace('.',',')+' °C',bodyState(s)+' '+Math.ceil(s.health)+' %','паника '+round(s.panic)+' %',
    'ДТ '+Math.ceil(s.fuel)+' %, свет '+Math.ceil(s.battery)+' %, скальпели '+s.blades+', '+equipmentName(s),crewLine(s)].join(' | ')+']'
}
export function offerExam(s,id,kind){
  const n=s.npcs[id-1],m=methods[kind]
  if(!n||!m||n.exposed||n.alive===(kind==='post'))return
  const ready=s.blades>0&&s.fuel>=m.cost
  const bill='Скальпель ×1   ·   ДТ −'+m.cost+' %   ·   '+m.time+' с'
  const note=ready?(s.stamina<=m.time*6.4?'Руки дрожат от усталости. Сначала переведи дух. ':'')+'Приготовься удерживать '+(n.alive?'человека':'тело')+'. Зажми клавишу действия на весь отсчёт. Можно оглядываться. Если отпустишь хват или отойдёшь, потеряешь материалы.':'Нужен скальпель из медпункта или топливо из дизельной.'
  s.dialog={kind:'quarantine',title:m.name,person:id,body:crew[n.person].name+'\n'+bill+'\n\n'+note+'\n\nВ комнате всё это время будут двигаться и люди, и то, что за ними идёт.',
    choices:[...(ready?[{id:'commit:'+id+':'+kind,label:'Начать '+m.verb}]:[]),{id:'close',label:'Отойти'}]}
}
export function commence(s,id,kind){
  const n=s.npcs[id-1],m=methods[kind]
  if(!m||!n||n.exposed||s.exam||n.alive===(kind==='post')||s.fuel<m.cost||s.blades<1)return
  s.blades--;s.fuel-=m.cost;s.heat=false;s.hidden=false
  s.exam={id,kind,progress:0,total:m.time,phase:-1,grace:5,release:0,line:'Держи крепче. Кожа в перчатке скользит от пота.',origin:s.room,started:s.time}
  s.panic=bounded(s.panic+8);s.noise=s.time+6
  n.trust=bounded(n.trust-8);n.fear=min(1,n.fear+.14)
  s.events.push({sound:'lever'})
}
export function abortExam(s,reason='Хват ослаб. Всё разлилось. Топливо и скальпель потеряны.'){
  if(!s.exam)return
  s.exam=null
  s.panic=bounded(s.panic+9)
  flashback(s,reason,'glass')
}
const here=(s,ctx,n)=>(ctx.npcRooms?.[n.id]||n.lastRoom||n.room)===s.room
function mark(s,v,r){
  if(!v)return
  s.bloodstains.push({x:v.x,y:v.y,z:v.z,r,at:s.time})
  if(s.bloodstains.length>14)s.bloodstains.shift()
}
function burst(s,n,ctx){
  const origin=ctx.npcPositions?.[n.id]||byId[s.room]
  n.exposed=true;n.alive=n.visible=n.follow=n.isolated=false;n.task='rupture'
  s.exposure={id:n.id,room:s.room,at:s.time,x:origin.x,y:origin.y,z:origin.z,yaw:origin.yaw||0}
  const found=!s.fight?.owned[0]
  const fight=initFight(s)
  fight.stun=0;fight.broken=0;fight.stagger=0
  clearPrey(s)
  s.creature.aggressor=null;s.creature.grudgeUntil=0
  s.panic=100
  s.risk+=2;s.noise=s.time+32;s.hits++
  hurt(s,24,'рваная рана плеча')
  const injured=[]
  for(const a of s.npcs){
    if(!a.alive||!a.visible||!here(s,ctx,a))continue
    a.mem.hurt=true;a.fear=1;a.stress=100;a.startledUntil=s.time+4
    a.follow=false;a.next=s.time+45
    a.mem.rupture=n.id
    if(!a.isolated)a.room=s.room==='med'?'mess':'med'
    injured.push(name(a))
    mark(s,ctx.npcPositions?.[a.id],.28)
  }
  mark(s,origin,1.36);mark(s,ctx.player,.48)
  const body='Кровь вскакивает на край чашки. На груди расходится шов. Вместе с тканью рвётся кожа. Из-под рёбер выворачивается вторая мокрая челюсть. Мне в плечо вонзается осколок кости. Пахнет горелой плотью.'+(injured.length?' Пострадали — '+injured.join(', ')+'.':'')
  s.journal.positive={title:'Проба • '+crew[n.person].name,body:body+(found?'\n\n'+s.journal.kit0.body:'')+'\n\nОстатки формы и личную запись можно сверить в лаборатории.'}
  Object.assign(s.creature,{room:s.room,target:s.room,state:'hunt',active:true,trapped:false,reveal:1,speed:2.86,contact:0,memory:24,moved:s.time+4,next:s.time+28})
  if(s.stage===8){s.stage=7;s.hold=0;s.plan=null;delete s.journal.flight}
  flashback(s,body,'tear',origin,8.5)
}
export function advanceExam(s,dt,ctx){
  const e=s.exam
  if(!e)return
  const n=s.npcs[e.id-1],where=ctx.npcPositions?.[e.id]
  if(s.room!==e.origin||ctx.moving||s.health<=0||ctx.npcDistances?.[e.id]>2.65||n.alive===(e.kind==='post'))return abortExam(s)
  if(!ctx.grip){
    if(e.regain>0){e.regain-=dt;return}
    if(e.progress===0)e.grace-=dt
    else e.release+=dt
    if(e.grace<=0||e.release>.48)abortExam(s)
    return
  }
  e.release=e.regain=0
  e.progress+=dt
  const u=e.progress/e.total
  s.panic=bounded(s.panic+dt*1.25)
  s.stamina=max(0,s.stamina-6.4*dt)
  if(!s.stamina)return abortExam(s,'Пальцы разжались сами. Я слишком устал. Проба пропала.')
  const phase=min(2,Math.floor(u*3))
  if(phase!==e.phase){
    e.phase=phase;e.line=phaseText[e.kind][phase]
    s.events.push({sound:['breathe','wet','sizzle'][phase],position:where})
    if(phase===1){
      mark(s,where,.12)
      const listeners=s.npcs.filter(a=>a!==n&&a.visible&&a.alive&&here(s,ctx,a)&&
        (!ctx.npcSight||ctx.npcSight[a.id]?.hearPlayer||ctx.npcSight[a.id]?.player))
      const watcher=listeners.sort((a,b)=>b.stress-a.stress)[0]
      if(watcher){
        e.watcher=watcher.id
        e.violent=(watcher.stress>=66||watcher.fear>.72||watcher.trust<27)&&!watcher.isolated
        watcher.fear=min(1,watcher.fear+.28);watcher.stress=bounded(watcher.stress+25)
        watcher.speakingUntil=s.time+2.6;watcher.listener=0
        e.line+=' '+name(watcher)+' кричит «Отойди от '+(crew[n.person].female?'неё':'него')+'!»'
        s.events.push({sound:'steps',position:ctx.npcPositions?.[watcher.id]})
      }
    }
  }
  if(e.violent&&!e.struck&&u>.55&&(ctx.npcDistances?.[e.watcher]??1)<1.86&&ctx.npcSight?.[e.watcher]?.player!==false){
    e.struck=true
    hurt(s,12,'рассечена бровь')
    e.line='Удар сбоку. Зубы щёлкают. С брови течёт прямо в глаз. '+name(s.npcs[e.watcher-1])+' снова тянет меня за ворот.'
    s.events.push({sound:'hurt'})
    if(s.health<=0)return abortExam(s)
  }
  if(u<1)return
  s.exam=null
  const tag=e.id===6?'2':'1'
  const twin=e.id===s.twin||e.id===6
  let body
  if(e.kind==='blood'&&isCarrier(s,e.id)){burst(s,n,ctx);return}
  if(e.kind==='post'){
    body='Хрящи хрустят глухо. В дыхательных путях кровь и кристаллы льда. На внутренней стороне губы остались следы зубов. До последней секунды это был человек.'
    n.mem.autopsy=true
    s.panic=bounded(s.panic+21)
    mark(s,where,.62)
  }else if(e.kind==='inspect'){
    body=twin?answerToCheck(s,!isCarrier(s,e.id)):'Под тканью синяки от ремней. Старые рубцы на месте. Больше я ничего не смог разобрать.'
    if(twin)s.journal['check'+tag]={title:'Осмотр • '+name(n),body}
    n.mem.inspected=true
  }else{
    body='Капля шипит и запекается на металле. Пахнет палёным мясом. В чашке остаётся чёрная корка. Кровь не пыталась уползти.'
    n.mem.negative=s.time
  }
  e.line=body;s.journal['test'+e.id+e.kind]={title:methods[e.kind].name+' • '+name(n),body}
  flashback(s,body,'breathe',where,6.6)
}

export function tension(s,dt,ctx){
  const unsafe=byId[s.room].outside||!s.power
  const danger=s.creature.active&&ctx.seen&&ctx.distance<6&&!s.hidden
  const target=bounded(8+(unsafe?24:0)+(s.hidden?12:0)+(danger?56:0)+(s.exam?20:0)+(100-s.health)*.27+(s.temp<35?18:0))
  s.panic+=(target-s.panic)*(1-Math.exp(-dt*(target>s.panic?.25:.036)))
  if(s.heat){
    s.fuel=max(0,s.fuel-dt*.42)
    if(!s.fuel){s.heat=false;flashback(s,'Горелка погасла. В темноте что-то тяжело выдохнуло.','duct')}
  }
  if(s.time>=s.echoAt&&!s.exam){
    s.echoAt=s.time+18+(Math.sin(s.time*3.71)+1)*14
    if(s.hidden||unsafe||s.stage>=2){
      const room=byId[s.room]
      const sign=Math.sin(s.time)>0?1:-1
      const position={x:room.x+sign*6.65,y:room.y+.45,z:room.z+Math.sin(s.time*1.26)*3}
      s.events.push({sound:sign>0?'drag':'wet',position})
      s.panic=bounded(s.panic+5)
    }
  }
}
