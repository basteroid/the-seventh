import * as T from 'three';
import {randomStream} from './surfaces.js';

const PI=Math.PI,half=PI/2,{sin,cos}=Math;
const iron=0x323d40,steel=0x647071,nickel=0xb3b6a8,rubber=0x171b1c,
  brass=0xb28b56,ochre=0xcb893d,cream=0xe0d5b9,ink=0x172b33,
  olive=0x59604b,teal=0x45646a,rust=0x883b26,wine=0x65332c,oak=0x7f5740;
const pair=[-1,1];
const binding=[0x995634,0x773929,0x344c47,0x45495a,0x6a6e53,0xab9a6f];

// Wrinkled woven panels share the cloth shader. Geometry is cut from a
// rectangular parameterisation, with separate knots for gathering and hems.
function fabric(b,fn,c,columns=22,rows=12){
  const g=new T.PlaneGeometry(1,1,columns,rows);
  const a=g.attributes.position,occlusion=[];
  for(let i=0;i<a.count;i++){
    const u=a.getX(i)+.5,v=.5-a.getY(i);
    const [x,y,z,shade=1]=fn(u,v);
    a.setXYZ(i,x,y,z);occlusion.push(shade);
  }
  g.setAttribute('ao',new T.Float32BufferAttribute(occlusion,1));
  g.computeVertexNormals();
  b.add(g,0,0,0,1,1,1,c,'cloth');
}

function drape(b,x,y,z,yaw,w,h,c,tie=0) {
  b.at(x,y,z,yaw,()=>{
    b.pipe(-w*.54,.044,0,w*.54,.044,0,.022,steel);
    b.joint(0,0,0,()=>{
      const point=(u,v)=>{
        const gather=tie*Math.exp(-((v-.589)**2)*20);
        const fold=sin(u*38+sin(7*u)*.94+v*.74);
        return [(u-.5)*w*(1-gather*.7)+gather*.26,-h*v+.031*v*sin(u*11),
          (.056*fold+.012*sin(112*u+v))*(1-gather*.6)+.069*v*v,.84+.149*fold];
      };
      fabric(b,point,c,32,14);
      for(const v of [.942,.974])fabric(b,(u,t)=>{
        const p=point(u,v+t*.013);p[2]+=.009;return p;
      },v>.95?cream:iron,32,1);
      if(tie)b.cable([[-w*.187,-h*.59,.06],[.24,-h*.61,.143],[.41,-h*.59,.02]],.018,cream);
    },(n,p,t)=>{
      const strength=b.state.calm?.003:.017+.056*b.state.gust+.067*b.state.disturbance;
      n.rotation.x=strength*(sin(t*1.78+x)+.3*cos(4.09*t));
      n.rotation.z=strength*.21*cos(t*2.844);
    });
    for(let i=0;i<6;i++)b.ring((i/5-.5)*w,.026,0,.038,.007,nickel,'steel',0,half);
  });
}

function foldedCoat(b,x,y,z,yaw,c) {
  b.at(x,y,z,yaw,()=>{
    b.box(0,0,0,.147,.079,.157,steel);
    b.pipe(-.21,-.117,.09,0,0,.09,.013,nickel);
    b.pipe(.21,-.117,.09,0,0,.09,.013,nickel);
    fabric(b,(u,v)=>{
      const edge=sin(u*21+v*.67);
      return [(u-.5)*(.517-.08*v+.07*sin(v*4)),-.105-v*.989+.032*cos(9*u),.128+.104*sin(u*PI)+edge*.04,.874+edge*.129];
    },c,23,11);
    for(const s of pair){
      b.cable([[s*.151,-.122,.144],[s*.276,-.227,.174],[s*.294,-.481,.224],[s*.202,-.846,.19]],.072,c,'cloth');
      b.cyl(s*.257,-.61,.215,.077,.054,cream,'cloth',0,0,-s*.13);
    }
    b.cable([[0,-.153,.257],[.015,-.556,.257],[-.016,-.971,.243]],.009,iron);
    b.ring(0,-.128,.168,.126,.041,c,'cloth',1.18);
  });
}

