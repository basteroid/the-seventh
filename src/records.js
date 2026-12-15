// Evidence is rendered from the very same observations used by the notebook.
// Scratches and dropout are repeatable and never consume the simulation RNG.
import {crew} from './crew.js';
import {places} from './evidence.js';
import {randomSource} from './costume.js';

const W=960,H=720, tau=Math.PI*2;
const {sin,cos,min,max,sqrt,atan2,hypot}=Math;

export function studio(canvas,seed,plate=true) {
  if(plate||canvas.width!==W||canvas.height!==H){
    canvas.width=W;canvas.height=H;
  }
  const c=canvas.getContext('2d',{willReadFrequently:plate});
  const random=randomSource(seed);
  const grad=(x,y,X,Y,...tones)=>{
    const g=c.createLinearGradient(x,y,X,Y);
    tones.forEach((v,i)=>g.addColorStop(i/(tones.length-1),v));
    return g;
  };
  const radial=(x,y,r,...tones)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r);
    tones.forEach((v,i)=>g.addColorStop(i/(tones.length-1),v));
    return g;
  };
  const line=(pts,col,w=2)=>{
    c.beginPath();c.moveTo(...pts[0]);
    for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
    c.lineWidth=w;c.lineJoin=c.lineCap='round';c.strokeStyle=col;c.stroke();
  };
  const shape=(d,fill,stroke,width=1)=>{
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
  };
  const box=(x,y,w,h,tone,r=0,edge,weight=1)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);
    if(tone){c.fillStyle=tone;c.fill();}
    if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.stroke();}
  };
  const oval=(x,y,rx,ry,col,edge,weight=1,angle=0)=>{
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);
    if(col){c.fillStyle=col;c.fill();}
    if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.stroke();}
  };
  const print=(s,x,y,px,col,align='left',font='Consolas, monospace',style='bold')=>{
    c.font=style+' '+px+'px '+font;c.textAlign=align;c.textBaseline='middle';
    c.fillStyle=col;c.fillText(s,x,y);
  };
  const camera=(x,y,a,fn)=>{
    c.save();c.translate(x,y);c.rotate(a);fn();c.restore();
  };
  const grind=(amp,crt=false)=>{
    const img=c.getImageData(0,0,W,H),d=img.data;
    const source=crt?d.slice():null;
    for(let y=0;y<H;y++){
      const v=y/H-.5;
      const crush=(random()-.5)*.045;
      const wobble=crt?(2*sin(.033*y)+sin(.07*y)+(random()-.5)*3+(y>471&&y<481?17*random():0))|0:0;
      const stripe=crt?(.88+crush+.146*sin(y*1.65))*(y===620||y===468?1.87:1):1;
      for(let x=0;x<W;x++){
        const i=(y*W+x)*4;
        const u=x/W-.5,r2=u*u+v*v;
        const l=(1-(crt?2.54:1.55)*r2*r2)*stripe;
        const n=(random()+random()-1)*amp;
        if(crt){
          const q=4*(W*y+min(W-3,max(2,x+wobble)));
          const k=(source[q]*.54+source[q-4]*.28+source[q+4]*.18)*l+n;
          d[i]=k*.84+4;d[i+1]=k*.98+9;d[i+2]=k*.97+11;
        }else{
          d[i]=d[i]*l+n;d[i+1]=d[i+1]*l+n;d[i+2]=d[i+2]*l+n;
        }
      }
    }
    c.putImageData(img,0,0);
  };
  return {c,random,grad,radial,line,shape,box,oval,print,camera,grind};
}

function keyBit(a,key,x,y,r,color) {
  if(key===0)a.oval(x,y,r,r,color);
  if(key===1)a.box(x-r,y-r,2*r,2*r,color);
  if(key===2)a.shape('M'+x+' '+(y-r*1.16)+' l'+(r*1.16)+' '+(r*2)+' h-'+(r*2.32)+'Z',color);
}

