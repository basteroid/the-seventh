import * as T from 'three'
import {leafData,leafIndex} from './leaf.generated.js'
import {links,byId} from './layout.js'
import {seals,distance} from './navigation.js'
import {canEnter} from './story.js'

function leafGeometry(){
  const raw=Uint8Array.from(atob(leafData),c=>c.charCodeAt(0)), view=new DataView(raw.buffer)
  const pos=[],n=[],c=[],uv=[],color=new T.Color()
  for(let i=0;i<raw.length;i+=12){
    const x=view.getInt16(i,true)*.0001,y=view.getInt16(i+2,true)*.0001,z=view.getInt16(i+4,true)*.0001
    pos.push(x,y,z);uv.push(x/1.49+.5,y/2.54)
    for(let k=6;k<=8;k++)n.push(view.getInt8(i+k)/127)
    color.setHex((raw[i+9]<<16)+(raw[i+10]<<8)+raw[i+11])
    color.multiplyScalar(.7+Math.min(.3,y*.43))
    c.push(color.r,color.g,color.b)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(new Uint16Array(Uint8Array.from(atob(leafIndex),c=>c.charCodeAt(0)).buffer),1))
  for(const [key,arr,size] of [['position',pos,3],['normal',n,3],['color',c,3],['uv',uv,2]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,size))
  return geo
}
function finish(){
  let seed=147
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const plate=document.createElement('canvas');plate.width=512;plate.height=896
  const g=plate.getContext('2d')
  g.fillStyle='#dedfd8';g.fillRect(0,0,512,896)
  for(let i=0;i<9200;i++){
    const x=rand()*512,y=rand()*896,l=rand()
    g.fillStyle=rand()<.4?'#734936':'#141b20'
    g.globalAlpha=rand()**3*.4
    g.fillRect(x,y,1+rand()*2,l**6*49+1)
    if(i%5===0){g.globalAlpha*=.47;g.fillRect(x,y,2+rand()**3*29,.8)}
  }
  g.globalAlpha=.78;g.fillStyle='#34382f';g.font='bold 34px Bahnschrift,Arial'
  g.textAlign='center';g.fillText('▸  │  ◂',256,97)
  for(let i=0;i<9;i++)g.fillRect(190+i*16,110,5,12)
  for(let i=0;i<138000;i++){
    const u=rand(),v=rand()
    g.globalAlpha=.075+rand()*.21
    g.fillStyle=rand()<.69?'#0c1110':'#fafcef';g.fillRect(512*u,v*896,rand()*1.7,.45+rand())
  }
  const map=new T.CanvasTexture(plate)
  return new T.MeshStandardMaterial({metalness:.39,roughness:.65,vertexColors:true,map,bumpMap:map,bumpScale:.0018})
}

export function makeLocks(scene,nav){
  const skin=finish(),geo=leafGeometry(),glass=new T.MeshPhysicalMaterial({color:0x264758,metalness:.12,roughness:.24,opacity:.66,transparent:true,depthWrite:false})
  const pane=new T.BoxGeometry(1.05,.68,.04), beacon=new T.BoxGeometry(.091,.042,.259)
  const openLight=new T.MeshBasicMaterial({color:0x67edb6}),closedLight=new T.MeshBasicMaterial({color:0xff5422})
  const all=[]
  for(let [from,to] of links){
    const seal=seals.find(v=>v.from===from&&v.to===to||v.from===to&&v.to===from)
    if(seal)({from,to}=seal)
    const l=byId[from],r=byId[to]
    if(!seal&&!l.outside&&!r.outside&&!['cold','gen','radio','quarters','shop'].includes(from)&&!['cold','gen','radio','quarters','shop'].includes(to))continue
    const a=seal||!l.outside?l:r,b=a===l?r:l
    const dx=(b.x-a.x)/16,dz=(b.z-a.z)/16
    const x=a.x+dx*6.045,z=a.z+dz*6.045
    const root=new T.Group();root.position.set(x,a.y,z);root.rotation.y=Math.atan2(-dx,-dz)
    scene.add(root)
    const leaves=[]
    for(const i of [-1,1]){
      const group=new T.Group()
      const steel=new T.Mesh(geo,skin),window=new T.Mesh(pane,glass)
      const lamp=new T.Mesh(beacon,openLight);lamp.position.set(.325,1.077,0)
      window.position.y=1.61
      group.add(steel,window,lamp);group.scale.x=-i
      root.add(group)
      const box={x,z,w:dx?.28:1.49,d:dx?1.49:.28,h:2.55,y:a.y,wall:true,sliding:true}
      leaves.push({group,box,i,steel,lamp})
    }
    const aDoor={x,z,y:a.y+1.21,root,leaves,seal,from,to,dx,dz,key:from+'-'+to,open:0,waiting:0,active:false}
    all.push(aDoor)
  }
  function update(game,dt,init=false){
    const {p,s,actors,enemy}=game
    const occupants=[p,...actors.filter(a=>s.npcs[a.id-1].alive&&s.npcs[a.id-1].visible)]
    if(s.creature.active)occupants.push(enemy)
    nav.moving.clear()
    for(const d of all){
      const lock=d.seal&&canEnter(s,d.from,d.to)
      const near=distance(p,d),aside=v=>Math.abs((v.x-d.x)*d.dz-(v.z-d.z)*d.dx)
      const request=occupants.some(v=>distance(v,d)<(v===p?3.05:2.32)&&aside(v)<2.06)
      if(init){
        d.open=lock?0:request?1:s.air?.leaves?.[d.key]??0
        d.active=request&&!lock;d.waiting=0
      }
      if(request)d.waiting=1.65
      else d.waiting=Math.max(0,d.waiting-dt)
      const eerie=s.air?.ajar===d.key&&s.time<s.air.until
      const goal=lock?0:d.waiting>0?1:eerie?.41:0
      const moving=Math.abs(d.open-goal)>.002
      if(moving&&d.active!==(goal>0)&&near<14&&!init){
        s.events.push({sound:goal?'slide':'latch',position:{x:d.x,y:d.y,z:d.z}})
      }
      d.active=goal>0
      const rate=(s.power?1.8:1.29)*(goal>d.open?1:.64)
      d.open+=T.MathUtils.clamp(goal-d.open,-dt*rate,dt*rate)
      const phase=T.MathUtils.smoothstep(d.open,0,1)
      d.root.visible=near<25&&phase<.998
      for(const {group,box,i,steel,lamp} of d.leaves){
        const off=i*(.746+phase*1.52)
        group.position.x=off
        // Front face is the side toward the occupied room. A single shared mesh is reused.
        box.x=d.x-d.dz*off;box.z=d.z+d.dx*off
        lamp.material=lock?closedLight:openLight
        steel.castShadow=near<10;steel.receiveShadow=true
        if(phase<.998)nav.moving.add(box)
      }
    }
  }
  return {all,update}
}
