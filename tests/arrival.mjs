import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.setDefaultTimeout(75000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const url=pathToFileURL('build/THE-SEVENTH.html').href+'?playtest#continue'
  const snapshot=async key=>{
    await page.waitForSelector('#actions button:visible')
    await page.waitForTimeout(700)
    assert.match(await page.locator('#actions').innerText(),/Продолжить смену/)
    const line=await page.locator('#telemetry').innerText()
    assert.equal(line.split(' | ').length,7)
    assert(await page.evaluate(()=>document.getElementById('telemetry').scrollWidth<=innerWidth))
    await page.screenshot({path:'qa/v3/arrival-'+key+'.jpg',quality:94})
    return page.evaluate(()=>({time:expedition.s.time,parts:expedition.s.blades,health:expedition.s.health}))
  }
  await page.goto(url)
  assert.deepEqual(await snapshot('new'),{time:0,parts:2,health:100})
  assert(!await page.evaluate(()=>localStorage.getItem('seventh.auto')))
  const legacy=JSON.parse(await readFile('qa/before/entry.json','utf8'))
  Object.assign(legacy,{health:67,time:87.4})
  const save=JSON.stringify({v:1,s:legacy,date:33333})
  await page.evaluate(str=>{
    localStorage.setItem('seventh.manual',str)
    const a=JSON.parse(str);a.date=123;a.s.health=100
    localStorage.setItem('seventh.auto',JSON.stringify(a))
  },save)
  await page.reload()
  assert.deepEqual(await snapshot('loaded'),{time:87.4,parts:2,health:67})
  assert.equal(await page.evaluate(()=>localStorage.getItem('seventh.manual')),save)
  await page.getByText('Продолжить смену',{exact:false}).click()
  await page.waitForSelector('#hud:visible')
  await page.waitForFunction(()=>expedition.s.time>88)
  assert.deepEqual(errors,[])
  console.log('New shift, legacy save priority and pause, read-only until resume, clock after resume OK')
}finally{await browser.close()}
