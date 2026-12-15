import * as T from 'three';
const pi=Math.PI,hpi=pi/2;
const steel=0x6a7574,dark=0x263336,rubber=0x171f22,ochre=0xc28737,white=0xbfd2d9;

// Glacial flow leaves folded, dark sediment layers beneath the refrozen skin.
function bank(b,a,bx,seed) {
  const geo=new T.PlaneGeometry(bx-a,6.1,Math.ceil((bx-a)*7),38);
  const p=geo.attributes.position,ao=[];
  const surface=(x,y)=>{
    const u=x+Math.sin(y*1.63+seed)*.27, v=y+.26*Math.sin(.83*x+seed)+.138*Math.sin(1.34*x+.88*y);
    const f=Math.sin(6.6*v+.17*Math.sin(5.4*x+seed))+Math.cos(1.68*u+seed)*1.5;
    const c=Math.abs(Math.sin(v*3.1+.46*Math.cos(v*4+u)));
    return {
      z:-5.47+.31*Math.cos(u*2+seed)+.092*f+.126*Math.sin(v*9.1)-.37*c+.061*Math.cos(23*u+6*v)+Math.max(0,1.24-y)*.44+Math.max(0,y-3.49)*.63,
      shade:.69+.26*c+.163*Math.cos(25*v)-Math.pow((Math.sin(v*7.7+seed)+1)*.5,8)*.46+.075*f
    };
  };
  for(let i=0;i<p.count;i++){
    const x=(a+bx)*.5+p.getX(i), y=2.76+p.getY(i);
    const {z,shade}=surface(x,y);
    p.setXYZ(i,x,y,z+b.rand()*.09);
    ao.push(Math.max(.116,shade));
  }
  geo.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
  geo.computeVertexNormals();
  b.add(geo,0,0,0,1,1,1,0x718f9e,'ice',0,0,0,[.1,0,(bx-a)*.519,2.4]);
  for(let j=0;j<(bx-a)*2.8;j++){
    const x=a+(bx-a)*b.rand(),h=.03+b.rand()**2*.42;
    const z=surface(x,h).z+.17;
    b.add(new T.IcosahedronGeometry(1,0),x,h*.23,z,.084+h*.7,h,.17+h*.73,white,'snow',.43,b.rand()*5,.31);
  }
}

