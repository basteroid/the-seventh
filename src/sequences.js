import * as T from 'three'
import {makeHelicopter} from './airlift.js'
const {smoothstep,clamp}=T.MathUtils

// The station never unloads. All camera cuts use the live cast and weather.
export function setupFlight(scene){
  let helicopter
  const look=new T.Vector3(),arrive=new T.Vector3(-15,12,43),above=new T.Vector3(-.25,4.7,17.8)
  const depart=new T.Vector3(-17,16,57)
  function stop(){if(helicopter)helicopter.root.visible=false}
  function shoot(game,time){
    if(!helicopter)helicopter=makeHelicopter(scene)
    const {s,optics:{camera}}=game
    const went=s.ending.boarded>0
    const a=helicopter.root
    a.visible=true
    const cut=5.9,after=time>cut
    const t=after?(time-cut)/6.7:time/cut
    const u=clamp(t,0,1)
    if(!after){
      a.position.lerpVectors(arrive,above,1-(1-u)**2)
      camera.position.set(4.88-u*1.52,1.35+.48*u,11.86+u*.36)
      a.rotation.set(-.045+Math.sin(time*1.07)*.031,-.74+1.01*u,.09*(1-u),'YXZ')
    }else{
      a.position.lerpVectors(above,depart,u*u)
      a.rotation.set(.052,1.54+.81*u,-.13*Math.sin(u*Math.PI),'YXZ')
      camera.position.set(5.36-u*.74,1.65+u*1.1,13.55)
      if(went) {
        game.actors.forEach((v,i)=>{v.model.root.visible=false;game.shade[i+1].visible=false})
        if(s.plan!=='stay'){game.hero.root.visible=false;game.shade[0].visible=false}
      }
    }
    a.position.y+=Math.sin(time*2.7)*.09
    look.copy(a.position)
    look.y-=.53+(after?.97:1.04)*(1-u)
    camera.lookAt(look)
    if(!game.options.calm)camera.rotateZ(.002*Math.sin(time*29))
    camera.updateMatrixWorld()
    scene.fog.density=.027+s.storm*.018
    helicopter.update(time)
    const dark=Math.max(1-smoothstep(time,0,.62),1-smoothstep(Math.abs(time-cut),.05,.48),smoothstep(time,11.5,12.55))
    return {gain:.12+.88*Math.sin(.31+Math.PI*time/15),dark}
  }
  return {shoot,stop}
}
export function shotKind(s){
  const title=s.dialog?.title||''
  if(title.startsWith('Два голоса')&&s.room==='gen')return 'mirror'
  if(s.room==='cave'&&s.stage===7&&['Обратный клапан закрыт','Открытая скважина'].includes(title))return 'water'
  return ''
}
export function sceneShot(game,kind,elapsed){
  const {s,optics:{camera},p}=game
  const water=kind==='water'
  const a=water?game.enemy:game.actors[s.twin-1]
  const u=game.options.calm?.8:smoothstep(elapsed,0,8)
  const eye=new T.Vector3(a.x,a.y+(water?1.18:1.59),a.z)
  const forward=new T.Vector3(-Math.sin(a.yaw),0,-Math.cos(a.yaw))
  const side=new T.Vector3(-forward.z,0,forward.x)
  const pos=eye.clone().addScaledVector(forward,water?3.7-u*.65:2.05-u*.51)
  pos.y+=water?-.5:.046
  pos.addScaledVector(side,water?.32:-.32+.21*u)
  if(!water&&game.nav.hit(pos.x,pos.z,.14,pos.y,.1)){
    pos.set(p.x,p.y+1.6,p.z)
  }
  if(water){
    // Cut across the long axis of the ice cathedral, facing west.
    pos.set(a.x+3.4-u*.32,a.y+1.1+u*.25,a.z+1.6-.61*u)
    eye.z+=1.52
    eye.y-=.04
  }else{
    eye.addScaledVector(side,.77)
    eye.y-=.24
  }
  game.hero.root.visible=false;game.shade[0].visible=false
  camera.position.copy(pos);camera.lookAt(eye)
  camera.updateMatrixWorld()
  if(water) {
    game.scene.fog.color.setHex(0x152733)
    game.scene.environmentIntensity=.27
  }
}
export function speech(s,options){
  if(!options.voices||options.muted||!options.volume||!globalThis.speechSynthesis)return
  const d=s.dialog
  if(!d)return
  const call=shotKind(s)==='mirror'
  if(!call&&d.kind!=='talk'&&d.kind!=='radio')return
  const source=call?s.twin:s.npcs[d.person-1]?.person??3
  const voices=speechSynthesis.getVoices().filter(v=>v.localService&&/^ru[-_]/i.test(v.lang))
  // Use only a local voice. No text is sent to any speech service.
  if(!voices.length)return
  const lines=call||d.kind==='radio'?d.body.split('\n').filter(l=>l.startsWith('—')).join(' '):d.body
  if(!lines.trim())return
  const word=new SpeechSynthesisUtterance(lines)
  const male=![2,4].includes(source)
  word.voice=voices.find(v=>(male?/Pavel|Dmitry|Павел/i:/Irina|Ирина|Elena/i).test(v.name))||voices[0]
  word.lang=word.voice.lang
  word.rate=[.93,.91,1.05,.87,1.03,.96][source];word.pitch=[.97,.91,1.04,.8,1.1,.94][source]
  word.volume=options.volume*.83
  speechSynthesis.speak(word)
}

