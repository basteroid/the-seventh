import {dieselDetail,bulletin} from './detail.js';
const pi=Math.PI,hp=pi/2;
const steel=0x657879, bright=0xb3bfbb, dark=0x1b2628, black=0x0d1114, cream=0xc3bfa2,
  enamel=0xe0ded3, red=0x90392b, orange=0xbd762f, aqua=0x38635d, brown=0x755338, pine=0x9f794d, olive=0x5b644d;
const pair=[-1,1];

export function supplies(b,p) {
  const {actuator,contact}=b;
  const h={food:.96,medkit:1.168,battery:.95,heater:.71,fuel:.656}[p.id];
  const x=p.id==='food'||p.id==='battery'?.211:0,z=p.id==='medkit'?.291:0;
  contact(p.id,x,h,z);
  actuator(p.id,x,0,z,()=>supplyMesh(b,p),(node,u)=>{
    node.position.y=.118*u;node.rotation.z=.067*u;
  });
}
function supplyMesh({box,cyl,pipe,decal,at},p) {
  switch(p.id) {
    case 'food':
      for(let j=0;j<3;j++) {
        const x=(j-1)*.177;
        cyl(x,.901,0,.074,.15,orange,'paint');
        for(const y of [.828,.973])cyl(x,y,0,.078,.017,bright);
        decal(x,.906,.074,.126,.069,'ПАЁК','plate');
      }
      break;
    case 'battery':
      for(const s of [-1,0,1]) {
        cyl(s*.06,.891,0,.023,.131,orange,'paint');
        cyl(s*.06,.946,0,.024,.036,dark);
        cyl(s*.06,.969,0,.011,.015,bright);
      }
      break;
    case 'medkit':
      box(0,.955,0,.48,.26,.282,red);
      box(0,1.103,0,.489,.056,.29,0xb03c2c);
      box(0,1.168,0,.22,.077,.049,dark);
      for(const [w,h] of [[.147,.044],[.044,.147]])box(0,.956,.144,w,h,.018,enamel);
      break;
    case 'heater':
      box(0,.381,0,.891,.635,.575,red);
      box(0,.709,0,.343,.066,.141,dark);
      for(let j=-4;j<=4;j++) {
        box(j*.092,.371,-.3,.047,.485,.057,bright);
        box(.041+j*.092,.361,-.307,.028,.366,.029,0xff6123,'led');
      }
      break;
    case 'fuel':
      at(0,.057,0,-.49,()=>{
        box(0,.286,0,.439,.562,.212,red);
        for(const s of pair) {
          box(0,.292,.11,.41,.026,.016,0xb2472d,'paint',0,0,s*.81);
          box(0,.27+s*.257,0,.461,.043,.228,red);
          box(s*.109,.611,0,.041,.117,.037,dark);
        }
        box(0,.652,0,.227,.031,.047,dark);
        cyl(.163,.578,0,.046,.054,steel);
        decal(0,.394,.127,.21,.068,'ДТ','plate','#b5a981','#443d32');
      });break;
  }
}