// A long freeze opening in an irregular sheet. The dark water sits just below
// the raised edges. Fine, interrupted bands on the water expand on contact.
function lens(b) {
  const {rand,at,add,cable,glow,light}=b;
  const edge=a=>2.48+.38*Math.cos(3*a)+.14*Math.sin(7*a+.34)+.18*Math.cos(11*a)+.061*Math.sin(43*a-.44);
  const point=(a,k,h)=>[Math.cos(a)*edge(a)*k,h,Math.sin(a)*edge(a)*k*1.29];
  // Fractures are inset ribbons with tapered forks. A single uniform-width tube
  // catches specular light across its full length and looks like raised wiring.
  function fissure(path,width,color){
    const shape=new T.PlaneGeometry(1,1,1,path.length-1);
    const v=shape.attributes.position;
    for(let i=0;i<path.length;i++){
      const [x,y,z]=path[i],a=path[Math.max(0,i-1)],f=path[Math.min(path.length-1,i+1)];
      const dx=f[0]-a[0],dz=f[2]-a[2],r=width*(1-i/(path.length-.92))/Math.max(.0001,Math.hypot(dx,dz));
      v.setXYZ(i*2,x-dz*r,y,z+dx*r);
      v.setXYZ(i*2+1,x+dz*r,y,z-dx*r);
    }
    shape.computeVertexNormals();
    add(shape,0,0,0,1,1,1,color,'ice');
  }
  at(-3.76,0,0,0,()=>{
    const seg=144,rings=16,patch=new T.PlaneGeometry(1,1,seg,rings);
    const p=patch.attributes.position,ao=[];
    // The top UV border faces the lip. Clockwise from local +X as read from above.
    for(let i=0;i<p.count;i++){
      const a=(p.getX(i)+.5)*2*pi,t=p.getY(i)+.5;
      const lip=Math.max(0,(t-.73)*4);
      const h=.002+lip*(.034+.076*Math.abs(Math.sin(14*a+.5*t))+.042*rand());
      const [x,y,z]=point(a,t,h);
      p.setXYZ(i,x,y,z);
      ao.push(.49+lip*lip*2.9+.38*Math.abs(Math.cos(a*4+t))+.045*rand());
    }
    patch.computeVertexNormals();
    patch.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
    add(patch,0,0,0,1,1,1,0x275061,'glass');
    for(let j=0;j<83;j++){
      const a=rand()*6.28,k=.92+rand()*.16,s=.048+rand()**3*.251;
      const [x,y,z]=point(a,k,.047+rand()*.036);
      add(new T.IcosahedronGeometry(1,0),x,y,z,s*1.9,s*.54,s,rand()<.45?0x83aabc:0xb8cdd5,'ice',.05+rand()*.13,-a+hpi,rand()*.24);
      if(j%4===0){
        const points=[];
        const start=point(a,.961,0);
        for(let i=0;i<12;i++){
          const d=i*.138;
          points.push([start[0]+d*Math.cos(a)+rand()*.117,-.002,start[2]+d*Math.sin(a)+rand()*.11]);
        }
        fissure(points,.012+rand()*.018,0x355261);
        const [u,,v]=points[5];
        fissure([points[5],[u-.027,-.001,v+.142],[u-.224,-.001,v+.212],[u-.446,-.001,v+.275]],.013,0x61787d);
      }
    }
    for(let i=0;i<18;i++) {
      const t=i*2.399, x=Math.cos(t),z=Math.sin(t),s=.4+rand()*.55;
      const p=point(t,.63+rand()*.29,.086);
      const mid=[x*.95,.026,s*z*1.72];
      const points=[[x*.11,.013,z*.12],[.36*x-.21,.017,.32*z],mid,[x*1.22-.19,.041,z*1.69],p];
      fissure(points,.032+rand()*.027,i%2?0x3e1830:0x652734);
      if(i%3===0)fissure([mid,[1.14*x,.05,z*1.3],point(t+.19,.8,.064)],.024,0x624054);
    }
    for(let j=0;j<3;j++)b.joint(0,.026,0,()=>{
      for(let k=0;k<6;k++){
        const pts=[];
        for(let i=0;i<16;i++){
          const a=k*1.047+i*.059,r=1+.028*Math.sin(a*14)+.008*rand();
          pts.push([Math.cos(a)*r,0,Math.sin(a)*r]);
        }
        cable(pts,.0056,0x66949f,'ice',14);
      }
    },(n,power,time)=>{
      const pulse=b.state.operating==='cave'?b.state.press:0;
      const r=((time*.084+j/3)%1)*1.26;
      n.scale.set(r,1,1.21*r);
      n.position.y=.008-.045*Math.pow(1.8*r/1.26-1,4)+pulse*.015+.006*Math.sin(time*4+j);
    });
    light(0,.68,0,0x61d9ed,14);glow(0,.196,0,5,5,0x47cfd6,.27,hpi,0,'glint');
  });
}

// Discarded sounding coil and insulated connectors hung from a folding tripod.
function worklamp(b,x,z,yaw) {
  const {at,box,cyl,pipe,glow,cable,light}=b;
  at(x,0,z,yaw,()=>{
    pipe(0,0,0,0,1.94,0,.026,steel);
    for(let i=0;i<3;i++)at(0,0,0,i*2.094,()=>{
      pipe(.055,.64,0,.42,-.036,0,.026,dark);
      pipe(0,.26,0,.296,.26,0,.014,steel);
      cyl(.411,-.006,0,.043,.117,dark);
      cyl(.116,.527,0,.032,.122,ochre,'paint',0,0,.485);
    });
    for(const y of [.23,.68,1.143,1.65])cyl(0,y,0,.061,.092,dark);
    pipe(-.29,1.654,0,.29,1.654,0,.024,steel);
    for(const s of [-1,1]){
      pipe(s*.297,1.637,0,s*.297,1.956,0,.024,steel);
      pipe(s*.238,1.896,0,s*.327,1.896,0,.052,dark);
    }
    box(0,1.892,0,.548,.361,.268,ochre);
    box(0,1.881,.133,.507,.322,.031,dark);
    box(0,1.881,.151,.461,.269,.021,0xffbb75,'led',0,0,0,1.54);
    for(let i=-3;i<=3;i++)pipe(i*.064,1.761,.177,i*.064,2.026,.177,.006,dark,'steel',5);
    for(const s of [-1,1])pipe(-.253,1.877+s*.064,.177,.253,1.877+s*.064,.177,.006,dark,'steel',5);
    for(let i=-4;i<=4;i++)box(i*.051,1.89,-.157,.013,.26,.064,steel,'steel');
    box(0,2.079,.054,.559,.026,.477,dark);
    cable([[.18,1.806,-.137],[.22,1.434,-.063],[.054,.973,-.012],[.056,.318,0],[.22,-.019,.3]],.013,rubber);
    cable([[-.17,2,-.12],[-.124,2.189,-.106],[.122,2.191,-.103],[.17,2,-.104]],.026,dark);
    glow(0,1.9,.215,2.42,1.72,0xff913c,.33,0,0,'glint');
    light(0,1.77,.3,0xff9a53,12);
    b.shade(0,-.013,0,1.43,1.38);
  });
}

