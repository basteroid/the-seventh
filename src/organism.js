import {Tailor,TAU,clamp} from './costume.js';
import {mucosa} from './tissue.js';
import {visage} from './visage.js';
import {remnants,droplets} from './avulsion.js';
import {animateBody} from './resonance.js';
const {sin,cos,abs,max,PI,pow}=Math;
const muscle=0x9b2b26,tissue=0x67142a,vein=0x30112d,tendon=0xc88d67;
const ivory=0xc39872,clot=0x33141f,pearl=0xb4816f,velvet=0x39212c;

function appendage(g,thorax,x,y,z,s,i) {
  const long=i===1, back=i===2;
  const X=x+s*(long?(s<0?.43:.608):back?.33:.31),Y=long?(s<0?1.36:.91):back?.49:.61,Z=z+(back?.26:-.49);
  const x1=X+s*(long?.196:.137), z1=Z+(back?.297:.137);
  const shoulder=g.bone('Опора',thorax,x,y,z);
  const joint=g.bone('Сустав',shoulder,X,Y,Z);
  const toe=g.bone('Ложная кисть',joint,x1,.075,z1);
  g.zone=0;g.bind(shoulder);
  // Interleaving bundles share a joint while sliding against the pale axis.
  g.cord([[x,y,z,.139],[X,Y,Z,.058]],.08,long?tissue:tendon,9);
  if(long){
    // A fan of thick tendons trails from the raised joint back to the ribs.
    for(let k=0;k<8;k++){
      const d=k/7;
      const p=Array.from({length:10},(_,j)=>{
        const t=j/9,h=sin(PI*t);
        return [x+(X-x)*t-.051*h*s,y+(Y-y)*t-.29*d*(1-t)-.13*h*d,
          z+(Z-z)*t+.61*d*(1-t)+.058*h,.014+.045*(1-t)];
      });
      g.cord(p,.046,k%3?tissue:tendon,6,false,j=>[thorax,1-j/9]);
    }
  }
  const per=long?5:3;
  for(let k=0;k<per;k++){
    const a=TAU*k/per;
    g.cord(Array.from({length:8},(_,j)=>{
      const t=j/7,r=.041+.056*sin(t*PI),h=a+1.62*t;
      return [x+(X-x)*t+r*.82*sin(h),y+(Y-y)*t+r*cos(h),z+(Z-z)*t+r*sin(h)*.72,
        (long?.052:.039)+.018*sin(PI*t)-.028*t,.73+.27*sin(t*PI)];
    }),.03,k%2?tissue:muscle,7);
  }
  g.bind(joint);
  g.zone=4;
  g.ball(X,Y,Z,.111,.145,.116,clot,15,10,.89,(p,a,u,v,j)=>{
    p[0]+=.013*sin(a*4+j*.81);p[1]+=.012*cos(6*a);p[3]*=.71+.47*g.rand();
  });
  g.zone=1;
  g.ball(X+s*.041,Y+.067,Z-.031,.067,.088,.093,tendon,10,7);
  for(let k=0;k<(long?4:2);k++){
    const a=TAU*k/7+.3*g.rand(),u=sin(a),v=cos(a),l=(long?.147:.041)*(.71+g.rand()*.83);
    g.cord([[X+s*.024,Y+.031,Z,.048],[X+s*.059,Y+.041+u*.094,Z+v*.11,.035],
      [X+s*(.091+l),Y+.083+u*.124,Z+v*.114,.014],[X+s*(.121+l),Y+.124+u*.141,Z+v*.109,.002]],
      .012,k%2===0?ivory:muscle,6);
  }
  const bindTip=j=>[toe,(j/8)**1.11];
  for(const d of [-1,1]) {
    const points=Array.from({length:9},(_,j)=>{
      const t=j/8,f=sin(t*PI);
      return [X+(x1-X)*t+.038*d*f,Y+(.075-Y)*t,Z+(z1-Z)*t+.068*f-.029*d,.046+.038*f-.023*t];
    });
    g.cord(points,.046,d===1?tendon:muscle,8,false,bindTip);
    g.cord(points.map(([x,y,z])=>[x+s*.031,y,z+.016*d]),.008,vein,5,false,bindTip);
    g.cord(points.map(([x,y,z,r],i)=>[x+r*s*.94*cos(i*1.6),y,z+r*sin(i*1.6),r*.41]),.018,d<0?muscle:tissue,6,false,bindTip);
  }
  g.zone=2;
  for(let k=0;k<4;k++){
    const line=Array.from({length:9},(_,j)=>{
      const t=j/8,phase=2.1*t+k*.96,r=.078+.02*sin(PI*t)-.067*t;
      return [X+(x1-X)*t+s*r*cos(phase),Y+(.075-Y)*t,Z+(z1-Z)*t+r*sin(phase)+.055*sin(PI*t),r*.31];
    });
    g.cord(line,.014,k===1?vein:muscle,5,false,bindTip);
  }
  g.zone=1;
  g.bind(toe);
  const human=s===-1&&i===0,count=back?3:human?5:long?4:6;
  const contact=[];
  g.zone=human?6:1;
  g.ball(x1,.073,z1,.086,.057,.118,human?0x9e6d59:tissue,13,7);
  for(let j=0;j<count;j++){
    const k=j-(count-1)*.5;
    const a=x1+s*k*.028,d=back?.9:-1;
    const len=(.293-.027*abs(k))*(.924+.193*g.rand());
    const toeX=a+s*k*.047, toeZ=z1+len*d;
    const r=human?.022:.018;
    g.zone=human?6:0;
    g.cord([[x1,.071,z1,.027],[a,.078,z1+.073*d,.024],[a+s*k*.026,.057,z1+.128*d,r],
      [toeX,.031,toeZ-.039*d,r*.79],[toeX+.011,.019,toeZ,human?.014:.006]],.02,human?0xc38b73:j%2?muscle:tendon,7);
    g.zone=3;
    g.cord([[toeX+.01,.034,toeZ-.016*d,.012],[toeX+.014,.021,toeZ+.01*d,.009],[toeX+.019,.006,toeZ+.022*d,.002]],.009,ivory,6);
    contact.push([toeX+.019-x1,-.071,toeZ+.022*d-z1]);
  }
  return {shoulder,joint,toe,i,s,long,contact};
}