function garage(a,s){
  const {c,grad,radial,random,line,shape,box,oval,print,camera,grind}=a;
  box(0,0,W,H,grad(0,0,0,H,'#302f2c','#a0a29b','#646661'));
  // An oblique view of the refrigerated vestibule, fixed to the ceiling.
  for(let i=0;i<15;i++){
    const x=i*58-110;
    line([[x,0],[x+36,356+x*.09]],'#4e4e4e',5);
    line([[x+5,0],[x+41,356+x*.09]],'#878787',3);
  }
  shape('M0 335L960 466V720H0Z',grad(0,350,0,720,'#bfc4bf','#868c8a','#414341'));
  for(let i=0;i<11;i++)line([[i*102-170,348+i*12],[i*142-556,720]],'#424242',2);
  for(let i=0;i<6;i++)line([[0,363+i*60],[960,496+i*75]],'#404040',3);
  shape('M128 30L514 77L551 421L150 360Z','#272727','#d3d3d3',8);
  shape('M147 43L492 86L529 409L167 349Z',grad(170,116,204,372,'#0e1111','#222626','#b1b8b2'));
  shape('M227 29L45 80L55 466L256 357Z',grad(3,221,244,191,'#2e2e2e','#838383','#c9c9c9'),'#ddd',4);
  line([[62,102],[205,65],[228,336],[88,422],[62,102]],'#333',6);
  line([[75,215],[109,206],[113,249]],'#fff',9);
  box(253,24,205,61,radial(336,56,108,'#fff','#c8c8c8','#5e5e5e'),3);
  print('ХОЛОДИЛЬНИК',355,55,26,'#171717','center');
  for(let i=0;i<4;i++)line([[518+13*i,0],[546+15*i,188],[613+15*i,211]],'#313131',8);
  shape('M584 0H960V543L601 457Z',grad(566,191,929,246,'#272727','#898989','#7c7c7c'));
  shape('M629 102L911 150V383L641 317Z','#242424','#bbb',4);
  for(let i=0;i<5;i++){
    const x=663+i*52,y=151+i*10;
    box(x-16,y-28,34,21,'#adadad',2);
    print('0'+(i+1),x,y-17,16,'#111','center');
    line([[x,y],[x,y+11],[x-8,y+7]],'#ccc',5);
    if(i>1){
      oval(x-6,y+25,12,16,null,'#ddd',4);
      line([[x-7,y+39],[x-10,y+98]],'#ccc',6);
      box(x-24,y+80,21,15,'#bbb');
    }
  }
  // The farther person stays in the doorway. Their face falls outside exposure.
  shape('M308 324L303 212Q292 187 306 162L332 148Q326 103 358 98Q401 93 406 127L400 155L431 171L483 193L559 182L620 168L664 172L676 184L649 196L624 192L573 210L489 229L437 219L449 349L412 390L342 375Z',
    grad(332,96,490,267,'#080808','#151515','#282828'));
  shape('M326 128Q339 87 375 100Q409 107 407 145L389 120Z','#333');
  line([[418,179],[480,204],[550,196],[612,178]],'#505050',4);
  for(let i=0;i<4;i++)line([[644,177+6*i],[669,177+4*i]],'#313131',3);
  // The nearer person's tether crosses three floor joints and runs into the dark.
  shape('M211 345Q252 438 168 516Q145 543 213 566Q248 582 342 554',null,'#282828',10);
  shape('M211 345Q252 438 168 516Q145 543 213 566Q248 582 342 554',null,'#cacaca',5);
  shape('M244 720L273 581L404 572L422 720H358L338 640L316 720Z','#151515');
  shape('M261 385L303 344L380 332L461 361L469 416L423 539L426 602L327 622L243 591L229 529L234 423Z',
    grad(249,483,446,345,'#171717','#383838','#313131','#6a6a6a'));
  shape('M240 387Q211 431 199 498L184 569L199 592L223 575L248 543L265 512L279 467L280 402Z','#262625');
  for(let i=0;i<5;i++)line([[221-i*6,477+i*19],[253-i*7,489+i*16]],'#464646',5);
  shape('M381 353Q437 345 480 311L548 257L635 212L678 196L701 205L703 221L673 234L614 261L554 306L468 389L435 421L407 412Z',
    grad(475,293,519,348,'#898989','#494949','#1d1d1d'));
  line([[623,215],[640,242]],'#a7a7a7',9);
  line([[505,297],[538,323]],'#979797',8);
  line([[533,270],[551,302]],'#252525',6);
  line([[685,211],[707,209],[717,218]],'#535353',6);
  oval(695,226,9,13,null,'#ddd',4);
  line([[695,239],[712,289]],'#e9e9e9',7);box(708,274,19,14,'#e2e2e2');
  shape('M286 325Q267 271 312 251Q370 222 408 265L423 300L410 351L380 372L307 360Z',grad(285,270,391,353,'#696969','#383838','#191919'));
  shape('M281 335Q337 366 417 333L424 358Q380 396 296 367Z','#222');
  line([[254,543],[343,571],[425,556]],'#111',13);
  line([[249,546],[347,572],[425,556]],'#ccc',5);
  oval(256,546,18,24,null,'#dadada',5,.5);
  for(let i=0;i<4;i++)oval(205+i*5,565,40,47,null,'#bbb',3,.5);
  // An optical enlargement of the key, in the camera's own luminance range.
  line([[736,297],[754,331],[754,423]],'#eee',2);
  box(596,410,311,195,'#171717',2,'#ddd',3);
  camera(748,500,-.15,()=>{
    box(-135,-76,269,153,grad(0,-80,0,77,'#242424','#515151','#252525'));
    box(-116,-51,222,21,'#bbb');
    box(-49,-45,151,87,'#ddd');
    line([[-119,-51],[104,-51]],'#fff',5);
    line([[-106,-34],[86,-34]],'#555',4);
    keyBit(a,s.key,31,9,26,'#333');
    box(-42,26,27,19,'#393939');
  });
  print('× 8',615,580,26,'#fff');
  for(let j=0;j<440;j++){
    const x=random()*W,y=random()*H;
    box(x,y,random()*24,random()*2,'rgba(230,235,227,.26)');
  }
  c.shadowBlur=5;c.shadowColor='#080808';c.shadowOffsetX=4;c.shadowOffsetY=3;
  print('КАМ. 03',47,57,38,'#fff');print('ПАУЗА  ▮▮',907,57,37,'#fff','right');
  print('19.11.96',49,666,46,'#fff');print('14:29:11',907,666,47,'#fff','right');
  c.shadowBlur=0;c.shadowOffsetX=0;c.shadowOffsetY=0;
  grind(56,true);
}

