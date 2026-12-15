import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const html=await readFile('build/pages/index.html')
const hits=[]
const server=createServer((req,res)=>{
  hits.push(req.url)
  if(req.url.startsWith('/the-seventh/')){
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
    res.end(html)
  }else{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(75000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const extra=new Set()
  page.on('request',req=>{
    if(!/^https?:/.test(req.url()))return
    const host=new URL(req.url()).hostname
    if(host!=='127.0.0.1')extra.add(host)
  })
  await page.goto('http://127.0.0.1:'+server.address().port+'/the-seventh/?playtest')
  await page.getByText('О смене',{exact:true}).click()
  assert.match(await page.locator('#layer').innerText(),/вертолёт/)
  await page.keyboard.press('Escape')
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible')
  assert(await page.evaluate(()=>!window.expedition))
  await page.keyboard.down('w');await page.waitForTimeout(920);await page.keyboard.up('w')
  await page.keyboard.press('g')
  await page.waitForFunction(()=>document.querySelector('#watch')?.textContent.includes('ГОРЕЛКА'))
  await page.keyboard.press('F5')
  await page.keyboard.press('Escape')
  await page.reload()
  await page.getByText('Продолжить',{exact:true}).click()
  await page.waitForSelector('#hud:visible')
  await page.waitForFunction(()=>document.querySelector('#watch')?.textContent.includes('ГОРЕЛКА'))
  // Distinguish injected browser security scripts from references in the served game.
  for(const host of extra){
    if(host.endsWith('.kaspersky-labs.com')&&!html.includes(host))console.log('Browser security extension present, not part of served HTML')
    else errors.push(host)
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(hits,['/the-seventh/?playtest','/the-seventh/?playtest'])
  console.log('Served from /the-seventh/ OK. Two HTML loads. No external game assets. Menu, annotation, movement, burner, save, reload, public debug flag disabled OK')
}finally{await browser.close();server.close()}
