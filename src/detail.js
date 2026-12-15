import {randomStream} from './surfaces.js';
const pi=Math.PI,hp=pi/2;
const steel=0x5c6e70,black=0x1e2c32,worn=0x492b18,red=0x8c412d,ochre=0xc39a53,zinc=0xa9b8b2,ice=0xb3cad5;

// Service side of the refrigeration plant facing the landing pad.
export function chiller(b){
  const {at,box,cyl,pipe,decal,mark,ring,cable}=b;
  at(0,0,-6.218,pi,()=>{
    box(0,1.56,.068,11.91,3.717,.167,0x35464b);
    box(0,3.64,.129,12.213,.236,.689,steel);
    box(0,3.8,.129,12.213,.084,.701,ice,'snow');
    box(0,1.226,.236,11.99,.148,.156,ochre);
    for(let i=0;i<36;i++) {
      const x=-5.87+i*.332;
      box(x,1.61,.189,.061,3.741,.074,steel);
      const length=b.rand()**2*.91+.13;
      cyl(x,3.711-length*.5,.44,.011,length,ice,'ice',.022,0,.019,6,3.72);
    }
    for(const s of [-1,1]){
      pipe(s*5.791,-1.03,.451,s*5.791,3.66,.451,.133,black);
      for(let j=0;j<4;j++)cyl(s*5.791,j+.521,.451,.166,.089,steel);
    }
    for(let j=0;j<2;j++){
      const x=-4.06+j*1.464;
      box(x,2.364,.434,1.349,1.19,.528,steel);
      box(x,2.362,.701,1.239,1.104,.094,black);
      box(x,2.995,.518,1.372,.081,.695,ice,'snow');
      for(let k=0;k<8;k++)box(x,1.951+k*.114,.781,1.217,.043,.088,steel,'steel',.67);
      for(const s of [-1,1])box(x+s*.434,2.37,.846,.036,1.151,.042,zinc,'steel');
      pipe(x-.27,1.828,.594,x-.27,.113,.594,.149,steel);
      pipe(x+.283,1.827,.51,x+.283,.128,.51,.099,red);
      for(const y of [.22,.82,1.52])cyl(x-.27,y,.594,.181,.085,black);
    }
    for(let i=0;i<3;i++){
      const y=.43+.267*i;
      pipe(-1.728,y,.432,5.861,y,.432,.111,i?steel:red);
      for(let j=0;j<5;j++)cyl(-1.46+j*1.68,y,.432,.145,.093,black,'steel',0,0,hp);
    }
    decal(.648,2.37,.254,2.807,.892,'ХОЛОДИЛЬНИК','sign','#293f41','#d9dac8');
    decal(4.115,2.38,.254,1.738,1.394,'11','digit','#3d5253','#d5d9c9');
    for(let j=0;j<3;j++){
      cable([[-5.74,3.416,.522],[-2.15,3.246,.733],[.45,3.441,.621],[3.77,3.066+j*.139,.428],[5.73,3.484,.486]],.025,black);
      mark(2.84*j-2.95,2.47,.278,3.141,1.989,0,worn);
    }
  });
}

