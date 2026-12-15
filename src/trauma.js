import * as T from 'three'
import {distance,floorAt} from './navigation.js'
const {min,max,sin,cos}=Math
const smooth=T.MathUtils.smoothstep

// One shared, irregular deposit with capillary edges, small satellites and clear gaps.
function traceMaterial(){
  const c=document.createElement('canvas');c.width=c.height=384
  const g=c.getContext('2d')
  let seed=80751
  const rand=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
  g.translate(192,192)
  for(let k=0;k<1230;k++){
    const a=rand()*6.283,r=rand()**1.84,l=rand()
    const size=k<70?9+22*l:1+l**3*6
    const radius=(k<70?87:163)*r
    g.fillStyle=k%9?'#5c060a':'#871617';g.globalAlpha=.6+rand()*.38
    g.beginPath();g.ellipse(cos(a)*radius,sin(a)*radius*.84,size*(1.15+.93*r),size*.69,a,0,6.29);g.fill()
  }
  g.globalAlpha=.99;g.fillStyle='#38050a';g.beginPath();g.ellipse(-5,-6,53,48,.31,0,6.29);g.fill()
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({map,transparent:true,roughness:.18,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
}

export function evidenceFX(scene){
  const pool=traceMaterial(),surface=new T.PlaneGeometry(1,1)
  const patches=Array.from({length:14},()=>{
    const m=new T.Mesh(surface,pool);m.visible=false;m.rotation.x=-Math.PI*.5;m.receiveShadow=true;scene.add(m);return m
  })
  const steel=new T.MeshStandardMaterial({color:0x9ca5a5,metalness:.76,roughness:.3})
  const red=new T.MeshStandardMaterial({color:0x7f0710,roughness:.12,metalness:.16})
  const glow=new T.MeshStandardMaterial({color:0x887060,emissive:0xff4617,emissiveIntensity:0})
  const kit=new T.Group();scene.add(kit)
  function shape(geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z);kit.add(m);return m
  }
  const bowl=shape(new T.LatheGeometry([[0,-.015],[.081,-.015],[.095,.006],[.101,.022],[.107,.023],[.107,.027],[.097,.027],[.085,.002],[0,.002]].map(p=>new T.Vector2(...p)),38),steel)
  const sample=shape(new T.CylinderGeometry(.085,.084,.008,32),red,0,.009)
  const tip=shape(new T.TorusGeometry(.026,.0026,6,25,Math.PI*1.63),glow,.017,.024)
  const cable=shape(new T.CylinderGeometry(.003,.003,.169,6),glow,.113,.034)
  cable.rotation.z=1.44
  const cuff=shape(new T.CylinderGeometry(.012,.012,.097,8),steel,.178,.044)
  cuff.rotation.z=1.44
  const drop=shape(new T.SphereGeometry(.009,10,8),red)
  const plume=new T.Group();scene.add(plume)
  const flame=new T.Mesh(new T.SphereGeometry(.048,9,6),new T.MeshBasicMaterial({color:0xff9a27,toneMapped:false}))
  plume.add(flame)
  const unit=new T.Vector3(),pose=new T.Quaternion(),tmp=new T.Matrix4(),scale=new T.Vector3()
  const spray=new T.InstancedMesh(new T.SphereGeometry(1,5,4),red,148)
  spray.frustumCulled=false;scene.add(spray)
  const particles=Array.from({length:148},(_,i)=>({
    angle:i*2.399963,reach:1+3.1*Math.sin(i*12.61)**2,height:.54+3*Math.sin(i*3.436)**2,
    origin:.65+Math.sin(7*i)**2*.81,delay:(i%4)*.154,size:.008+.026*Math.sin(i*15)**8
  }))
  const update=g=>{
    const {s,p,gripPoint}=g
    const e=s.exam
    kit.visible=!!(e&&gripPoint&&e.kind==='blood')
    if(kit.visible){
      const frac=e.progress/e.total
      kit.position.copy(gripPoint)
      kit.position.y-=.107;kit.rotation.y=p.facing
      kit.position.x+=cos(p.facing)*.118;kit.position.z-=sin(p.facing)*.118
      sample.scale.setScalar(max(.04,smooth(frac,.26,.56)))
      tip.position.y=.024+.07*(1-smooth(frac,.62,.97))
      cable.position.y=tip.position.y+.01
      cuff.position.y=tip.position.y+.02
      glow.emissiveIntensity=smooth(frac,.51,.84)*3.9
      const u=(e.progress*2.26)%1
      drop.visible=frac>.23&&frac<.79
      drop.position.set(-.04,.139-.132*u*u,.015)
      drop.scale.y=1+.8*u
      bowl.rotation.z=sin(g.t*8)*.026
    }
    plume.visible=!!(s.heat&&g.hero.root.visible)
    if(plume.visible){
      g.hero.arms[1].wrist.localToWorld(flame.position.set(0,-.12,-.15))
      flame.scale.set(.62,1.36+.44*sin(17*g.t),.62)
    }
    for(let i=0;i<patches.length;i++){
      const m=patches[i],pt=s.bloodstains[i]
      m.visible=!!pt&&distance(pt,p)<13
      if(!m.visible)continue
      m.position.set(pt.x,floorAt(pt.x,pt.z)+.018,pt.z)
      m.rotation.z=pt.x*19+pt.z*3
      m.scale.setScalar(pt.r*(.4+1.57*smooth(s.time-pt.at,0,2.1)))
    }
    const burst=s.exposure,age=burst?s.time-burst.at:100
    spray.visible=age<1.88&&distance(p,burst)<14
    if(spray.visible){
      let count=0
      for(const q of particles){
        const t=age-q.delay
        if(t<0)continue
        const height=q.origin+t*(q.height-5*t)
        if(height<.03)continue
        const x=burst.x+cos(q.angle)*t*q.reach,z=burst.z+sin(q.angle)*t*q.reach
        if(g.nav.hit(x,z,.01,burst.y+height,.01)?.wall)continue
        unit.set(x,burst.y+height,z)
        scale.set(q.size,q.size*(1+t*3),q.size)
        tmp.compose(unit,pose,scale)
        spray.setMatrixAt(count++,tmp)
      }
      spray.count=count;spray.instanceMatrix.needsUpdate=true
    }
  }
  update.warm=[kit,plume,spray,patches[0]]
  return update
}
