import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {newGame} from '../src/story.js'
const name=process.argv[2]||'after'
const out='qa/'+name
await mkdir(out,{recursive:true})
const src=name==='before'?out+'/THE-SEVENTH.html':'build/THE-SEVENTH.html'
const memory=()=>{try{return Number(execFileSync('nvidia-smi',['--query-gpu=memory.used','--format=csv,noheader,nounits']).toString().trim())}catch{return null}}
const data={start:Date.now(),gpuBeforeMiB:memory(),scenes:[],errors:[]}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(v=>[v.name,v.value]))
  page.on('pageerror',e=>data.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')data.errors.push(m.text()); if(m.type()==='error')console.log(m.text().slice(-800))})
  await page.addInitScript(()=>{
    window.shaderStats={count:0,ms:0}
    const api=WebGL2RenderingContext.prototype
    for(const k of ['compileShader','linkProgram']){
      const original=api[k]
      api[k]=function(...args){
        const t=performance.now(),r=original.apply(this,args);shaderStats.ms+=performance.now()-t
        if(k==='linkProgram')shaderStats.count++
        return r
      }
    }
  })
  const start=Date.now()
  await page.goto(pathToFileURL(src).href+'?playtest')
  await page.waitForSelector('#menu button')
  data.titleMs=Date.now()-start
  await page.getByText('Настройки',{exact:true}).click()
  await page.locator('[data-field=quality]').selectOption('2')
  await page.keyboard.press('Escape')
  const loading=Date.now()
  await page.getByText('Новая игра',{exact:true}).click()
  await page.waitForSelector('#hud:visible',{timeout:90000})
  await page.waitForFunction(()=>window.expedition!==undefined)
  data.startMs=Date.now()-loading
  const fixture='qa/before/entry.json'
  if(name==='before')await writeFile(fixture,JSON.stringify(newGame(38)))
  const seed=JSON.parse(await readFile(fixture))
  await page.evaluate(s=>{
    const g=window.g=expedition
    g.begin({s})
    const gl=g.optics.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    window.gpuName=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
    g.options.quality=2
    const draw=g.frame.bind(g)
    window.steps=[],window.queries=[]
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    window.hasTimer=!!ext
    g.frame=(dt,keys,freeze)=>{
      const start=performance.now()
      let query
      if(ext&&window.tracing&&steps.length%6===0){
        query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
      }
      draw(dt,keys,freeze)
      if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push(query)}
      if(window.tracing)steps.push(performance.now()-start)
    }
    window.gpuSamples=()=>{
      const values=[]
      if(!ext)return values
      const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT)
      for(const q of queries) {
        if(!invalid&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))values.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
        gl.deleteQuery(q)
      }
      return values
    }
  },seed)
  const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
  data.gpu=await page.evaluate(()=>gpuName)
  data.timer=await page.evaluate(()=>hasTimer)
  console.log(data.gpu,'load',data.startMs)
  await page.waitForTimeout(1100);await shot('start')
  data.climate=await page.evaluate(()=>g.optics.climate?.name)
  await page.keyboard.down('w')
  for(let i=0;i<4;i++){await page.waitForTimeout(112);await shot('stride'+i)}
  await page.keyboard.up('w')
  await page.evaluate(()=>{
    const a=g.actors.find(a=>g.s.npcs[a.id-1].room==='mess')
    Object.assign(g.p,{x:a.x,z:a.z+1.54,yaw:0,facing:0,vx:0,vz:0})
  })
  await page.waitForTimeout(300)
  await page.keyboard.press('e');await page.waitForTimeout(820);await shot('portrait')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(240)
  const scenarios=[
    ['mess',0,2.33,.52,true,.24,false],['walk',12,0,-1.55,true,.38,false],
    ['storm',12,0,-1.55,true,.96,true],['diesel',31,0,-1.17,false,.52,true],
    ['lab',32,-14.56,-.41,true,.26,false],['cave',19,32,1.35,true,.4,true]
  ]
  for(const [label,x,z,yaw,power,storm,flash] of scenarios){
    await page.evaluate(([label,x,z,yaw,power,storm,flash])=>{
      Object.assign(g.p,{x,z,yaw,facing:yaw,pitch:-.116,y:z>=24?-3:0,vx:0,vz:0})
      Object.assign(g.s,{room:label==='diesel'?'gen':label==='storm'?'walk':label,power,storm,wind:storm,flash,nextWind:10000})
      if(label==='cave'){
        Object.assign(g.s,{stage:7,valveSet:true})
        Object.assign(g.s.creature,{room:'cave',active:true,reveal:1,next:g.s.time+300,state:'watch'})
        Object.assign(g.enemy,{x:16,z:32,y:-3,yaw:-1.6,active:true,stage:7,way:[]})
      }
    },[label,x,z,yaw,power,storm,flash])
    await page.waitForTimeout(1450)
    await shot(label)
    const begin=await metrics()
    const sample=await page.evaluate(async()=>{
      const delay=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      window.queries=[];window.steps=[];const times=[]
      let t=await delay();window.tracing=true
      for(let i=0;i<150;i++){const a=await delay();times.push(a-t);t=a}
      window.tracing=false
      const avg=a=>a.reduce((p,n)=>p+n,0)/a.length
      const pc=(a,p)=>[...a].sort((a,b)=>a-b)[Math.floor(a.length*p)]
      const rend=g.optics.renderer
      const gpu=gpuSamples()
      return {fps:1000/avg(times),p95:pc(times,.95),p99:pc(times,.99),above25:times.filter(v=>v>25).length,cpuMs:avg(steps),gpuMs:gpu.length?avg(gpu):null,width:rend.domElement.width,height:rend.domElement.height,calls:rend.info.render.calls,tris:rend.info.render.triangles,...rend.info.memory,shaderStats,gl:rend.getContext().getError()}
    })
    const end=await metrics()
    Object.assign(sample,{label,taskPC:100*(end.TaskDuration-begin.TaskDuration)/(end.Timestamp-begin.Timestamp),heapMiB:end.JSHeapUsedSize/1048576})
    console.log(label,sample.fps.toFixed(2),sample.p95.toFixed(1),sample.gpuMs,sample.width,sample.gl)
    data.scenes.push(sample)
    if(label==='storm')data.gpuActiveMiB=memory()
    await writeFile(out+'/bench.json',JSON.stringify(data,null,2))
  }
  if(data.errors.length)throw Error(data.errors[0])
  if(data.scenes.some(s=>s.gl))throw Error('WebGL error during capture')
}finally{await browser.close()}
