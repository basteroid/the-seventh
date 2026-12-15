// Traverses navigation mesh using the player capsule and ticks the real encounter director.
// Enters the world through the game menu. All story events use the normal E / choice UI.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {newGame} from '../src/story.js'
import {spots} from '../src/layout.js'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
let page
try{
  page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(60000)
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',m=>{console.log(m.stack);errors.push(m.message)})
  await page.goto(pathToFileURL('build/THE-SEVENTH.html').href+'?playtest')
  const shot=async n=>{await page.waitForTimeout(260);await page.screenshot({path:'qa/v3/route-'+(process.argv[2]||38)+'-'+n+'.jpg',quality:92})}
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible')
  const snapshot=()=>page.evaluate(()=>expedition.s)
  const seed=Number(process.argv[2]||38),variant=process.argv[3]||'hold'
  await page.evaluate(s=>expedition.begin({s}),newGame(seed))
  const state=await snapshot()
  console.log('seed',seed,'twin',state.twin,'labOriginal',state.labOriginal,'plan',variant)
  async function pick(id){
    const s=await snapshot()
    const n=s.dialog?.choices.findIndex(c=>c.id===id)??-1
    assert(n>=0,'stage '+s.stage+', needed '+id+' in '+JSON.stringify(s.dialog))
    if(/^(section:|bus:|valve:|freq:)/.test(id)){
      const rect=await page.locator('#frame canvas').boundingBox()
      const x=id.startsWith('freq:')?672+79*n:480+(n-1)*267
      await page.mouse.click(rect.x+x*rect.width/960,rect.y+550*rect.height/720)
    }else await page.locator('#actions button').nth(n).click()
  }
  async function go(id,...choices){
    const spot=spots.find(b=>b.id===id)
    const result=await page.evaluate(({spot,id})=>{
      const g=expedition,a=spot||g.actors[id-1],s=g.s,p=g.p
      const points=g.nav.path(p,a)
      const dist=(x,y)=>Math.hypot(x.x-y.x,x.z-y.z)
      const keys=new Set()
      let walked=0
      for(const to of points){
        if(dist(p,a)<1.55)break
        let dx=to.x-p.x,dz=to.z-p.z
        const d=Math.hypot(dx,dz)
        p.yaw=p.facing=Math.atan2(-dx,-dz)
        for(let i=0;i<16&&g.nav.hit(to.x,to.z,.32)?.sliding;i++)g.frame(.08,keys,false)
        g.nav.move(p,dx,dz)
        if(dist(p,to)>.15)throw Error('Collision on route to '+id+' '+JSON.stringify([p,to]))
        walked+=d
        g.frame(d/2.5,keys,false)
      }
      p.yaw=p.facing=Math.atan2(p.x-a.x,p.z-a.z)
      g.frame(.02,keys,false)
      return [g.current?.id,s.room,s.stage,s.temp,s.health,walked,s.time]
    },{spot,id})
    console.log(id,JSON.stringify(result))
    assert.equal(result[0],id,'Interaction proximity for '+id+' got '+result[0])
    if(id==='gen'&&result[2]===1)await shot('powercut')
    await page.keyboard.press('e')
    await page.waitForFunction(()=>!expedition.operation?.pending)
    if(['garage','tape','lab','log','gen','tunnel','radio'].includes(id))await shot(id+result[2])
    for(const choice of choices){
      await pick(choice);if(choice==='seal:hand'){await page.waitForTimeout(2100);await shot('reveal')}
      if(choice.startsWith('bus:'))await shot('double')
    }
    const s=await snapshot()
    if(s.dialog)await pick('close')
    if(id==='cave')await shot('cave')
  }
  await go('mess')
  for(const n of state.npcs.filter(n=>n.room==='mess'))await go(n.id,'ask:'+n.id+':memory','ask:'+n.id+':yes')
  await go('shop','relay')
  await go('gen','section:'+state.section,'bus:'+state.bus,'respond:help')
  await go('heater')
  await go('med','thaw')
  await go('lab')
  if(variant==='rupture'){
    const patient=state.labOriginal?state.twin:6
    await go(patient,'ask:'+patient+':exam','test:'+patient+':blood','commit:'+patient+':blood')
    await page.keyboard.down('Space')
    await page.waitForFunction(()=>expedition.s.exam?.progress>4||!expedition.s.exam)
    await shot('blood')
    await page.waitForFunction(()=>!expedition.s.exam)
    await page.keyboard.up('Space')
    assert.equal((await snapshot()).exposure?.id,patient)
    await shot('shock')
    await go('gen','start')
    await go('med','dress')
  }
  await go('log')
  await go('garage')
  if(variant!=='rupture')await go('gen','start')
  await go(state.incident,'save:hand')
  await go('cold')
  await go('tracks')
  await go('walk')
  await go('radio','freq:'+state.freq,'count:6')
  await go('tape')
  await go('drill','lift')
  await go('tunnel','valve:'+['верхний','нижний','средний'].indexOf(state.valve))
  await go('cave','seal:hand')
  await go('barricade')
  if(variant==='rupture')await go('radio','board:all')
  else if(variant!=='hold')await go('radio','board:'+variant)
  else await go('radio','hold','holdOne:'+(state.labOriginal?state.twin:6))
  await go('pad','end:go')
  const ending=(await snapshot()).ending
  console.log(ending?.title)
  assert(ending)
  if(variant==='rupture')assert.equal(ending.title,'Чёрный осадок')
  if(variant==='all')assert.equal(ending.title,'Попутчик')
  if(variant==='stay')assert.equal(ending.title,'Хранители')
  if(variant==='hold')assert(['Своя сторона','По списку'].includes(ending.title))
  await page.waitForFunction(()=>expedition.airTime>4);await shot('airlift');await page.waitForFunction(()=>expedition.airTime>7.5);await shot('departure');await page.waitForSelector('#actions');await shot('end')
  assert((await snapshot()).ending)
  assert.equal(errors.length,0,errors.join('\n'))
} catch(e){await page?.screenshot({path:'qa/v3/route-failure.jpg'});throw e}
finally{await browser.close()}
