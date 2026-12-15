import {chromium} from 'playwright'
import {listen} from '../tools/server.mjs'
import {once} from 'node:events'
const server=listen(0)
await once(server,'listening')
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await b.newPage({viewport:{width:1366,height:768}})
  page.on('console',m=>console.log(m.type(),m.text().slice(0,2000)))
  page.on('pageerror',m=>console.error(m.stack))
  await page.goto('http://127.0.0.1:'+server.address().port+'/tests/render.html')
  await page.waitForFunction(()=>window.ready,{},{timeout:120000})
  const navResult=await page.evaluate(async()=>{
    const {spots}=await import('../src/layout.js')
    const {distance}=await import('../src/navigation.js')
    const lengths=[]
    for(const obj of spots){
      const p={...g.p}
      const path=g.nav.path(p,obj,false)
      if(!path.length)throw Error('Missing path to '+obj.id)
      lengths.push(distance(path.at(-1),obj))
      if(lengths.at(-1)>2.24)throw Error('Out of reach '+obj.id)
    }
    return {checked:lengths.length,max:Math.max(...lengths)}
  })
  console.log('Navigation',navResult)
  const scenes=[
    ['mess',0,2.33,.52],['walk',12,0,-1.55],['gen',31,0,-1.17],
    ['lab',32,-14.56,-.41],['cave',19,32,1.35],['hall',0,5,0],
    ['shop',-15,0,1.08],['garage',-15,15,2.49],['pad',0,14,-2.14],
    ['cold',16,17,1.19],['drill',32,18,-.49],['tunnel',31,32,-1.47],
    ['quarters',-16,-14,.42],['radio',0,-14,.39],['med',16,-14,-.38]
  ]
  for(const [name,x,z,yaw] of scenes){
    const res=await page.evaluate(([name,x,z,yaw])=>{
      let p=g.p
      if(name!=='mess'){
        Object.assign(p,{x,z,yaw,facing:yaw,y:z>=24?-3:0})
        g.s.room=name==='hall'?'mess':name
        if(name==='cave'){g.s.creature.active=true;g.s.creature.reveal=.91;g.s.flash=true;g.s.valveSet=true}
        else {g.s.creature.active=false;g.s.flash=false}
      }
      const start=performance.now()
      for(let i=0;i<10;i++)g.frame(.08,new Set(),true)
      const gl=g.optics.renderer.getContext(),inf=gl.getExtension('WEBGL_debug_renderer_info')
      gl.finish()
      return [inf&&gl.getParameter(inf.UNMASKED_RENDERER_WEBGL),g.optics.renderer.info.render,(performance.now()-start)/10]
    },[name,x,z,yaw])
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    console.log(name,res)
    await page.screenshot({path:'art/'+name+'.jpg',quality:92})
  }
  const profile=await page.evaluate(async()=>{
    const out={}
    for(const quality of [0,2,1]){
      g.options.quality=quality
      g.s.room='walk';g.s.storm=.92;g.s.flash=true
      Object.assign(g.p,{x:13,z:0,facing:-1.55,yaw:-1.55})
      const frame=()=>g.frame(1/60,new Set(['forward']),false)
      for(let i=0;i<7;i++)frame()
      const start=performance.now()
      for(let i=0;i<90;i++){await new Promise(r=>requestAnimationFrame(r));frame()}
      const fps=90000/(performance.now()-start)
      out[quality]={fps,width:g.optics.renderer.domElement.width,gl:g.optics.renderer.getContext().getError()}
    }
    return out
  })
  console.log('Storm',profile)
  await page.screenshot({path:'art/storm.jpg',quality:94})
  // Render the synthesized soundtrack offline. This exercises the actual Web
  // Audio graph during browser QA without sending samples to the desktop.
  const metrics=await page.evaluate(async()=>{
    const {Sound}=await import('../src/sound.js')
    const audio=new Sound()
    const ctx=new OfflineAudioContext(2,44100*4,44100)
    audio.ctx=ctx
    audio.setup()
    audio.ready=true
    audio.set(.68,.55)
    audio.update(.08,{s:g.s,player:g.p,room:g.s.room,creature:g.enemy,speed:1.55})
    audio.play('power')
    audio.play('ice',{x:3,z:-2})
    audio.play('radio')
    audio.motif(true)
    const result=await ctx.startRendering()
    let peak=0,sum=0,stereo=0
    const l=result.getChannelData(0),r=result.getChannelData(1)
    for(let i=0;i<result.length;i++) {
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
      sum+=l[i]**2+r[i]**2
      stereo+=Math.abs(l[i]-r[i])
    }
    return {peak,rms:Math.sqrt(sum/(2*result.length)),stereo:stereo/result.length}
  })
  console.log('Web Audio',metrics)
  if(!(metrics.peak>0&&metrics.peak<1&&metrics.rms>.00001&&metrics.stereo>0))
    throw Error('Invalid offline audio output')
}finally{await b.close();server.close()}