function bench(a) {
  const {grad,box,random,line}=a;
  box(0,0,W,H,grad(100,0,850,710,'#856448','#493625','#2c201a'));
  for(let i=0;i<1450;i++){
    const x=random()*W-260,y=random()*H;
    line([[x,y],[x+145,y-7],[x+257,y-15],[x+415,y-19]],i%2?'rgba(26,12,8,.20)':'rgba(220,190,126,.055)',.5+random()*3);
  }
  line([[0,175],[960,126]],'#211a15',6);
  line([[0,615],[960,566]],'#211a15',7);
}

function cassette(a,s) {
  const {c,grad,radial,random,line,shape,box,oval,print,camera,grind}=a;
  bench(a);
  camera(500,340,.12,()=>{
    box(-288,-524,565,929,'#b6ad8c');
    for(let i=0;i<24;i++)line([[-287,-507+i*40],[277,-507+i*40]],'#73796288',2);
    line([[-243,-531],[-243,409]],'#9a3e34',3);
  });
  camera(476,351,-.127,()=>{
    c.shadowBlur=42;c.shadowOffsetY=26;c.shadowOffsetX=13;c.shadowColor='#090503da';
    box(-363,-227,726,454,'#151616',19);
    c.shadowBlur=0;c.shadowOffsetY=0;c.shadowOffsetX=0;
    box(-363,-229,726,449,grad(-260,-233,182,214,'#48433a','#131414','#34332e','#141718'),18,'#090d0d',5);
    box(-354,-220,708,429,null,12,'#8e867455',3);
    box(-337,-197,674,324,'#0a0c0b',25,'#4e4c40',4);
    box(-328,-187,656,306,grad(-280,-174,275,133,'#decda2','#bfb18b','#ac9974'),21);
    for(let i=0;i<6;i++)box(-328,-87+i*21,656,14,i===0?'#752f1f':'#a9512d');
    box(-325,42,650,13,'#343c37');
    box(-325,60,650,5,'#343c37');
    box(-304,-162,54,51,'#262d28',3);
    print('А',-277,-135,39,'#d7cea7','center','Arial, sans-serif');
    print('ПРОБА 17   /   19.11.96',-227,-133,34,'#222923','left','Georgia, serif','italic bold');
    line([[-228,-106],[298,-106]],'#343c37',2);
    box(-278,-77,556,122,'#10100f',46,'#f3d9ae',5);
    box(-94,-52,188,77,'#9b8b70',12,'#4c493f',5);
    for(const s of [-1,1]){
      const x=182*s;
      c.save();
      c.beginPath();c.roundRect(-91,-50,182,73,9);c.clip();
      const r=s<0?108:159;
      oval(x,-17,r,r,'#221811','#0e1010',4);
      for(let i=0;i<6;i++)oval(x,-17,r-4-i*5,r-4-i*5,null,'#594332',1);
      c.restore();
      oval(x,-17,54,54,'#33322e','#817d6a',2);
      oval(x,-17,43,43,'#c7bf9c','#100f0d',4);
      oval(x,-17,32,32,radial(x,-17,34,'#4e3826','#241e18','#070909'));
      for(let i=0;i<6;i++)camera(x,-17,i*tau/6+.19*s,()=>box(-6,21,12,19,'#cfc7ab',2));
      oval(x-7,-39,36,13,'#fff9e411',null,0,-.42);
    }
    for(let i=0;i<=10;i++)box(-70+i*14,-41,2,i%5?7:13,'#cfbe92');
    print('0       50       100',0,10,14,'#cfbe92','center');
    print('ФРАГМЕНТЫ ЗАПИСИ',-293,88,23,'#302d25');
    print('КОПИЯ',295,88,31,'#302d25','right','Arial, sans-serif','900');
    shape('M-236 213L-213 140H213L236 213Z',grad(0,133,0,220,'#464439','#171919'),'#090a09',3);
    for(const x of [-176,-95,95,176]){
      oval(x,183,17,17,'#121311','#716c5b',3);
      oval(x,183,10,10,'#33291d','#111',3);
    }
    for(const x of [-333,333])for(const y of [-199,185]){
      oval(x,y,15,15,'#100e0a');
      oval(x,y,10,10,grad(x-9,y-9,x+9,y+8,'#fff1c8','#595349','#b3ac9b'));
      camera(x,y,random()*3,()=>{
        line([[-6,0],[6,0]],'#161614',4);line([[0,-6],[0,6]],'#161614',4);
      });
    }
    for(let i=0;i<310;i++){
      const x=random()*687-342,y=random()*397-207;
      line([[x,y],[x+random()*19,y+random()*11]],'#f7e5b61e',random()*2);
    }
  });
  grind(21);
}