function bedding(b,x,z,yaw,c) {
  b.at(x,0,z,yaw,()=>{
    for(const h of [.341,1.402]){
      fabric(b,(u,v)=>{
        const edge=Math.max(0,(v-.884)*8.62),dx=u*1.614-.581;
        const ripple=.023*sin(u*21+4*sin(4*v))+.018*sin(19*v-13*u);
        return [dx+.026*sin(9*v),h+.393+ripple+.041*sin(u*7)*sin(4*v)-edge*(.311+sin(5*u)*.123),-.535+Math.min(v,.88)*1.23+edge*.034,.858+ripple*4];
      },h<1?c:0x736d59,25,17);
      b.box(-.61,h+.291,.003,.064,.142,1.021,cream,'cloth');
      b.ball(-.84,h+.308,.012,.229,.101,.483,0xd1c4a4,'cloth',.019,.156);
      b.box(-.866,h-.004,.566,.303,.098,.021,brass);
      b.decal(-.866,h,.581,.265,.079,h<1?'КОЙКА • 1':'КОЙКА • 2','spine','#86734e','#e6dec4');
    }
    // A soft-sided kit bag under the bed.
    b.box(.017,.148,.23,.901,.241,.455,olive,'cloth');
    b.ball(-.412,.148,.23,.115,.112,.224,olive,'cloth');
    b.ball(.446,.148,.23,.124,.117,.223,olive,'cloth');
    for(const s of pair)b.box(.214*s,.149,.231,.057,.261,.475,iron);
  });
}

