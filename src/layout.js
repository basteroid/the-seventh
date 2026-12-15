// All positions in metres. The north edge of the survey is -Z.
const plan = [
  ['quarters','Жилой блок', -1,-1],['radio','Рубка связи',0,-1],['med','Медпункт',1,-1],['lab','Лаборатория',2,-1],
  ['shop','Мастерская',-1,0],['mess','Столовая',0,0],['walk','Переход',1,0],['gen','Дизельная',2,0],
  ['garage','Гараж',-1,1],['pad','Вертолётная площадка',0,1],['cold','Холодильник',1,1],['drill','Буровая',2,1],
  ['cave','Подлёдное озеро',1,2],['tunnel','Сервисный тоннель',2,2]
]
export const rooms=plan.map(([id,name,x,z])=>({id,name,x:x*16,z:z*16,w:12,d:12,y:z===2?-3:0,outside:id==='walk'||id==='pad',doors:{n:false,s:false,e:false,w:false}}))
export const byId=Object.fromEntries(rooms.map(r=>[r.id,r]))
export const links=[]
for (const a of rooms) for(const b of rooms){
  if(['lab-gen','cold-cave','pad-cold'].includes(a.id+'-'+b.id)) continue
  if(b.x===a.x+16 && a.z===b.z) {a.doors.e=b.doors.w=true;links.push([a.id,b.id])}
  if(b.z===a.z+16 && a.x===b.x) {a.doors.s=b.doors.n=true;links.push([a.id,b.id])}
}
export const spots=[
  ['quarters','Письмо из дома',-2,-4.75],
  ['mess','Вахтенный журнал',-3.1,-3.25],
  ['radio','Коротковолновая станция',-2.6,-4.8],
  ['med','Негатоскоп',3.3,-4.9],
  ['lab','Микроскоп',3.4,-4.9],
  ['walk','Метеопост',3.1,-3.9],
  ['gen','Щит управления',4.8,-1.8],
  ['shop','Верстак',-4.8,-2.8],
  ['garage','Видеонаблюдение',-4.8,-2.7],
  ['pad','Эвакуационный маяк',3.9,2.4],
  ['cold','Морозильная камера',-4.9,-1.9],
  ['drill','Пульт подъёмника',4.8,1.9],
  ['tunnel','Запорный вентиль',4.65,0],
  ['cave','Кромка воды',-3.95,0],
  ['fuel','Канистра',4.85,3.55,'garage'],
  ['medkit','Аптечка',-3.5,-4.9,'med'],
  ['battery','Батарейки',-4.8,2.8,'quarters'],
  ['hide','Укрытие',2.8,4.7,'cold'],
  ['hide2','Укрытие',-4.8,3.8,'shop'],
  ['tracks','Цепочка следов',-3,3.5,'walk'],
  ['tape','Диктофон',4.8,2.65,'lab'],
  ['log','Регистратор ключей',3.5,-4.95,'radio'],
  ['tea','Термос',3.5,4.7,'mess'],
  ['barricade','Заслонка спуска',2.1,5.25,'drill'],
  ['heater','Калорифер',3.5,4.8,'shop'],
  ['food','Сухой паёк',-4.85,3.1,'mess']
].map(([id,name,x,z,room=id])=>({id,room,name,x:byId[room].x+x,z:byId[room].z+z,y:byId[room].y}))