function recorder(a,s){
  const {c,random,box,grad,line,oval,print,camera,grind}=a;
  bench(a);
  camera(478,350,-.053,()=>{
    c.shadowBlur=23;c.shadowColor='#080708a6';c.shadowOffsetX=8;
    box(-387,-517,774,1013,grad(-321,-355,271,347,'#c7bea5','#f1e4c2','#cbbb99'));
    c.shadowBlur=0;c.shadowOffsetX=0;
    for(const j of [-1,1]){
      line([[337*j,-415],[337*j,402]],'#8b835e',2);
      for(let y=-400;y<415;y+=46)oval(j*365,y,11,11,'#3a2a1e','#fff4d6',2);
    }
    for(let i=0;i<32;i++)line([[-335,-400+i*26],[335,-400+i*26]],'#74816b44',1);
    print('КРОМКА-6   /   КОНТРОЛЬ ДОСТУПА',0,-267,31,'#32332f','center');
    print('19 НОЯ 96      СЕКЦИЯ 2      № 081',0,-209,26,'#565744','center');
    line([[-312,-179],[312,-179]],'#6c6852',3);
    print('14:29:11   СНЯТИЕ КЛЮЧА',-302,-137,31,'#3c4038');
    print('14:29:15   СНЯТИЕ КЛЮЧА',-302,-91,31,'#3c4038');
    const order=+s.labOriginal;
    for(let i=0;i<2;i++){
      const y=-13+i*104, id=i===0?s.key:(s.key+1+s.word)%3;
      const title=places[i===0?order:1-order].toUpperCase();
      line([[-314,y-43],[314,y-43]],'#4947369a',1);
      print((i===0?'14:38':'14:39')+'   '+title,-302,y+8,34,'#22261f');
      box(213,y-26,92,76,null,4,'#625f50',2);
      camera(259,y+11,(random()-.5)*.064,()=>keyBit(a,id,0,0,25,'#463932'));
    }
    line([[-314,154],[314,154]],'#4947369a',1);
    print('14:43   ОБРЫВ ЛИНИИ',-302,194,33,'#803726');
    print('        ЛАБОРАТОРИЯ',-302,237,33,'#803726');
    line([[-340,291],[338,291]],'#71674f88',3);
    line([[-340,295],[338,295]],'#fffcd687',3);
    for(let i=0;i<410;i++)box(random()*638-319,random()*790-395,random()*41,random()*2,'#efe0b850');
  });
  grind(20);
}