export function furnishHistory(b,r) {
  const {at,box,cyl,pipe,ring,ball,cable,mark,glow,decal,solid}=b;
  const rand=randomStream(1194+r.x*7+r.z*53);
  const label=(x,y,z,w,h,text,color='#b5aa86',fg='#212621')=>decal(x,y,z,w,h,text,'spine',color,fg);
  function note(x,y,z,title,angle=.043) {
    decal(x,y,z,.299,.218,title,'hand','#e2d5a5','#233446',0,0,angle);
    box(x-.057,y+.094,z+.004,.083,.031,.009,0xb8a781,'paint',0,0,.229);
  }
  function prints(x,y,z,w,h,title) {
    box(x,y,z,w+.041,h+.041,.025,oak,'wood');
    decal(x,y,z+.016,w,h,title,'plan','#314e5a','#dbdbc2');
    mark(x,y,z+.019,w,h,1,0x594631);
  }
  function books(x,y,z,n=8){
    for(let i=0;i<n;i++){
      const h=.236+rand()*.124,k=x+.065*i,depth=.194+rand()*.068;
      box(k,y+h/2,z,.06,h,depth,binding[Math.floor(rand()*binding.length)],'wood');
      for(const h1 of [.04,h*.763])box(k,y+h1,z+depth*.5,.052,.019,.008,brass);
      if(i%3===0)box(k,y+.097,z+depth*.5,.035,.065,.009,cream);
    }
  }
  function mug(x,y,z,c) {
    cyl(x,y+.051,z,.048,.101,c,'paint');
    cyl(x,y+.102,z,.041,.004,0x322515);
    ring(x+.052,y+.062,z,.035,.009,c);
  }
  function telephone(x,y,z) {
    box(x,y+.051,z,.346,.104,.235,iron,'paint',.132);
    cyl(x,y+.116,z+.031,.069,.018,cream);
    for(let i=0;i<9;i++)cyl(x+.048*sin(i*.563),y+.128,z+.031+.048*cos(i*.563),.009,.008,rubber,'paint',0,0,0,6);
    box(x,y+.196,z-.06,.404,.051,.081,rubber,'paint');
    for(const s of pair)box(x+s*.154,y+.159,z-.06,.098,.117,.099,rubber);
    const wire=[];
    for(let i=0;i<42;i++)wire.push([x-.236-.024*sin(i*1.3),y+.173-i*.009+.011*cos(i*1.3),z-.04+i*.008]);
    wire.push([x-.132,y-.213,z+.268],[x-.1,y+.018,z+.093]);
    cable(wire,.008,rubber,'paint',59);
  }
  function worktop(x,z,yaw,width=2.392) {
    at(x,0,z,yaw,()=>{
      box(0,.419,-.013,width,.602,.763,iron);
      for(const s of [-1,0,1]) {
        const px=s*width/3;
        for(let i=0;i<3;i++) {
          const y=.224+i*.192;
          box(px,y,.397,width/3-.026,.171,.087,teal);
          box(px,y,.451,.264,.039,.037,nickel);
          for(const j of pair)box(px+j*.103,y,.452,.031,.065,.054,steel);
          mark(px,y,.475,.517,.113,4,0x151911);
        }
      }
    });
  }
  function vessel(x,y,z,c,scale=1) {
    const radius=.053*scale;
    cyl(x,y+.112*scale,z,radius,.221*scale,c,'glass',0,0,0,10);
    cyl(x,y+.121*scale,z,radius+.002,.074*scale,cream,'paint',0,0,0,10);
    cyl(x,y+.239*scale,z,radius*.73,.041*scale,iron,'paint',0,0,0,10);
    box(x,y+.122*scale,z+radius+.004,.062*scale,.016,.005,0x7c2d22);
  }
  function cabinet(x,z,yaw,mode) {
    at(x,0,z,yaw,()=>{
      solid(0,0,0,1.974,2.371,.714);
      box(0,1.168,-.342,1.935,2.341,.091,iron);
      for(const j of [-1,0,1])box(j*.942,1.177,0,.063,2.38,.675,steel);
      for(let j=0;j<6;j++){
        const y=.156+j*.435;
        box(0,y,0,1.948,.053,.692,nickel,'steel');
        if(j===5)continue;
        if(mode==='records'&&j>0){
          books(-.85,y+.033,.116,11);books(.089,y+.033,.13,9);
        } else if(j>1) {
          for(let k=0;k<8;k++)if(rand()>.16)vessel(-.813+k*.233,y+.031,.11,rand()<.5?0x5c332a:0x325352,.724+rand()*.628);
        } else for(const s of pair){
          box(s*.479,y+.199,.016,.833,.327,.537,mode==='records'?olive:cream);
          box(s*.479,y+.329,.015,.859,.067,.568,mode==='records'?oak:teal);
          box(s*.479,y+.187,.288,.253,.057,.021,steel);
        }
      }
      box(0,2.371,0,2.021,.096,.771,iron);
      label(0,2.347,.391,.81,.104,mode==='records'?'АРХИВ ЗИМОВОК':'ОБРАЗЦЫ • ОПИСЬ');
    });
  }
  function equipment(x,y,z,title,c=iron) {
    box(x,y+.207,z,.646,.414,.451,c);
    box(x,y+.213,z+.23,.573,.346,.036,steel);
    for(const s of pair){
      box(x+s*.274,y+.193,z+.294,.021,.266,.022,nickel);
      for(const h of [.075,.304])box(x+s*.274,y+h,z+.263,.021,.021,.088,nickel);
    }
    decal(x-.118,y+.253,z+.254,.153,.153,'В','gauge');
    label(x+.111,y+.286,z+.257,.193,.059,title);
    for(let j=0;j<3;j++){
      cyl(x+.047+j*.068,y+.185,z+.273,.026,.057,rubber,'paint',half,0,0,8);
      cyl(x+.047+j*.068,y+.185,z+.304,.012,.011,j===0?0xff8041:0x6ccd99,'lamp',half,0,0,6);
    }
    for(let j=0;j<7;j++)box(x+(j-3)*.061,y+.087,z+.254,.038,.027,.014,rubber);
  }
  function reel(x,y,z){
    cyl(x,y,z,.161,.096,rubber,'paint',half);
    cyl(x,y,z+.051,.158,.016,nickel,'steel',half,0,0,18);
    for(let i=0;i<3;i++)cyl(x+.09*cos(i*2.094),y+.09*sin(i*2.094),z+.066,.053,.013,ink,'paint',half,0,0,8);
    cyl(x,y,z+.079,.029,.035,iron,'steel',half);
  }
  function tapeMachine(x,y,z) {
    box(x,y+.284,z,.871,.561,.336,olive);
    box(x,y+.403,z+.164,.784,.341,.061,steel);
    for(const s of pair)reel(x+s*.209,y+.401,z+.22);
    for(let j=0;j<6;j++)box(x-.201+j*.081,y+.103,z+.195,.07,.111,.084,j===5?rust:cream);
    cable([[x-.21,y+.242,z+.252],[x,y+.208,z+.252],[x+.211,y+.242,z+.252]],.008,rubber);
  }

  if(r.id==='mess') {
    // Dinner, a borrowed projector, and next Friday's programme.
    drape(b,-4.839,2.851,-5.447,0,.741,1.848,0x654b36,.64);
    drape(b,-5.436,2.861,-4.632,half,.795,1.857,0x654b36,.66);
    pipe(-5.143,2.883,-5.462,-2.433,2.883,-5.462,.026,brass);
    at(-5.453,0,-2.982,half,()=>{
      box(0,1.182,.016,2.173,.073,.431,oak,'wood');
      books(-.974,1.224,.033,7);
      for(let i=0;i<4;i++)cyl(.629,1.25+i*.084,.05,.19,.076,i%2?steel:olive,'steel');
      note(-.238,1.764,-.214,'Пятница|после ужина|кино в столовой.|Вера',-.095);
      telephone(.011,1.22,.026);
    });
    foldedCoat(b,-1.908,.886,-2.098,PI,olive);
    for(let j=0;j<3;j++){
      const x=-4.187+j*.032;
      cyl(x,.922+j*.022,-3.194,.153,.018,0xd4cdb0,'paint',0,0,0,18,1.119);
      pipe(x-.052,.956+j*.024,-3.18,x+.103,.963+j*.024,-3.179,.007,nickel);
    }
    at(4.687,0,-5.507,0,()=>{
      for(let j=0;j<3;j++){
        const h=1.617+j*.356;
        box(0,h,0,.977,.04,.325,oak,'wood');
        for(let i=-2;i<=2;i++)mug(i*.167,h+.026,0,[teal,cream,rust][(i+j+3)%3]);
      }
    });
    at(-4.422,0,-5.572,0,()=>{
      box(.81,.567,0,2.216,.876,.212,iron);
      for(let i=0;i<19;i++)box(-.229+i*.115,.56,.133,.079,.848,.163,steel);
      pipe(-.257,1.068,0,1.921,1.068,0,.041,nickel);
    });
    // Galley pass lamp with folded reflector, dish rail and baffle grilles.
    at(3.701,0,-4.726,0,()=>{
      box(0,2.658,0,2.31,.102,.28,iron);
      box(0,2.589,0,1.93,.041,.165,0xffcf84,'lamp',0,0,0,2.16);
      for(let j=-9;j<=9;j++)box(j*.11,2.609,.11,.016,.138,.202,steel);
      for(const s of pair)pipe(s*1.095,2.72,0,s*1.095,2.97,0,.023,nickel);
    });
    at(2.831,.825,4.713,.232,()=>{
      box(0,.02,0,.539,.033,.539,oak,'wood');
      for(let i=0;i<8;i++)for(let j=0;j<8;j++){
        const x=(i-3.5)*.064,z=(j-3.5)*.064;
        box(x,.04,z,.064,.005,.064,(i+j)%2?brass:0x452817);
        if((i+j)%2&&rand()<.45)cyl(x,.059,z,.026,.031,j>3?cream:rubber,'paint',0,0,0,8);
      }
    });
    at(4.147,1.614,5.912,PI,()=>note(0,0,0,'Чай кончился.|Не трогайте|банку Нины.',.061));
  }

  if(r.id==='quarters'){
    bedding(b,3.46,-4.6,0,0x7c4641);
    bedding(b,-4.693,-2.16,half,0x3e5b68);
    bedding(b,3.62,4.76,PI,0x767455);
    drape(b,3.036,2.388,-3.912,0,1.199,1.945,0x536455,.563);
    drape(b,-3.97,2.311,-2.686,half,.962,1.941,0x685954,.38);
    foldedCoat(b,-5.523,2.072,.081,half,wine);
    foldedCoat(b,-5.52,2.074,.832,half,olive);
    at(-4.79,.829,2.424,half,()=>tapeMachine(.021,0,-.199));
    at(-2.089,.827,-4.92,0,()=>{
      books(.426,0,-.137,6);
      box(.074,.042,-.083,.315,.081,.235,oak,'wood');
      box(.074,.089,-.083,.311,.018,.222,cream);
      label(.077,.054,.041,.197,.062,'ОТЦУ');
      note(-.073,.647,-.971,'Илье|не забыть|кассеты для папы',.163);
    });
    cabinet(4.932,3.009,-half,'records');
    for(const [x,z] of [[-5.217,.4],[-4.868,.4]]) {
      box(x,.113,z,.216,.209,.428,iron,'cloth');
      cyl(x,.247,z+.11,.111,.341,olive,'cloth');
      cyl(x,.423,z+.11,.124,.051,cream,'cloth');
    }
  }

  if(r.id==='radio'){
    worktop(-2.597,-4.847,0,3.429);
    cabinet(5.292,3.482,-half,'records');
    at(4.893,0,-5.781,0,()=>{
      prints(0,2.184,0,1.042,.83,'СЕВЕРНЫЙ СЕКТОР');
      note(-.121,1.806,.03,'Помехи после|заката.|Сверить часы.');
    });
    tapeMachine(-1.181,.823,-5.017);
    at(-2.723,0,-5.381,0,()=>{
      box(0,1.716,.029,2.337,.065,.412,iron);
      for(const s of pair){
        equipment(s*.697,1.753,.049,'КВ • 2');
        for(let i=0;i<3;i++) {
          const x=s*(.515+i*.152);
          cable([[x,1.824,.316],[x+.112,1.461,.296],[x-.184,1.258,.351],[x-.149,.867,.539]],.012,i%2?rust:rubber);
        }
      }
      cable([[-.146,1.842,.198],[-.157,1.984,.198],[-.094,2.073,.226],[0,2.101,.242],
        [.094,2.073,.226],[.157,1.984,.198],[.146,1.842,.198]],.018,ink);
      for(const s of pair){
        cyl(s*.139,1.852,.211,.098,.067,olive,'paint',0,0,half,16);
        cyl(s*.092,1.852,.211,.101,.039,rubber,'paint',0,0,half,16);
        cyl(s*.179,1.852,.211,.052,.022,iron,'steel',0,0,half,16);
      }
      cable([[.166,1.813,.231],[.31,1.521,.321],[.146,1.337,.571]],.008,rubber);
    });
    at(3.483,0,-4.544,0,()=>{
      for(let i=-2;i<=2;i++){
        const x=i*.292;
        pipe(x,.722,0,x,.737,.09,.011,nickel);
        if(i===1)continue;
        ring(x,.682,.073,.052,.006,brass);
        box(x,.592,.073,.021,.133,.028,nickel);
        box(x+.015,.537,.073,.052,.024,.021,nickel);
      }
    });
  }

  if(r.id==='lab'||r.id==='med'){
    const lab=r.id==='lab';
    worktop(3.372,-4.901,0,2.987);
    worktop(-3.501,-4.901,0,2.641);
    at(3.37,0,-5.616,0,()=>{
      for(const s of pair){
        box(s*1.225,1.951,0,.063,1.686,.083,iron);
        pipe(s*1.225,2.699,.008,s*1.225,2.324,.344,.024,nickel);
      }
      for(const y of [2.26,2.696]){
        box(0,y,.102,2.493,.061,.55,teal);
        for(let j=0;j<12;j++)if(rand()>.178)vessel(-1.066+j*.193,y+.036,.155,j%3?0x5f6248:0x62332a,.54+rand()*.791);
      }
      box(0,2.204,.328,1.718,.042,.063,0xa9dfe1,'lamp',0,0,0,2.8);
      note(-.842,1.947,.002,lab?'Орлову|подписать все|стёкла тушью':'Нина|проверь часы|перед обходом');
      if(lab){
        prints(.127,1.731,.045,1.017,.854,'ШЛИФЫ • ОПИСЬ');
        cable([[1.1,2.256,.295],[.929,2.001,.436],[.839,1.183,.613],[.704,.838,.716]],.016,iron);
      }
    });
    equipment(-2.551,.829,-4.893,lab?'ПРОБЫ':'ПУЛЬС',teal);
    at(-3.819,0,-5.598,0,()=>{
      prints(0,2.099,0,1.576,1.071,lab?'СКВАЖИНА • 3':'МЕДИЦИНСКИЙ БЛОК');
      note(.988,2.133,.01,lab?'Не стирайте|запись с катушки.|Лев':'Стрелку сняла.|Не заводить!|Нина');
      pipe(-1.318,1.539,.114,1.169,1.539,.114,.021,nickel);
      for(let j=0;j<4;j++)decal(-.889+j*.331,1.384,.127,.234,.303,'ПРОТОКОЛ','paper',undefined,undefined,0,0,rand()*.167);
    });
    if(lab){
      cabinet(5.191,-3.144,-half,'samples');
      cabinet(5.176,-.924,-half,'samples');
      at(4.168,0,-3.438,-half,()=>{
        solid(0,0,0,1.156,1.309,.621);
        for(const s of pair)for(const t of pair){
          box(s*.488,.562,t*.265,.036,.972,.038,nickel);
          cyl(s*.488,.089,t*.255,.077,.054,iron,'paint',half);
        }
        for(const y of [.189,.801])box(0,y,0,1.093,.049,.551,steel);
        equipment(0,.829,0,'ШКАЛА');
        books(-.421,.217,.132,8);
      });
      tapeMachine(4.613,.825,3.362);
      drape(b,-5.367,2.928,1.056,half,1.74,2.62,0x576461,.29);
      at(3.86,0,5.57,PI,()=>{
        prints(0,1.992,0,1.684,1.061,'КЕРН • ГЛУБИНА');
        equipment(-.781,.986,.276,'УЧЁТ',olive);
        for(let j=0;j<4;j++)reel(.574,1.17+j*.073,.271+j*.046);
      });
    } else {
      drape(b,-2.014,2.839,3.661,half,1.573,2.615,0x809690,.18);
      drape(b,-3.86,2.839,4.636,PI,2.913,2.619,0x889b88,.24);
      foldedCoat(b,-5.513,2.095,1.431,half,0xd7d5c6);
      at(-2.586,.829,-4.408,0,()=>{
        box(0,.025,0,.343,.039,.131,olive);
        for(const s of pair)cyl(.078*s,.054,0,.042,.024,brass);
        pipe(-.142,.092,.008,.114,.092,-.008,.007,iron);
      });
      // Articulated examination light on a ceiling boom.
      pipe(-3.554,3.563,3.117,-3.554,2.873,3.117,.059,steel);
      pipe(-3.554,2.873,3.117,-2.726,2.531,2.429,.043,cream);
      cyl(-2.728,2.418,2.428,.39,.189,steel,'paint',.127,0,.201,20,.65);
      for(let i=0;i<6;i++)ball(-2.724+.198*cos(i*PI/3),2.261,2.424+.198*sin(i*PI/3),.084,.055,.084,0xd6efe1,'lamp');
    }
  }
  if(r.id==='shop'){
    // Two generations of test instruments share the same badly extended bench.
    equipment(-5.078,.825,-3.873,'ЦЕПЬ',olive);
    at(-5.681,0,.446,half,()=>{
      prints(0,2.053,0,2.218,1.255,'КРОМКА • СХЕМА ПИТАНИЯ');
      note(-.991,1.461,.055,'Илье|отдать отвёртку.|Б.');
      box(0,.961,.319,2.157,.101,.621,oak,'wood');
      box(0,.481,.289,1.931,.945,.597,teal);
      solid(0,0,.289,2.157,1.025,.655);
      equipment(-.376,1.013,.228,'ТЕСТ');
      for(let j=0;j<4;j++)cyl(.526,1.046+j*.072,.278,.169,.066,j%2?rust:brass);
      for(let j=0;j<2;j++) {
        const x=-.613+j*.192;
        cable([[x,1.122,.482],[x+.148,1.054,.449],[x+.165,.918,.697],[x+.286,.792,.715],[x+.513,1.141,.544]],.011,j?rubber:rust);
      }
    });
    foldedCoat(b,-5.478,2.091,-4.927,half,0x6a654c);
    cabinet(-3.286,-5.336,0,'records');
    at(5.546,0,3.763,-half,()=>{
      prints(0,1.842,0,1.572,.936,'РЕМОНТ ВЕНТИЛЯЦИИ');
      for(const s of pair)ring(s*.619,1.569,.192,.443,.055,rubber);
    });
  }

  if(r.id==='garage'){
    at(-1.627,0,3.428,half,()=>crawler(b));
    at(4.427,0,5.541,PI,()=>{
      prints(.094,2.124,.016,2.136,.953,'ТРАНСПОРТ • ПАРК');
      note(-.911,1.382,.032,'После рейса|оставить ключи|на щите.');
      box(0,.721,.168,1.947,.058,.282,oak,'wood');
      for(let i=0;i<5;i++)vessel(-.591+i*.314,.754,.181,i%2?olive:rust);
    });
    at(-5.467,0,-2.613,half,()=>{
      for(const x of [-.927,.926]) {
        pipe(x,1.082,0,x,2.311,0,.044,steel);
        cable([[x,1.157,.142],[x*.69,1.56,.194],[x*.496,1.682,.173],[x*.514,2.163,.057]],.026,rubber);
      }
      box(0,1.641,.281,2.132,.063,.583,iron);
      tapeMachine(-.517,1.675,.274);
      equipment(.479,1.675,.26,'ПЛЁНКА');
    });
    // The hoist hasn't been put away. Fresh grease on the inspection pit cover.
    for(let i=0;i<5;i++)mark(-3+i*.836,.027,2.074,1.811,.606,i%2?5:2,0x131310,-half,.17);
    for(const z of [-3.926,3.865])at(5.409,0,z,-half,()=>{
      pipe(-.392,0,0,-.392,3.134,0,.121,iron);
      for(let i=0;i<5;i++)cyl(-.392,.214+i*.537,0,.142,.077,brass);
    });
    for(const s of pair)for(let i=0;i<3;i++)ring(-4.77,.141+i*.257,1.453+s*.347,.282,.112,0x252928,'paint',half);
  }

  if(r.id==='gen'){
    at(-5.443,0,3.889,half,()=>{
      box(0,1.897,.111,2.025,1.427,.069,iron);
      prints(.131,2.146,.167,1.219,.711,'ДИЗЕЛЬ • СМАЗКА');
      note(-.498,1.546,.181,'Давление|записать|после смены');
    });
    at(4.793,0,-1.797,-half,()=>{
      for(const s of pair){
        const x=s*1.129;
        pipe(x,0,0,x,2.137,0,.049,steel);
        cyl(x,1.587,0,.153,.177,iron,'steel',half);
        decal(x,1.586,.096,.204,.204,'МПа','gauge');
        ring(x,1.127,.067,.117,.013,rust);
        for(let i=0;i<3;i++)box(x,1.127,.069,.226,.018,.014,rust,'paint',0,0,i*PI/3);
        cable([[x,.397,.018],[x*.874,.107,.041],[x*.596,.126,.151]],.036,iron);
      }
    });
    for(const z of [-3.581,3.581])at(z>0?-2.851:-1.272,0,z,0,()=>{
      b.joint(0,0,0,()=>{
        for(let j=0;j<6;j++){
          const x=-1.928+j*.44;
          cyl(x,1.717,.011,.094,.108,olive);
          cyl(x,1.779,.011,.043,.039,nickel,'steel',0,0,0,6);
        }
        pipe(-1.921,1.734,.011,.279,1.734,.011,.036,brass);
      },(n,p,t)=>{n.position.y=p?.012*sin(47*t):0;n.position.x=p?.007*cos(53*t):0;});
      for(let j=0;j<3;j++){
        const x=-1.609+j*.747;
        cable([[x,1.437,.534],[x,1.286,.802],[x,.84,.841],[x+.446,.561,.719]],.018,brass,'steel',11);
      }
      for(let i=0;i<10;i++){
        const x=.547+i*.167;
        box(x,.777,.713,.082,.038,.112,iron);
      }
    });
  }

  if(r.id==='drill'){
    const base=2.462,z=-3.248;
    for(const s of pair){
      at(base,0,z,s*half,()=>{
        box(0,.357,1.252,2.673,.164,.441,steel);
        for(let j=0;j<3;j++)decal(-.871+j*.863,.452,1.269,.856,.251,'','stripe',undefined,undefined,-half);
        for(const x of [-1.079,1.079])pipe(x,.364,1.421,x,1.153,1.421,.044,ochre);
      });
    }
    for(let j=0;j<3;j++) {
      const x=base-.758+.171*j;
      cable([[x,3.419,z],[x+.135,2.977,z+.421],[x+.097,1.952,z+.873],[x-.17,.637,z+.901],[x-.287,.372,z+.555]],.031,j%2?brass:rubber);
    }
    at(-4.923,0,3.943,half,()=>{
      solid(0,0,0,2.464,2.129,.879);
      box(0,.466,0,2.421,.926,.826,olive);
      box(0,.974,0,2.478,.112,.873,oak,'wood');
      prints(0,1.948,-.36,2.013,1.116,'ЗАБОЙ • НОЯБРЬ');
      note(.656,1.772,-.306,'Для Маши|оставить чистый|лист бумаги.|Папа',-.132);
      equipment(-.69,1.036,.063,'ГЛУБИНА');
      for(let j=0;j<5;j++)cyl(.394,1.085,.242-j*.108,.049,.871,cream,'paint',0,0,half);
    });
    foldedCoat(b,-5.42,2.204,-3.088,half,0x815b31);
    pipe(-5.317,.081,2.036,-4.296,.086,1.68,.041,steel);
  }

  if(r.id==='cold'){
    for(const x of [-3.519,3.519]){
      at(x,0,-4.607,0,()=>{
        for(const s of pair){
          box(s*.586,1.182,0,1.136,.049,.747,0xadc2c7,'ice');
          box(s*.586,1.143,.439,.363,.072,.118,iron);
          for(let j=0;j<3;j++)box(s*.586,1.125+j*.027,.5,.259,.01,.024,nickel);
        }
        label(0,.784,.461,.761,.117,x<0?'ПРОДОВОЛЬСТВИЕ':'ОБРАЗЦЫ • ЛЁД');
        mark(0,1.215,0,2.127,.702,3,0xe3f6f7,-half);
      });
    }
    at(-5.488,0,1.186,half,()=>{
      for(let j=0;j<7;j++){
        const x=-1.241+j*.417;
        pipe(x,0,0,x,2.875,0,.084,steel);
        for(const h of [.481,2.226])cyl(x,h,0,.117,.098,0x8eacb4);
      }
      for(let j=0;j<12;j++)box(0,.824+j*.106,.115,2.844,.056,.241,0x819295,'steel');
      for(let j=0;j<17;j++){
        const h=.143+.3*rand();
        cyl(-1.362+j*.16,.819-h*.5,.249,.005,h,0xc0e2e6,'ice',.032,0,.071,5,7.5);
      }
    });
    drape(b,3.111,2.939,5.02,PI,1.391,.561,0xa7bab2,.2);
    for(let i=0;i<12;i++){
      const x=-4.563+rand()*2.367,z=-4.134+.733*rand();
      mark(x,.016+i*.0002,z,1.234+rand(),.483+rand(),5,0xaabdc7,-half,rand()*1.04);
    }
  }

  if(r.id==='tunnel'){
    for(const s of pair){
      for(const z of [-3.864,3.864]){
        const x=s*3.017;
        pipe(x,0,z,x,3.419,z,.076,steel);
        for(let j=0;j<7;j++)cyl(x,.375+j*.437,z,.096,.066,iron);
        pipe(x,2.517,z,0,3.394,z,.083,steel);
      }
      cable([[-5.499,3.28,s*2.186],[-3.227,2.956,s*2.01],[-.562,2.205,s*2.097],[2.613,2.511,s*1.762],[5.46,3.166,s*1.873]],.034,rubber);
      mark(.988,.027,s*2.462,3.85,1.74,5,0x141b1a,-half);
    }
    at(4.627,0,0,-half,()=>{
      label(0,1.749,-.222,1.109,.219,'ОБРАТНЫЙ КЛАПАН');
      box(0,1.743,-.261,1.219,.271,.063,0x7c2d22);
      for(const s of pair){
        pipe(.749*s,.248,.181,.749*s,2.056,.181,.046,steel);
        cyl(.749*s,1.337,.289,.158,.147,iron,'steel',half);
        decal(.749*s,1.337,.368,.218,.218,'МПа','gauge');
        box(1.429*s,1.204,.234,.644,.122,.093,brass);
        for(let i=0;i<8;i++){
          const y=1.194+.397*sin(i*PI/4),z=.397*cos(i*PI/4);
          cyl(.519*s,y,z,.041,.076,nickel,'steel',0,0,half,6);
        }
      }
    });
  }
}