export function grotto(b) {
  const {rand,at,box,cyl,pipe,ring,cable}=b;
  const floor=new T.PlaneGeometry(12.6,12.6,64,64);floor.rotateX(-hpi);
  const fp=floor.attributes.position;
  for(let i=0;i<fp.count;i++){
    const x=fp.getX(i),z=fp.getZ(i),w=Math.max(0,Math.max(Math.abs(x),Math.abs(z))-4.6);
    fp.setY(i,-.018+Math.sin(x*.96+z)*.008+rand()*.01-.004+w*w*rand()*.126);
  }
  floor.computeVertexNormals();b.add(floor,0,0,0,1,1,1,0x8da3ad,'ice');
  for(const [yaw,gap] of [[0,0],[pi,0],[hpi,0],[-hpi,1]])at(0,0,0,yaw,()=>{
    box(0,4.24,-6.27,12.9,2.71,1.29,0x18394a,'ice');
    if(!gap) {
      box(0,1.5,-6.27,12.9,3,.59,0x2a4554,'ice');
      bank(b,-6.6,6.6,yaw);
    }
    else for(const s of [-1,1]){
      box(s*3.93,1.5,-6.27,4.76,3,.63,0x1e424e,'ice');
      bank(b,s*3.99-2.37,s*3.99+2.37,s);
    }
  });
  box(0,5.59,0,13,.4,13,0x507485,'ice');
  for(let i=0;i<63;i++) {
    const x=rand()*11-5.5,z=rand()*11-5.5;
    const h=.29+rand()*2.68;
    b.add(new T.IcosahedronGeometry(1,1),x,5.37,z,1.14,h*.36,1.26,0x51707a,'ice',.11,x,.29);
    for(let j=0;j<3;j++) {
      const d=h*(1-j*.24);
      cyl(x+rand()*.41,5.44-d*.5,z+rand()*.35,d*.005,d,0x90b5c3,'ice',.04,0,rand()*.089,6,12);
    }
  }
  b.contact('cave',-3.95,.121,0);
  lens(b);
  worklamp(b,2.6,-2.36,-.422);worklamp(b,.74,3.64,-2.15);
  for(let k=0;k<27;k++){
    const x=rand()*7.8-2.14,z=rand()*9.3-4.65;
    b.mark(x,.004,z,.5+rand()*2,.45+rand(),k%3?5:1,k%2?0x384f52:0xb8d4e4,-hpi,k*2.4);
  }
  at(1.19,0,-3.38,-.68,()=>{
    box(0,.178,0,.853,.367,.454,0x4f634d);
    box(0,.399,0,.882,.088,.49,dark);
    for(const s of [-1,1]){
      box(s*.32,.23,.232,.042,.398,.026,steel);
      box(s*.32,.344,.251,.082,.107,.041,dark);
    }
    b.decal(0,.254,.234,.38,.102,'ЛОТ • 120 м','plate');
    for(let j=0;j<8;j++)ring(.13,.462+j*.021,0,.155,.014,0xa96339,'cloth',hpi);
    b.shade(0,.001,0,1.8,1.2);
    cable([[.05,.597,.085],[.35,.39,.39],[.33,.024,.62],[-.63,.028,.71],[-1.88,.027,.56]],.017,ochre);
  });
  cable([[5.9,.017,.74],[2,.018,1.2],[1.8,.019,3.22],[.74,.021,3.64]],.036,dark);
  cable([[2.6,.011,-2.36],[3.32,.014,-3.12],[3.29,.013,-1.7],[4.54,.011,-.79],[6.06,.011,-.76]],.024,rubber);
  cable([[1.1,.011,-3.38],[.38,.014,-2.19],[-.66,.018,-2.2],[-1.71,.19,-1.89],[-2.65,.054,-.71],[-3.72,.016,-.14]],.017,ochre);
  for(const s of [-1,1]){
    pipe(4.64,-.05,s*1.91,4.76,1.35,s*1.89,.025,ochre);
    cyl(4.753,1.246,s*1.892,.035,.157,white);
    cyl(4.755,1.382,s*1.89,.029,.112,0xa53821);
  }
}
