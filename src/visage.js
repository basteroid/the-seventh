// A failed copy of the expedition crew. Two mismatched halves of the face
// articulate independently, held together by the tissue behind the cheek.
import {TAU,clamp} from './costume.js';
const {sin,cos,PI,pow,max,exp,sqrt}=Math;
const bone=0xddb080,enamel=0xefe1ba,fat=0xd0a06c,skin=0xd2a18c,blush=0xa06559,
  tissue=0x822333,deep=0x420f22,gum=0x71202d,dry=0x452833,wine=0x7d1b2b;
const bell=(a,b,w)=>exp(-((a-b)**2)/(w*w));
const path=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i));

function eye(g,anchor,px,py,pz){
  const orb=g.bone('Неподвижный взгляд',anchor,px,py,pz);
  g.zone=7;
  g.ball(px,py,pz,.064,.053,.058,0xf3ddbf,24,14,1,(p,a,u,v,j)=>{
    p[3]*=.87+.14*cos(a*3+j*.24);
  });
  // Tear film, an off-centre iris and a narrowly constricted pupil.
  g.ball(px+.009,py+.006,pz-.052,.032,.029,.012,0x344542,18,8);
  g.ball(px+.01,py+.006,pz-.056,.025,.023,.011,0x869b83,18,8);
  g.ball(px+.011,py+.006,pz-.065,.013,.017,.007,0x120e13,16,8);
  for(let i=0;i<14;i++){
    const a=TAU*i/14,u=cos(a),v=sin(a);
    g.cord([[px+.009+.013*u,py+.006+.013*v,pz-.067,.00094],[px+.009+.025*u,py+.006+.022*v,pz-.061,.0015]],.001,0x47483c,4);
  }
  g.ball(px-.001,py+.018,pz-.069,.0053,.0048,.0029,0xfffcf1,8,5);
  for(let i=0;i<6;i++) {
    const a=PI*.84+.055*i;
    g.cord(path(6,(u,j)=>{
      const x=cos(a)*(.056-.031*u),y=sin(a)*.043+.002*sin(j*4);
      return [px+x,py+y,pz-.058*sqrt(max(0,1-(x/.064)**2-(y/.053)**2)),.0016-.0011*u];
    }),.001,0x9b493c,4);
  }
  const lid=g.bone('Веко',anchor,px,py,pz+.014);
  for(const s of [-1,1]){
    g.zone=6;
    g.bind(s>0?lid:anchor);
    const strip=(u,v)=>{
      const a=PI*(u-.5),f=cos(a),k=v*(.019+.013*f);
      return [px+sin(a)*(.069+.015*v),py+s*((s>0?.034:.024)*f+k)-.006*u,
        pz-(.052-.015*v)*f+.019*v-.007*sin(v*PI),.64+.37*v];
    };
    g.patch(16,6,s>0?blush:skin,strip,s<0);
    g.zone=4;
    g.cord(path(19,u=>[...strip(u,0).slice(0,3),.004+.003*sin(u*PI)]),.006,s<0?0xb26053:dry,6);
    if(s>0)for(let i=0;i<17;i++){
      const [x,y,z]=strip((i+.5)/17,.13);
      g.strand(x,y,z,-.004,.003+g.rand()*.006,-.013,.0011,0x28201a);
    }
  }
  return {orb,lid};
}

