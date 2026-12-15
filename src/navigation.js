import {byId,rooms,links} from './layout.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function roomAt({x,z}){
  let near, min=Infinity
  for(const a of rooms){
    let d=(a.x-x)**2+(a.z-z)**2
    if(d<min){near=a;min=d}
  }
  return near
}
export function floorAt(x,z){
  if(x>30&&x<34&&z>21.8&&z<26.2)return -3*clamp((z-22)/4,0,1)
  return z>=24?-3:0
}
export function blockedBy(s,x,z,r,b){
  return Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r
}
// The interior face of the sediment banks lies inside the six metre wall grid.
const barriers=[
  {x:10.56,z:32,w:1.13,d:12,y:-3,h:5.7,wall:true},
  ...[-1,1].flatMap(side=>[
    {x:16,z:32+5.52*side,w:12,d:1.24,y:-3,h:5.7,wall:true},
    {x:21.52,z:32+3.68*side,w:1.24,d:4.66,y:-3,h:5.7,wall:true}
  ])
]
for(const a of rooms)for(const dir of ['n','s','e','w']){
  const vertical=dir==='e'||dir==='w',v=['s','e'].includes(dir)?1:-1
  const side=(dist,offset,width,h=.32)=>barriers.push({
    x:a.x+(vertical?dist*v:offset),z:a.z+(vertical?offset:dist*v),y:a.y-2,
    w:vertical?h:width,d:vertical?width:h,h:7,wall:true
  })
  if(a.doors[dir])for(const i of [-1,1]){
    side(6,3.69*i,4.85);side(7,1.43*i,.27,2.4)
  }else side(6,0,12.4)
}
export const seals=[['med','lab'],['drill','tunnel'],['tunnel','cave']].map(([from,to])=>{
  const a=byId[from],b=byId[to],v=a.x!==b.x
  return {x:a.x+(b.x-a.x)*.37,z:a.z+(b.z-a.z)*.37,y:a.y,w:v?.28:2.96,d:v?2.96:.28,h:2.64,from,to,wall:true}
})
export function navigation(solids){
  const blocks=[...barriers,...solids]
  // Spatial hash for camera sweep and capsule movement
  const bins=new Map(),key=(x,z)=>Math.floor(x/4)+100*Math.floor(z/4)
  for(const b of blocks){
    for(let i=Math.floor((b.x-b.w*.5-1)/4);i<=Math.floor((b.x+b.w*.5+1)/4);i++)
      for(let j=Math.floor((b.z-b.d*.5-1)/4);j<=Math.floor((b.z+b.d*.5+1)/4);j++){
        let cell=i+100*j
        if(!bins.has(cell))bins.set(cell,[])
        bins.get(cell).push(b)
      }
  }
  const closed=new Set(),moving=new Set()
  function hit(x,z,r=.32,y=floorAt(x,z)+.12,h=1.6){
    for(const b of closed)if(blockedBy(null,x,z,r,b))return b
    for(const b of moving)if(y<b.y+b.h&&y+h>b.y&&blockedBy(null,x,z,r,b))return b
    const bucket=bins.get(key(x,z))
    if(bucket)for(const b of bucket)
      if(y<b.y+b.h&&y+h>b.y&&blockedBy(null,x,z,r,b))return b
    return null
  }
  function visible(a,b,r=.08){
    const steps=Math.ceil(distance(a,b)/.135)
    for(let i=1;i<steps;i++){
      const u=i/steps,x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u
      const y=a.y+(b.y-a.y)*u
      if(y<floorAt(x,z)+.08||hit(x,z,r,y,.1))return false
    }
    return true
  }
  function move(p,dx,dz,crouch=false){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14)),h=crouch?1.06:1.55
    for(let i=0;i<n;i++){
      if(!hit(p.x+dx/n,p.z,.32,p.y+.13,h))p.x+=dx/n
      if(!hit(p.x,p.z+dz/n,.32,p.y+.13,h))p.z+=dz/n
      p.y=floorAt(p.x,p.z)
    }
  }
  // 40 cm navigation raster, blocked cells mirror the exact player collisions.
  const W=161,N=W*W,point=i=>({x:(i%W-66)*.4,z:(Math.floor(i/W)-66)*.4})
  const grid=new Uint8Array(N),prev=new Int32Array(N),queue=new Int32Array(N)
  const idx=(x,z)=>(Math.round(x*2.5)+66)+W*(Math.round(z*2.5)+66)
  for(let i=0;i<N;i++){const {x,z}=point(i);grid[i]=hit(x,z,.38)?0:1}
  function nearest(p){
    let near=-1,d=Infinity
    for(let i=Math.round(p.x*2.5)-10;i<=Math.round(p.x*2.5)+10;i++)
      for(let j=Math.round(p.z*2.5)-10;j<=Math.round(p.z*2.5)+10;j++){
        const k=idx(i*.4,j*.4)
        if(grid[k]&&distance(p,point(k))<d){d=distance(p,point(k));near=k}
      }
    return near
  }
  function path(a,b,locked=true){
    const start=nearest(a),end=nearest(b)
    if(start<0||end<0)return []
    prev.fill(-1);prev[start]=start
    queue[0]=start
    let best=start,delta=distance(point(start),b)
    for(let j=0,k=1;j<k;j++){
      const u=queue[j]
      if(u===end){best=u;break}
      for(const d of [1,-1,W,-W,W-1,W+1,1-W,-1-W]){
        const v=u+d
        if(!grid[v]||prev[v]!==-1)continue
        if(Math.abs(d)>W-2&&Math.abs(d)!==W&&(!grid[u+Math.sign(d)*W]||!grid[v-Math.sign(d)*W]))continue
        const p=point(v)
        if(locked&&closed.size&&[...closed].some(o=>blockedBy(null,p.x,p.z,.36,o)))continue
        queue[k++]=v;prev[v]=u
        const e=distance(p,b)
        if(e<delta){best=v;delta=e}
      }
    }
    const route=[]
    for(let i=best;i!==start;i=prev[i])route.push(point(i))
    return route.reverse()
  }
  return {hit,move,visible,path,closed,moving,free:p=>point(nearest(p))}
}
export function route(a,b){
  const queue=[[a]],seen=new Set([a])
  for(const q of queue){
    if(q.at(-1)===b)return q
    for(const pair of links)if(pair.includes(q.at(-1))){
      const next=pair.find(x=>x!==q.at(-1))
      if(!seen.has(next)){seen.add(next);queue.push([...q,next])}
    }
  }
  return []
}