export function exterior(b,r) {
  const {at,box,cyl,pipe,decal,glow,cable,mark,ball}=b;
  const rand=randomStream(2493+r.z+13*r.x);
  const number=({shop:'05',mess:'06',med:'03',gen:'08',garage:'09',cold:'11'})[r.id]||'02';
  const base=(r.id==='gen'||r.id==='garage')?red:0x445a60;
  at(0,0,-6.228,pi,()=>{
    for(const s of [-1,1]){
      const x=s*3.79;
      box(x,1.869,.03,4.523,3.682,.12,base);
      box(x,.65,.095,4.529,1.31,.1,black);
      for(let j=0;j<14;j++){
        const sx=x-2.116+j*.325;
        box(sx,1.904,.13,.069,3.514,.102,base,'steel');
      }
      box(x,1.324,.168,4.511,.105,.041,ochre);
      mark(x,2.818,.195,4.325,1.439,0,worn);
      mark(x,.66,.187,4.229,1.136,1,zinc);
      box(s*1.63,1.324,.129,.256,2.67,.331,steel);
      for(let i=0;i<6;i++)box(s*1.623,.251+i*.253,.305,.247,.111,.044,ochre,'paint',0,0,s*.392);
      box(s*1.872,2.588,.276,.189,.286,.232,black);
      cyl(s*1.872,2.587,.412,.084,.093,0xff6532,'led',hp);
      glow(s*1.872,2.587,.49,1.346,1.346,0xff673a,.49,0,0,'glint');
      // Rime along the roof edge and intruding pipes.
      for(let j=0;j<19;j++){
        const length=rand()**3*.71+.059;
        cyl(x+rand()*4.21-2.104,3.785-length/2,.424,.012,length,ice,'ice',.017,0,.027,6,3.6);
      }
      for(let j=0;j<4;j++)ball(x+rand()*3-1.5,-.057,.425,1+rand()*.63,.19+rand()*.34,.629,ice,'snow');
      pipe(s*5.73,-.84,.291,s*5.73,3.857,.291,.102,steel);
      for(let h=.279;h<3.79;h+=.72)cyl(s*5.73,h,.291,.136,.083,black);
    }
    box(0,3.712,.136,12.296,.205,.486,steel);
    box(0,3.867,.136,12.371,.128,.588,ice,'snow');
    box(0,2.961,.186,3.47,.74,.196,black);
    decal(0,2.982,.293,3.242,.566,r.name.toUpperCase(),'sign','#233634','#f6ebd7',0,0,0,'label',1.8);
    box(0,3.484,.495,4.342,.091,1.19,steel,'steel',.094);
    box(0,3.551,.495,4.37,.069,1.21,ice,'snow',.094);
    box(0,3.366,.857,1.672,.086,.153,0xffcd86,'lamp',0,0,0,2.1);
    glow(0,3.273,.916,3.873,1.774,0xffb069,.33);
    // Door number, safety notice and a lit inspection window.
    box(-3.121,2.337,.221,1.757,1.533,.09,base);
    decal(-3.121,2.337,.274,1.551,1.356,number,'digit','#3d5253','#d5d9c9');
    mark(-3.121,2.337,.283,1.555,1.35,1,black);
    box(-4.691,2.124,.244,.827,.652,.165,steel);
    decal(-4.691,2.124,.333,.736,.533,'ВНИМАНИЕ|ВХОД В МАСКЕ|И РУКАВИЦАХ','warning','#dfcf9e','#622e24');
    box(3.683,2.345,.217,2.443,1.229,.139,black);
    box(3.683,2.344,.312,2.236,1.031,.076,0xffc577,'lamp',0,0,0,.83);
    mark(3.683,2.344,.361,2.236,1.035,3,ice);
    for(let i=-1;i<=1;i++)box(3.683+i*.586,2.346,.39,.067,1.112,.094,steel);
    for(let i=0;i<5;i++)box(3.683,2.607+i*.057,.398,2.275,.034,.054,steel);
    box(3.683,1.735,.368,2.48,.097,.572,ice,'snow');
    glow(3.683,2.323,.433,3.511,1.95,0xffb864,.16);
    for(let i=0;i<3;i++) {
      const y=.32+i*.25;
      pipe(1.921,y,.369,5.811,y,.369,.092,i===0?red:steel);
      for(let j=0;j<4;j++)cyl(2.27+j*.9,y,.369,.12,.064,black,'steel',0,0,hp);
    }
    cable([[-5.735,3.671,.532],[-3.837,2.962,.627],[-2.253,3.272,.71],[.575,3.654,.855],[3.493,3.238,.613],[5.875,3.642,.476]],.036,black);
    if(r.id==='gen') {
      // Paired diesel stacks with weather cowls, vibration clamps and guy lines.
      for(let i=0;i<2;i++) {
        const x=-4.891+i*.741;
        cyl(x,5.422,-1.23,.227,3.61,steel);
        cyl(x,7.209,-1.23,.268,.297,black);
        cyl(x,7.55,-1.23,.421,.227,steel,'steel',0,0,0,12,.14);
        for(let j=0;j<3;j++)cyl(x,4.512+j*.844,-1.23,.273,.101,red);
        pipe(x,6.212,-1.23,x+1.647,3.934,-.527,.043,black);
      }
    }
  });
}