function crawler(b) {
  const {at,box,cyl,pipe,ring,cable,decal,mark,glow}=b;
  // A real cab silhouette with a roof rack, sealed sidelights, snow brushes
  // and a battered recovery step over the articulated tracks.
  for(const s of pair) {
    for(let j=-1;j<=1;j++){
      const z=j*1.046;
      box(s*1.062,1.944,z,.056,.693,.886,rubber);
      box(s*1.103,1.944,z,.026,.598,.783,0x375364,'glass');
      mark(s*1.121,1.944,z,.766,.591,3,0xb1c3c4,0,s*half);
      for(const y of [1.617,2.268])box(s*1.119,y,z,.119,.047,.967,steel);
    }
    at(s*1.138,1.337,-.683,s*half,()=>{
      decal(0,0,0,1.252,.279,'ПОЛЯРНАЯ СЛУЖБА','plate','#404c49','#f1e4c5');
      mark(0,0,.008,1.174,.244,1,0x483624);
    });
    box(s*1.109,1.349,1.099,.129,.072,.316,iron);
    pipe(s*1.098,1.927,1.427,s*1.441,1.883,1.769,.031,iron);
    box(s*1.47,1.868,1.786,.198,.374,.114,steel);
    box(s*1.471,1.867,1.722,.163,.331,.021,0x7b9294,'glass');
    pipe(s*1.289,1.123,-2.131,s*1.289,1.123,2.119,.043,iron);
    for(let j=-2;j<=2;j++){
      const z=j*.971;
      cyl(s*1.367,.567,z,.129,.086,iron,'steel',0,0,half,12);
      for(let k=0;k<8;k++)cyl(s*1.357,.566+sin(k*PI/4)*.243,z+cos(k*PI/4)*.243,.024,.044,nickel,'steel',0,0,half,6);
      mark(s*1.406,.527,z,.612,.516,2,0x181711,0,s*half);
    }
    box(s*.487,1.935,1.833,.812,.663,.074,0x334651,'glass');
    mark(s*.487,1.935,1.875,.812,.663,3,0xc6d8d1);
    pipe(s*.874,1.666,1.901,s*.282,2.06,1.898,.023,iron);
    pipe(s*.644,1.694,1.919,s*.168,2.164,1.913,.016,rubber);
    pipe(s*.991,2.688,-1.653,s*.991,2.688,1.708,.039,iron);
    for(const z of [-1.442,1.428])pipe(s*.991,2.688,z,s*.991,2.332,z,.034,iron);
    cyl(s*.827,2.617,1.584,.124,.105,rubber,'paint',half);
    cyl(s*.827,2.617,1.646,.095,.041,cream,'glass',half);
  }
  for(let i=-5;i<=5;i++)box(0,2.519,i*.278,2.115,.037,.086,iron);
  for(const s of pair){
    box(s*.478,2.681,-.671,.849,.285,1.213,olive,'cloth');
    for(const z of [-1.137,-.225])box(s*.478,2.682,z,.878,.308,.071,iron);
  }
  box(0,2.605,.783,1.428,.084,.307,iron);
  cyl(0,2.754,.783,.141,.227,ochre,'glass');
  pipe(-1.021,1.763,-1.498,-1.07,2.947,-1.56,.033,iron);
  box(0,1.633,2.327,2.178,.058,.801,ochre,'paint',.104);
  for(let i=0;i<8;i++)box(0,1.711,2.136+i*.051,1.141,.041,.019,iron);
  cable([[-.95,.516,2.781],[-.651,.332,2.813],[.117,.328,2.781],[.965,.558,2.79]],.037,steel);
}
