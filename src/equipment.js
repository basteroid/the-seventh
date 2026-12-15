// The glass, lettering and worn enamel are static. Only the instrument
// needles, selected control and pilot lamps need to be drawn each frame.
import {studio} from './records.js';
const {PI,sin,cos,min,max,round}=Math;
const TAU=2*PI;
const plates=new WeakMap();
const chalk='#d7cfac', coal='#171b19', ink='#282925';

function screw(a,x,y,r=12){
  const {oval,grad,line,camera}=a;
  oval(x+2,y+4,r+2,r+2,'#090d0cb3');
  oval(x,y,r,r,grad(x-r,y-r,x+r,y+r,'#d7c8a9','#776c56','#362d26','#928d79'),'#171917',2);
  camera(x,y,sin(x*y)*2,()=>{
    line([[-r*.67,2],[r*.67,2]],'#c0b79b',r*.28);
    line([[-r*.7,0],[r*.7,0]],'#1b1b19',r*.29);
  });
}

function panel(a,title,number,blue=false){
  const {grad,box,line,print,random}=a;
  box(0,0,960,720,grad(0,0,920,731,'#323931','#080b0c','#292826'));
  const enamel=blue?['#40545a','#607577','#273a40','#182123']:['#4d584d','#707866','#3e4a42','#212824'];
  box(17,9,928,705,'#151c1c',21,'#060907',5);
  box(17,7,926,697,grad(46,-90,609,758,...enamel),21,'#9b9c84',3);
  box(32,22,896,665,null,11,'#17201cb5',4);
  for(let i=0;i<940;i++){
    const x=random()*904+28,y=random()*662+24;
    if(i<220)line([[x,y],[x+random()*54-26,y+random()*43-21]],i%2?'#abb1a334':'#1d261e4d',1);
    else box(x,y,random()*7,random()*2.2,i%3?'#1e2b2751':'#c3c0a444');
  }
  for(const x of [57,903])for(const y of [51,665])screw(a,x,y,15);
  box(96,32,767,52,grad(0,32,0,84,'#39423b','#111817'),4,'#929078',2);
  print(title,135,58,29,chalk);
  print(number,824,58,23,'#a4a493','right');
  screw(a,112,58,6);screw(a,847,58,6);
}
function lens(a,x,y,r=21){
  const {oval,grad,radial}=a;
  oval(x+3,y+5,r+6,r+6,'#0c100ec0');
  oval(x,y,r+5,r+5,grad(x-r,y-r,x+r,y+r,'#d1cead','#212623','#827761'),'#0c0f0d',2);
  oval(x,y,r,r,radial(x-r*.44,y-r*.31,r*1.35,'#9b805a','#563b24','#180f08'),'#12160f',2);
  oval(x-r*.29,y-r*.44,r*.36,r*.14,'#efe5c271',null,0,-.36);
}
function glow(a,x,y,r,t,color='#ffae2e'){
  const {c,oval,radial}=a;
  c.save();
  c.globalCompositeOperation='lighter';
  c.globalAlpha=.91+.047*sin(t*34)+.031*sin(t*18.7);
  oval(x,y,r*3.1,r*3.1,radial(x,y,r*3.1,color+'b4',color+'39',color+'00'));
  oval(x,y,r*.96,r*.96,radial(x-4,y-5,r*1.26,'#fffada',color,color+'82'));
  c.restore();
}
function arc(a,x,y,r,f1,f2,color,width=2){
  a.c.beginPath();a.c.arc(x,y,r,f1,f2);a.c.strokeStyle=color;a.c.lineWidth=width;a.c.stroke();
}
function button(a,x,y,r,hue){
  const {oval,grad,radial}=a;
  oval(x+2,y+6,r+7,r+8,'#0c1010b0');
  oval(x,y,r+7,r+7,grad(x-r,y-r,x+r,y+r,'#c1c8b7','#413f35','#151817','#867969'),'#0b100f',2);
  oval(x,y,r,r,'#131614');
  oval(x,y+3,r-4,r-4,'#12120e');
  oval(x,y-4,r-6,r-6,radial(x-r*.45,y-r*.7,r*1.87,...hue),'#22231b',2);
  arc(a,x,y-4,r-10,3.54,4.93,'#fff3c551',3);
}
function rotary(a,x,y,r,angle){
  const {oval,grad,radial,camera,line,box}=a;
  oval(x+8,y+18,r+11,r+11,'#0e1111a6');
  oval(x,y,r+11,r+11,grad(x-r,y-r,x+r,y+r,'#a8a176','#18211c','#676254'),'#141816',3);
  oval(x,y,r+4,r+4,'#10100f');
  oval(x,y,r,r,grad(x-r,y-r,x+r,y+r,'#555447','#252722','#0e1010'));
  for(let i=0;i<40;i++)camera(x,y,TAU*i/40,()=>{
    line([[0,-r],[0,-r+15]],'#0a0c0b',6);
    line([[3,-r+2],[3,-r+15]],'#a5987651',2);
  });
  oval(x,y,r-14,r-14,radial(x-r*.5,y-r*.75,r*2,'#5b5e52','#212421','#111313'),'#736e5f',2);
  camera(x,y,angle,()=>{
    box(-18,-r+6,36,1.63*r,grad(-18,0,18,0,'#161814','#545245','#2a2821','#151715'),11,'#0e100f',2);
    box(-5,-r+9,10,r*.51,chalk,3);
  });
  screw(a,x,y,r*.135);
}
function glass(a,x,y,r) {
  const {oval}=a;
  oval(x-.23*r,y-.45*r,r*.59,r*.125,'#ffffff0d',null,0,-.47);
  arc(a,x,y,r*.93,3.55,4.84,'#fffefa5a',3);
  arc(a,x,y,r*.92,.17,1.69,'#e0c99528',2);
}
const dialAngle=f=>PI*(.755+1.49*f);
function gauge(a,x,y,r,unit,limit){
  const {oval,radial,grad,print,line}=a;
  oval(x+6,y+11,r+8,r+8,'#060909be');
  oval(x,y,r+7,r+7,grad(x-r,y-r,x+r,y+r,'#cac0a3','#262821','#080b0a','#a49479'),'#141413',3);
  oval(x,y,r,r,'#111410');
  oval(x,y,r-7,r-7,radial(x,y+21,r,'#e6d9ac','#c3be9c','#989278','#646355'),'#2a2a23',2);
  arc(a,x,y,.81*r,dialAngle(0),dialAngle(.99),ink,2);
  const fuel=unit==='%';
  arc(a,x,y,.854*r,dialAngle(fuel?0:.82),dialAngle(fuel?.12:1),'#a22f1e',r*.062);
  if(unit!=='МПа')arc(a,x,y,.855*r,dialAngle(fuel?.3:.45),dialAngle(fuel?1:.75),'#475c3b',r*.042);
  for(let i=0;i<=40;i++){
    const f=i/40,h=dialAngle(f),u=cos(h),v=sin(h);
    const pos=d=>[x+u*r*d,y+v*r*d];
    line([pos(i%5?.754:.69),pos(.81)],ink,i%5?1.5:3);
    if(i%10===0)print(String(round(limit*f)),...pos(.561),r*.152,ink,'center','Arial, sans-serif','bold');
  }
  print(unit,x,y+.31*r,r*.244,ink,'center','Arial, sans-serif','bold');
  print('1,5',x,y+.588*r,r*.118,'#494c40','center');
  glass(a,x,y,r);
}
function pointer(a,x,y,r,f){
  const {camera,line,oval}=a;
  camera(x,y,dialAngle(f),()=>{
    line([[-r*.15,4],[r*.86,4]],'#382f2348',4);
    line([[-r*.15,0],[r*.57,0]],'#1f1e1a',5);
    line([[r*.4,0],[r*.866,0]],'#4e180e',3);
    oval(0,0,r*.09,r*.09,'#35352f','#201e19',3);
    oval(-2,-2,r*.05,r*.05,'#736e60');
  });
}
function data(s){
  if(s.dialog?.kind!=='panel')return;
  const ids=s.dialog.choices.filter(x=>x.id!=='close').map(x=>x.id);
  if(!ids.length)return;
  const [kind]=ids[0].split(':');
  if(['section','bus','valve','freq'].includes(kind))return {kind,ids};
  if(ids.every(k=>['cut','start','pump','refuel'].includes(k)))return {kind:'power',ids};
}
const spread=(i,n)=>480+(i-(n-1)*.5)*267;

