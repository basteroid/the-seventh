import {shotKind,speech} from './sequences.js'
import {drawEquipment,instrumentHit} from './equipment.js'
import {fightCommand} from './fight.js'
import {Expedition} from './game.js'
import {radio,useItem,chapter} from './story.js'
import {Sound} from './sound.js'
import {showStatus,keyName} from './interface.js'
import {messageAt,flashback} from './quarantine.js'
import {stencil,snowfall} from './title.js'
import {drawRecord} from './records.js'
import {el,text,defaults,kbd,settings,help,audioIcon,dashboard,journal,pages,timeOf} from './interface.js'

const canvas=el('scene'),title=el('title'),layer=el('layer'),hud=el('hud'),audio=new Sound()
const read=(key)=>{try{return JSON.parse(localStorage.getItem('seventh.'+key))}catch{return null}}
const write=(key,data)=>{try{localStorage.setItem('seventh.'+key,JSON.stringify(data));return true}catch{return false}}
const options={...defaults,...read('options')}
// Preserve existing custom bindings when a newer build adds controls.
const oldBindings=read('options')?.keys||{}
options.keys={...oldBindings}
for(const [id,code] of Object.entries(defaults.keys)){
  if(id in options.keys)continue
  options.keys[id]=[code,'KeyV','KeyH','KeyN','KeyK','KeyU','KeyY','KeyI','KeyO','KeyL'].find(v=>!Object.values(options.keys).includes(v))||code
}
const keys=new Set()
let lockRequested=false
let equipment=null,dialTime=0,flightClock=0,g,mode,back,bind='',selection=0,buttons=[],last=performance.now(),hasLock=false,drag=false
let toast='',until=0,pending=[],autosave=0,savedAtStage=-1,noticeTimer,noteIndex=0,playing=false,activeDialog=null
// The optional local console is injected by the development build only.
const lab=typeof testConsole==='function'?testConsole({
  game:()=>g,mode:()=>mode,playing:()=>playing,launch,resume,home,panel,select,sync,message,read,write,
  options,slots:(test)=>slots(test),act:i=>buttons[i]?.click(),release:()=>keys.clear()
}):null
const slotKey=(k,test=lab?.active)=>test?lab.prefix+k:k
const slots=(test=lab?.active)=>['manual','auto'].map(k=>read(slotKey(k,test))).filter(v=>v?.v===1&&v.s?.npcs?.length===6).sort((a,b)=>b.date-a.date)
function apply(){
  document.documentElement.style.setProperty('--ui',options.large?'1.22':'1')
  audio.set(options.muted?0:options.volume,options.music)
  el('sound').innerHTML=audioIcon(options.muted)
  write('options',options)
}
function message(label){
  const node=el('saved');node.hidden=false;node.textContent=label
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>node.hidden=true,2250)
}
function save(k='manual'){
  if(!g||g.s.ending)return
  if(g.vault||g.operation?.pending){if(k==='manual')message('Дождитесь конца движения');return}
  const ok=write(slotKey(k),g.save())
  if(k==='manual'||!ok)message(ok?lab?.active?lab.saved:'Игра сохранена':'Браузер запретил сохранение')
  if(k==='auto'){autosave=g.s.time+84;savedAtStage=g.s.stage}
}
function grab(){
  if(mode==='game'&&!document.pointerLockElement){
    try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
  }
}
function select(i,scroll=false){
  if(!buttons.length)return
  selection=(i+buttons.length)%buttons.length
  buttons.forEach((b,k)=>b.classList.toggle('selected',k===selection))
  if(scroll)buttons[selection].scrollIntoView({block:'nearest'})
}
function setMode(m){
  lockRequested=false;equipment=null;globalThis.speechSynthesis?.cancel();keys.clear();bind='';mode=m;drag=false
  el('telemetry').hidden=!g||!playing||['flight','load','title'].includes(m)
  if(!el('telemetry').hidden)showStatus(g.s)
  if(m!=='game'&&document.pointerLockElement)document.exitPointerLock()
  layer.hidden=['title','load','game'].includes(m)
  layer.className='';layer.replaceChildren()
  title.hidden=playing||m==='load'
  hud.hidden=m!=='game'
  el('loading').hidden=m!=='load'
  buttons=[];selection=0
  lab?.modeChanged(m)
}
function actionList(area,actions,number=true){
  buttons=[]
  for(const [label,fn] of actions){
    const button=document.createElement('button'),i=buttons.length
    if(number&&i<9)button.innerHTML=kbd(String(i+1))
    button.append(document.createTextNode(label))
    button.onclick=()=>{audio.start();audio.play('click');fn()}
    button.onpointerenter=()=>{if(selection!==i){audio.play('select');select(i)}}
    buttons.push(button);area.append(button)
  }
  select(0)
}
function home(){
  lab?.leave()
  playing=false;setMode('title')
  const files=slots(),actions=[]
  if(files.length)actions.push(['Продолжить',()=>launch(files[0])])
  actions.push(['Новая игра',()=>launch()])
  if(files.length)actions.push(['Загрузить',()=>loadMenu(home)])
  actions.push(['О смене',synopsis],['Настройки',()=>config(false,home)],['Управление',()=>config(true,home)])
  el('menu').replaceChildren();actionList(el('menu'),actions,false)
}
function synopsis(){
  panel('about','Кромка–6　/　полярная ночь','Седьмой',
    '<p>По списку вас шестеро. Седьмой знает, как тебя зовут в семье.</p><p>На арктической станции встал дизель. Ты слышишь в рации голос человека, который держит перед тобой дверцу щита. Он заперт в лаборатории и просит его выпустить.</p><p>Сверяй записи, слушай, как зимовщики перебивают друг друга. От страха здесь врут и здоровые. Хочешь проверить кровь — потрать топливо, удержи человека и не забывай, кто остался за спиной.</p><p>К рассвету придёт один вертолёт. Список пассажиров составляешь ты.</p>',[],home)
}
function panel(m,label,heading,body,actions=[],prev=null,wide=false){
  setMode(m);back=prev
  layer.innerHTML='<div class="panel'+(wide?' wide':'')+'"><div class="cap">'+text(label)+'</div><h2>'+text(heading)+'</h2>'+body+'<div id="actions" class="actions"></div>'+(prev?'<button id="back" class="back">'+kbd('Escape')+' Назад</button>':'')+'</div>'
  if(prev)el('back').onclick=prev
  if(actions.length)actionList(el('actions'),actions)
  layer.querySelector('.panel').scrollTop=0
}
function loadMenu(prev){
  const entries=['manual','auto'].map(k=>[k,read(slotKey(k))]).filter(([,v])=>v?.v===1&&v.s)
  panel('files','Кромка–6','Загрузить игру',entries.length?'':'<p>Записей пока нет.</p>',entries.map(([k,a])=>[(k==='manual'?'Вручную':'Автоматически')+'  ·  '+chapter(a.s)+'  ·  '+new Date(a.date).toLocaleString('ru-RU'),()=>launch(a)]),prev)
}
function config(keysMode,prev){
  panel('config','Кромка–6',keysMode?'Управление':'Настройки',keysMode?help(options):settings(options),[],prev)
  for(const f of layer.querySelectorAll('[data-field]'))f.oninput=()=>{
    options[f.dataset.field]=f.type==='checkbox'?f.checked:Number(f.value)
    if(f.dataset.field==='volume')options.muted=false
    if(f.dataset.field==='voices'&&options.voices&&!globalThis.speechSynthesis?.getVoices().some(v=>v.localService&&v.lang.toLowerCase().startsWith('ru')))message('В браузере нет локального русского голоса')
    audio.start();apply()
  }
  for(const btn of layer.querySelectorAll('[data-bind]'))btn.onclick=()=>{
    bind=btn.dataset.bind;btn.textContent='Нажмите клавишу…';btn.blur()
  }
  const reset=layer.querySelector('[data-reset]')
  if(reset)reset.onclick=()=>{options.keys={...defaults.keys};apply();config(true,prev)}
}
async function launch(data,arrival=false,inspect=false){
  audio.start()
  playing=true;setMode('load')
  pending=[];until=0;toast='';activeDialog=null
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  try{
    g??=new Expedition(canvas,options)
    g.begin(data)
    if(lab?.active)lab.loaded()
    if((typeof __PUBLIC_BUILD__==='undefined'||!__PUBLIC_BUILD__)&&location.search.includes('playtest'))window.expedition=g
    if(!data&&!arrival)save('auto')
    autosave=g.s.time+84;savedAtStage=g.s.stage
    if(!data)pending.push('Двигайтесь клавишами '+['forward','strafeL','back','strafeR'].map(id=>options.keys[id].replace('Key','')).join('')+'. Подойдите к журналу и нажмите '+options.keys.use.replace('Key','')+'.')
    last=performance.now()
    if(inspect&&lab?.active)lab.open()
    else if(arrival){
      const step=()=>{last=performance.now();resume()}
      panel('arrival',data?'Кромка–6　/　смена восстановлена':'Кромка–6　/　первая смена',chapter(g.s),
        '<p>'+text(messageAt(g.s))+'</p><p class="fine">Фонарь　'+kbd(options.keys.flash)+'　·　Горелка　'+kbd(options.keys.heat)+'　·　Осмотреть　'+kbd(options.keys.use)+'</p>',
        [['Продолжить смену',step],['Главное меню',home]])
    }else resume()
  }catch(e){
    console.error(e);playing=false
    panel('failure','Системная ошибка','Не удалось запустить смену','<p>Для игры нужен WebGL 2. Проверьте аппаратное ускорение в браузере или попробуйте другой браузер.</p>',[],home)
  }
}
function resume(){
  if(g.s.ending)return end()
  if(g.s.dialog)return dialog()
  if(g.s.exam?.progress>0)g.s.exam.regain=1.65
  setMode('game');grab()
}
function pause(){
  panel('pause',(lab?.active?lab.title:'Кромка–6')+'　/　'+timeOf(g.s),'Пауза','<p>'+text(chapter(g.s))+'</p>',[
    ['Продолжить',resume],['Сохранить',()=>save()],['Загрузить',()=>loadMenu(pause)],
    ...(lab?.active?[[lab.openLabel,lab.open]]:[]),
    ['Настройки',()=>config(false,pause)],['Управление',()=>config(true,pause)],['В главное меню',()=>{save('auto');home()}]
  ],resume)
}
function evacuation(){
  setMode('flight')
  g.flying=true;flightClock=g.airTime=0
  layer.className='flight';layer.innerHTML='<div class="slate type">КРОМКА–6　/　'+timeOf(g.s)+'</div><button id="skip">'+kbd('Space')+' Пропустить</button><div id="shutter"></div>'
  el('skip').onclick=finish
}
function finish(){
  g.flying=false;g.airlift.stop();audio.rotor(0);end()
}
function end(){
  const s=g.s
  panel('end','Исход экспедиции　/　'+timeOf(s),s.ending.title,'<p>'+text(s.ending.body)+'</p><p class="fine">Записей в журнале　'+Object.keys(s.journal).length+'　·　Время на станции　'+Math.floor(s.time/60)+' мин.</p>',
    [['Загрузить сохранение',()=>loadMenu(end)],['Новая смена',()=>launch()],['В главное меню',home]])
}
function book(page,note=0){
  noteIndex=note
  panel(page,'Блокнот И. Рудина　/　'+timeOf(g.s),chapter(g.s),journal(g,page,note,options),[],resume,true)
  for(const b of layer.querySelectorAll('[data-page]'))b.onclick=()=>book(b.dataset.page)
  for(const b of layer.querySelectorAll('[data-index]'))b.onclick=()=>book('notes',Number(b.dataset.index))
  for(const b of layer.querySelectorAll('[data-item]'))b.onclick=()=>{useItem(g.s,b.dataset.item);resume()}
  buttons=Array.from(layer.querySelectorAll('[data-index],[data-item]'))
  select(note,true)
}
function dialog(){
  const d=activeDialog=g.s.dialog
  const close=()=>choose('close')
  const choose=id=>{g.choose(id);activeDialog=null;if(id.startsWith('end:')&&g.s.ending)return evacuation();resume()}
  const visual=document.createElement('canvas'),meter=drawEquipment(visual,g.s,0,0),has=meter||drawRecord(visual,g.s)
  const paper=d.kind==='note',spoken=d.kind==='talk'
  const words=d.kind==='quarantine'?d.body.replace('клавишу действия','«'+keyName(options.keys.climb)+'»'):d.body
  const body=(paper?'<article class="paper">':'')+'<p>'+text(words)+'</p>'+(paper?'</article><br>':'')
  const content=has?'<div class="archive"><div id="frame"></div><div>'+body+'</div></div>':body
  panel('dialog',d.interrupt?'Перебивает собеседника':({panel:'Оборудование',talk:'Разговор',note:'Материалы вахты',radio:'Радиоканал',tape:'Архив'})[d.kind]||'Кромка–6',d.title,
    content,d.choices.map(({id,label})=>[label,()=>choose(id)]),null,has)
  if(spoken||shotKind(g.s)||d.kind==='quarantine')layer.className='playback'+(shotKind(g.s)?' film':'')
  if(meter){
    equipment=visual;dialTime=0
    const index=e=>instrumentHit(g.s,e.offsetX*960/visual.clientWidth,e.offsetY*720/visual.clientHeight)
    visual.onpointermove=e=>{
      const i=index(e)
      visual.style.cursor=i<0?'default':'pointer'
      if(i>=0&&i!==selection){select(i);audio.play('select')}
    }
    visual.onclick=e=>{const i=index(e);if(i>=0)buttons[i]?.click()}
  }
  speech(g.s,options)
  if(has)el('frame').append(visual)
  if(lab?.active)lab.advise(d,buttons)
  back=d.choices.some(c=>c.id==='close')?close:null
}
function sync(){
  if(g.s.ending)return end()
  if(g.s.dialog&&g.s.dialog!==activeDialog)return dialog()
}
function keyAction(id){
  const {s,p}=g
  if(s.exam){
    if(id==='pause')return pause()
    if(['climb','forward','back','strafeL','strafeR','left','right','up','down'].includes(id))keys.add(id)
    return
  }
  if(id.startsWith('slot')||['attack','dodge','guard','call'].includes(id)){
    if(id==='attack'||id==='guard')keys.add(id)
    fightCommand(g,id,keys);return
  }
  switch(id){
    case 'pause':return pause()
    case 'crouch':p.crouch=!p.crouch;break
    case 'climb':g.vaultStart();break
    case 'flash':
      if(s.hidden){message('Сперва выйдите из укрытия');break}
      if(s.battery>0){s.heat=false;s.flash=!s.flash;audio.play('switch')}
      else message('Нужны батарейки')
      break
    case 'heat':
      if(s.hidden){message('Сперва выйдите из укрытия');break}
      if(s.fuel>0){
        s.heat=!s.heat;s.flash=false;audio.play('switch')
        if(s.heat)flashback(s,'Горелка кашляет голубым огнём. Тепло обжигает костяшки. В трубке за спиной перестаёт скрести.','sizzle',null,2.7)
      }else message('Нет топлива')
      break
    case 'radio':radio(s);sync();break
    case 'use':
      if(s.hidden)s.hidden=false
      else if(g.current){keys.clear();g.use();sync()}
      else message('Подойдите ближе и повернитесь к предмету')
      break
    case 'notes':case 'map':case 'bag':return book(id)
    default:keys.add(id)
  }
}
const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}
const control=code=>arrows[code]||Object.keys(options.keys).find(k=>options.keys[k]===code)
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||mode==='load')return
  const c=e.code,id=control(c)
  if(bind){
    e.preventDefault()
    if(c!=='Escape'&&!arrows[c]&&!['F5','F9','Enter'].includes(c)&&!lab?.reserved(c)&&(!/^Digit/.test(c)||bind.startsWith('slot')&&/^Digit[1-9]$/.test(c))){
      if(id)options.keys[id]=options.keys[bind]
      options.keys[bind]=c;apply()
    }
    const top=layer.firstChild.scrollTop
    config(true,back);layer.firstChild.scrollTop=top;return
  }
  if(mode==='flight'){if(['Space','Escape','Enter'].includes(c))finish();return}
  if(mode==='config'&&c!=='Escape')return
  if(lab?.handle(e))return
  if(['Tab','Space','Enter','F5','F9','Escape'].includes(c)||id)e.preventDefault()
  if(e.repeat)return
  if(mode==='game'){
    if(c==='Escape')return pause()
    if(c==='F5')return save()
    if(c==='F9')return loadMenu(pause)
    if(id)keyAction(id)
    return
  }
  if(c==='Escape'&&mode!=='title')return back?.()
  if(pages[mode]&&pages[id])return mode===id?resume():book(id)
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(c)){select(selection+(['ArrowLeft','ArrowUp'].includes(c)?-1:1),true);audio.play('select')}
  else if(c==='Enter'||c==='Space')buttons[selection]?.click()
  else if(/^Digit[1-9]$/.test(c))buttons[Number(c.at(-1))-1]?.click()
})
document.addEventListener('keyup',e=>keys.delete(control(e.code)))
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onmousedown=e=>{
  if(mode!=='game')return
  drag=true
  if(document.pointerLockElement!==canvas&&canvas.requestPointerLock&&!lockRequested){lockRequested=true;grab();return}
  if(g.s.exam||e.button!==0&&e.button!==2)return
  keys.add(e.button===0?'mouseAttack':'mouseGuard')
  fightCommand(g,e.button===0?'attack':'guard',keys)
}
document.addEventListener('mouseup',e=>{
  drag=false
  keys.delete(e.button===0?'mouseAttack':'mouseGuard')
})
document.addEventListener('pointerlockchange',()=>{
  const locked=document.pointerLockElement===canvas
  if(!locked&&hasLock&&mode==='game')pause()
  hasLock=locked
})
document.addEventListener('mousemove',e=>{
  if(mode==='game'&&(document.pointerLockElement===canvas||drag)){
    const k=options.sensitivity*.00225
    g.look(e.movementX*k,e.movementY*k)
  }
})
window.addEventListener('blur',()=>{keys.clear();if(mode==='game')pause()})
window.addEventListener('pagehide',()=>{if(playing&&mode==='game')save('auto')})
function frame(t){
  const dt=Math.max(.001,Math.min(.083,(t-last)/1000));last=t
  if(mode==='flight'){
    flightClock+=dt;g.airTime=flightClock
    g.frame(dt,keys,true)
    el('shutter').style.opacity=g.sequence.dark
    audio.rotor(g.sequence.gain)
    if(flightClock>12.6)finish()
  }else if(playing&&g&&(mode==='game'||mode==='dialog')){
    if(equipment&&t>dialTime){drawEquipment(equipment,g.s,selection,t*.001);dialTime=t+83}
    const {s,p,enemy}=g
    if(lab?.active&&mode==='game')lab.before(dt)
    g.frame(dt,keys,mode==='dialog')
    if(lab?.active&&mode==='game')lab.after()
    if(mode==='game')sync()
    while(s.events.length){
      const ev=s.events.shift()
      if(ev.sound)audio.play(ev.sound,ev.position||(ev.speaker?g.actors[ev.speaker-1]:ev.sound==='growl'?enemy:undefined))
      if(ev.interrupt&&ev.text){until=0;pending.unshift(ev.text);continue}
      if(ev.text)pending.push(ev.text)
    }
    if(mode==='game'){
      if(t>=until&&!s.exam&&s.horror.until<=s.time&&!s.hidden){toast=pending.shift()||'';until=t+(toast?Math.max(2600,toast.length*62):0)}
      dashboard(g,options,toast,document.pointerLockElement===canvas)
      if(!s.ending&&!s.dialog&&(s.stage!==savedAtStage||s.time>=autosave))save('auto')
    }
    audio.update(dt,{s,player:p,creature:enemy,speed:mode==='game'?p.speed:0,run:p.run,crouch:p.crouch,room:s.room,game:g})
  }else audio.update(dt,{menu:!playing,paused:true})
  requestAnimationFrame(frame)
}
el('sound').onclick=()=>{audio.start();options.muted=!options.muted;apply();audio.play('click')}
globalThis.speechSynthesis?.getVoices();apply();stencil(el('logo'));home();snowfall(el('blizzard'),title,()=>options.calm)
if(lab&&location.hash===lab.hash)lab.enter()
else if(location.hash==='#continue')launch(slots()[0],true)
requestAnimationFrame(frame)
