import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const html=await readFile('build/pages/index.html')
const live=process.argv.includes('--live')
const hits=[]
const server=createServer((req,res)=>{
  hits.push(req.url)
  if(req.url.startsWith('/the-seventh/')){
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
    res.end(html)
  }else{res.writeHead(404);res.end()}
})
if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r))
const site=live?'https://basteroid.github.io/the-seventh/':'http://127.0.0.1:'+server.address().port+'/the-seventh/'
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
    if(host!==new URL(site).hostname)extra.add(host)
  })
  const response=await page.goto(site+(live?'':'?playtest'))
  assert.equal(response.status(),200)
  console.log(site,response.status(),await page.title())
  if(live){
    const normalize=buf=>buf.toString('utf8').replaceAll('\r\n','\n')
    // Verify origin content independently from the browser, which can add scripts.
    const origin=await page.request.get(site)
    assert.equal(origin.status(),200)
    assert(normalize(await origin.body())===normalize(html),'Published HTML differs from the release build')
    const browserCopy=normalize(await response.body())
    if(browserCopy!==normalize(html)){
      assert(browserCopy.includes('kaspersky-labs.com')&&!html.includes('kaspersky-labs.com'),'Unexpected browser response modification')
      console.log('Origin matches source. Browser response contains additional security software.')
    }
  }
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
  if(!live)assert.deepEqual(hits,['/the-seventh/?playtest','/the-seventh/?playtest'])
  console.log('Served from /the-seventh/ OK. Two HTML loads. No external game assets. Menu, annotation, movement, burner, save, reload, public debug flag disabled OK')
}finally{await browser.close();if(!live)server.close()}