function switchboard(a,kind,ids){
  const {box,print,line,grad}=a;
  const power=kind==='power', section=kind==='section';
  panel(a,'ДИЗЕЛЬНАЯ    /    '+(power?'НАГРУЗКА':section?'СЕКЦИИ':'ШИНЫ'),'ЩР–6   № 014');
  gauge(a,247,247,131,'А',120);
  gauge(a,712,247,131,'%',100);
  box(394,124,170,237,grad(0,124,0,360,'#323831','#222821'),6,'#171b17',3);
  for(const [label,y] of [['СЕТЬ',157],['ОТКАЗ',275]]){
    print(label,479,y,24,chalk,'center');
    lens(a,479,y+46,23);
  }
  for(const x of [247,712]) {
    box(x-103,394,206,35,'#1b211e',2,'#9d9680',1.8);
    print(x>480?'ТОПЛИВО':'ТОК',x,412,23,chalk,'center');
  }
  line([[62,448],[900,448]],'#121813',4);line([[62,451],[900,451]],'#919480',2);
  const words={start:'ПУСК',cut:'СТОП',pump:'ПОДКАЧКА',refuel:'ЗАЛИВ'};
  for(let i=0;i<ids.length;i++){
    const id=ids[i],x=spread(i,ids.length);
    const name=power?words[id]:(section?'СЕКЦИЯ ':'ШИНА ')+id.split(':')[1];
    box(x-107,466,214,178,'#151a1796',9,'#92957f',2);
    box(x-100,472,200,45,'#252923',6,'#0f1210',2);
    print(name,x,495,29,chalk,'center');
    lens(a,x-69,556,15);
    if(power){
      const palette=id==='cut'?['#e1674b','#832818','#481207']:id==='start'?['#7fa783','#355d44','#152f21']:['#cbc19d','#776a51','#3f392c'];
      button(a,x+17,578,46,palette);
    }else{
      box(x-34,526,103,109,grad(0,529,0,635,'#181917','#656651','#202623'),9,'#10130f',3);
      box(x-27,535,89,91,'#10120f',5);
      box(x-23,558,81,62,grad(0,558,0,620,'#aaa388','#4c4a3e','#262824'),5,'#0f100f',2);
      for(let j=0;j<4;j++)line([[x-12,586+j*7],[x+49,586+j*7]],'#10110f',3);
      line([[x-13,566],[x+48,566]],'#d6c6a9',3);
    }
    screw(a,x+89,625,6);screw(a,x-89,625,6);
  }
  print('КРОМКА-6    •    ДЕЖУРНЫЙ ЩИТ',480,668,19,'#9b9e8a','center');
}

