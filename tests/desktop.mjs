import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
let page
try{
  page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(60000)
  const errors=[]
  page.on('console',m=>{console.log(m.type(),m.text().slice(0,2000));if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',m=>{console.log(m.stack);errors.push(m.message)})
  await page.goto(pathToFileURL('build/THE-SEVENTH.html').href+'?playtest')
  const shot=async n=>{await page.waitForTimeout(500);await page.screenshot({path:'art/'+n+'.jpg',quality:94})}
  const press=async k=>{await page.keyboard.press(k);await page.waitForTimeout(130)}
  const start=()=>page.getByText('Новая игра',{exact:true}).click()
  const run=fn=>page.evaluate(fn)
  await page.waitForTimeout(1400);await shot('menu')
  console.log('Local speech',await run(()=>speechSynthesis.getVoices().filter(v=>v.localService&&v.lang.startsWith('ru')).map(v=>v.name)))
  await page.getByText('Настройки',{exact:true}).click()
  await shot('settings')
  await press('Escape')
  await start()
  await page.waitForSelector('#hud:visible')
  await shot('intro')
  console.log('actual web audio',await run(()=>!!window.AudioContext))
  await press('m');await shot('map');await press('m')
  await page.keyboard.down('w');await page.waitForTimeout(1180);await page.keyboard.up('w')
  await shot('moved')
  console.log(await run(()=>[expedition.p,expedition.current,expedition.s.stage]))
  await press('f');await press('c')
  await press('F5');await press('p');await shot('pause')
  await page.getByText('Загрузить',{exact:false}).first().click()
  await press('1')
  await page.waitForSelector('#hud:visible')
  assert.equal(await run(()=>expedition.s.flash&&expedition.p.crouch),true)
  await page.reload()
  await page.getByText('Продолжить',{exact:true}).click()
  await page.waitForSelector('#hud:visible')
  assert.equal(await run(()=>expedition.s.flash&&expedition.p.crouch),true)
  await press('c');await press('f')
  await press('r'); await shot('radio');await press('Escape')
  await press('j');await shot('notes');await press('j')
  await press('Tab');await shot('bag');await press('Tab')
  await run(()=>{const g=expedition;Object.assign(g.p,{x:-3,z:-1.6,yaw:0,facing:0})})
  await page.waitForTimeout(400)
  await press('e');await page.waitForFunction(()=>!expedition.operation?.pending);await shot('log')
  console.log('journal',await run(()=>expedition.s.journal.shift))
  assert.ok(await run(()=>!!expedition.s.journal.shift))
  await press('Escape')
  await run(()=>{const g=expedition,a=g.actors.find(a=>g.s.npcs[a.id-1].room==='mess');Object.assign(g.p,{x:a.x,z:a.z+1.6,yaw:0,facing:0})})
  await page.waitForTimeout(400)
  await press('e');await shot('talk');console.log('talk',await run(()=>expedition.s.dialog))
  await press('Escape')
  const fps=await run(async ()=>{
    const start=performance.now()
    const samples=[]
    let last=start
    for(let i=0;i<120;i++){await new Promise(r=>requestAnimationFrame(r)); const t=performance.now();samples.push(t-last);last=t}
    return {fps:120000/(last-start),p95:samples.sort((a,b)=>a-b)[114],calls:expedition.optics.renderer.info.render}
  })
  console.log(fps)
  assert.equal(errors.length,0)
} catch(e){await page?.screenshot({path:'art/failure.jpg'});throw e}
finally{await browser.close()}
