import {links,rooms,byId,spots} from './layout.js'
import {route,roomAt,distance} from './navigation.js'
import {notes,chapter,objective,items,target} from './story.js'
import {statusLine,messageAt,methods} from './quarantine.js'
import * as kit from './gear.js'

export const el=id=>document.getElementById(id)
export const text=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const kbd=code=>'<kbd>'+keyName(code)+'</kbd>'
export function keyName(code){
  return ({Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'Пр. Shift',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',ControlLeft:'Ctrl',Escape:'Esc'})[code]||code.replace(/^Key|^Digit/,'')
}
export const controls={
  forward:['Вперёд','KeyW'],back:['Назад','KeyS'],strafeL:['Шаг влево','KeyA'],strafeR:['Шаг вправо','KeyD'],
  run:['Бег · удерживать','ShiftLeft'],crouch:['Присесть / встать','KeyC'],climb:['Перелезть / держать при осмотре','Space'],
  use:['Поговорить / осмотреть','KeyE'],flash:['Фонарь','KeyF'],radio:['Рация','KeyR'],
  heat:['Горелка · свет за топливо','KeyG'],map:['Схема станции','KeyM'],notes:['Записи','KeyJ'],bag:['Рюкзак','Tab'],pause:['Пауза','KeyP'],
  attack:['Удар / серия · удерживать ЛКМ','KeyQ'],guard:['Блок / парирование · удерживать ПКМ','KeyZ'],dodge:['Уклонение','KeyX'],call:['Стук по переборке','KeyB'],
  ...Object.fromEntries(kit.gear.slice(0,9).map(({name},i)=>['slot'+i,['Снаряжение · '+(i===8?'Разлом / Иней / Буран':name),'Digit'+(i+1)]]))
}
export const defaults={quality:1,brightness:1,sensitivity:1,music:.55,volume:.66,calm:false,invert:false,grain:true,markers:true,voices:false,large:false,muted:false,
  keys:Object.fromEntries(Object.entries(controls).map(([id,[,key]])=>[id,key]))}
export function timeOf(s){
  const n=19*60+10+Math.floor(s.time/60)
  return [Math.floor(n/60)%24,n%60].map(v=>String(v).padStart(2,'0')).join(':')
}
export function audioIcon(mute){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 9H7L12 4.5V19.5L7 15H3Z"/><path d="'+(mute?'M16 9L22 15M22 9L16 15':'M15 8Q18 12 15 16M18 5Q24 12 18 19')+'"/></svg>'+(mute?'БЕЗ ЗВУКА':'ЗВУК')
}
export function settings(o){
  const list=[
    ['quality','Графика',['Низкая · 960','Средняя · 1366','Высокая · 1920']],
    ['brightness','Экспозиция',.6,1.8],['sensitivity','Чувствительность мыши',.25,2.4],
    ['volume','Громкость',0,1],['music','Музыка',0,1],['invert','Инверсия по вертикали'],
    ['voices','Озвучивать реплики · локальный синтез речи'],['large','Крупный текст'],['markers','Подсказки в мире'],['calm','Меньше покачивания и вспышек'],['grain','Зерно плёнки']
  ]
  return '<div class="fields">'+list.map(([k,label,a,b])=>{
    let field
    if(Array.isArray(a))field='<select data-field="'+k+'">'+a.map((v,i)=>'<option value="'+i+'" '+(o[k]===i?'selected':'')+'>'+v+'</option>').join('')+'</select>'
    else if(b)field='<input type="range" min="'+a+'" max="'+b+'" step="0.05" value="'+o[k]+'" data-field="'+k+'">'
    else field='<input type="checkbox" data-field="'+k+'" '+(o[k]?'checked':'')+'>'
    return '<label class="field">'+label+field+'</label>'
  }).join('')+'</div>'
}
const slotId=i=>'slot'+Math.min(8,i)
const ranged=i=>i===3||i===5||i>=7
const chargeText=(s,i)=>' · '+(i===5?kit.charges(s,i).toFixed(1).replace('.',',')+' с':kit.charges(s,i)+'/3')
function tactics(keys){
  const key=id=>kbd(keys[id]),movement=['forward','strafeL','back','strafeR'].map(id=>keyName(keys[id])).join('')
  return '<div class="tactics">'+
    '<div>'+key('attack')+' / ЛКМ　Удерживайте для серии. Пустыми руками Илья оттолкнёт тварь.</div>'+
    '<div>'+key('guard')+' / ПКМ　Держите блок. Удар в первые 0,24 с блока удастся парировать.</div>'+
    '<div>'+key('dodge')+' + '+text(movement)+'　Уклонение по ходу движения. С места Илья отступит назад.</div>'+
    '<div>'+key('call')+'　После чтения вахтенного журнала стук по переборке приманит осколка.</div></div>'
}
function equipment(keys,s){
  const f=s?.fight,shortcut=kbd(keys.slot8)
  const list=kit.gear.map(({name,desc},i)=>{
    const got=f?.owned[i],active=got&&f.slot===i
    const rem=got&&ranged(i)?chargeText(s,i):''
    return '<li class="'+(active?'worn':got?'found':'')+'"><strong>'+kbd(keys[slotId(i)])+' '+text(name)+rem+'</strong>'+
      (active?'<em>В руках</em>':got?'<em>Есть</em>':'')+
      '<span>'+text(desc)+'</span><span class="source">'+text(kit.sources[i])+'</span></li>'
  }).join('')
  return '<p class="fine">В игре '+shortcut+' → '+shortcut+
    ' переключает «Разлом», «Иней» и «Буран». Уничтожьте трёх осколков, чтобы пополнить запас всех дальних устройств.</p><ul class="loadout">'+list+'</ul>'
}
export function help(o){
  return '<p>Осмотр мышью или стрелками. Щёлкните по игре, чтобы захватить курсор. В диалогах цифры выбирают реплики, в рюкзаке — расходники.</p>'+
    '<h3>Схватка</h3>'+tactics(o.keys)+
    '<details class="manifest"><summary>Снаряжение · где найти</summary>'+equipment(o.keys)+'</details>'+
    '<p class="fine">Чтобы сменить клавишу, нажмите на её название.</p><div class="fields">'+
    Object.entries(controls).map(([id,[label]])=>'<div class="field">'+label+'<button data-bind="'+id+'">'+keyName(o.keys[id])+'</button></div>').join('')+
    '</div><p class="fine">Esc · пауза или назад　　 F5 · сохранить　　 F9 · загрузить</p><button class="back" data-reset>Сбросить клавиши</button>'
}
function floorplan(s,p){
  const loc=roomAt(p),dest=target(s),way=route(loc.id,dest)
  const X=b=>102+(b.x+16)*11.3,Y=b=>49+(b.z+16)*5.35
  const lines=links.map(([a,b])=>{
    const f=byId[a],t=byId[b],lit=way.includes(a)&&way.includes(b)&&Math.abs(way.indexOf(a)-way.indexOf(b))===1
    return '<path d="M'+X(f)+' '+Y(f)+' L'+X(t)+' '+Y(t)+'" stroke="'+(lit?'#ff9b60':'#577583')+'" stroke-width="'+(lit?5:3)+'"/>'
  }).join('')
  const boxes=rooms.map(b=>{
    const current=b===loc,goal=b.id===dest,fill=current?'#c2e4de':goal?'#643720':'#142a36'
    let label=b.id==='pad'?'Площадка':b.name
    return '<g transform="translate('+X(b)+' '+Y(b)+')"><rect x="-76" y="-28" width="152" height="56" rx="1" stroke="'+(goal?'#ff9454':current?'#b9fff0':'#6d909e')+'" stroke-width="'+(goal?2.5:1)+'" fill="'+fill+'" '+(b.outside?'stroke-dasharray="6 3"':'')+'/><text text-anchor="middle" fill="'+(current?'#11252e':'#d7e6ea')+'" font-size="15" y="'+(current||goal?-1:5)+'">'+label+'</text>'+(current||goal?'<text text-anchor="middle" y="16" letter-spacing="2" font-family="Consolas" font-size="11" fill="'+(current?'#2a5667':'#ffc793')+'">'+(current?'ВЫ ЗДЕСЬ':'ЗАДАЧА')+'</text>':'')+'</g>'
  }).join('')
  const local=spots.filter(b=>b.room===loc.id&&!s.taken[b.id]).map(b=>b.name).join('  ·  ')
  const heading=['Север','Северо-запад','Запад','Юго-запад','Юг','Юго-восток','Восток','Северо-восток'][((Math.round(p.yaw*4/Math.PI)%8)+8)%8]
  return '<svg viewBox="0 0 750 350" class="map">'+lines+boxes+'<g transform="translate(52 300)" stroke="#d7e6ef"><path d="M0 -15L-8 9L0 4L8 9Z" fill="#d7e6ef"/><text x="0" y="-21" font-size="12" text-anchor="middle">С</text></g><text x="94" y="302" font-size="14" fill="#c6d9e3">Взгляд · '+heading+'</text><text x="94" y="323" font-size="13" fill="#8da9b6">Пунктир · открытый воздух</text></svg><div class="fine">'+text(local)+'</div>'
}
export const pages={map:'Схема',notes:'Записи',bag:'Рюкзак'}
export function journal(g,page,note,o=defaults){
  const {s,p}=g,all=notes(s)
  let body
  if(page==='map')body=floorplan(s,p)
  if(page==='bag'){
    const stats='Здоровье '+Math.ceil(s.health)+' %   ·   Выносливость '+Math.ceil(s.stamina)+' %   ·   Бак '+Math.ceil(s.fuel)+' %   ·   Фонарь '+Math.ceil(s.battery)+' %'
    body='<div class="pockets"><h3>Занято отделений   '+s.inventory.length+' / 4</h3><span class="fine">'+stats+'</span></div>'+(s.inventory.length?'<div class="actions supplies">'+s.inventory.map((k,i)=>'<button data-item="'+k+'">'+kbd(''+(i+1))+items[k]+'　·　использовать</button>').join('')+'</div>':'<p>В рюкзаке пусто.</p>')
    body+='<h3 class="rackTitle">Снаряжение · '+(s.fight?.owned.filter(Boolean).length||0)+' / '+kit.gear.length+'</h3>'+equipment(o.keys,s)+tactics(o.keys)
  }
  if(page==='notes'){
    const guide={title:'Памятка · схватка',body:''}
    all.push(guide)
    const item=all[note]||all[0],slot=kit.gear.findIndex((_,i)=>s.journal['kit'+i]===item)
    const contents=item===guide?tactics(o.keys)+'<p class="fine">Места находок отмечены в рюкзаке. Повторное нажатие '+kbd(o.keys.slot8)+' меняет «Разлом», «Иней» и «Буран».</p>':
      '<p>'+text(item.body)+'</p>'+(slot<0?'':'<p class="kitnote">'+text(kit.sources[slot])+'<br>Выбор в игре　'+kbd(o.keys[slotId(slot)])+'</p>')
    body='<div class="split"><div class="actions notes">'+all.map((e,i)=>'<button data-index="'+i+'" class="'+(note===i?'selected':'')+'">'+text(e.title)+'</button>').join('')+'</div><article class="paper"><h3>'+text(item.title)+'</h3>'+contents+'</article></div>'
  }
  return '<div class="tabs">'+Object.entries(pages).map(([id,t])=>'<button data-page="'+id+'" class="'+(id===page?'on':'')+'">'+t+'</button>').join('')+'</div><p>'+text(objective(s))+'</p>'+body
}
// The combat strip reads only the visible loadout and public cues. It never
// inspects simulation targets, nearby creatures or their internal timers.
function fightStrip(s,keys,watch){
  const f=s.fight,slot=f.slot,valid=!!f.owned[slot],title=valid?kit.gear[slot].name:'Толчок'
  const value=Math.min(100,Math.max(0,Math.ceil(s.stamina)))
  const rem=valid&&ranged(slot)?chargeText(s,slot):''
  const tag=(f.guard?'Блок':f.dash?'Уклонение':'Силы')+' '+value+' %'
  if(!watch.firstElementChild)watch.innerHTML='<span></span><i></i>'
  if(watch.firstElementChild.textContent!==tag)watch.firstElementChild.textContent=tag
  if(watch.dataset.level!==String(value)){
    watch.style.setProperty('--energy',value+'%')
    watch.dataset.level=String(value)
  }
  watch.classList.toggle('danger',value<24)
  let slots=''
  for(let i=0;i<9;i++){
    const active=Math.min(8,slot)===i&&valid,owned=i===8?f.owned[8]||f.owned[9]||f.owned[10]:f.owned[i]
    if(owned)slots+='<span'+(active?' class="inhand"':'')+'>'+kbd(keys['slot'+i])+(active?' '+text(title)+rem:'')+'</span>'
  }
  const incoming=f.warning?.endsWith('на вас')
  const action=f.guard?(s.time-f.guardAt<=.24?'Парирование':'Держу блок'):incoming&&s.time>=f.guardReady?'Парировать':'Блок'
  const strike=valid?(ranged(slot)?slot===5?'Пламя':'Импульс':slot===0||slot===4?'Серия':'Удар'):'Толчок'
  return '<div class="tools">'+slots+'</div><div class="moves">'+
    '<span>'+kbd(keys.attack)+' '+strike+'</span>'+
    '<span class="'+(incoming?'alert':'')+'">'+kbd(keys.guard)+' '+action+'</span>'+
    '<span>'+kbd(keys.dodge)+' Уклонение</span>'+
    (s.journal.shift&&!f.danger?'<span class="knock">'+kbd(keys.call)+' Стук</span>':'')+'</div>'
}
export function dashboard(g,o,toast,lock){
  const {s,p,current}=g,keys=o.keys
  el('phase').textContent=String(s.stage+1).padStart(2,'0')+'  /  '+chapter(s)
  el('task').textContent=objective(s)
  const exam=s.exam,f=s.fight
  const special=exam||s.horror.until>s.time||s.hidden
  const feed=f?.until>s.time?f.feed.replace(/\[([1-9])\]$/,(_,n)=>'['+keyName(keys[slotId(n-1)])+']'):''
  const fighting=!!(f&&!exam&&!s.hidden&&(f.danger>0||f.warning||f.attack||f.guard||f.dash||feed))
  el('brief').classList.toggle('fighting',fighting)
  const cue=el('cue'),warning=fighting&&f.warning?f.warning:''
  if(cue.textContent!==warning)cue.textContent=warning
  const notice=el('notice'),line=special?messageAt(s):feed||toast
  if(notice.textContent!==line)notice.textContent=line
  el('restraint').hidden=!exam
  if(exam){
    const remaining=Math.max(0,exam.total-exam.progress).toFixed(1).replace('.',',')
    el('progressLabel').innerHTML=kbd(keys.climb)+'　'+(exam.release?'Верните хват':exam.progress?'Держать':'Зажмите')+'　·　'+methods[exam.kind].name+'　'+remaining+' с'
    el('strength').style.width=(exam.progress/exam.total*100)+'%'
  }
  el('hint').innerHTML=exam||g.operation?.pending||fighting&&f.warning?'':s.hidden?'В укрытии　·　Шаг, чтобы выйти':current?kbd(keys.use)+'　'+text(current.name):''
  const watch=el('watch'),quick=el('quick')
  let tips
  if(fighting)tips=fightStrip(s,keys,watch)
  else{
    watch.textContent=[!s.power?'НЕТ СЕТИ':'',s.heat?'ГОРЕЛКА':s.flash?'ФОНАРЬ':'',p.crouch?'ТИХО':'',s.stamina<91?'СИЛЫ '+Math.round(s.stamina)+' %':''].filter(Boolean).join('　·　')
    watch.classList.toggle('danger',s.temp<34||s.health<40||s.panic>75)
    const extras=s.journal.shift?kbd(keys.call)+' Приманить　'+kbd(keys.bag)+' Снаряжение':kbd(keys.heat)+' Горелка　'+kbd(keys.bag)+' Рюкзак'
    tips=exam?'':(lock?'':'Мышь · щелчок　')+kbd(keys.flash)+' Фонарь　'+kbd(keys.map)+' Схема　'+kbd(keys.notes)+' Записи　'+kbd(keys.radio)+' Рация　'+extras
  }
  showStatus(s)
  quick.classList.toggle('quiet',!fighting&&lock&&s.time>22)
  if(quick.dataset.label!==tips){quick.innerHTML=tips;quick.dataset.label=tips}
  const box=el('markers')
  let count=0,labels=[]
  g.points.sort((a,b)=>+b.primary-+a.primary||a.d-b.d)
  for(const a of g.points){
    if(g.operation?.pending||a.id===current?.id||a.y>(fighting?70:83)||a.y<13)continue
    let label=a.name
    if(labels.some(b=>Math.abs(a.x-b.x)<15&&Math.abs(a.y-b.y)<6))label=''
    if(label)labels.push(a)
    const m=box.children[count++]||box.appendChild(document.createElement('span'))
    m.className='dot'+(a.primary?' goal':'');m.textContent=label
    m.style.left=a.x+'%';m.style.top=a.y+'%'
  }
  while(box.children.length>count)box.lastElementChild.remove()
}
export function showStatus(s){
  const node=el('telemetry'),line=statusLine(s,timeOf(s))
  if(node.textContent!==line)node.textContent=line
  node.classList.toggle('danger',s.panic>=78||s.health<=35)
}
