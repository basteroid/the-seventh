import * as T from 'three'

// Shared with menu snowfall. Bake once, transfer only 256 KiB to the GL renderer.
let shared
export function weatherDevice(){
  return shared??=(async()=>{
    const adapter=await navigator.gpu?.requestAdapter({powerPreference:'low-power'})
    return adapter?.requestDevice()
  })()
}

const WGSL=`
@group(0) @binding(0) var<storage,read_write> field:array<u32>;
fn hash(p:vec2u)->f32{
  var k=p.x*1906349u+p.y*96713u+811u;
  k=(k^(k>>16u))*2246822519u;
  k=(k^(k>>13u))*3266489917u;
  return f32(k^(k>>16u))*(1./4294967296.);
}
fn cell(uv:vec2f,size:u32)->f32{
  let f=uv*f32(size);
  let p=vec2u(floor(f));
  let t=fract(f);
  let a=t*t*(3.-2.*t);
  let mask=vec2u(size-1u);
  return mix(mix(hash(p&mask),hash((p+vec2u(1,0))&mask),a.x),
    mix(hash((p+vec2u(0,1))&mask),hash((p+vec2u(1,1))&mask),a.x),a.y);
}
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id:vec3u){
  let p=vec2f(id.xy)/256.;
  var mist=0.;
  var ridges=0.;
  var amp=.47;
  for(var i=4u;i<=128u;i*=2u){
    let sampleValue=cell(p,i);
    mist+=sampleValue*amp;
    ridges+=pow(max(0.,1.-abs(2.*sampleValue-1.)),6.)*amp;
    amp*=.55;
  }
  field[id.y*256u+id.x]=pack4x8unorm(vec4f(mist,ridges,cell(p,64u),1.));
}`

async function bake(device){
  const size=256*256*4
  const module=device.createShaderModule({code:WGSL})
  const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
  const field=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})
  const read=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
  try{
    const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:field}}]})
    const enc=device.createCommandEncoder(),pass=enc.beginComputePass()
    pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(32,32);pass.end()
    enc.copyBufferToBuffer(field,0,read,0,size)
    device.queue.submit([enc.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const result=new Uint8Array(read.getMappedRange()).slice()
    read.unmap()
    return result
  }finally{read.destroy();field.destroy()}
}

function fallback(){
  const data=new Uint8Array(256*256*4)
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
  let seed=341
  for(let size=4,amp=114;size<=128;size*=2,amp*=.55){
    const src=Float32Array.from({length:size*size},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
    const sample=(x,y)=>src[(x%size)+(y%size)*size]
    for(let i=0;i<65536;i++){
      const u=(i%256)*size/256,v=(i>>8)*size/256,x=Math.floor(u),y=Math.floor(v)
      const n=mix(mix(sample(x,y),sample(x+1,y),u-x),mix(sample(x,y+1),sample(x+1,y+1),u-x),v-y)
      data[i*4]+=Math.round(amp*n)
      data[i*4+1]+=Math.round(amp*(1-Math.abs(2*n-1))**6)
      if(size===64)data[i*4+2]=Math.round(255*n)
      data[i*4+3]=255
    }
  }
  return data
}
export function weatherMap(){
  // WebGL allocates immutable texture storage on the very first frame.
  const texture=new T.DataTexture(new Uint8Array(256*256*4).fill(119),256,256)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  ;(async()=>{
    let data
    try{
      const device=await weatherDevice()
      if(device)data=await bake(device)
    }catch(error){console.warn('Расчёт снежного поля на процессоре',error)}
    texture.name=data?'WebGPU':'CPU'
    texture.image.data.set(data||fallback())
    texture.needsUpdate=true
  })()
  return texture
}
