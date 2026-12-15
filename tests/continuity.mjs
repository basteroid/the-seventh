import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import {newGame,interact,act} from '../src/story.js'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1440,height:810}})
page.setDefaultTimeout(50000)
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const saveShot=async key=>page.screenshot({path:'qa/v3/'+key+'.jpg',quality:94})
const scene=async()=>page.evaluate(()=>expedition.s)
const snap=async key=>{await page.waitForTimeout(425);await saveShot(key)}
try{
  await page.goto(pathToFileURL('qa/v3/compare.html').href)
  for(const button of await page.locator('nav button').all()){
    await button.click()
    await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
    assert(await page.evaluate(()=>[...document.images].every(img=>img.naturalWidth===1920)))
  }
  await page.locator('button').first().click()
  await page.locator('input').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('input').inputValue(),'49')
  await saveShot('comparison')
  console.log('Slider + eight screenshot pairs OK')
  // Deliberately test the GPU-independent weather fallback on this page.
  await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}))
  await page.goto(pathToFileURL('build/THE-SEVENTH.html').href+'?playtest')
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible')
  const old=JSON.parse(await readFile('qa/before/entry.json','utf8'))
  await page.evaluate(s=>expedition.begin({s}),old)
  await page.waitForFunction(()=>expedition.s.npcs.every(n=>n.mind))
  assert.equal(await page.evaluate(()=>expedition.optics.climate.name),'CPU')
  console.log('Legacy story + CPU weather fallback OK')
  const s=newGame(39)
  function use(id,...choices){
    interact(s,id)
    for(const choice of choices)act(s,choice)
    if(s.dialog)act(s,'close')
  }
  use('mess');use(1);use(2);use('shop','relay')
  use('gen','section:'+s.section,'bus:'+s.bus,'respond:help')
  use('heater');use('med','thaw');use('lab')
  assert.equal(s.stage,3)
  s.room='mess'
  for(const n of s.npcs.slice(0,2)){n.room='mess';n.next=s.time+120;n.task='wait'}
  await page.evaluate(s=>{
    const g=expedition
    g.begin({s})
    const a=g.actors[0]
    Object.assign(g.p,{x:a.x,y:0,z:a.z+1.53,yaw:0,facing:0})
  },s)
  await page.waitForFunction(()=>expedition.current?.id===1)
  await page.waitForTimeout(475)
  await page.keyboard.press('e')
  async function pick(id){
    const d=(await scene()).dialog,i=d.choices.findIndex(c=>c.id===id)
    assert(i>=0,id+' missing '+JSON.stringify(d))
    await page.locator('#actions button').nth(i).click()
  }
  await pick('circle:1:open')
  await snap('council')
  await pick('circle:1:hear')
  await pick('circle:1:next')
  assert.notEqual((await scene()).dialog.person,1)
  await snap('response')
  while((await scene()).discussion)await pick('circle:1:next')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#hud:visible')
  await page.keyboard.press('F5')
  const identity=await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem('seventh.manual')).s
    return [s.seed,s.twin,s.labOriginal,s.stage,s.air.visits.mess,JSON.stringify(s.npcs.map(n=>n.mind.facts))]
  })
  await page.reload()
  await page.getByText('Продолжить',{exact:true}).click()
  await page.waitForSelector('#hud:visible')
  const got=await scene()
  assert.deepEqual([got.seed,got.twin,got.labOriginal,got.stage,got.air.visits.mess,JSON.stringify(got.npcs.map(n=>n.mind.facts))],identity)
  console.log('Council, witness reply and save/reload OK',identity.slice(0,5))
  // Exercise an actual frosted window at a fixed moment of its movement.
  await page.evaluate(()=>{
    const g=expedition,w=g.world.windows.findIndex(w=>w.room==='mess')
    if(w<0)throw Error('Missing window surface')
    const glass=g.world.windows[w]
    const x=glass.x+Math.sin(glass.yaw)*2.65,z=glass.z+Math.cos(glass.yaw)*2.65
    Object.assign(g.p,{x,z,yaw:glass.yaw,facing:glass.yaw,pitch:.065})
    Object.assign(g.s.air,{last:g.s.time-1.6,window:w,flip:1,next:g.s.time+60})
  })
  await snap('pane')
  assert.equal(await page.evaluate(()=>expedition.optics.renderer.getContext().getError()),0)
  assert.deepEqual(errors,[])
} catch(e){await saveShot('continuity-failure');throw e}
finally{await browser.close()}