function tuning(a,ids){
  const {box,grad,print,line}=a;
  panel(a,'РАДИОСТАНЦИЯ    /    КВ','РС–4   № 122',true);
  box(69,112,822,278,grad(0,112,0,390,'#a69b83','#252e29','#999178'),13,'#0b100f',6);
  box(81,124,798,254,'#110f0b',7);
  box(94,138,772,221,grad(0,138,0,360,'#543010','#d68327','#ebb455','#bc7728','#543716'),5);
  for(let i=0;i<=80;i++){
    const x=119+9.025*i;
    line([[x,166],[x,i%5===0?204:187]],'#422b17',i%5===0?3:1.75);
    line([[x,321],[x,i%5===0?289:303]],'#422b17',i%5===0?3:1.75);
    if(i%10===0)print(String(3000+i*75),x,231,23,'#311c0d','center');
  }
  line([[105,255],[853,255]],'#593416',3);
  print('кГц',480,285,26,'#4e260e','center');
  for(const id of ids){
    const freq=Number(id.split(':')[1]);
    const x=119+722*(freq-3000)/6000;
    line([[x-5,327],[x,317],[x+5,327]],'#6b2110',5);
  }
  for(const y of [152,349])line([[113,y],[846,y]],'#fbe5a759',3);
  for(let i=0;i<12;i++){
    const y=434+16*i;
    box(89,y,215,7,'#0b1417',3);box(91,y+6,210,2,'#98a499',1);
  }
  for(const x of [342,620])screw(a,x,522,9);
  for(let i=0;i<3;i++){
    const x=672+79*i;
    lens(a,x,493,17);print(ids[i].split(':')[1],x,448,24,chalk,'center');
    button(a,x,569,26,['#b6a58a','#746b57','#362f24']);
  }
  print('КАНАЛЫ',751,634,24,chalk,'center');
  print('НАСТРОЙКА',480,665,25,chalk,'center');
}

function pressure(a,ids){
  const {grad,line,box,oval,camera,print,random}=a;
  panel(a,'КОЛЛЕКТОР    /    ДАВЛЕНИЕ','К–2   № 065',true);
  for(let i=0;i<3;i++){
    const x=spread(i,3);
    box(x-37,294,74,384,grad(x-37,0,x+37,0,'#222b2c','#868e83','#5c655c','#1c2526','#34403c'));
    for(const y of [354,377,619,643]){
      box(x-49,y,98,19,grad(x-49,0,x+49,0,'#312a25','#8a7353','#52412f','#272520'),4,'#121d20',2);
    }
    gauge(a,x,222,107,'МПа',16);
    const y=505;
    oval(x,y+9,96,96,'#131719a6');
    oval(x,y,58,58,grad(x-48,y-48,x+40,y+54,'#baa373','#3d382f','#665c4b'),'#282420',5);
    for(let j=0;j<5;j++)camera(x,y,j*TAU/5+.11*i,()=>{
      line([[0,0],[0,-87]],'#281d19',25);
      line([[0,0],[0,-84]],'#843729',20);
      line([[-6,-15],[-6,-81]],'#b45943',5);
    });
    oval(x,y,86,86,null,'#351c17',26);
    oval(x,y-3,86,86,null,grad(x-80,y-70,x+76,y+85,'#d47953','#8d2c20','#44241f'),19);
    oval(x,y,30,30,'#882f22','#5c1f17',3);screw(a,x,y,17);
    for(let k=0;k<95;k++){
      const t=PI+random()*PI,r=84+random()*19;
      oval(x+cos(t)*r,y+sin(t)*r,random()*3.8,random()*3,'#daefec99');
    }
    const label=ids[i].label.split(' ')[0].toUpperCase();
    box(x-108,352,216,49,'#212824',5,'#999a84',2);
    print(label,x+14,377,26,chalk,'center');
    lens(a,x-82,377,11);
  }
}