function membrane(g,crest,s,j) {
  g.zone=2;
  const x=s*(.115+.014*j),y=1.181-.039*j,z=-.304+.068*j,l=s<0?[.978,.833,.529,.368][j]:[.412,.508,.321,.266][j];
  const base=g.bone('Парус',crest,x,y,z);
  const tip=g.bone('Край',base,x+s*l*.538,y+l*.45,z);
  // Each blade is a skinning-weighted fold. It collapses inward to slip through doors.
  g.bind(base);
  const paths=[];
  for(let k=-2;k<=2;k++) {
    const points=Array.from({length:14},(_,i)=>{
      const t=i/13,h=sin(PI*t),r=.034*k*pow(max(0,h),.74);
      const w=.92-.174*j;
      return [x+s*l*(.614*t+.13*h)+s*r+.035*sin(6*t+j),y+l*((.32-.043*j)*h+w*t)-r,
        z+l*t*t*.321+r*.83+.051*h*cos(5*t+j),.0011+.021*pow(max(0,h),.66)];
    });
    g.cord(points,.01,k===2?ivory:k===0?muscle:tissue,6,false,i=>[tip,clamp((i-3)/6)]);
    paths.push(points);
  }
  for(let p=3;p<12;p+=2){
    g.bind(p>6?tip:base);
    g.cord(paths.map(row=>[...row[p].slice(0,3),.007]),.007,pearl,4);
  }
  // Uneven amber sensory blisters lie along a single edge.
  for(let p=4;p<13;p+=2){
    g.bind(p>6?tip:base);
    const [x,y,z]=paths[3][p],r=.014+g.rand()*.023;
    g.ball(x,y,z-.017,r,r*1.49,r*.87,p%4?pearl:muscle,7,5);
    const l=.057+g.rand()*.123;
    g.cord([[x,y,z,.021],[x+s*.016,y+l*.33,z-.021,.013],[x+.043*s,y+l,z+.011,.001]],.013,ivory,6);
  }
  // A thin striated sail runs from a cartilage arch into the throat.
  const sheet=(u,v)=>{
    const row=paths[2];
    const q=u*12.999,i=q|0,f=q-i;
    const px=row[i][0]*(1-f)+row[i+1][0]*f;
    const py=row[i][1]*(1-f)+row[i+1][1]*f;
    const pz=row[i][2]*(1-f)+row[i+1][2]*f;
    const width=sin(PI*u)*(.237+.063*cos(j*4)+.071*cos(32*u));
    return [px-s*.097*v,py-v*width,pz+.027*cos(21*u+v)+.083*v*v,.59+.35*v,tip,clamp((q-3)/6)];
  };
  g.bind(base);g.patch(18,6,0x964434,sheet,s<0);
  g.patch(18,6,0x7d2c2a,(u,v)=>{const p=sheet(u,v);p[2]+=.004;return p;},s>0);
  return {base,tip,s,j};
}