// The opening is a longitudinal fault. One side is still skin, the other
// has slipped around the back of the skull, exposing parallel cheek bundles.
function cheek(g,crest,s) {
  const clean=s<0;
  const hinge=g.bone(clean?'Оттиск лица':'Отрыв',crest,s*.174,1.116,-.323);
  const tilt=clean?.01:-.041;
  const face=(u,v)=>{
    const h=max(0,sin(v*PI)),middle=v-.5;
    const c=-.016+.031*sin(v*7.4+.9)+.023*v;
    const tear=.009*sin(v*82)+.005*cos(v*118+s)+.007*cos(v*47);
    const line=c+s*(.019+(clean?.049:.117)*h**1.23+tear*h);
    const outer=s*(.107+.169*h**.61+.022*sin(7*v)-.043*bell(v,.08,.157))+.02*middle;
    const x=line+(outer-line)*u;
    let y=.771+.671*v+tilt+.026*sin(4*v+u*1.7)+.033*middle*sin(4*u)-.062*u*u*pow(v,5)+.047*u*u*pow(1-v,4);
    const curve=(u-.26)**2;
    let z=-.639+.287*curve+.159*(2*middle)**4-.032*h;
    if(clean){
      // A broken bridge of the nose, brow, eye socket and lower lip.
      z+=.051*bell(u,.485,.237)*bell(v,.631,.085);
      z-=.041*bell(u,.471,.384)*bell(v,.744,.047);
      z-=.036*bell(u,.506,.248)*bell(v,.494,.069);
      z-=.066*bell(u,.038,.18)*bell(v,.507,.169);
      z-=.029*bell(u,.228,.227)*bell(v,.261,.048);
      z+=.009*cos(117*v+3*sin(6*u))*bell(v,.825,.088)*bell(u,.419,.43);
    }else{
      z+=.043+.039*sin(23*u+4*v)*h+.016*sin(14*v+u*8);
      y+=.043*u+.053*sin(13*u+v)*u*(1-u);
    }
    const shade=.91+.105*sin(v*43+u*4)-.21*bell(u,0,.108)-.077*cos(v*94+u*5);
    return [x,y,z,shade];
  };
  g.zone=clean?6:0;
  g.patch(24,49,clean?skin:0x9d2933,face,s<0);
  // Roll the outer perimeter behind the temples and sew to the nape.
  const temple=(u,v)=>{
    const [x,y,z]=face(1,v);
    return [x*(1-u*.73)+s*.094*sin(u*PI),y-.061*u,z+(-.237-z)*u,.86-.45*u];
  };
  g.patch(12,49,clean?blush:deep,temple,s<0);
  // The cut rolls into the scalp above, and behind the jaw at the lower end.
  for(const v0 of [0,1]){
    const round=(u,v)=>{
      const front=face(u,v0),end=temple(v,v0),f=sin(v*PI);
      return [front[0]+u*(end[0]-face(1,v0)[0])+s*f*.02*(1-u),
        front[1]-.061*v+(v0?1:-1)*.067*f*(1-u),
        front[2]+(-.237-front[2])*v,.84-.36*v];
    };
    g.patch(24,12,clean?blush:gum,round,v0?s<0:s>0);
    if(v0&&clean)for(let k=0;k<131;k++){
      const [x,y,z]=round(g.rand(),g.rand()*.69);
      g.strand(x,y,z,-.022*g.rand(),.019+.026*g.rand(),.039+.046*g.rand(),.0023,k%3?dry:0x735147);
    }
  }
  if(clean){
    for(let k=0;k<6;k++){
      g.cord(path(21,(t,i)=>{
        const [x,y,z]=temple(.012+t*.839,.254+.111*k+.044*sin(t*4.292));
        return [x-.003,y,z,.003+.002*cos(i*.741)];
      }),.005,k%2?dry:gum,4);
    }
    const [ex,ey,ez]=temple(.389,.528);
    g.ball(ex-.014,ey,ez,.024,.083,.051,blush,14,9);
    g.ball(ex-.035,ey,ez-.013,.012,.041,.021,gum,10,7);
    g.cord(path(19,(_,i)=>{
      const a=i/19*TAU;
      return [ex-.029,ey+.066*cos(a),ez+.039*sin(a)-.018*cos(a),.011+.004*cos(3*a)];
    }),.009,skin,6,true);
  }
  g.zone=0;
  const cut=(u,v)=>{
    const [x,y,z]=face(0,v);
    return [x+s*(u*.103-.013*sin(PI*u)),y+.015*sin(v*23+u)*u,z+(-.384-z)*u,
      .43+.39*cos(u*1.47)+.169*sin(77*v+u*9)];
  };
  g.patch(11,44,0x8e2632,cut,s>0);
  for(let j=0;j<5;j++){
    const q=.061+j*.127;
    g.cord(path(36,(v,i)=>{
      const [x,y,z]=cut(q+.043*sin(i*1.96+j),v);
      return [x-.008*s,y,z,.005+g.rand()*.009];
    }),.009,j===0?gum:j===2?fat:wine,5);
  }
  g.zone=4;
  for(let j=0;j<37;j++){
    const v=.021+j*.0258,[x,y,z]=face(.037,v),r=.007+.012*g.rand();
    g.ball(x,y,z-.003,r,r*(.77+g.rand()),r*.764,j%4?gum:fat,7,5,.88);
  }
  // Old incisors on one side, then a smaller row growing sideways.
  g.zone=3;
  for(let j=0;j<(clean?11:15);j++) {
    const v=.251+j*(clean?.036:.031),[x,y,z]=cut(.096,v);
    const len=(clean?.031:.057)*(.82+.55*g.rand()),rad=.008+g.rand()*.007;
    g.cord([[x,y,z,rad*.96],[x-s*len*.26,y+.001,z-.014,rad*1.13],
      [x-s*len*.77,y-.008,z-.028,rad*.73],[x-s*len,y-.022,z-.027,clean?.0038:.0008]],.01,j%3?enamel:bone,7);
  }
  g.zone=6;
  if(clean){
    const [x,y,z]=face(.04,.461);
    g.ball(x-.011,y-.029,z-.003,.032,.024,.021,blush,13,9);
    g.ball(x-.012,y-.037,z-.019,.015,.008,.006,deep,10,7);
    for(const k of [-1,1]) {
      g.cord(path(13,(u)=>{
        const [x,y,z]=face(.02+u*.536,.278+.012*k+.05*u*u);
        return [x,y,z-.014,.012-.009*u];
      }),.009,k===1?0x80413c:0xae6559,7);
    }
    for(let i=0;i<94;i++){
      const u=g.rand()*.62+.035,v=.13+g.rand()*.156;
      const [x,y,z]=face(u,v);
      g.strand(x,y,z,-.002,-.006-g.rand()*.008,-.006,.0014,dry);
    }
    for(let i=0;i<77;i++){
      const u=.147+g.rand()*.59,v=.739-.061*u*u+.035*g.rand();
      const [x,y,z]=face(u,v);
      g.strand(x,y,z,-.018,.006,-.011,.0022,0x382a26);
    }
    const [ox,oy,oz]=face(.493,.633);
    const optic=eye(g,hinge,ox,oy,oz-.034);
    return {hinge,s,face,optic};
  }
  for(let k=0;k<11;k++){
    const u=.089+k*.083;
    g.zone=k%3?0:1;
    g.cord(path(23,(v,i)=>{
      const [x,y,z]=face(u+.024*sin(i*.711+k),v);
      return [x,y,z-.007,.008+.021*sin(v*PI)**1.68*(.79+.194*cos(3*u+18*v))];
    }),.021,k%3?0xa73b35:0xc38b6c,7);
  }
  const [ox,oy,oz]=face(.547,.62);
  g.zone=4;
  g.ball(ox,oy,oz-.022,.061,.092,.057,deep,14,11,.81);
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    g.ball(ox+.044*cos(a),oy+.065*sin(a),oz-.063,.017,.024,.021,i%4?gum:bone,8,6);
  }
  g.ball(ox+.016,oy-.012,oz-.069,.032,.045,.027,0x301421,13,8);
  return {s,hinge,face};
}

