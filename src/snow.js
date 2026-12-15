import * as T from 'three'
import {byId} from './layout.js'
import {roomAt} from './navigation.js'

// Each deck owns a scalar map. Stamps displace vertices and shade the compressed powder.
// The slow erosion pass refills hollows during the storm.
function snowfield(scene,r){
  const mesh=scene.getObjectByName(r.id+' / snow')
  if(!mesh)return
  const side=768,c=document.createElement('canvas')
  c.width=c.height=side
  const g=c.getContext('2d',{alpha:false})
  const depth=new T.CanvasTexture(c)
  depth.generateMipmaps=false
  depth.minFilter=T.LinearFilter
  depth.flipY=false
  let amount={value:0},elapsed=0
  const mat=mesh.material=mesh.material.clone()
  mat.onBeforeCompile=shader=>{
    shader.uniforms.imprint={value:depth}
    shader.uniforms.cover=amount
    shader.uniforms.originXZ={value:new T.Vector2(r.x,r.z)}
    const common='uniform sampler2D imprint; varying vec2 trail; varying float snowWeight;\n'
    shader.vertexShader=common+'uniform vec2 originXZ; uniform float cover;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      trail=(position.xz-originXZ)/12.12+.5;
      snowWeight=1.-smoothstep(.0,.08,position.y);
      transformed.y+=snowWeight*(cover-.043*texture2D(imprint,trail).r);
    `)
    shader.fragmentShader=common+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float printDepth=texture2D(imprint,trail).r;
      float bank=texture2D(imprint,trail+vec2(.002,-.002)).r;
      diffuseColor.rgb*=1.+snowWeight*(.36*bank-1.11*printDepth);
    `)
  }
  function boot(p,fade=1){
    const x=p.x-r.x,z=p.z-r.z
    if(Math.abs(x)>5.92||Math.abs(z)>5.92)return
    if(r.id==='pad'&&x*x+z*z<16)return
    g.save()
    g.globalAlpha=fade
    g.translate((x/12.12+.5)*side,(z/12.12+.5)*side)
    g.rotate(-p.facing)
    g.beginPath();g.ellipse(0,-3.3,5.3,8.65,0,0,Math.PI*2);g.rect(-4.4,4,8.8,6.6);g.clip()
    g.fillStyle='#777';g.fillRect(-6,-12,12,24)
    g.fillStyle='#eee'
    for(let i=0;i<6;i++)g.fillRect(-5,-10+i*3.65,10,2.1)
    g.restore();depth.needsUpdate=true
  }
  function fill(dt,storm){
    amount.value=T.MathUtils.damp(amount.value,storm*.018,.022,dt)
    elapsed+=dt
    if(elapsed>1.45){
      g.fillStyle='rgba(0,0,0,'+(.037+.15*storm)+')'
      g.fillRect(0,0,side,side);depth.needsUpdate=true;elapsed=0
    }
  }
  return {boot,fill,clear(){g.fillStyle='black';g.fillRect(0,0,side,side);depth.needsUpdate=true;amount.value=0}}
}
export function powder(scene){
  const fields={walk:snowfield(scene,byId.walk),pad:snowfield(scene,byId.pad)}
  const last=new WeakMap()
  let restored=false
  const update=(s,p,dt,motion,crew=[])=>{
    const prints=s.air.prints??=[]
    if(!restored){
      for(const pt of prints)fields[pt.room]?.boot(pt,Math.exp((pt.time-s.time)*.066))
      restored=true
    }
    const print=m=>{
      if(!m||m.contact===last.get(m))return
      const previous=last.get(m)
      last.set(m,m.contact)
      if(!m.plant||previous===undefined||!dt)return
      const room=roomAt(m.plant).id
      if(!fields[room])return
      const pt={...m.plant,room,time:s.time}
      fields[room].boot(pt)
      prints.push(pt)
      if(prints.length>88)prints.shift()
    }
    print(motion)
    for(const a of crew)if(a.model.root.visible)print(a.model.motion)
    for(const entry of Object.values(fields))entry?.fill(dt,s.storm)
  }
  update.clear=()=>{restored=false;Object.values(fields).forEach(f=>f?.clear())}
  return update
}
