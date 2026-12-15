import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {newGame} from '../src/story.js'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  const errors=[]
  page.on('pageerror',m=>{errors.push(m.message);console.log(m.stack)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{
    window.shaderWait=[]
    const api=WebGL2RenderingContext.prototype,link=api.linkProgram
    // Separate probe only. Synchronous LINK_STATUS forces completion and
    // includes pending GL work. Never use these timings for the regular benchmark.
    api.linkProgram=function(program){
      const start=performance.now()
      link.call(this,program)
      const ok=this.getProgramParameter(program,this.LINK_STATUS)
      window.shaderWait.push({ok,ms:performance.now()-start})
    }
  })
  await page.goto(pathToFileURL('build/THE-SEVENTH.html').href+'?playtest')
  await page.getByText('Настройки',{exact:true}).click()
  await page.locator('[data-field=quality]').selectOption('2')
  await page.keyboard.press('Escape')
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible',{timeout:90000})
  const setup=async()=>{
    await page.evaluate(s=>{
      const g=window.g=expedition
      Object.assign(s,{wind:.94,storm:.94,nextWind:9999,flash:true})
      g.begin({s})
      Object.assign(g.p,{x:1,z:0,pitch:-.117,yaw:-Math.PI/2,facing:-Math.PI/2})
      window.frames=[]
    },newGame(38))
    await page.waitForTimeout(620)
  }
  const route=async()=>{
    await setup()
    await page.keyboard.down('w')
    await page.keyboard.down('Shift')
    const sample=await page.evaluate(async()=>{
      const frame=()=>new Promise(r=>requestAnimationFrame(r))
      let t=await frame(),first=t
      const visited=new Set()
      let step=0
      while(t-first<12000&&g.p.x<32){
        const next=await frame()
        visited.add(g.s.room)
        frames.push({dt:next-t,x:g.p.x,room:g.s.room,contact:g.hero.motion.contact})
        if(g.p.x>9&&step===0){g.s.flash=false;step++}
        if(g.p.x>21&&step===1){g.s.flash=true;step++}
        t=next
      }
      const sorted=frames.map(v=>v.dt).sort((a,b)=>a-b)
      const p=v=>sorted[Math.floor(sorted.length*v)]
      return {rooms:[...visited],distance:g.p.x-1,fps:1000*frames.length/(t-first),p95:p(.95),p99:p(.99),
        worst:sorted.at(-1),above25:sorted.filter(v=>v>25).length,count:frames.length,
        footprints:g.s.air.prints.length,gl:g.optics.renderer.getContext().getError(),width:g.optics.renderer.domElement.width}
    })
    await page.keyboard.up('Shift');await page.keyboard.up('w')
    console.log(sample)
    return sample
  }
  const cold=await route(),warm=await route(),links=await page.evaluate(()=>shaderWait)
  const wait=links.map(x=>x.ms)
  console.log('Programs',wait.length,'blocking waits ms',wait.reduce((a,b)=>a+b,0),'max ms',Math.max(...wait))
  await writeFile('qa/v3/pacing.json',JSON.stringify({cold,warm,links,errors},null,2))
  assert(!links.some(x=>!x.ok))
  assert.equal(errors.length,0)
  for(const s of [cold,warm]){
    assert.equal(s.gl,0)
    assert(s.footprints>0)
    assert.deepEqual(s.rooms,['mess','walk','gen'])
  }
}finally{await browser.close()}
