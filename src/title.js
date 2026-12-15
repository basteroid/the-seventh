import {weatherDevice} from './climate.js'
// The stencil is rasterised once; the chips and striations share its coordinate system.
export function stencil(canvas){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  let seed=3814
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  g.font='900 390px Impact, "Arial Narrow", Arial, sans-serif'
  g.letterSpacing='12px'
  const text='СЕДЬМОЙ',m=g.measureText(text)
  const sy=(h-14)/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)
  g.save()
  g.scale((w-10)/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft),sy)
  const gradient=g.createLinearGradient(0,0,100,h/sy)
  gradient.addColorStop(0,'#eef3f1');gradient.addColorStop(1,'#bcccd1')
  g.fillStyle=gradient
  g.fillText(text,5+m.actualBoundingBoxLeft,6+m.actualBoundingBoxAscent)
  g.restore()
  g.globalCompositeOperation='destination-out'
  for(let i=0;i<20000;i++){
    const x=rand()*w,y=rand()*h,s=rand()**5
    g.fillStyle='rgba(0,0,0,'+(.08+rand()**3*.78)+')'
    g.fillRect(x,y,.8+s*3,1+s*2)
    if(i%18===0)g.fillRect(x,y,rand()>.5?1:rand()*18,.6+rand()**8*30)
  }
  for(let i=0;i<42;i++){
    let x=rand()*w,y=rand()*h
    g.beginPath();g.moveTo(x,y)
    for(let j=0;j<10;j++)g.lineTo(x+=rand()*15,y-=rand()**3*4)
    g.lineWidth=rand()*2;g.strokeStyle='#0006';g.stroke()
  }
}
const wgsl=`
struct Env { t: f32, w: f32, h: f32, speed: f32 }
@group(0) @binding(0) var<uniform> env: Env;
fn hash(k:f32)->f32{return fract(sin(k*17.314)*43758.5453);}
struct Out { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) alpha:f32 }
@vertex fn vs(@builtin(vertex_index) n:u32,@builtin(instance_index) index:u32)->Out{
 let uv=array<vec2f,6>(vec2f(-1,-1),vec2f(-1,1),vec2f(1,1),vec2f(-1,-1),vec2f(1,1),vec2f(1,-1))[n];
 let k=f32(index)+1.;
 let size=pow(hash(k*3.),4.);
 let t=env.t*env.speed;
 let drift=sin(t*.72+k*.23);
 let q=fract(vec2f(hash(k)+t*(.09+size*.22)+drift*.019,hash(k*5.)-t*(.043+size*.11)+sin(t*.8+k)*.025));
 let radius=vec2f(1.1+size*5.4,.51+size);
 let offset=vec2f(uv.x*radius.x,uv.y*radius.y-uv.x*radius.x*.29);
 var o:Out;o.pos=vec4f(q*2.-1.+2.*offset/vec2f(env.w,env.h),0.,1.);o.uv=uv;o.alpha=(.18+.42*hash(k*7.))*(.8+.2*drift);return o;
}
@fragment fn fs(i:Out)->@location(0) vec4f {
 return vec4f(.88,.95,1.,i.alpha*(1.-smoothstep(.0,1.,length(i.uv))));
}`
async function gpu(canvas){
  const device=await weatherDevice()
  if(!device)throw Error()
  const format=navigator.gpu.getPreferredCanvasFormat()
  const module=device.createShaderModule({code:wgsl}),blend={srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'}
  const pipe=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format,blend:{color:blend,alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}}}]}})
  const ctx=canvas.getContext('webgpu')
  ctx.configure({device,format,alphaMode:'premultiplied'})
  const buf=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const bind=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:buf}}]})
  return t=>{
    device.queue.writeBuffer(buf,0,new Float32Array([t,canvas.width,canvas.height,1]))
    const enc=device.createCommandEncoder()
    const pass=enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}]})
    pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.draw(6,3100);pass.end()
    device.queue.submit([enc.finish()])
  }
}
function fallback(canvas){
  const g=canvas.getContext('2d')
  const flakes=Array.from({length:1700},()=>[Math.random(),Math.random(),Math.random()**3])
  return t=>{
    const w=canvas.width,h=canvas.height
    g.clearRect(0,0,w,h);g.strokeStyle='#e2f0ff'
    for(const [x,y,a] of flakes){
      let u=((x+t*(.09+.19*a)+.027*Math.sin(t*.8+y*28)+1)%1)*w,v=((y+t*(.035+.08*a)+.02*Math.sin(t+x*17)+1)%1)*h
      g.globalAlpha=.16+.25*a;g.lineWidth=.68+a;g.beginPath();g.moveTo(u,v);g.lineTo(u+1+a*6,v+.35+a*2);g.stroke()
    }
  }
}
export async function snowfall(canvas,el,calm){
  const paint=await gpu(canvas).catch(()=>fallback(canvas))
  let last=-Infinity
  function loop(ms){
    if(!el.hidden&&ms-last>=(calm()?240:32)){
      last=ms
      if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
      paint(calm()?1:ms*.001)
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}
