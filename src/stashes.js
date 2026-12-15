import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {byId} from './layout.js'
import {distance} from './navigation.js'
import {gear} from './gear.js'

// A small, worn transit case with a striped lid. It is not marked through
// bulkheads or across the room. One shared mesh for all three positions.
export function stashes(scene,nav){
  const parts=[]
  function part(x,y,z,w,h,d,color,angle=0){
    const geometry=new T.BoxGeometry(w,h,d)
    geometry.rotateY(angle);geometry.translate(x,y,z)
    const rgb=new T.Color(color),colors=[]
    for(let i=0;i<geometry.attributes.position.count;i++)colors.push(rgb.r,rgb.g,rgb.b)
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));parts.push(geometry)
  }
  part(0,.146,0,.68,.263,.421,0x405655)
  part(0,.28,0,.702,.064,.445,0x869683)
  for(const x of [-.29,.29]){
    part(x,.175,0,.047,.31,.456,0x262a28)
    part(x,.238,.231,.064,.116,.026,0xd99042)
  }
  for(let i=-2;i<=2;i++)part(i*.082,.315,0,.045,.009,.31,0xffb051,.38)
  part(0,.229,.226,.183,.042,.032,0x171d1e)
  part(0,.162,.213,.062,.032,.006,0xff5d19)
  const shape=mergeGeometries(parts)
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.55,emissive:0x100b06})
  const boxes=[[4,'quarters',1.73,-4.88,'Футляр за койкой'],[5,'garage',-3.74,1.51,'Ящик у гусеницы'],[9,'tunnel',-3.72,4.76,'Сухая ниша']].map(([slot,room,dx,dz,name])=>{
    const b=byId[room],v={x:b.x+dx,z:b.z+dz}
    const at=nav.hit(v.x,v.z,.43)?nav.free(v):v
    const m=new T.Mesh(shape,mat);m.position.set(at.x,b.y,at.z)
    m.rotation.y=Math.atan2(-dx,-dz);scene.add(m)
    return {...at,y:b.y,room,slot,name,id:'case'+slot,m}
  })
  function update(g,point){
    for(const c of boxes){
      c.m.visible=!g.s.fight.owned[c.slot]&&distance(g.p,c)<11
      if(!point||!c.m.visible||distance(g.p,c)>3.1)continue
      if(nav.visible({x:g.p.x,y:g.p.y+1.24,z:g.p.z},{x:c.x,y:c.y+.36,z:c.z},.03))
        point(c.id,c.name,c,.48)
    }
  }
  function open(g,id){
    const c=boxes.find(v=>v.id===id)
    if(!c||g.s.fight.owned[c.slot]||distance(c,g.p)>2.34)return false
    const item=gear[c.slot]
    g.s.dialog={kind:'panel',title:c.name,body:'Номер на пломбе затёрт. Внутри вырезано одно гнездо. На крышке короткая надпись.\n\n«'+item.name+'» · '+item.desc,choices:[
      {id:'takeKit:'+c.slot,label:'Забрать «'+item.name+'»'},{id:'close',label:'Оставить на месте'}]}
    return true
  }
  return {boxes,update,open}
}