function overlay(a,s,kind,ids,selected,t){
  const {box,line,grad}=a;
  const breeze=.0042*sin(t*19)+.003*cos(t*5.2);
  if(kind==='freq'){
    const freq=selected>=0?Number(ids[selected].split(':')[1]):3000;
    const x=119+722*(freq-3000)/6000;
    box(x-23,142,46,213,grad(x-23,0,x+23,0,'#ffb35a02','#ffd7a394','#ffae4700'));
    line([[x,144],[x,352]],'#a7200e',5);
    line([[x+2,144],[x+2,352]],'#ffd4a99e',1.6);
    rotary(a,480,521,103,-2.14+(freq-3000)/6000*4.28+breeze);
    if(selected>=0)glow(a,672+selected*79,493,17,t);
  }else if(kind==='valve'){
    for(let i=0;i<3;i++){
      const x=spread(i,3);
      pointer(a,x,222,107,.988+.012*sin(t*13+i*2.7)+breeze);
      if(selected===i){
        glow(a,x-82,377,11,t);
        box(x-107,352,215,49,null,5,'#f3b55f',3);
        arc(a,x,502,87,.03,TAU-.03,'#ffaf574b',12);
      }
    }
  }else{
    const running=kind==='power'&&s.power;
    pointer(a,247,247,131,running?.583+breeze*1.64:.017+Math.abs(breeze));
    pointer(a,712,247,131,min(1,max(0,s.fuel/100))+breeze*.27);
    if(running)glow(a,479,203,23,t,'#74df85');
    else if(kind==='power'&&sin(t*5)>-.3)glow(a,479,321,23,t,'#ed3520');
    if(selected>=0){
      const x=spread(selected,ids.length);
      glow(a,x-69,556,15,t);
      box(x-101,472,202,45,null,6,'#f4b256',3);
      if(kind!=='power'){
        box(x-24,536,83,59,grad(0,536,0,595,'#c4b797','#948876','#37352b'),6,'#14140f',2);
        for(let j=0;j<3;j++)line([[x-12,560+7*j],[x+49,560+7*j]],'#2a2922',4);
        line([[x-11,546],[x+47,546]],'#f3db9b',4);
        box(x-24,594,83,28,'#10110f',2);
      }
    }
  }
}

export function drawEquipment(canvas,s,hoverIndex=0,seconds=0){
  const spec=data(s);
  if(!canvas||!spec)return false;
  const {kind,ids}=spec,key=ids.join(',');
  const a=studio(canvas,13,false);
  let frame=plates.get(canvas);
  if(frame?.key!==key){
    const back=canvas.ownerDocument?.createElement('canvas')||new canvas.constructor(960,720);
    const p=studio(back,909);
    if(kind==='freq')tuning(p,ids);
    else if(kind==='valve')pressure(p,s.dialog.choices);
    else switchboard(p,kind,ids);
    p.grind(21);
    frame={key,back};
    plates.set(canvas,frame);
  }
  a.c.drawImage(frame.back,0,0);
  const active=ids.indexOf(s.dialog.choices[hoverIndex]?.id);
  overlay(a,s,kind,ids,active,seconds);
  return true;
}
// Convert the physical switch, handwheel or channel under the cursor to its real command.
export function instrumentHit(s,x,y){
  const spec=data(s)
  if(!spec)return -1
  const {kind,ids}=spec
  const hit=ids.findIndex((key,i)=>{
    if(kind==='freq'){
      const at=119+722*(Number(key.split(':')[1])-3000)/6000
      return (y>406&&y<615&&Math.abs(x-(672+i*79))<40)||(y>130&&y<360&&Math.abs(x-at)<88)
    }
    const cx=spread(i,ids.length)
    return Math.abs(x-cx)<115&&y>(kind==='valve'?108:452)&&y<652
  })
  return hit<0?-1:s.dialog.choices.findIndex(v=>v.id===ids[hit])
}
