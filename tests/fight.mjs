import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {checkpoint} from './encounter.js'
import {award} from '../src/gear.js'
import assert from 'node:assert/strict'
const dir='qa/action/'
await mkdir(dir,{recursive:true})
const uncapped=process.argv.includes('--uncapped')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader',...(uncapped?['--disable-frame-rate-limit','--disable-gpu-vsync']:[])]})
const page=await browser.newPage({viewport:{width:1920,height:1080}})
const errors=[]
page.setDefaultTimeout(20000)
page.on('pageerror',err=>{errors.push(err.stack);console.log(err.stack.slice(0,600))})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-800))}})
const shot=name=>page.screenshot({path:dir+name+'.jpg',quality:94})
const key=k=>page.keyboard.press(k)
const state=()=>page.evaluate(()=>g.s.fight)
const delay=n=>page.waitForTimeout(n)
try{
  const blank=await page.evaluate(async()=>{
    const raf=()=>new Promise(r=>requestAnimationFrame(r))
    const t=await raf()
    for(let i=0;i<89;i++)await raf()
    return 90000/((await raf())-t)
  })
  console.log('Blank page',blank)
  await page.goto(pathToFileURL(process.argv.includes('--release')?'build/standard/THE-SEVENTH.html':'build/THE-SEVENTH.html').href+'?playtest')
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible',{timeout:90000})
  const base=checkpoint(38,3)
  for(const n of base.npcs){n.room='gen';n.next=600}
  base.room='radio';base.events=[]
  await page.evaluate(s=>{
    const g=window.g=expedition
    g.options.quality=2
    window.enter=(s)=>{
      g.begin({s:structuredClone(s)})
      Object.assign(g.p,{x:0,z:-13.55,y:0,yaw:0,facing:0,pitch:-.199,vx:0,vz:0})
    }
    enter(s)
  },base)
  await page.waitForFunction(()=>g.s.fight.foes.length)
  await delay(240);await shot('radio')
  assert((await state()).owned[0])
  await page.waitForFunction(()=>g.s.fight.warning)
  await shot('leap')
  await page.keyboard.down('q')
  await page.waitForFunction(()=>g.s.fight.kills>0,null,{timeout:6500})
  await page.keyboard.up('q')
  await shot('survived')
  console.log('Radio encounter',await page.evaluate(()=>[g.s.health,g.s.fight.kills,g.s.bloodstains.length]))
  await key('F5')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['seventh.manual']).s.fight.kills),1)
  await key('Tab');await shot('bag');await key('Escape')
  // Only for the visual test. Acquisition through normal choices has separate coverage.
  for(let i=0;i<11;i++)award(base,i)
  base.fight.slot=0;base.fight.waves.radio=true;base.events=[]
  await page.evaluate(s=>{
    window.full=s
    window.restart=()=>enter(full)
    const frame=g.frame.bind(g)
    g.frame=(dt,keys,freeze)=>{
      frame(dt,keys,freeze||!!window.hold)
      const f=g.s.fight
      if(window.captureAt&&window.captureAt(f))window.hold=true
    }
    restart()
  },base)
  for(const slot of [5,6,3,7,8,9,10]){
    await page.evaluate(()=>{window.captureAt=null;window.hold=false;restart()})
    await key('b')
    await page.waitForFunction(()=>g.s.fight.foes.length===1)
    for(let i=0;i<Math.max(1,slot-7);i++)await key(String(Math.min(9,slot+1)))
    assert.equal((await state()).slot,slot)
    await page.evaluate(slot=>{
      const a=g.s.fight.foes[0]
      Object.assign(a,{x:g.p.x,z:g.p.z-(slot===6?1.64:3.26),yaw:Math.PI,born:g.s.time+2})
      window.captureAt=f=>{
        const dt=stamp=>stamp!=null&&g.s.time-stamp>.095
        return slot===5?dt(f.flame?.at):slot===6?dt(f.foes[0]?.deadAt):slot<8?dt(f.bolt?.at):dt(f.blast?.at)
      }
    },slot)
    await page.mouse.down()
    await page.waitForFunction(()=>window.hold,null,{timeout:5200})
    await page.mouse.up()
    await shot('weapon'+slot)
    const f=await state()
    console.log('slot',slot,'hp',f.foes[0].hp,'charges',f.ammo[slot]??f.charges,'sever',f.foes[0].sever)
    assert(f.foes[0].hp<61)
    if(slot===6||slot>=8)assert(f.foes[0].sever)
  }
  await page.evaluate(()=>{window.hold=false;window.captureAt=null;restart()})
  for(const slot of [4,5,9]){
    const c=await page.evaluate(slot=>{
      const c=g.stashes.boxes.find(v=>v.slot===slot)
      g.s.fight.owned[slot]=false
      const u=Math.atan2(c.x-(slot===9?32:-16),c.z-(slot===4?-16:slot===5?16:32))
      const pos=g.nav.free({x:c.x-1.42*Math.sin(u),z:c.z-1.42*Math.cos(u)})
      const yaw=Math.atan2(pos.x-c.x,pos.z-c.z)
      Object.assign(g.p,{...pos,y:c.y,yaw,facing:yaw,pitch:-.38})
      if(slot===9)g.s.fight.waves.tunnel=true
      return {id:c.id,x:c.x,z:c.z}
    },slot)
    await delay(230)
    await shot('case'+slot)
    const current=await page.evaluate(()=>g.current)
    console.log('cache',c,current)
    assert.equal(current?.id,c.id)
    await key('e');await page.waitForSelector('#actions button')
    await key('1');await key('Escape')
    assert((await state()).owned[slot])
  }
  await page.evaluate(()=>{
    restart()
    Object.assign(g.s.creature,{room:'radio',state:'watch',active:true,next:g.s.time+90,contact:0})
    Object.assign(g.enemy,{x:0,z:-16.79,y:0,yaw:Math.PI,active:true,way:[],next:0})
  })
  await page.waitForFunction(()=>g.s.creature.prey===0&&g.s.creature.state==='hunt')
  await shot('watch')
  await key('2')
  await page.waitForFunction(()=>g.s.creature.contact>0)
  await page.keyboard.down('q')
  await page.waitForFunction(()=>g.s.fight.breaks>0,null,{timeout:9400})
  await page.keyboard.up('q')
  await shot('retreat')
  assert.equal(await page.evaluate(()=>g.s.creature.state),'retreat')
  console.log('Big enemy repelled in radio')
  const runs=[]
  for(const quality of [2,1]){
  const perf=await page.evaluate(async quality=>{
    g.options.quality=quality
    restart()
    function add(i){
      return {x:(i-1)*1.3,y:0,z:-16.43,yaw:Math.PI,id:i+1,uid:300+i,way:[],next:0,hp:99,windAt:null,ready:99,stun:0,hurt:-1,speed:0,born:g.s.time+9,seenAt:g.s.time}
    }
    g.s.fight.foes=[0,1,2].map(add)
    const gl=g.optics.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    const raf=()=>new Promise(r=>requestAnimationFrame(r))
    const times=[],samples=[],ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const draw=g.frame
    let probe=false
    g.frame=(...args)=>{
      if(!probe||!ext)return draw(...args)
      const q=gl.createQuery()
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      draw(...args)
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      samples.push(q)
    }
    let t=await raf()
    for(let i=0;i<186;i++){
      const s=g.s,f=s.fight
      f.slot=5
      f.flame={at:s.time,x:0,y:1.04,z:-17.44}
      if(i%12===0)f.fx=[{at:s.time,x:0,y:.62,z:-16.43,floor:0,heavy:true,sever:true,slot:6}]
      probe=i>10&&i<176&&i%6===0
      const now=await raf()
      if(i>=6)times.push(now-t)
      t=now
    }
    g.frame=draw
    const gpuTimes=[]
    for(const q of samples){
      if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))gpuTimes.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
      gl.deleteQuery(q)
    }
    return {gpuMs:gpuTimes.length?gpuTimes.reduce((a,b)=>a+b)/gpuTimes.length:null,gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),fps:1000*times.length/times.reduce((a,b)=>a+b),p95:times.sort((a,b)=>a-b)[171],res:[gl.drawingBufferWidth,gl.drawingBufferHeight],gl:gl.getError()}
  },quality)
  runs.push(perf)
  await shot(quality===2?'stress':'medium')
  console.log('Combat performance',perf)
  assert(!perf.gl)
  }
  await writeFile(dir+(uncapped?'throughput':'combat')+'.json',JSON.stringify({blank,runs},null,2))
  assert.deepEqual(errors,[])
}finally{
  await shot('final').catch(()=>{})
  await browser.close()
}