export function scars(b,x,w,room) {
  const {mark,box,cyl,pipe}=b;
  const seed=Math.floor((x+7)*1927+room.x*17+room.z*3);
  const rand=randomStream(seed);
  const grime=room.id==='gen'||room.id==='garage'||room.id==='drill'||room.id==='shop';
  const c=grime?0x3c2214:0x5e4930;
  mark(x,2.636,-5.921,w-.18,1.14,0,c);
  mark(x,.713,-5.872,w-.188,.903,1,c);
  for(let i=0;i<(grime?5:2);i++){
    const u=x+(rand()-.5)*(w-1.57);
    mark(u,.76,-5.864,.31+rand()*1.23,.778,0,c);
    mark(u,1.567+rand()*.46,-5.927,.67+rand()*.87,.598,1,c);
    mark(u,.022,-4.51,1.246+rand()*1.427,2.136,2,0x211c13,-hp,rand()*pi);
  }
  // Heat trace conduit with threaded couplings and riveted inspection plates.
  for(let j=0;j<Math.floor(w/2);j++){
    const px=x-w/2+.726+j*1.89;
    box(px,.486,-5.835,.552,.323,.082,steel);
    for(let k=0;k<4;k++)box(px,.415+k*.05,-5.777,.418,.027,.059,black);
    for(const s of [-1,1])cyl(px+s*.23,.49,-5.783,.024,.044,zinc,'steel',hp,0,0,6);
  }
  pipe(x-w/2,.911,-5.807,x+w/2,.911,-5.807,.031,grime?red:steel);
  for(let i=0;i<w-.422;i+=1.078)cyl(x-w/2+i+.208,.911,-5.807,.047,.119,black,'steel',0,0,hp);
}