function fringe(g,parent,s,i) {
  const x=s*(.184+i*.028),y=.935-.041*i,z=-.398+.054*i;
  const len=.413+.19*sin(i*1.76+s*.64), count=7;
  g.zone=5;
  const bones=[];
  for(let j=0;j<count;j++){
    const a=j/(count-1), h=y-a*len, dx=s*(.11*sin(a*4)+.053*i*a), dz=-.44*a-.139*sin(a*5);
    bones.push(g.bone('Волокно',bones[j-1]||parent,x+dx,h,z+dz));
  }
  for(let j=0;j<count-1;j++){
    g.bind(bones[j]);
    const p=bones[j].origin,q=bones[j+1].origin;
    const a=1-j/count,b=1-(j+1)/count;
    g.cord([[p.x,p.y,p.z,.047*a],[(p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,.035*a],
      [q.x,q.y,q.z,.047*b]],.02,(i+j)%3?muscle:tendon,6,false,k=>[bones[j+1],k*.5]);
    if(j%2===0){
      g.cord([[p.x,p.y,p.z,.02*a],[p.x+s*.063,p.y+.027,p.z-.03,.01*a],
        [p.x+s*.128,p.y-.012,p.z-.069,.002]],.01,pearl,5);
    }
  }
  return {s,i,bones};
}

export function makeCreature(){
  const g=new Tailor(0x559ac), rand=g.rand;
  const thorax=g.bone('Узел',null,0,.736,0);
  const bell=g.bone('Резонатор',thorax,-.021,.76,.237);
  const crest=g.bone('Слуховой венец',thorax,.016,1.016,-.299);
  const mirror=g.bone('Отросток',crest,0,1.117,-.421);
  g.bind(thorax);
  g.loft([
    [.228,.041,.092,0,.067,.41],[.31,.191,.297,.017,.103,.58],
    [.435,.304,.415,-.021,.087,.76],[.52,.328,.476,-.013,.064,.94],
    [.67,.324,.491,.017,.03,.84],[.76,.35,.479,.03,.038,.87],
    [.823,.324,.438,.015,.023,1],[.911,.282,.397,.015,-.021,.94],
    [.979,.239,.324,-.011,-.078,.9],[1.062,.156,.182,-.056,-.124,.98],
    [1.124,.039,.037,-.063,-.136,1]
  ],velvet,32,.98,(p,a,u,v,j)=>{
    const ripple=.032*sin(8*a+j*.61)+rand()*.026;
    p[0]+=ripple*u;p[2]-=ripple*v;p[3]*=.71+rand()*.62;
  });
  // An inflated sac presses between the rib-struts as it vocalises.
  g.zone=2;g.bind(bell);
  g.ball(-.096,.785,.247,.317,.345,.406,tissue,24,16,.91,(p,a,u,v,j)=>{
    const d=.023*sin(5*a+j*.45);p[0]+=u*d;p[2]-=v*d;p[3]*=.74+rand()*.59;
  });
  for(let i=0;i<32;i++){
    const a=TAU*i/32;
    const pts=Array.from({length:10},(_,k)=>{
      const t=k*.31,h=a+t*.45;
      return [-.087+.33*sin(h)*sin(t),.78+.357*cos(t),.251+.416*cos(h)*sin(t),.003+rand()*.011];
    });
    g.cord(pts,.012,i%5===0?tendon:i%2?vein:muscle,5);
  }
  g.zone=1;g.bind(thorax);
  for(const s of [-1,1])for(let i=0;i<9;i++){
    const z=-.416+i*.118, l=1-.028*abs(i-4);
    const points=Array.from({length:13},(_,j)=>{
      const t=j/12,a=t*PI;
      return [s*(.093+.317*sin(a)*l)-.044*i/9,.717+.417*cos(a)*l+.027*sin(i*2),
        z+.097*sin(a+i*.26),.013+.018*(1-t)];
    });
    g.cord(points,.024,i%3?tendon:ivory,7);
    g.cord(points.map(([x,y,z,r])=>[x+s*.013,y+.009,z+.034,r*.69]),.014,muscle,6);
  }
  g.zone=0;g.bind(crest);
  // The throat remains attached as the smaller form unfolds.
  g.loft([[.54,.136,.164,0,-.238,.57,thorax,1],[.666,.24,.191,0,-.284,.81,thorax,.9],
    [.766,.196,.183,.017,-.293,.92,thorax,.64],[.83,.21,.177,.012,-.303,.81,thorax,.47],
    [.918,.184,.174,.008,-.326,.88,thorax,.27],[.98,.211,.152,0,-.349,.94,thorax,.15],
    [1.035,.172,.143,0,-.358,1]],tissue,26,.86,(p,a,u,v,j)=>{
      const r=.031*cos(a*8+j*.56);p[0]+=r*u;p[2]-=r*v;p[3]*=.87+r*6;
    });
  const face=visage(g,crest,mirror);
  const fins=[],legs=[],fronds=[];
  for(const s of [-1,1]){
    if(s<0)for(let i=0;i<4;i++)fins.push(membrane(g,crest,s,i));
    for(let i=0;i<3;i++)legs.push(appendage(g,thorax,s*.242,.596+.086*i,.038+(i-1)*.321,s,i));
    for(let i=0;i<4;i++)fronds.push(fringe(g,crest,s,i));
  }
  const plates=[];
  for(const s of [-1,1])for(let j=0;j<4;j++)plates.push(mantle(g,thorax,s,j));
  const {signal,clothes}=remnants(g,thorax);
  const material=mucosa(),mesh=g.finish(material),root=g.root;
  root.name='Резонатор';
  const spray=droplets(root);
  const rig=animateBody({root,thorax,bell,crest,mirror,legs,fronds,fins,plates,material,face,signal,clothes,spray});
  return {root,mesh,...rig};
}

// Folded louvres cup the cold mass. The deepest lobes open first and the
// staggered hinges reveal blood vessels running back toward the resonator.
function mantle(g,thorax,s,j){
  const z=-.369+.212*j,x=s*.196,y=.557+.037*j,l=(s<0?.85:.72)*(1-.035*j);
  const base=g.bone('Створка',thorax,x,y,z);
  const points=(u,v,d=1)=>{
    const f=PI*u,p=2*v-1,bulge=sin(f);
    const section=.046+.12*bulge;
    const strip=sin(7*v*PI+u*5-j*.91);
    const xx=.26*sin(f*.98)+.023*sin(3*f+j)-.12*u+.043*d*bulge+.008*strip;
    return [x+s*(xx-.048*p*p),y+l*u+.091*bulge-.056*p*p+.014*cos(v*14+j),
      z+p*section+.063*u+.027*sin(u*6+j*.4),.84+.13*strip+.061*cos(12*u+p)];
  };
  g.zone=2;
  g.patch(20,12,j%2?0x8e473a:0x9d6754,(u,v)=>points(u,v),s>0);
  g.patch(20,12,0x6a2a2a,(u,v)=>points(u,v,-1),s<0);
  for(let k=0;k<6;k++){
    const line=Array.from({length:17},(_,i)=>{
      const u=i/16,v=k/5+.037*sin(i*.94)*sin(u*PI),p=points(u,v);
      p[0]+=s*.006;
      p[3]=(.004+.008*sin(u*PI))*(k%5===0?1.37:.55);
      return p;
    });
    g.zone=k%5===0?1:0;
    g.cord(line,.01,k%5===0?tendon:k%2?vein:muscle,5);
  }
  g.zone=4;
  for(let k=0;k<6;k++){
    const [x,y,z]=points(.17+k*.127,.046+.23*g.rand());
    const r=.021+g.rand()*.026;
    g.ball(x,y,z,r*.73,r*1.63,r,k%2?0x602332:0x542a2f,9,6);
  }
  return {base,s,j};
}

