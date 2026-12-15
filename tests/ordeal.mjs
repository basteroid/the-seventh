import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {newGame,interact,act} from '../src/story.js'
import assert from 'node:assert/strict'
const dir='qa/v3/ordeal'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1920,height:1080}})
const errors=[]
page.on('pageerror',err=>{errors.push(err.stack);console.log(err.stack)})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const capture=!process.argv.includes('--timing')
const photo=async key=>capture&&page.screenshot({path:dir+'/'+key+'.jpg',quality:94})
const get=()=>page.evaluate(()=>expedition.s)
function setup(seed){
  const s=newGame(seed)
  function use(id,...choices){
    interact(s,id)
    for(const choice of choices)act(s,choice)
    if(s.dialog)act(s,'close')
  }
  use('mess')
  for(const n of s.npcs.filter(n=>n.room==='mess'))use(n.id)
  use('shop','relay');use('gen','section:'+s.section,'bus:'+s.bus,'respond:help')
  use('heater');use('med','thaw');use('lab')
  assert.equal(s.stage,3)
  s.room='mess';s.events=[]
  return s
}
async function pick(action){
  const d=(await get()).dialog
  const i=d.choices.findIndex(c=>c.id===action)
  assert(i>=0,action+' '+JSON.stringify(d))
  await page.locator('#actions button').nth(i).click()
}
async function station(mode){
  const s=setup(38)
  const id=mode==='blood'?6:2
  for(const n of s.npcs){
    n.room=n.id===id||n.id===3?'mess':n.id===1?'gen':'radio';n.next=300;n.follow=false
  }
  if(mode==='dead'){const n=s.npcs[id-1];n.alive=n.visible=false;n.task='lost'}
  if(mode==='attack'){s.npcs[2].stress=93;s.npcs[2].trust=8}
  await page.evaluate(({s,id})=>{
    const g=window.g=expedition
    g.begin({s})
    Object.assign(g.p,{x:0,z:1.55,yaw:0,facing:0,pitch:-.112,vx:0,vz:0})
    const a=g.actors[id-1]
    Object.assign(a,{x:0,y:0,z:0,yaw:Math.PI,way:[],job:'mess',next:g.t+30})
    Object.assign(g.actors[2],{x:.63,z:2.82,y:0,yaw:.28,job:'mess',way:[],next:g.t+30})
    g.sightAt=0
  },{s,id})
  await page.waitForTimeout(630)
  await page.keyboard.press('e')
  if(mode!=='dead'){
    await pick('ask:'+id+':exam')
    await pick(mode==='blood'||mode==='cancel'?'test:'+id+':blood':'ask:'+id+':wrist')
  }
  if(mode==='blood')await photo('consent')
  const kind=mode==='blood'||mode==='cancel'?'blood':mode==='dead'?'post':'inspect'
  await pick('commit:'+id+':'+kind)
  await page.waitForFunction(()=>g.s.exam)
  await page.keyboard.down('Space')
}
try{
  await page.goto(pathToFileURL('build/THE-SEVENTH.html').href+'?playtest')
  await page.getByText('Настройки',{exact:true}).click()
  await page.locator('[data-field=quality]').selectOption('2')
  await page.keyboard.press('Escape')
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible',{timeout:90000})
  await station('cancel')
  await page.waitForFunction(()=>g.s.exam?.progress>.55)
  await page.keyboard.up('Space');await page.waitForTimeout(790)
  assert(!(await get()).exam)
  assert.equal((await get()).blades,1)
  await page.keyboard.press('g');await page.waitForTimeout(420)
  assert((await get()).heat);await photo('heat')
  console.log('cancel / resources / burner OK')
  await station('attack')
  await page.waitForFunction(()=>g.s.exam?.progress>3.64||!g.s.exam)
  console.log('Witness',await page.evaluate(()=>[g.s.exam,g.s.npcs[2].stress,g.actors[2].x,g.actors[2].z,g.sight[3]]))
  await page.waitForFunction(()=>!g.s.exam,{},{timeout:13000})
  await page.keyboard.up('Space')
  console.log('Interruption', (await get()).injuries)
  await photo('attack')
  assert((await get()).injuries.includes('рассечена бровь'))
  await station('dead')
  await page.waitForFunction(()=>g.s.exam?.progress>4)
  await photo('post')
  await page.waitForFunction(()=>!g.s.exam)
  await page.keyboard.up('Space')
  assert((await get()).npcs[1].mem.autopsy)
  console.log('post OK')
  await station('blood')
  await page.waitForFunction(()=>g.s.exam?.progress>5.85)
  await photo('test')
  await page.evaluate(()=>{
    window.samples=[]
    let prev=performance.now()
    const sample=t=>{
      if(t>prev)samples.push(t-prev)
      prev=t
      if(samples.length<264)requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.waitForFunction(()=>g.s.exposure&&g.s.time-g.s.exposure.at>.08)
  await page.keyboard.up('Space')
  await photo('shock')
  await page.waitForFunction(()=>g.s.time-g.s.exposure.at>1.21)
  await photo('manifest')
  await page.waitForFunction(()=>samples.length>=264)
  const timing=await page.evaluate(()=>{
    const list=[...samples].sort((a,b)=>a-b)
    const gl=g.optics.renderer.getContext()
    return {fps:1000*list.length/list.reduce((a,b)=>a+b),p95:list[Math.floor(.95*list.length)],peak:list.at(-1),frames:list.length,gl:gl.getError(),width:gl.drawingBufferWidth}
  })
  console.log(capture?'event pacing with screenshot readback':'event pacing',timing)
  assert.equal(timing.gl,0)
  assert((await get()).npcs[5].exposed)
  assert((await get()).npcs[2].mem.hurt)
  assert((await get()).bloodstains.length>=2)
  await page.keyboard.press('F5')
  const at=(await get()).exposure.at
  await page.reload()
  await page.getByText('Продолжить',{exact:true}).click()
  await page.waitForSelector('#hud:visible',{timeout:90000})
  assert.equal((await get()).exposure.at,at)
  assert((await get()).npcs[5].exposed)
  await page.evaluate(()=>{
    const g=window.g=expedition
    Object.assign(g.p,{x:-15,y:0,z:1,facing:0,yaw:0})
    g.s.room='shop';g.s.hidden=true
  })
  await page.waitForTimeout(700);await photo('hidden')
  await page.keyboard.press('f');assert(!(await get()).flash)
  assert.deepEqual(errors,[])
  await writeFile(dir+(capture?'/data.json':'/timing.json'),JSON.stringify({timing,errors},null,2))
  console.log('save / reload / concealment OK')
}catch(err){await photo('failure');throw err}
finally{await browser.close()}