export function dieselDetail(b) {
  const {at,box,cyl,pipe,ring,cable,decal,mark,glow}=b;
  // The coolant loop hugs the east wall, leaving access to the console.
  at(5.603,0,.382,-hp,()=>{
    for(let i=0;i<4;i++) {
      const px=i*.197+.175,r=i%2?.052:.073;
      cable([[px,0,.02],[px,1.92,.025],[px,2.447,.03],[px-.246,2.636,.03],[px-1.11,2.636,.03],[px-2.27,2.636,.04],[px-2.516,2.906,.04],[px-2.516,3.319,.04]],r,i%2?steel:red,'steel',31);
      for(const h of [.48,1.003,2.146])cyl(px,h,.026,r+.021,.095,black);
    }
    for(const x of [-.886,1.491]) {
      box(x,1.623,.05,.79,1.06,.312,0x59645f);
      box(x,1.622,.226,.721,.966,.061,steel);
      for(const s of [-1,1])for(const t of [-1,1])cyl(x+s*.311,1.625+t*.422,.264,.021,.022,zinc,'steel',hp,0,0,6);
      decal(x,1.834,.267,.461,.328,'ОПАСНО|НЕ ОТКРЫВАТЬ|ПОД ТОКОМ','warning','#e4c34c','#302415');
      for(let j=0;j<4;j++)box(x,1.273+j*.069,.268,.469,.032,.036,black);
      for(let j=0;j<3;j++) {
        const a=x-.21+j*.197;
        cable([[a,1.137,.144],[a,.94,.136],[a+.08,.761,.147],[a,.42,.19],[a,.044,.391]],.025,black);
      }
    }
    for(let i=0;i<3;i++) {
      const x=-1.342+1.709*i;
      cable([[x-1.743,3.206,.509],[x-.647,2.794-i*.067,.561],[x,2.829,.582],[x+.701,3.258,.584]],.024,black);
    }
    mark(-1.781,.041,.826,2.469,1.641,2,0x191714,-hp);
  });
  // Fuel gauge and inspection lights on the diesel block.
  for(const z of [-3.581,3.581]) at(z>0?-2.851:-1.272,0,z,0,()=>{
    for(const side of [-1,1]) {
      at(0,0,0,side>0?0:pi,()=>{
        for(let i=0;i<4;i++) {
          const x=(-1.734+i*.535)*side;
          box(x,.789,.618,.453,.47,.091,0x273b34);
          for(let k=0;k<6;k++)box(x,.626+k*.069,.669,.384,.028,.056,steel);
          for(const s of [-1,1])cyl(x+s*.172,1.022,.663,.024,.021,zinc,'steel',hp,0,0,6);
        }
        pipe(-2.089,.473,.958,2.218,.473,.958,.053,steel);
        for(let j=0;j<6;j++){
          const x=-1.97+j*.768;
          box(x,.237,.937,.079,.487,.062,black);
          cyl(x,.473,.958,.082,.107,ochre,'steel',0,0,hp);
        }
        for(let j=0;j<5;j++)decal(-1.862+j*.926,.254,.92,.917,.19,'','stripe');
        mark(0,.026,1.056,4.118,1.411,2,0x120f0b,-hp);
        // Steel trench drain and safety boundary.
        box(0,.013,1.407,4.877,.022,.333,black);
        for(let j=0;j<46;j++)box(-2.368+j*.105,.028,1.406,.05,.017,.308,steel,'steel');
        box(0,.015,1.698,4.893,.019,.069,ochre);
      });
    }
    at(2.217,.921,0,hp,()=>{
      cyl(0,0,.017,.628,.168,black,'steel',hp,0,0,24);
      ring(0,0,.159,.59,.041,steel);
      for(let k=0;k<16;k++)cyl(.526*Math.cos(k*pi/8),.526*Math.sin(k*pi/8),.131,.037,.063,zinc,'steel',hp,0,0,6);
      cyl(0,0,.124,.324,.08,steel,'steel',hp);
      cyl(0,0,.194,.211,.144,black,'steel',hp);
      decal(0,0,.28,.291,.291,'об/мин','gauge');
    });
    for(let j=0;j<3;j++){
      const dz=(j-1)*.142;
      cable([[.14,1.648,dz],[.684,1.876,dz],[1.176,1.58,dz],[1.831,1.614,dz],[2.189,1.873,dz],[2.188,3.312,dz]],.029,black);
    }
  });
  // Floor lines doubled back to the control cabinet. No collision at ankle height.
  for(let i=0;i<3;i++){
    cable([[.911,.068,-3.491+i*.082],[1.657,.043,-3.315+i*.131],[2.594,.041,-2.058+i*.095],[3.58,.04,-1.433+i*.09],[4.255,.047,-1.737+i*.101],[4.583,.32,-1.744+i*.113]],.03,i===0?red:black,'paint',23);
  }
  for(const [x,z] of [[4.613,3.743],[3.867,4.313],[4.711,4.782]]){
    at(x,0,z,-2.57,()=>{
      decal(0,.479,.341,.252,.165,'ДТ • ЗИМА','plate','#ddc991','#38231b');
      mark(0,.287,.348,.362,.412,1,zinc);
    });
  }
}

export function bulletin(b,x,y,z,yaw) {
  const {at,box,cyl,decal}=b;
  const rand=randomStream(96);
  at(x,y,z,yaw,()=>{
    box(0,0,0,1.436,.978,.086,0x714931,'wood');
    box(0,0,.052,1.326,.88,.028,0x99774d,'wood');
    decal(-.211,.327,.072,.775,.152,'ОБЪЯВЛЕНИЯ','plate','#282b27','#ead8ab');
    for(let j=0;j<7;j++){
      const cx=-.533+.175*j,cy=-.111+rand()*.194;
      decal(cx,cy,.075+j*.001,.229,.327,j%2?'ВЕДОМОСТЬ':'ГРАФИК','paper',undefined,undefined,0,0,rand()*.45-.23);
      cyl(cx,cy+.127,.094,.015,.029,j%2?red:steel,'paint',hp,0,0,7);
    }
    decal(.433,.281,.098,.321,.25,'','photo',undefined,undefined,0,0,-.219);
    decal(-.217,-.284,.092,.424,.183,'СРОЧНО','plate','#872e21','#ead8ab',0,0,.081);
  });
}