function radiograph(a,s){
  const {c,random,grad,radial,shape,box,oval,line,print,camera,grind}=a;
  box(0,0,W,H,grad(0,0,960,648,'#28414b','#060d17','#172c37'));
  box(20,18,920,684,radial(472,310,539,'#335565','#10202b','#09151c'),4,'#76909b',2);
  // Dorsopalmar projection. With fingertips up, a left thumb is on the right.
  const finger=(x0,y0,x1,y1,r0,r1,forearm=false)=>{
    const l=hypot(x1-x0,y1-y0);
    camera(x0,y0,atan2(y1-y0,x1-x0),()=>{
      const mid=(r0+r1)*.32;
      const p=new Path2D();
      p.moveTo(6,-r0);
      p.bezierCurveTo(l*.32,-r0*.84,l*.52,-mid,l-11,-r1);
      p.quadraticCurveTo(l+4,-r1,l,r1*.21);
      p.quadraticCurveTo(l+1,r1*1.15,l-11,r1);
      p.bezierCurveTo(l*.57,mid,l*.29,r0*.67,6,r0);
      p.quadraticCurveTo(-3,r0*.81,0,0);
      p.quadraticCurveTo(-2,-r0,6,-r0);
      c.fillStyle=grad(0,-r0,0,r0,'#83adc5a0','#95bdd047','#bfd3da29','#6d91ae54','#cdebf893');
      c.lineWidth=2.7;c.strokeStyle='#c8e8f679';c.fill(p);c.stroke(p);
      c.save();c.clip();
      for(let i=0;i<32;i++){
        const sx=random()*l,sy=(random()-.5)*2*r0;
        line([[sx,sy],[sx+8+random()*11,sy+random()*7-3]],'#ebf4ff20',1);
      }
      oval(9,0,7,r0*.87,'#adcce949');
      if(!forearm)oval(l-10,0,8,r1*.77,'#deeffc33');
      c.restore();
    });
  };
  c.save();
  c.beginPath();c.rect(23,21,914,678);c.clip();
  c.translate(454,30);
  c.scale(s.arm?-1:1,1);
  c.rotate(-.061);
  const rows=[
    [[-46,432],[-120,312],[-164,235],[-192,177],[-201,142]],
    [[-17,420],[-52,286],[-79,177],[-94,107],[-99,57]],
    [[16,419],[23,272],[18,151],[18,72],[15,14]],
    [[49,422],[94,287],[116,188],[131,120],[141,74]],
    [[81,442],[168,388],[222,339],[260,296]]
  ];
  c.globalCompositeOperation='screen';
  shape('M-80 710L-77 501Q-103 430-147 324L-136 286L-97 263L45 229L122 260L149 345L190 339L226 378L151 473L103 519L115 710Z','#6e99b131','#94bcd22b',3);
  rows.forEach((fingerRow,i)=>{
    const r=[13,16,17,16,20][i];
    line(fingerRow,'#8ab5cc22',r*3.1);
    fingerRow.slice(1).forEach(([x,y],j)=>{
      const [x0,y0]=fingerRow[j],dx=x-x0,dy=y-y0,l=hypot(dx,dy);
      finger(x0+dx/l*3,y0+dy/l*3,x-dx/l*3,y-dy/l*3,r*(1.17-.12*j),r*(1.05-.13*j));
    });
  });
  const carpals=[[-51,456,18,16],[-16,448,17,23],[21,452,23,24],[56,449,14,16],[78,470,18,17],[-43,487,22,18],[1,497,21,17],[42,487,21,18]];
  for(const [x,y,w,h] of carpals) {
    camera(x,y,random()*.86-.43,()=>{
      box(-w,-h,2*w,2*h,radial(0,0,w*1.19,'#9cc0cb31','#a4ccde84'),min(w,h)*.82,'#e1f3fb8d',3);
    });
  }
  finger(-39,516,-48,728,25,26,true);
  finger(44,513,50,730,45,34,true);
  c.globalCompositeOperation='source-over';
  c.shadowBlur=16;c.shadowColor='#ecffff';
  shape('M-49 554L-18 540L-24 553L-45 562Z','#ffffff','#edffff',3);
  c.restore();
  box(75,73,93,105,'#111f25',4,'#a8c9cd',3);
  print(s.arm?'П':'Л',122,129,75,'#dfecdf','center','Arial, sans-serif','900');
  for(let i=0;i<11;i++)box(769+14*i,640,2,i%5?11:21,'#b3c9c6');
  print('50 мм',837,615,23,'#bfd3d4','center');
  print('19.11.96    08:15',63,603,27,'#b4d2d7');
  print(crew[s.twin].name.toUpperCase(),63,650,32,'#d7e4dc');
  grind(21);
}

