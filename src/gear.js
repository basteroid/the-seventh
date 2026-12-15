// Fictional Kromka equipment. Distances and timing are in game units.
export const gear=[
  {name:'Скол',desc:'Нож с изогнутой кромкой · быстрая серия',reach:2.06,arc:.18,damage:32,cost:8,cycle:.42,hit:.38,stun:.37,push:.19},
  {name:'Гул',desc:'Молоток · тяжёлый дробящий удар',reach:2.18,arc:.25,damage:83,cost:23,cycle:.96,hit:.52,stun:1.04,push:1.17},
  {name:'Венец',desc:'Цепной серп · вращающиеся лезвия',reach:2.68,arc:-.56,damage:44,cost:17,cycle:.79,hit:.46,stun:.5,push:.59},
  {name:'Вспышка',desc:'Сигнальный криопистолет · волна холода',reach:12,arc:.916,damage:98,cost:4,cycle:.74,hit:.27,stun:2.65,push:.93},
  {name:'Клык',desc:'Лёгкий шип · короткая быстрая серия',reach:1.72,arc:.38,damage:26,cost:5,cycle:.31,hit:.35,stun:.23,push:.09},
  {name:'Прибой',desc:'Полярный огнемёт · синее пламя',reach:4,arc:.65,damage:23,cost:2,cycle:.2,hit:.33,stun:.15,push:.07},
  {name:'Зубр',desc:'Цепная пила · ледяные зубцы',reach:2.12,arc:-.18,damage:31,cost:7,cycle:.28,hit:.46,stun:.25,push:.12},
  {name:'Град',desc:'Автоматический дробовик · серия ледяных импульсов',reach:8.6,arc:.75,damage:52,cost:4,cycle:.29,hit:.29,stun:.43,push:.56},
  {name:'Разлом',desc:'Термограната · волна подлёдного жара',reach:11.4,arc:.86,damage:150,cost:9,cycle:1.28,hit:.38,stun:1.92,push:1.66},
  {name:'Иней',desc:'Полярная взрывчатка · отложенная вспышка',reach:9.1,arc:.83,damage:174,cost:8,cycle:1.09,hit:.33,stun:2.06,push:1.81},
  {name:'Буран',desc:'Базука станции · реактивный импульс',reach:14,arc:.93,damage:188,cost:12,cycle:1.36,hit:.34,stun:2.22,push:1.77}
]
const ranged=id=>id===3||id===5||id>=7&&id<gear.length
export function charges(s,slot=s.fight.slot){
  return slot===3?s.fight.charges:ranged(slot)?s.fight.ammo?.[slot]??0:0
}
export function setCharges(s,slot,amount){
  const count=Math.max(0,Math.min(3,(slot===5?Math.round(amount*1000)/1000:Math.floor(amount))||0))
  if(slot===3)s.fight.charges=count
  else if(ranged(slot))(s.fight.ammo??={})[slot]=count
}
export function initFight(s){
  const legacy=!s.fight
  if(legacy)s.fight={
    slot:-1,owned:Array(gear.length).fill(false),ready:false,charges:0,ammo:{},attack:null,dash:null,guard:false,guardAt:-10,
    chain:0,lastAt:-10,nextDash:0,guardReady:0,invuln:0,
    foes:[],waves:{},serial:0,kills:0,breaks:0,stagger:0,stun:0,broken:0,
    lastBlow:-10,lastHurt:-10,clash:-10,parry:-10,feed:'',until:0,
    danger:0,nextCall:0,fx:[],projectiles:[]
  }
  const f=s.fight
  f.ammo??={}
  f.owned??=[]
  while(f.owned.length<gear.length)f.owned.push(false)
  if((s.journal?.shift||s.exposure||legacy&&s.stage>0)&&!f.owned[0])award(s,0)
  if(s.rescues&&!s.fight.owned[3])award(s,3)
  return s.fight
}
export function equipmentName(s){
  const f=s.fight
  if(!f||!gear[f.slot]||!f.owned[f.slot])return 'пустые руки'
  if(f.slot===5)return gear[5].name+' · пламя '+charges(s).toFixed(1).replace('.',',')+' с'
  return gear[f.slot].name+(ranged(f.slot)?' · заряды '+charges(s)+'/3':'')
}
export const unarmed={name:'Толчок',desc:'Освободить проход',reach:1.75,arc:.16,damage:6,cost:12,cycle:.67,hit:.4,stun:.65,push:1.72}
export const sources=[
  'Под вахтенным журналом в столовой','Ящик верстака после получения реле','Холодильник после анализа пробы 17','Награда за спасение пропавшего',
  'За койками в жилом блоке','Ящик у гусеницы в гараже','Взять ремень с верстака и восстановить лебёдку в буровой','Доставить запись с диктофона из лаборатории в рубку связи','Исследовать фрагменты трёх осколков под микроскопом',
  'Закуток сервисного тоннеля','Посетить мастерскую после победы над большой тварью'
]
const finds=[
  'Под корешком журнала нащупываю зубчатый полумесяц. Кромка тёплая, хотя стол покрыт инеем. Забираю «Скол».',
  'В ящике под верстаком лежит «Гул». На ручке молотка мелом нарисован глаз. На дне ящика раздробленный панцирь в бурой крови.',
  'Под поддоном мерцает серп на цепи. В прозрачных лезвиях, медленно вращаясь, проплывают обрывки мокрых жил. На бирке одно слово — «Венец».',
  'В ладонь ложится незнакомая тяжесть. Под надписью «Вспышка» горят три точки. На полях паспорта приписка от руки. «Кровь замерзает раньше, чем обломки падают на пол».',
  'Пружина за койкой царапает рукав. Из прорехи выпадает «Клык». Светлый, почти невесомый шип. На нём свежий отпечаток молочного зуба.',
  'В тайнике под промасленным брезентом лежит «Прибой». За синим стеклом ходит тёмная волна. Я жду, что на ладонь брызнет вода, а по перчатке пробегает холодное пламя.',
  'Лебёдка дрогнула и вытянула из темноты мешок. На боку пилы выцарапано «Зубр». На зубцах ещё не растаял синий лёд со дна скважины.',
  'Отдаю катушку. Взамен получаю «Град». Словно на задержанном кадре плёнки, под стеклом висят крошечные осколки льда. Слышно, как они стучат по стеклу изнутри.',
  'Три фрагмента сходятся под стеклом в одну тёмную капсулу. От неё идёт жар. В старом журнале Лев обвёл похожий силуэт красным и подписал «Разлом».',
  'В нише тоннеля проступают буквы. «Иней». Стоит коснуться белого свёртка, как на секунду умолкают все трубы. Потом в них с запозданием отзывается моё дыхание.',
  'В мастерской погас свет. Когда он вернулся, на верстаке лежал «Буран». В его синем стекле плывёт маленькая копия той твари, которую мы только что прогнали.'
]
export function award(s,id){
  const f=s.fight
  if(!gear[id]||f.owned[id])return
  f.owned[id]=true
  if(ranged(id))setCharges(s,id,3)
  else {f.slot=id;f.ready=true}
  const name=gear[id].name
  const text=id===0&&s.exposure&&!s.journal.shift?'Среди обломков у моих ног белеет изогнутый осколок. Сжимаю его в ладони. Тёплый, будто в нём ещё ходит кровь. Назову его «Скол».':finds[id]
  s.journal['kit'+id]={title:'Снаряжение · '+name,body:text+'\n\n'+gear[id].desc}
  f.feed='Найдено · '+name+'　['+Math.min(9,id+1)+']';f.until=s.time+4
  s.events.push({sound:'equip',text})
}
export function supply(s,id){
  if(id==='mess'&&s.journal.shift&&!s.fight.owned[0]){
    award(s,0)
    s.dialog.body+='\n\n'+finds[0]
  }
  if(id==='shop'&&!s.fight.owned[1]&&s.stage>=1)
    s.dialog.choices.splice(-1,0,{id:'takeKit:1',label:'Открыть ящик под верстаком · «Гул»'})
  if(id==='cold'&&s.journal.ice&&!s.fight.owned[2])
    s.dialog.choices.splice(-1,0,{id:'takeKit:2',label:'Заглянуть под поддон · «Венец»'})
  const {fight:f,journal:j}=s
  const offer=(action,label)=>s.dialog.choices.splice(-1,0,{id:action,label})
  if(id==='shop'&&s.stage>=1&&!j.belt&&!f.owned[6])offer('winchBelt','Лебёдка · забрать запасной ремень')
  if(id==='drill'&&!f.owned[6]&&j.belt&&s.power)offer('takeKit:6','Восстановить лебёдку и поднять груз · «Зубр»')
  if(id==='radio'&&!f.owned[7]&&j.tape)offer('takeKit:7','Передать запись диктофона связисту · «Град»')
  if(id==='lab'&&!f.owned[8]&&f.kills>=3)offer('takeKit:8','Сопоставить три фрагмента · «Разлом»')
  if(id==='shop'&&!f.owned[10]&&f.breaks>0)offer('takeKit:10','Открыть шкаф начальника смены · «Буран»')
}
