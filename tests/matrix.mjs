import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {rooms,spots} from '../src/layout.js'
import {newGame} from '../src/story.js'
import assert from 'node:assert/strict'
const dir='qa/'+(process.argv[2]||'matrix')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
const issues=[],stats=[]
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.on('console',m=>{if(m.type()==='error'){issues.push(m.text());console.log(m.text().slice(-800))}})
  page.on('console',m=>{if(m.type()==='warning')console.log(m.text().slice(-260))})
  page.on('pageerror',m=>{issues.push(m.stack);console.log(m.stack)})
  await page.goto(pathToFileURL('build/THE-SEVENTH.html').href+'?playtest')
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible',{timeout:65000})
  await page.evaluate(s=>{
    const g=window.g=expedition
    g.begin({s})
    g.options.quality=2
    window.render=g.frame.bind(g)
    g.frame=()=>{}
    document.querySelector('#hud').style.visibility='hidden'
    document.querySelector('#telemetry').style.visibility='hidden'
    window.paint=(dt=.016)=>render(dt,new Set(),true)
  },newGame(38))
  const shot=async label=>{
    await page.waitForTimeout(70)
    await page.screenshot({path:dir+'/'+label+'.jpg',quality:92})
    const data=await page.evaluate(()=>{
      const r=g.optics.renderer
      return {draws:r.info.render.calls,tris:r.info.render.triangles,gl:r.getContext().getError(),camera:g.optics.camera.position.toArray()}
    })
    stats.push({label,...data})
    assert.equal(data.gl,0)
    assert(data.camera.every(Number.isFinite))
  }
  for(const [condition,power,storm,flash] of process.argv[3]==='figures'?[]:[['normal',true,.22,false],['outage',false,.48,false],['storm',false,.99,true]]){
    for(const room of rooms){
      await page.evaluate(({room,spot,power,storm,flash})=>{
        const {id,x,z,y}=room
        const base=g.nav.free({x:x-.45,z:z+1.85})
        const yaw=Math.atan2(base.x-spot.x,base.z-spot.z)+.17
        Object.assign(g.p,base,{y,yaw,facing:yaw,pitch:-.116})
        Object.assign(g.s,{room:id,power,storm,flash})
        g.bulk.update(g,0,true)
        for(let i=0;i<6;i++)paint(.46)
      },{room,spot:spots.find(s=>s.id===room.id),power,storm,flash})
      await shot(room.id+'-'+condition)
    }
    console.log(condition,'ok',stats.length)
  }
  for(const [i,reveal] of [.13,.52,1].entries()){
    await page.evaluate(({i,reveal})=>{
      const yaw=Math.PI/2-.13
      Object.assign(g.p,{x:20,z:32.4,y:-3,yaw,facing:yaw,pitch:-.11})
      Object.assign(g.s,{stage:7,room:'cave',flash:true,power:true})
      Object.assign(g.s.creature,{room:'cave',active:true,reveal,state:i===2?'hunt':'watch'})
      Object.assign(g.enemy,{x:16,z:32,y:-3,yaw:-1.64,active:true,stage:7,way:[]})
      for(let j=0;j<20;j++)paint(.08)
    },{i,reveal})
    await shot('organism'+i)
  }
  for(let i=1;i<=5;i++){
    await page.evaluate(i=>{
      Object.assign(g.p,{x:0,z:1.55,y:0,yaw:0,facing:0,pitch:-.116})
      Object.assign(g.s,{room:'mess',flash:false,power:true,dialog:{kind:'talk',person:i}})
      g.s.creature.active=false
      for(const a of g.actors)Object.assign(a,{x:a.id===i?0:4,z:a.id===i?0:-3,y:0,yaw:Math.PI})
      g.s.npcs[i-1].visible=true
      for(let j=0;j<20;j++)paint(.037)
      g.s.dialog=null
    },i)
    await shot('person'+i)
  }
  for(const [i,age] of [.36,.86,1.56].entries()){
    await page.evaluate(age=>{
      Object.assign(g.p,{x:0,z:1.55,y:0,yaw:0,facing:0,pitch:-.116})
      Object.assign(g.s,{time:50,room:'mess',flash:false,power:true,exposure:{x:0,z:0,y:0,yaw:3.14,id:6,at:50-age}})
      Object.assign(g.s.creature,{room:'mess',active:true,reveal:1,state:'hunt'})
      for(const a of g.actors)Object.assign(a,{x:4,z:-3,y:0,yaw:Math.PI})
      for(let j=0;j<12;j++)paint(.05)
      const {camera}=g.optics
      camera.position.set(-.6,1.2,2.4);camera.lookAt(0,1.08,0)
      g.hero.root.visible=false;g.optics.draw(.03,g.s,g.t,g.p,g.options)
    },age)
    await shot('burst'+i)
  }
  await page.evaluate(()=>{delete g.s.exposure})
  const contacts=[]
  for(const a of spots){
    const item=await page.evaluate(a=>{
      g.s.creature.active=false;g.s.dialog=null;g.s.stage=1
      g.s.room=a.room;g.operation=null
      const center=g.nav.free({x:a.x,z:a.z})
      const direction=Math.atan2(center.x-a.x,center.z-a.z)
      Object.assign(g.p,center,{y:a.y,yaw:direction,facing:direction})
      g.s.flash=false;g.s.power=true
      g.bulk.update(g,0,true)
      g.use(a.id)
      let timeout=0
      while(g.operation?.pending&&g.operation.age<.46&&timeout++<210){
        g.operate(1/60,new Set(),false)
        g.characters(1/60,true);g.aim(1/60)
      }
      if(!g.operation||timeout>=210)return [a.id,false]
      paint(.018)
      const hand=g.hero.arms[+g.operation.right].wrist,pt=hand.localToWorld(g.hero.root.position.clone().set(0,-.112,0))
      const op=g.operation
      return [a.id,!!op.contact,Math.hypot(op.goal.x-op.target.x,op.goal.z-op.target.z),pt.distanceTo(op.target)]
    },a)
    if(['mess','tunnel','gen','radio','log','battery','pad','quarters','tracks','cave'].includes(a.id))await shot('hand-'+a.id)
    contacts.push(item)
  }
  console.log('Climate',await page.evaluate(()=>g.optics.climate.name))
  console.log(contacts)
  await writeFile(dir+'/results.json',JSON.stringify({stats,contacts,issues},null,2))
  assert.equal(contacts.filter(a=>a[1]).length,spots.length)
  assert.equal(issues.length,0)
}finally{await browser.close()}