export function visage(g,crest,mirror){
  g.bind(crest);
  g.zone=4;
  g.ball(.012,1.077,-.37,.253,.371,.176,0x531728,24,19,.84,(p,a,u,v,j)=>{
    p[0]+=.019*cos(j*2.7)*u;p[1]+=.011*sin(5*a);p[2]+=.018*sin(a*5)*v;p[3]*=.41+.51*g.rand();
  });
  // The vault is fluted around an old injury. Short lengths of the soft
  // covering still cling to the inner chamber as the forehead pulls away.
  for(let i=0;i<8;i++){
    const x=-.179+.049*i,l=.071+.037*g.rand();
    const h=1.338+.051*cos(x*10.88),z=-.493+.053*sin(17*x)**2;
    g.zone=i%2?0:4;
    g.ball(x,h,z,.045,l,.071,i%3?0x712239:0xa25347,10,7,.813,(p,a,u,v,j)=>{
      p[0]+=.016*sin(j*.68+x*4.8);p[1]+=.009*cos(a*3+13*x);
      p[3]*=.7+.27*cos(a*5);
    });
    g.zone=i%3?0:1;
    g.cord(path(13,(v,k)=>{
      const f=sin(v*PI);
      return [x+.029*f+.014*cos(9*v+i),h+.053-v*.168,z-.049-.024*f,.008+.005*sin(1.7*k)];
    }),.009,i%3?gum:fat,5);
  }
  for(let i=0;i<6;i++) {
    g.zone=2;
    const k=i*.079-.189;
    g.cord(path(18,v=>{
      const f=sin(v*PI);
      return [k+.023*sin(i*.783+v*5),.855+.553*v,-.397-.162*f+.046*cos(v*5.2+k),
        .009+.013*f];
    }),.011,i%3?0x691b2a:0xaa5e49,5);
  }
  const a=cheek(g,crest,-1),b=cheek(g,crest,1);
  // A second moving larynx rises between the fragments of the first.
  g.bind(mirror);g.zone=4;
  g.ball(0,1.044,-.537,.154,.228,.078,0x240914,20,16,.91);
  for(let k=0;k<4;k++){
    g.cord(path(37,(v,i)=>{
      const t=TAU*i/37;
      return [.031*sin(2*t)+(.104-.018*k)*cos(t),1.032+(.182-.026*k)*sin(t),-.572-.014*k+.013*cos(t*5),
        .019-.0025*k+.005*cos(t*9+k*.73)];
    }),.012,k%2?deep:tissue,7,true);
  }
  g.zone=3;
  for(let i=0;i<46;i++){
    const a=TAU*g.rand(),x=.067*cos(a)+.03*sin(2*a),y=.126*sin(a);
    g.cord([[x,1.038+y,-.616,.008],[x*.87,1.035+y*.83,-.644,.004],[x*.54,1.044+y*.62,-.646-g.rand()*.031,.001]],.006,i%3?bone:wine,5);
  }
  // A sparse cross-stitch of elastic, high-gloss strands. Each endpoint stays
  // attached to the lip of its own cheek through the full gape.
  g.bind(a.hinge);g.zone=8;
  for(let i=0;i<19;i++){
    const v=.083+g.rand()*.823;
    if(v>.346&&v<.644&&i%3)continue;
    const [x,y,z]=a.face(.011,v),[x1,y1,z1]=b.face(.016,clamp(v+.129*(g.rand()-.5)));
    const sag=.009+g.rand()**2*.096;
    g.cord(path(10,(u)=>{
      const k=sin(u*PI);
      return [x+(x1-x)*u,y+(y1-y)*u-sag*k,z+(z1-z)*u-.013-.029*k,.0017+(.006+.004*(i%2))*(1-k)**2];
    }),.002,i%4?0xd4a69b:gum,4,false,j=>[b.hinge,j/9]);
  }
  // Two irregular side walls visibly stretch toward the throat. Their
  // weighted roots leave a clear path for the contracting inner mouth.
  for(const side of [a,b]){
    g.zone=0;
    g.bind(side.hinge);
    const fold=(u,v)=>{
      const h=sin(PI*v),p=side.face(.071,v*.818+.086);
      const targetX=side.s*(.047+.076*h);
      return [p[0]+(targetX-p[0])*u,p[1]+(.793+.568*v-p[1])*u,
        p[2]+(-.484-.086*h-p[2])*u+.029+.012*sin(47*v+.9*u),
        .53+.24*cos(62*v+4*u),mirror,u];
    };
    g.patch(7,29,0x812532,fold,side.s>0);
    for(let i=0;i<6;i++){
      const v=.12+.148*i;
      g.cord(path(9,u=>{
        const [x,y,z]=fold(u,v+.019*sin(u*4+i));
        return [x,y,z-.014,.014-.007*sin(u*PI)];
      }),.009,i%4?wine:fat,5,false,j=>[mirror,j/8]);
    }
  }
  return {a,b};
}