// Reusable station furniture, analog instruments and personal effects.
// Local +Z points out of a cabinet or instrument, towards its operator.
export function fitOut(b,r) {
  const {at,box,cyl,ball,pipe,cable,ring,glow,decal,light,shade,solid,rand,contact,actuator,mark}=b;
  function table(x,z,w,d,yaw=0,c=pine) {
    at(x,0,z,yaw,()=>{
      solid(0,0,0,w,.826,d);
      box(0,.773,0,w,.098,d,c,c===pine?'wood':'paint');
      box(0,.697,0,w-.091,.11,d-.098,steel,'steel');
      for(const s of pair)for(const t of pair) {
        const px=s*(w/2-.117),pz=t*(d/2-.093);
        box(px,.357,pz,.074,.723,.074,steel,'steel');
        box(px,.044,pz,.086,.084,.085,dark);
        shade(px,.013,pz,.61,.41);
      }
    });
  }
  function chair(x,z,yaw) {
    at(x,0,z,yaw,()=>{
      solid(0,0,0,.482,.92,.494);
      box(0,.449,0,.501,.068,.466,brown,'wood');
      box(0,.794,-.215,.48,.209,.047,pine,'wood',-.084);
      for(const s of pair) {
        pipe(s*.201,0,-.211,s*.203,.893,-.216,.022,trim());
        pipe(s*.224,0,.225,s*.201,.455,.196,.022,trim());
        pipe(s*.199,.286,-.2,s*.206,.284,.212,.018,steel);
      }
    });
  }
  function trim(){return 0x343d3a;}
  function mug(x,y,z,c=enamel,yaw=0) {
    at(x,y,z,yaw,()=>{
      cyl(0,.063,0,.052,.127,c,'paint');
      cyl(0,.126,0,.048,.006,0x2d1f15);
      ring(0,.126,0,.053,.005,dark,'paint',hp);
      ring(.054,.064,0,.033,.009,c);
      shade(0,.001,0,.217,.217);
    });
  }
  function paper(x,y,z,yaw=0,text='ВЕДОМОСТЬ') {
    at(x,y,z,yaw,()=>{
      box(0,.004,0,.228,.007,.315,cream);
      decal(0,.009,0,.226,.312,text,'paper',undefined,undefined,-hp);
    });
  }
  function lamp(x,y,z) {
    at(x,y,z,0,()=>{
      cyl(0,.034,0,.149,.063,aqua,'paint');
      pipe(0,.052,0,.077,.488,-.063,.017,steel);
      pipe(.075,.481,-.064,-.208,.598,.045,.02,steel);
      cyl(-.206,.543,.059,.161,.182,0x316456,'paint',-.21,0,-.337,18,.47);
      ball(-.227,.472,.08,.063,.071,.061,0xffd186,'lamp',0,0,0,3.8);
      glow(-.228,.43,.112,1.3,1.1,0xffc054,.39);
      glow(-.29,.005,.096,.89,.54,0xffad48,.43,-hp);
      light(-.212,.412,.101,0xffbb60,2.4);
      cable([[.072,.025,0],[.21,.016,-.126],[.26,.012,-.412],[.125,-.641,-.582]],.007,dark);
    });
  }
  function clock(x,y,z) {
    cyl(x,y,z,.287,.086,dark,'steel',hp,0,0,32);
    cyl(x,y,z+.05,.264,.04,cream,'paint',hp,0,0,32);
    at(x,y,z+.084,0,()=>{
      for(let i=0;i<12;i++)box(.213*Math.sin(i*pi/6),.213*Math.cos(i*pi/6),0,.017,.041,.008,dark,'paint',0,0,-i*pi/6);
      pipe(0,0,0,.137,-.017,0,.011,black);
      pipe(0,0,0,.175,-.067,0,.007,dark);
      pipe(0,0,.002,-.081,.167,.002,.005,red);
    });
  }
  function crate(x,y,z,w=.78,d=.66,c=pine) {
    box(x,y+.312,z,w,.601,d,c,'wood');
    for(const s of pair) {
      box(x,y+.312+s*.262,z,w+.048,.075,d+.042,brown,'wood');
      box(x+s*(w/2-.076),y+.311,z,.072,.59,d+.045,olive);
    }
    decal(x,y+.322,z+d/2+.011,w*.432,.15,'КРОМКА-6','plate','#73674f','#e3c88a');
    if(!y)solid(x,0,z,w,.644,d);
  }
  function shelf(x,z,yaw=0,mode='boxes') {
    at(x,0,z,yaw,()=>{
      solid(0,0,0,2.32,2.22,.714);
      for(const s of pair)for(const t of pair)box(s*1.12,1.126,t*.314,.046,2.252,.046,steel);
      for(let i=0;i<4;i++){
        const y=.175+i*.681;
        box(0,y-.033,0,2.316,.064,.677,bright,'steel');
        if(i===3)continue;
        if(mode==='bottles'){
          for(let j=-4;j<=4;j++)if(rand()>.36)bottle(j*.226,y,.132,rand()>.5?0x93492b:0x244741);
        } else {
          for(const j of [-1,0,1])if(rand()>.19) {
            const h=.29+rand()*.23,c=[0x756852,olive,0xa48d6e,0x645c4f][rand()*4|0];
            box(j*.69,y+h/2,.006,.617,h,.521,c);
            box(j*.69,y+h-.056,.006,.636,.08,.552,c);
            box(j*.69,y+h/2,.272,.221,.095,.006,cream);
            box(j*.69,y+h/2,.278,.154,.027,.005,steel);
          }
        }
      }
    });
  }
  function bottle(x,y,z,c) {
    cyl(x,y+.123,z,.064,.246,c,'steel');
    cyl(x,y+.254,z,.064,.059,c,'steel',0,0,0,10,.5);
    cyl(x,y+.31,z,.031,.072,c);
    cyl(x,y+.35,z,.034,.024,enamel);
    cyl(x,y+.126,z,.0655,.118,cream,'paint');
  }
  function locker(x,z,yaw=0,n=3,hide=false) {
    at(x,0,z,yaw,()=>{
      solid(0,0,0,n*.609,2.25,.84);
      for(let j=0;j<n;j++){
        const pos=(j-(n-1)/2)*.61;
        box(pos,1.1,0,.604,2.19,.776,trim());
        const door=()=>{
          box(.283,0,0,.563,2.085,.067,j%2?0x677873:0x4c605d);
          for(let k=0;k<5;k++)box(.282,.811-k*.054,.038,.313,.021,.012,dark);
          box(.274,.392,.037,.239,.11,.023,steel,'steel');
          box(.274,.397,.056,.196,.074,.01,cream);
          box(.485,-.014,.058,.046,.22,.063,bright,'steel');
          cyl(.486,-.192,.042,.032,.039,dark,'steel',hp);
          mark(.456,-.068,.042,.214,.471,4,0x151515);
          mark(.24,-.672,.042,.412,.561,1,0x3e2916);
        };
        if(hide&&j===1){
          const id=r.id==='cold'?'hide':'hide2';
          contact(id,pos+.161,1.108,.613);
          actuator(id,pos-.283,1.122,.392,door,(node,u)=>{
            node.rotation.y=-.285-u*1.03-b.state.disturbance*.278;
          });
          box(pos,1.096,.388,.523,2.053,.023,0x101715);
        } else at(pos-.283,1.122,.392,0,door);
      }
      box(0,2.222,0,n*.626,.073,.881,steel);
      if(hide)decal(0,2.092,.437,.542,.127,'СПЕЦОДЕЖДА','plate');
    });
  }
  function monitor(x,y,z,text,body=cream) {
    at(x,y,z,0,()=>{
      box(0,.042,0,.468,.084,.366,dark);
      box(0,.323,-.076,.571,.447,.42,steel);
      box(0,.327,.098,.652,.513,.217,body);
      box(-.021,.336,.211,.551,.421,.038,dark);
      box(-.024,.34,.234,.503,.375,.026,black);
      decal(-.025,.34,.25,.484,.349,text,'crt',undefined,undefined,0,0,0,'crt');
      for(let i=0;i<3;i++)cyl(.294,.182+i*.076,.213,.023,.035,black,'paint',hp);
      box(.29,.437,.218,.019,.016,.018,0x35fe89,'lamp');
      glow(0,.31,.272,.93,.786,0x64edaf,.109);
      for(let j=0;j<9;j++)box(-.206+j*.044,.586,.04,.019,.012,.137,trim());
      cable([[.2,.026,-.14],[.265,.028,-.262],[.46,-.149,-.461],[.52,-.72,-.439]],.013,black);
    });
  }
  function keyboard(x,y,z) {
    box(x,y+.025,z,.582,.053,.193,cream);
    for(let i=0;i<4;i++)for(let j=0;j<13;j++)box(x+(j-6)*.041,y+.061,z+.04*i-.063,.036,.025,.034,j===12?steel:bright);
  }
  function panel(x,z,yaw,title) {
    at(x,0,z,yaw,()=>{
      const meters=({cold:['°C','МПа','А'],drill:['м','т','А'],radio:['В','мА','Гц'],lab:['с','об/мин','А']})[r.id]||['МПа','кВт','А'];
      const casing=({cold:0x65818b,radio:0x565e4a,drill:0x5c5144,lab:0x83998d})[r.id]||0x435855;
      solid(0,0,0,1.926,2.233,.862);
      box(0,1.134,0,1.913,2.268,.8,casing);
      box(0,1.46,.402,1.774,1.38,.115,steel);
      box(0,1.995,.472,1.621,.226,.042,trim());
      decal(0,1.995,.498,1.303,.193,title,'plate');
      mark(0,1.374,.467,1.621,.866,1,0x291e13);
      mark(-.31,1.066,.629,.536,.242,4,0x100d09,-hp);
      for(const s of pair){
        mark(s*.54,1.573,.554,.191,.143,4,0x605242);
        for(const y of [.813,1.829,2.082])cyl(s*.843,y,.47,.022,.042,bright,'steel',hp,0,0,6);
      }
      for(const s of [-1,0,1]){
        const x=s*.511;
        box(x,1.604,.467,.429,.392,.056,cream);
        cyl(x,1.604,.506,.173,.076,black,'steel',hp,0,0,20);
        decal(x,1.604,.548,.238,.238,meters[s+1],'gauge');
        box(x,1.342,.474,.446,.044,.017,black);
        for(const t of pair){
          box(x+t*.149,1.348,.485,.042,.012,.007,s===1?orange:cream);
          for(const y of [1.459,1.746])cyl(x+t*.178,y,.51,.011,.036,dark,'steel',hp,0,0,6);
        }
        for(const j of [-1,0,1]) {
          cyl(x+j*.141,1.235,.5,.054,.096,black,'steel',hp);
          cyl(x+j*.141,1.235,.555,.041,.023,j===1?0xff5426:0x52d691,j===0?'paint':'led',hp);
        }
        box(x,.386,.408,.414,.462,.056,trim());
        for(let i=0;i<5;i++)box(x,.509-i*.064,.449,.307,.022,.03,dark);
      }
      box(0,.963,.572,1.856,.194,.448,trim(),'steel');
      for(let j=-4;j<=4;j++) {
        const k=j*.188;
        cyl(k,1.068,.644,.058,.025,bright);
        if(j===0&&title!=='РЕЗЕРВ'&&title!=='ЦЕНТРИФУГА'){
          const id=r.id==='radio'?'log':r.id;
          contact(id,0,1.246,.701);
          actuator(id,0,1.082,.644,()=>{
            cyl(0,.092,0,.026,.186,bright);
            cyl(0,.171,0,.067,.153,red,'paint',0,0,hp);
            for(const s of pair)cyl(s*.089,.171,0,.047,.046,black,'steel',0,0,hp);
          },(node,u)=>{node.rotation.x=-.37+1.316*u;});
        } else if(j<-1)cyl(k,1.096,.644,.049,.043,j===-4?red:dark,'paint');
        else pipe(k,1.091,.646,k,1.173,.604+rand()*.089,.024,black);
      }
      for(const s of pair){
        pipe(s*.81,2.211,0,s*.81,3.294,0,.031,dark);
        cable([[s*.8,.058,.268],[s*1.21,.066,.213],[s*1.363,.045,-.341],[s*1.513,.164,-.675]],.028,dark);
      }
    });
  }
  function drum(x,z,c=red) {
    solid(x,0,z,.654,.921,.654);
    cyl(x,.477,z,.332,.943,c,'paint',0,0,0,20);
    for(let i=0;i<4;i++)cyl(x,.036+i*.299,z,.343,.031,steel);
    cyl(x+.182,.961,z,.063,.03,dark);
  }
  function wheel(x,y,z) {
    cyl(x,y,z,.117,.261,steel,'steel',hp);
    ring(x,y,z+.156,.296,.034,red,'paint');
    for(let i=0;i<3;i++)box(x,y,z+.153,.565,.034,.033,red,'paint',0,0,i*pi/3);
    cyl(x,y,z+.156,.075,.11,bright,'steel',hp,0,0,6);
  }
  function wallNotice(x,y,z,title,yaw=0) {
    at(x,y,z,yaw,()=>{
      box(0,0,0,1.037,1.268,.078,brown,'wood');
      decal(0,0,.041,.983,1.22,title,'poster','#e1d6b8','#a04630');
    });
  }
  function cabinet(x,z,yaw,c=enamel) {
    at(x,0,z,yaw,()=>{
      solid(0,0,0,2.54,.95,.888);
      box(0,.477,0,2.51,.914,.805,c);
      box(0,.938,0,2.608,.082,.901,bright,'steel');
      for(let j=-1;j<3;j++) {
        const x=(j-.5)*.615;
        box(x,.476,.414,.595,.788,.064,c);
        box(x,.723,.464,.185,.045,.047,steel,'steel');
      }
    });
  }
  // Wall-mounted axial extractors have individually pitched blades, grated
  // fronts and a short mechanical coast as mains power drops.
  function exhaust(x,y,z,yaw=0) {
    at(x,y,z,yaw,()=>{
      box(0,0,0,1.083,1.083,.184,steel);
      cyl(0,0,.097,.475,.034,black,'paint',hp,0,0,24);
      ring(0,0,.209,.469,.056,trim());
      ring(0,0,.249,.369,.013,bright);
      ring(0,0,.249,.207,.013,bright);
      for(let j=0;j<4;j++)box(0,0,.261,.943,.017,.024,steel,'steel',0,0,j*pi/4);
      for(const s of pair)for(const t of pair)cyl(s*.459,t*.459,.099,.031,.053,bright,'steel',hp,0,0,6);
      let rate=3;
      b.joint(0,0,.169,()=>{
        cyl(0,0,0,.101,.091,bright,'steel',hp,0,0,14);
        for(let j=0;j<5;j++)at(0,0,0,0,()=>{
          box(0,.248,0,.124,.344,.028,0x899490,'steel',0,.417,-.21);
        },0,j*pi*.4);
      },(node,power,time,storm,dt)=>{
        rate+=((power?3.9:0)-rate)*(1-Math.exp(-dt*.89));
        node.rotation.z+=dt*rate;
      });
    });
  }
  if(r.id==='mess')exhaust(-3.737,2.185,5.753,pi);
  if(r.id==='lab')exhaust(-5.752,2.153,-3.579,hp);
  if(r.id==='cold')exhaust(3.616,2.225,-5.75);
  if(r.id==='gen')exhaust(5.75,2.066,3.713,-hp);
  if(r.id==='garage')exhaust(5.75,2.154,3.916,-hp);
  switch(r.id) {
    case 'mess':
      bulletin(b,-5.693,1.759,2.964,hp);
      bulletin(b,5.732,1.967,4.672,-hp);
      table(-3.1,-3.25,2.843,1.256);
      for(const [x,z,a] of [[-4,-4.21,.11],[-3.13,-4.11,.03],[-2.25,-4.28,-.26],[-4.33,-2.16,pi+.36],[-1.88,-2.32,pi-.19]])chair(x,z,a);
      contact('mess',-3.013,.897,-2.889);
      at(-3.1,.825,-3.108,-.119,()=>{
        box(0,.023,0,.624,.047,.414,0x49332b,'wood');
        for(const s of pair) {
          box(s*.149,.051,0,.291,.022,.39,cream);
          decal(s*.149,.063,0,.272,.379,'ЖУРНАЛ','paper',undefined,undefined,-hp);
        }
        pipe(-.221,.076,-.131,-.139,.077,.089,.009,black);
        actuator('mess',.003,.064,0,()=>{
          box(.141,0,0,.279,.003,.366,enamel);
          decal(.141,.002,0,.275,.365,'ЖУРНАЛ','paper',undefined,undefined,-hp);
        },(node,u)=>{node.rotation.z=.019+2.661*u;});
      });
      paper(-2.44,.823,-3.341,.14); paper(-2.43,.835,-3.307,-.16);
      mug(-3.777,.824,-3.012,enamel,.7);
      mug(-2.091,.824,-3.623,red,.2);
      lamp(-3.621,.825,-3.52);
      for(const s of pair)cyl(-4.18,.846,-3.194+s*.177,.162,.042,enamel,'paint',0,0,0,18,1.16);
      wallNotice(-5.814,2.1,-3.38,'ПОЛЯРНАЯ СМЕНА|КРОМКА-6|ЗИМА 1996',hp);
      wallNotice(3.21,2.111,-5.844,'БЕРЕГИ ТЕПЛО|ЗАКРОЙ ЗА СОБОЙ|ОБЕ ДВЕРИ');
      clock(-2.054,2.397,-5.768);
      cabinet(3.743,-4.976,0,0x71867d);
      for(const s of pair) {
        cyl(3.814+s*.539,.997,-4.986,.284,.045,dark);
        cyl(3.814+s*.539,1.143,-4.986,.229,.284,bright);
        cyl(3.814+s*.539,1.289,-4.986,.24,.036,steel);
        cyl(3.814+s*.539,1.321,-4.986,.053,.042,black);
      }
      // The galley pass and a few personal things left in mid-shift.
      pipe(2.498,1.56,-5.459,4.797,1.56,-5.459,.024,steel);
      for(let j=0;j<6;j++){
        const x=2.675+j*.368;
        ring(x,1.559,-5.459,.041,.008,bright);
        pipe(x,1.535,-5.459,x,1.245,-5.398,.013,bright);
        if(j%2)ball(x,1.205,-5.392,.057,.086,.016,bright,'steel');
        else cyl(x,1.205,-5.369,.101,.048,j===0?red:dark,'paint',hp);
      }
      for(const [x,y,z] of [[2.733,1.058,-4.684],[4.686,1.058,-4.784]]){
        cyl(x,y,z,.057,.164,enamel,'paint');
        cyl(x,y+.082,z,.055,.038,dark,'paint');
      }
      at(-2.688,.826,-3.638,.138,()=>{
        box(0,.154,0,.517,.308,.187,trim());
        box(0,.19,.097,.23,.106,.019,black);
        for(const s of pair){
          cyl(s*.183,.144,.101,.045,.041,steel,'steel',hp);
          cyl(s*.057,.193,.109,.032,.018,cream,'paint',hp);
        }
        pipe(-.194,.285,-.062,-.344,.647,-.117,.005,bright);
        box(0,.323,0,.23,.031,.037,dark);
      });
      for(let j=0;j<3;j++){
        const x=-2.022-.171*j,z=-2.926-.101*Math.sin(j*3.84);
        cyl(x,.871,z,.063,.099,j%2?olive:orange);
        cyl(x,.925,z,.065,.014,bright);
        cyl(x,.826,z,.065,.009,steel);
        cyl(x,.875,z,.064,.043,cream,'paint');
        ring(x,.933,z,.049,.004,steel,'steel',hp);
        box(x,.875,z+.063,.058,.018,.006,j===2?red:dark);
      }
      b.mark(-2.818,.019,-2.144,2.184,1.612,2,0x151713,-hp,.413);
      b.mark(3.711,.019,-3.837,2.337,1.668,2,0x201818,-hp,-.237);
      box(3.74,2.837,-5.052,2.712,.223,.907,steel,'steel');
      box(3.74,3.186,-5.052,1.535,.586,.69,steel);
      shelf(5.303,-3.271,-hp,'bottles');
      table(3.5,4.7,2.48,1.01,pi);
      chair(2.361,3.819,.141);chair(4.631,3.7,-.42);
      contact('tea',3.5,1.169,4.486);
      actuator('tea',3.5,.825,4.593,()=>{
        cyl(0,.244,0,.092,.492,0x54796a);
        cyl(0,.496,0,.087,.12,bright);
        for(const y of [.04,.348])cyl(0,y,0,.098,.038,steel);
        pipe(.138,.344,0,.138,.152,0,.016,black);
        for(const y of [.343,.153])pipe(.061,y,0,.141,y,0,.02,steel);
      },(node,u)=>{node.position.y=u*.18;node.rotation.z=.538*u;});
      for(const s of pair) mug(3.5+s*.383,.824,4.651,s===1?red:enamel);
      table(-4.85,3.1,1.967,.944,hp);
      shelf(-3.357,5.25,pi);
      bottle(-4.91,.826,3.734,0x305b31);
      locker(5.29,3.196,-hp);
      break;
    case 'quarters':
      bulletin(b,-2.69,2.036,-5.769,0);
      table(-2,-4.75,2.284,.983);
      contact('quarters',-2,.893,-4.493);
      actuator('quarters',-2,.823,-4.588,()=>paper(0,0,0,.181,'ЛИЧНОЕ'),(node,u)=>{
        node.position.y=u*.143;node.rotation.x=u*.813;
      });
      lamp(-2.798,.819,-4.89);
      mug(-1.36,.826,-4.95);chair(-1.064,-3.912,pi+.392);
      for(let j=0;j<3;j++)decal(-2.32+j*.347,1.832+rand()*.16,-5.868,.319,.223,['','ВОКЗАЛ','МОРЕ'][j],'photo',undefined,undefined,0,0,rand()*.19-.08);
      table(-4.8,2.8,1.55,.82,hp);
      for(const [x,z,yaw] of [[3.46,-4.6,0],[-4.693,-2.16,hp],[3.62,4.76,pi]])at(x,0,z,yaw,()=>{
        solid(0,0,0,2.365,2.071,1.211);
        for(const s of pair)for(const t of pair)pipe(s*1.107,0,t*.53,s*1.107,2.15,t*.53,.036,steel);
        for(const y of [.341,1.402]) {
          box(0,y,0,2.246,.124,1.101,steel);
          box(0,y+.151,0,2.21,.174,1.051,cream);
          box(.244,y+.261,0,1.691,.12,1.076,0x59645b);
          box(.825,y+.262,0,.109,.131,1.082,0x938872);
          ball(-.869,y+.269,0,.302,.108,.484,0xc0bda6);
          pipe(-1.094,y+.453,-.537,1.107,y+.453,-.537,.027,steel);
        }
        for(const s of pair) pipe(.81+s*.2,0,.589,.81+s*.2,1.946,.589,.023,steel);
        for(let i=0;i<6;i++)pipe(.61,i*.295+.186,.589,1.004,i*.295+.186,.589,.017,bright);
      });
      locker(-3.426,5.235,pi,4);wallNotice(5.849,2.131,3.349,'ЗЕМЛЯ|ЗА ПОЛЯРНЫМ|КРУГОМ',-hp);
      break;
    case 'radio':
      bulletin(b,-4.399,2.173,-5.756,0);
      table(-2.6,-4.8,3.644,1.052,0,olive);
      monitor(-3.852,.826,-4.926,'КВ • ПРИЁМ');keyboard(-3.753,.822,-4.408);
      at(-2.58,.825,-4.853,0,()=>{
        for(let k=0;k<2;k++){
          box(0,.154+k*.31,0,1.182,.297,.574,k===0?olive:trim());
          box(0,.162+k*.31,.302,.421,.139,.035,0xf5bd70,'lamp');
          for(let j=0;j<9;j++)box((j-4)*.042,.149+k*.31,.329,.006,.083,.012,black);
          for(const s of pair) {
            if(k===1&&s===1){
              contact('radio',.361,.472,.382);
              actuator('radio',.361,.472,.316,()=>{
                cyl(0,0,0,.083,.122,dark,'paint',hp);
                box(0,.041,.067,.018,.063,.012,cream);
                for(let j=0;j<16;j++)box(.083*Math.sin(j*pi/8),.083*Math.cos(j*pi/8),0,.012,.013,.124,steel);
              },(node,u)=>{node.rotation.z=-1.988*u;});
            } else cyl(s*.361,.162+k*.31,.316,.083,.115,dark,'paint',hp);
            for(let j=0;j<4;j++)cyl(s*.514,.073+j*.057+k*.31,.298,.019,.048,bright,'steel',hp);
          }
        }
        pipe(.617,.015,.282,.621,.391,.261,.018,steel);
        cyl(.621,.443,.261,.066,.136,black);
        cable([[.62,.019,.302],[.401,.025,.386],[.255,-.244,.584],[.034,-.381,.563],[-.229,.063,.355]],.012,dark);
      });
      mug(-1.652,.823,-4.62);paper(-1.391,.823,-4.927); chair(-1.773,-3.853,pi-.362);
      panel(3.5,-4.95,0,'УЧЁТ КЛЮЧЕЙ');
      for(const s of pair)panel(s*3.826,5.229,pi,'РЕЗЕРВ');
      shelf(5.202,-3.079,-hp);locker(-5.28,3.412,hp);clock(1.967,2.154,-5.81);
      break;
    case 'med':
    case 'lab': {
      const med=r.id==='med';
      table(3.371,-4.9,3.11,1.12,0,enamel);
      table(-3.5,-4.9,2.761,1.12,0,enamel);
      if(med) {
        box(3.3,1.512,-5.041,1.292,1.376,.124,steel);
        box(3.3,1.521,-4.972,1.181,1.238,.034,0xcafff9,'lamp');
        for(const s of pair){
          box(3.3+s*.287,1.531,-4.949,.531,.787,.013,0x192d3c);
          for(let j=0;j<9;j++)ball(3.3+s*.286,1.773-j*.059,-4.934,.177-j*.006,.022,.012,0x789794,'lamp');
          box(3.3+s*.286,1.497,-4.911,.043,.676,.015,0x7d8f8b,'lamp');
        }
        contact('med',3.304,1.063,-4.598);
        box(3.304,1.053,-4.786,.721,.148,.361,steel);
        actuator('med',3.304,1.053,-4.603,()=>{
          box(0,0,0,.155,.106,.086,red);
          box(0,.025,.05,.101,.021,.012,cream);
        },(node,u)=>{node.rotation.x=-.39+.8*u;});
        light(3.3,1.712,-4.523,0x85e2fb,4.3);
        table(-3.472,2.942,2.481,1.082,0,steel);
        box(-3.472,.947,2.942,2.451,.235,1.061,0x8db3aa);
        ball(-4.302,1.084,2.93,.323,.162,.49,cream);
        pipe(-4.619,0,3.589,-4.619,2.259,3.589,.025,bright);
        pipe(-4.62,2.257,3.589,-4.235,2.257,3.589,.019,steel);
        box(-4.316,2.038,3.589,.183,.367,.077,0xb7c9bd);
        cable([[-4.319,1.864,3.589],[-4.371,1.296,3.604],[-4.163,1.082,3.192]],.009,bright);
        locker(5.257,3.373,-hp);
      } else {
        at(3.4,.829,-4.773,0,()=>{
          box(0,.032,0,.352,.068,.468,enamel);
          pipe(0,.033,-.166,0,.491,-.166,.067,bright);
          contact('lab',.092,.236,.214);
          actuator('lab',0,.163,-.017,()=>{
            box(0,0,0,.328,.049,.294,dark);
            box(.037,.029,.015,.089,.012,.216,bright);
            box(.112,.007,.166,.057,.046,.07,steel);
          },(node,u)=>{node.position.z=.086*u;});
          box(0,.451,-.052,.128,.145,.339,enamel);
          cyl(0,.343,.066,.087,.134,dark);
          for(const s of pair) {
            pipe(.047*s,.451,.055,.062*s,.628,.144,.036,dark);
            cyl(s*.096,.331,-.136,.064,.076,black,'paint',0,0,hp);
          }
        });
        table(4.8,2.65,2.389,.976,-hp,steel);
        at(4.669,.825,2.65,-hp,()=>{
          box(0,.045,0,.514,.089,.323,dark);
          box(0,.094,-.054,.311,.018,.162,bright);
          for(const s of pair)cyl(s*.086,.109,-.056,.057,.024,black);
          contact('tape',0,.123,.123);
          for(let j=-2;j<=2;j++)if(j)box(j*.071,.103,.089,.062,.032,.066,j===-2?red:cream);
          actuator('tape',0,.121,.09,()=>box(0,0,0,.063,.032,.066,red),(node,u)=>{node.position.y=-.021*u;});
          paper(.461,0,.047,-.112,'ПРОТОКОЛ');
        });
        monitor(-3.371,.824,-4.901,'ПРОБА 17');
        shelf(-5.252,3.594,hp,'bottles');panel(-2.566,5.22,pi,'ЦЕНТРИФУГА');
      }
      for(const s of pair) {
        paper(2.62,.824,-4.766,.164);
        for(let j=0;j<4;j++)bottle((4.117+j*.2)*s,.824,-5.153,j%2?0x794634:0x507477);
      }
      cabinet(3.2,5.225,pi);
      shelf(-5.265,-2.739,hp,'bottles');
      break;
    }
    case 'shop':
      bulletin(b,3.514,2.162,5.753,pi);
      table(-4.8,-2.8,2.931,1.131,hp,olive);
      at(-4.8,.824,-2.8,hp,()=>{
        box(0,.823,-.719,2.81,1.239,.068,brown,'wood');
        for(let j=-4;j<=4;j++) {
          const x=j*.249,y=.751+rand()*.23;
          pipe(x,y,-.643,x,y-.461,-.643,.026,bright);
          ring(x,y,-.643,.061,.02,steel);
          cyl(x,y-.399,-.643,.038,.193,j%2?dark:red,'paint');
        }
        box(.57,.12,0,.406,.24,.254,trim());
        box(.57,.242,0,.448,.081,.217,steel);
        pipe(.57,.1,0,.57,.1,.347,.024,bright);
        pipe(.43,.11,.342,.72,.086,.342,.021,bright);
        paper(0,.001,0,-.254);lamp(-.8,0,.017);
        contact('shop',0,-.317,.619);
        box(0,-.342,.068,.804,.237,.811,black);
        actuator('shop',0,-.333,.161,()=>{
          box(0,-.091,0,.747,.019,.701,steel);
          for(const s of pair)box(s*.365,0,0,.026,.174,.704,steel);
          box(0,0,.363,.789,.227,.053,olive);
          box(0,.021,.416,.242,.062,.073,bright);
          for(let j=-2;j<=2;j++){
            box(j*.127,-.043,.238,.082,.082,.115,j===0?red:dark);
            box(j*.127,.001,.238,.057,.006,.079,cream);
          }
        },(node,u)=>{node.position.z=.276*u;},19);
      });
      locker(-4.8,3.8,hp,4,true);
      at(3.5,0,4.8,pi,()=>{
        solid(0,0,0,.933,.761,.591);
        box(0,.033,0,.929,.068,.589,dark);
      });
      shelf(3.449,-5.278);drum(5.24,-3.412);drum(4.465,-3.581,olive);
      break;
    case 'gen':
      dieselDetail(b);
      panel(4.8,-1.8,-hp,'ДИЗЕЛЬ • ПУСК');
      for(const z of [-3.581,3.581])at(z>0?-2.851:-1.272,0,z,0,()=>{
        solid(0,0,0,4.62,1.88,1.866);
        box(0,.247,0,4.626,.492,1.803,dark);
        box(-.816,.864,0,2.703,.973,1.176,0x536e61);
        cyl(1.34,.944,0,.689,1.719,0x485d51,'paint',0,0,hp,20);
        for(let i=0;i<9;i++)cyl(.603+i*.184,.944,0,.721,.043,steel,'steel',0,0,hp,18);
        for(let i=0;i<6;i++) {
          const x=-1.928+i*.44;
          box(x,1.46,0,.386,.283,1.12,0x31423e);
          cyl(x,1.597,0,.116,.147,bright);
          cable([[x,1.532,.216],[x,1.672,.616],[x,1.483,.743],[x,1.138,.734]],.041,dark);
        }
        for(const s of pair)pipe(-2.118,1.069,s*.694,.363,1.069,s*.694,.087,steel);
        pipe(-1.693,1.528,-.537,-1.693,3.543,-.537,.213,steel);
        for(let i=0;i<4;i++)cyl(-1.693,1.775+i*.414,-.537,.24,.051,trim());
        wheel(-1.811,.944,.782);
      });
      drum(4.613,3.743);drum(3.867,4.313);drum(4.711,4.782,olive);
      wallNotice(2.987,2.069,-5.789,'ВНИМАНИЕ|ВЫСОКОЕ|НАПРЯЖЕНИЕ');
      break;
    case 'garage':
      table(-4.8,-2.7,2.512,1.036,hp,steel);
      at(-4.8,.824,-2.7,hp,()=>{
        for(const j of [-1,0,1])monitor(j*.731,0,-.11,'КАМЕРА '+(j+2),steel);
        keyboard(0,0,.299);
        contact('garage',.386,.105,.281);
        actuator('garage',.386,.058,.281,()=>{
          cyl(0,0,0,.074,.107,dark);
          box(0,.056,.039,.023,.013,.054,cream);
        },(node,u)=>{node.rotation.y=-2.678*u;});
      });
      shelf(3.45,-5.213);drum(5.178,-3.763);
      at(-1.627,0,3.428,hp,()=>{
        solid(0,0,0,2.507,2.195,5.473);
        box(0,.844,0,2.162,.774,5.423,orange);
        box(0,1.362,.226,2.085,.622,4.941,0x996733);
        box(0,1.916,.061,2.094,.812,3.489,trim());
        box(0,2.364,.063,2.265,.142,3.672,orange);
        box(0,2.436,.063,2.218,.059,3.598,0xb9c9cf);
        for(const s of pair){
          box(s*.972,1.945,1.771,.126,.754,.139,orange);
          box(s*.713,1.281,2.73,.446,.317,.087,dark);
          cyl(s*.716,1.276,2.803,.132,.078,cream,'steel',hp);
          box(s*1.104,.597,0,.402,.863,4.874,black);
          for(let j=-2;j<=2;j++) {
            cyl(s*1.213,.571,j*.971,.462,.232,dark,'paint',0,0,hp,18);
            cyl(s*1.213,.565,j*.971,.339,.246,steel,'steel',0,0,hp,18);
          }
          for(let j=-13;j<=13;j++)box(s*1.118,.594,j*.179,.42,.932,.064,dark);
          for(let j=-1;j<=1;j++)box(s*1.056,1.94,j*1.048,.101,.832,.118,orange);
        }
        box(0,1.946,1.844,.059,.84,.061,orange);
        box(0,.694,2.783,2.383,.222,.242,steel);
        for(let i=0;i<6;i++)box(0,.89+i*.077,2.732,.732,.053,.046,black);
        decal(0,.706,2.913,.586,.168,'КРОМКА-6','plate');
      });
      break;
    case 'cold':
      panel(-4.9,-1.9,hp,'КАМЕРА № 2');
      locker(2.8,4.7,pi,4,true);
      shelf(-3.487,5.187,pi);shelf(5.299,-3.443,-hp);
      for(const x of [-3.519,3.519]){
        cabinet(x,-4.607,0,0x7c9eac);
        box(x,1.061,-4.607,2.352,.204,.784,0x94b0bb);
      }
      break;
    case 'drill':
      panel(4.8,1.9,-hp,'ПОДЪЁМНИК');
      at(2.11,0,5.241,pi,()=>{
        solid(0,0,0,.571,1.326,.565);
        box(0,.727,0,.552,1.448,.532,red);
        box(0,1.136,.271,.371,.449,.037,black);
        contact('barricade',0,1.346,.547);
        actuator('barricade',0,1.046,.267,()=>{
          pipe(0,0,0,0,.3,.28,.042,steel);
          pipe(-.134,.3,.28,.134,.3,.28,.057,red);
        },(node,u)=>{node.rotation.x=1.126*u;},21);
      });
      at(2.462,0,-3.248,0,()=>{
        solid(0,0,0,3.36,3.1,3.1);
        cyl(0,.18,0,1.509,.339,steel,'steel',0,0,0,32);
        cyl(0,.369,0,1.132,.121,black,'paint',0,0,0,32);
        cyl(0,1.7,0,.385,3.324,steel);
        for(let i=0;i<14;i++)cyl(0,.376+i*.217,0,.445,.087,trim());
        for(let i=0;i<4;i++)at(0,0,0,i*hp,()=>{
          pipe(1.04,.198,1.036,.794,3.626,.791,.076,orange);
          for(let j=0;j<3;j++){
            const l=1.04-j*.078;
            pipe(-l,.291+j,l,l-.078,1.291+j,l-.078,.048,orange);
            pipe(l,.291+j,l,-l+.078,1.291+j,l-.078,.048,orange);
          }
          box(0,1.071,1.407,2.46,.094,.093,orange);
        });
      });
      crate(-3.37,0,-4.375);crate(-4.378,0,-4.28);drum(4.985,-.431,olive);
      break;
    case 'tunnel':
      at(4.65,0,0,-hp,()=>{
        solid(0,0,0,1.034,1.669,.94);
        pipe(-5.698,1.185,0,5.678,1.185,0,.248,steel);
        cyl(0,1.19,0,.394,.852,red,'paint',0,0,hp);
        for(const s of pair)cyl(s*.474,1.19,0,.469,.085,trim(),'steel',0,0,hp);
        contact('tunnel',.217,1.379,.627);
        actuator('tunnel',0,1.19,.47,()=>{
          wheel(0,0,0);
          cyl(.217,.189,.226,.041,.172,cream,'paint',hp);
        },(node,u)=>{node.rotation.z=2.176*u;},16);
        for(let i=0;i<3;i++)pipe(-5.92,1.725+i*.411,-.434,5.92,1.725+i*.411,-.434,.165,i===0?dark:steel);
        light(0,1.84,.92,0xff6a38,8);
      });
      for(const s of pair) {
        for(let j=0;j<3;j++) for(const t of pair) {
          const y=.481+j*.49,c=j===0?olive:steel;
          pipe(t*5.86,y,s*5.144,t*2.711,y,s*5.144,.196,c);
          cable([[t*2.752,y,s*5.144],[t*2.527,y,s*5.211],[t*2.461,y,s*5.43],[t*2.461,y,s*6.112]],.197,c,'steel',11);
          for(const u of [2.77,3.81,5.566])cyl(t*u,y,s*5.144,.228,.113,dark,'steel',0,0,hp);
        }
        for(const j of [-2,-1,1,2])box(j*2.114,1.622,s*5.214,.157,3.234,.306,trim());
      }
      break;
  }
}