const exhibits=[
  ['Гараж •',garage],
  ['Диктофон •',cassette],
  ['Рубка • лента',recorder],
  ['Медпункт • снимок',radiograph],
  ['Проба 17 •',microscope],
  ['Холодильник • опыт',sample]
];
const shown=new WeakMap();
export function drawRecord(canvas,s){
  if(!canvas||!['note','tape'].includes(s.dialog?.kind))return false;
  const title=s.dialog.title;
  const exhibit=exhibits.find(([start])=>title.startsWith(start));
  if(!exhibit)return false;
  const key=[title,s.seed,s.twin,s.key,s.word,s.arm,s.labOriginal].join('/');
  if(shown.get(canvas)===key&&canvas.width===W&&canvas.height===H)return true;
  exhibit[1](studio(canvas,(s.seed??1)^0x3fca),s);
  shown.set(canvas,key);
  return true;
}

function microscope(a){
  const {c,random,radial,grad,oval,box,print,line,camera,grind}=a;
  box(0,0,W,H,'#020608');
  const field=radial(483,352,389,'#4e766f','#315f60','#244744','#133739','#0b1a1e','#03090c');
  oval(480,360,382,382,field,'#415450',5);
  c.save();
  c.beginPath();c.arc(480,360,377,0,tau);c.clip();
  // Dust and trapped air in a dark-field specimen.
  for(let i=0;i<1600;i++){
    const x=random()*W,y=random()*H,r=.9+random()**6*18;
    oval(x,y,r,r,'#0c30342b',i%3?'#b8fadc33':'#dffff130',min(2,r*.18));
  }
  for(const [x,y,r] of [[333,224,68],[773,338,22],[238,593,42],[654,114,48],[662,541,93]]){
    oval(x,y,r,r,radial(x-r*.32,y-r*.5,r*1.5,'#c7fae630','#113a3b58','#85cca457'),'#bef9ec78',2);
    oval(x+.18*r,y-.32*r,.42*r,.21*r,'#e1fff02e',null,0,.39);
    oval(x-.41*r,y-.53*r,.14*r,.069*r,'#deffecba',null,0,-.8);
  }
  // Dermatoglyphic whorls emerge between the refracting muscle strips.
  c.save();c.translate(487,374);c.rotate(-.43);
  c.strokeStyle='#c2ffcd9a';c.lineWidth=3.1;c.lineCap='round';
  for(let i=0;i<26;i++){
    const rx=9+i*6.79,ry=17+i*9.5;
    c.beginPath();
    for(let j=0;j<=104;j++){
      const u=j/104,t=tau*u+.002*i;
      const x=(rx+6*u)*sin(t)+17*cos(t*2+i*.026)+4*sin(t*4+.41);
      const y=(ry+8*u)*cos(t)+11*sin(t*2+i*.026)-5*sin(t*5+.42);
      if(j===0||((i===8||i===13||i===20)&&j===73))c.moveTo(x,y);
      else c.lineTo(x,y);
    }
    c.globalAlpha=min(1,(26-i)/9);
    c.stroke();
  }
  c.restore();
  const specimens=[[-40,142,1.3,-.25],[754,17,.83,.4],[202,407,1.05,.72],[623,531,.81,-.56],[333,-15,.77,1.39]];
  for(const [x,y,scale,angle] of specimens){
    camera(x,y,angle,()=>{
      c.scale(scale,scale);
      for(let j=0;j<5;j++){
        const left=j-2, path=[];
        for(let i=0;i<85;i++){
          const t=i/84;
          path.push([t*421,121*sin(t*3.3)+left*(8+9*sin(t*6))+.29*t*118+7*cos(t*13+j*.28)]);
        }
        line(path,'#06141265',21);
        line(path,grad(0,0,323,121,'#2d8d85bd','#bcf4c38c','#92db9688','#b8e3a8ed'),16);
        line(path.map(([x,y])=>[x,y-6]),'#ddffe4b2',2);
        line(path.map(([x,y])=>[x,y+5]),'#9ad8a4c4',2);
        if(j%2)continue;
        for(let k=0;k<11;k++){
          const index=4+Math.floor(random()*75),[x1,y1]=path[index];
          const r=3+random()*11;
          oval(x1,y1,r*1.82,r,radial(x1-1,y1-2,r*1.7,'#8e251f','#764132','#f6cc92a6','#a8f3aabb'),'#faedbc9e',1,.65);
          oval(x1-r*.44,y1-r*.33,r*.44,r*.14,'#e5ffbd94',null,0,.62);
        }
      }
      for(let j=0;j<30;j++){
        const t=random(),x=t*421,y=121*sin(t*3.3)+.29*t*118+7*cos(t*13);
        const dir=random()<.5?1:-1;
        const x1=x+random()*63,y1=y+dir*(32+random()*89);
        line([[x,y],[x+10,y+dir*27],[x1,y1]],'#e3ffac85',2);
        oval(x1,y1,4,7,'#ebc484a3','#feffd7bc',1,.3);
      }
    });
  }
  box(0,0,W,H,radial(480,360,379,'#113a3400','#113a3400','#000d0c02','#000a0d54','#020709e2'));
  c.restore();
  print('№ 17',43,56,31,'#afc6af');
  print('× 400',917,661,31,'#afc6af','right');
  line([[62,623],[62,643],[190,643],[190,623]],'#c5dac8',4);
  print('50 мкм',126,677,25,'#c5dac8','center');
  grind(20);
}

function sample(a){
  const {c,random,radial,grad,oval,line,box,print,camera,grind,shape}=a;
  // Brushed steel box lid catching the overhead fluorescent tubes.
  box(0,0,W,H,grad(0,0,0,H,'#17282d','#385052','#1e3238','#879491','#395058','#15282d'));
  for(let i=0;i<2300;i++){
    const x=random()*1220-250,y=random()*720;
    line([[x,y],[x+random()*450,y+random()*3]],i%2?'#deffff0b':'#06131624',random()*1.8);
  }
  line([[0,109],[960,109]],'#0a1c20',14);
  line([[0,117],[960,117]],'#a1bbb880',5);
  line([[0,629],[960,629]],'#08171b',8);
  line([[0,623],[960,623]],'#e7ffff4d',5);
  for(const x of [259,701]){
    oval(x+32,547,192,50,'#09111794');
    oval(x,590,158,43,radial(x,538,216,'#ddedf555','#ddeaff19','#14304200'));
  }
  oval(704,551,254,68,radial(700,539,256,'#b3c9cc','#9ab7bfaf','#c4ddf412'));
  for(let i=0;i<1200;i++){
    const t=random()*tau,r=sqrt(random());
    const x=704+cos(t)*239*r,y=553+sin(t)*67*r;
    line([[x,y],[x+cos(t)*random()*25,y+sin(t)*random()*12]],'#eafaff80',.5+random()*1.8);
  }
  for(const id of [0,1]){
    const x=id===0?259:701;
    camera(x,0,0,()=>{
      shape('M-137 178L-137 223Q-164 244-165 276L-165 508Q-165 563 0 564Q165 563 165 508L165 276Q164 244 137 223L137 178Z',
        grad(-168,0,168,0,'#2f4249','#a8c9c953','#2741455c','#031e2650','#b3cccf3d','#3b5055a6','#1c3238'),'#bbd5d4a0',3);
      oval(0,511,164,50,'#1c3038cf','#617c81',4);
      oval(0,501,153,41,'#152d33','#111e23',6);
      for(let i=0;i<4;i++){
        const y=175+i*15;
        oval(0,y,142,35,null,'#0b181ba4',10);
        oval(0,y-3,142,35,null,'#a9bdbb99',6);
        oval(0,y-5,141,33,null,'#efffff6f',2);
      }
      oval(0,172,140,34,'#2440436e','#deffff8e',4);
      oval(0,171,129,28,null,'#050a0c8e',5);
      // An uneven layer of loose fresh snow sits in the bottoms of both jars.
      shape('M-151 386L-151 493Q-123 538 0 536Q147 530 151 494L151 390Z',
        grad(0,373,0,538,'#d1e4ea','#96b1bc','#527685'));
      oval(0,390,151,47,grad(-145,345,102,427,'#8ca4ae','#c5d6db','#d4e4e6','#9ebdc8'));
      for(let i=0;i<1800;i++){
        const t=random()*tau,r=sqrt(random());
        const x=143*cos(t)*r,y=383+44*sin(t)*r;
        const w=.95+random()**2*5.5;
        oval(x,y,w,w*.69,i%3?'#f8ffff48':'#6782904b');
      }
      if(id===1){
        const thread=[];
        for(let j=0;j<36;j++)thread.push([-97+j*5.49,389+13*cos(j*.38)+6*sin(j*.91)]);
        line(thread,'#523d38',9);line(thread.map(([x,y])=>[x,y-4]),'#a96447',2);
        for(let j=0;j<115;j++){
          const [sx,sy]=thread[(random()*36)|0];
          const dx=sx*.23+random()*62-31,l=29+random()**1.5*129, w=1.6+random()*4.1;
          const x=sx+dx,y=sy-l;
          c.beginPath();c.moveTo(sx-w,sy);c.lineTo(x,y);c.lineTo(sx+w*1.3,sy+3);c.closePath();
          c.fillStyle=j%3?'#dcf6feb7':'#6a96a9b0';c.fill();
          line([[sx-w,sy],[x,y]],'#efffffb9',1.8);
          if(j%5===0)line([[sx+dx*.44,sy-l*.44],[x+27,y+21]],'#f6ffffae',2);
        }
      }
      for(const sign of [-1,1]){
        const v=sign;
        line([[v*126,228],[v*148,269],[v*148,507],[v*123,532]],'#b7d5d76e',11);
        line([[v*149,268],[v*151,515],[v*131,533]],'#f3fffeb6',2);
        line([[v*131,277],[v*131,493]],'#13252960',7);
        line([[v*98,261],[v*96,417]],'#edfaff48',6);
      }
      for(let j=0;j<320;j++){
        const x=random()*299-149,y=random()*248+262;
        const r=random()**4*4.9+.3;
        oval(x,y,r,r*1.28,'#3853584c','#ffffff3d',.87);
        oval(x-r*.27,y-r*.43,r*.41,r*.27,'#f1ffff91');
      }
      camera(0,476,id===0?.049:-.05,()=>{
        box(-114,-31,228,62,grad(-110,-32,122,33,'#989477','#d6cca9','#b1ae91'),3,'#877e65');
        print(id===0?'СНЕГ':'СНЕГ + № 17',0,1,29,'#253133','center','Georgia, serif','italic bold');
      });
      oval(0,540,121,13,null,'#cff2ed47',2);
      line([[-114,139],[-85,135],[-50,131]],'#f0fbffb3',3);
    });
  }
  grind(20);
}
