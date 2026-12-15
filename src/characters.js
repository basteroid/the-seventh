import * as T from 'three';
import { Tailor, TAU, clamp, randomSource } from './costume.js';
import { makeScuffle } from './scuffle.js';
import { skinShader } from './dermis.js';
import { plantar, hands } from './kinetics.js';
import { portrait } from './portrait.js';
import { torso, limb } from './outfit.js';
export { makeCreature } from './organism.js';

const {sin,cos,atan2,exp,abs,hypot,sqrt,max,min,pow,PI}=Math;
const widths=[1,1.025,.91,1.12,.88,.955], heights=[1,1.023,.942,1.05,.923,1.006];
const names=['Илья','Павел','Нина','Борис','Вера','Лев'];

let vaporTexture;
function breath(head) {
  if(!vaporTexture){
    const N=64, data=new Uint8Array(N*N*4), rand=randomSource(652);
    const centers=Array.from({length:18},()=>[(rand()-.5)*.8,(rand()-.5)*.6,.035+rand()*.028]);
    for(let i=0;i<N*N;i++){
      const u=(i%N)/N*2-1,v=(i/N|0)/N*2-1;
      let fog=0;
      for(const [x,y,r] of centers)fog+=.22*exp(-((u-x)**2+(v-y)**2)/r);
      data[4*i]=data[4*i+1]=data[4*i+2]=255;
      data[4*i+3]=min(255,255*fog)*(.74+rand()*.26);
    }
    vaporTexture=new T.DataTexture(data,N,N);
    vaporTexture.magFilter=T.LinearFilter;
    vaporTexture.needsUpdate=true;
  }
  const m=new T.SpriteMaterial({map:vaporTexture,opacity:0,color:0xbbd8e2,transparent:true,depthWrite:false});
  const plume=new T.Sprite(m);
  head.add(plume);
  return (cycle,cold,talk)=>{
    const f=clamp((cycle%TAU)/PI);
    plume.visible=f>0&&f<1&&cold>.035;
    if(!plume.visible)return;
    const spread=.052+sqrt(f)*.52;
    plume.scale.set(spread,spread*.62,1);
    plume.position.set(.03*sin(cycle*1.6)*f,.054+.174*f*f,-.14-.41*f);
    m.opacity=pow(sin(f*PI),.9)*(.28+.1*talk)*sqrt(cold);
    m.rotation=.4*sin(cycle*.61);
  };
}

function torch(wrist) {
  const lamp=new T.Group();
  wrist.add(lamp);
  lamp.position.set(-.022,-.122,-.015);
  const geo=new T.LatheGeometry([
    [0,-.139],[.037,-.139],[.04,-.131],[.04,-.102],[.038,-.092],[.038,-.077],
    [.022,-.043],[.022,.088],[.025,.095],[.024,.11],[0,.112]
  ].map(p=>new T.Vector2(...p)),16);
  const body=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x343b37,metalness:.4,roughness:.43}));
  body.rotation.x=PI/2;
  const lens=new T.Mesh(new T.CircleGeometry(.032,18),new T.MeshBasicMaterial({color:0xfff3cf,toneMapped:false}));
  lens.position.z=-.140;
  lens.rotation.y=PI;
  lamp.add(body,lens);
  return lamp;
}

export function makeHuman(index=0) {
  const g=new Tailor(0xa41f+index*723);
  const hips=g.bone('Таз',null,0,.925,0);
  const spine=g.bone('Спина',hips,0,1.04,0);
  const head=g.bone('Шея',spine,0,1.515,-.004);
  const face=portrait(g,index,head);
  const kit=torso(g,index,spine,hips,head);
  const arms=[-1,1].map(s=>limb(g,index,s,hips,spine));
  const mesh=g.finish(), {conditions:weather,stress}=skinShader(mesh,index);
  const mist=breath(head), lamp=index===0?torch(arms[1].wrist):null;
  const root=g.root;
  const scuffle=index===0?makeScuffle(root,hips,spine,head,arms,lamp):null;
  const headSize=index===0?1:index===3?1.026:1.074;
  head.position.y-=index===0?.003:.017;
  head.scale.set(headSize,1+.5*(headSize-1),headSize);
  root.name=names[index];
  // The skeleton must scale with the mesh including world transforms.
  root.scale.set(widths[index],heights[index],widths[index]);
  const motion={contact:0,foot:0,breath:0,stage:0};
  const stride=plantar(root,hips,arms,motion,index),touch=hands(root,arms);
  const rand=randomSource(index*913+12253);
  let cycle=2.19*index+.013,moving=0,look=0,arm=0,age=0;
  let crouch=0,kneel=0,gesture=0,alarm=0,ice=0,response=0,anomaly=0;
  let sway=0,swaySpeed=0,lastYaw=0,spent=0,injury=0,jolt=0;
  let gazeYaw=0,gazePitch=0,focusX=0,focusY=0,avert=0;
  let nextFocus=.72+rand(),blinkAge=.7,nextBlink=.95+rand()*2.2;
  let nextFidget=1+rand()*4,fidget=0,side=1;
  let stateInterrupted=false;
  let panic=0,wound=0,numb=0,heavy=0,closeFor=.059,reopenIn=.097,hold=.017;
  let dartX=0,dartY=0,nextBreath=0,catchBreath=0;
  // Typically delayed breaths, asymmetric hand use and postural preferences
  // are personal, never a hidden-state classifier.
  const hunch=[.082,.04,.027,.071,.032,.066][index];
  const bias=[.009,-.037,.018,.036,.027,-.023][index];
  const frequency=[1.78,1.52,1.83,1.62,1.946,1.77][index];
  const hand=[1,-1,1,-1,-1,1][index];
  function update(dt=0,state={}){
    dt=clamp(dt,0,.1);
    age+=dt;
    const time=state.time??age,t=time+index*4.53,speed=abs(state.speed||0);
    const run=clamp((speed-1.6)/2),climb=clamp(+state.climb||0);
    const cold=clamp(+state.cold||0),talk=state.talking?1:0,wind=clamp(+state.wind||0);
    const fast=1-exp(-dt*12),slow=1-exp(-dt*4.1);
    moving+=(max(climb,clamp(speed/.84))-moving)*fast;
    crouch+=(clamp(+state.crouch||0)-crouch)*fast;
    kneel+=(clamp(+state.kneel||0)-kneel)*(1-exp(-dt*29));
    look+=(clamp(state.pitch||0,-.71,.69)-look)*fast;
    arm+=((state.flash?1:0)-arm)*fast;
    gesture+=(clamp(+state.action||0)-gesture)*(1-exp(-dt*21));
    panic+=(clamp(+state.panic||0)-panic)*fast;
    wound+=(clamp(+state.wound||0)-wound)*fast;
    numb+=(clamp(+state.numb||0)-numb)*slow;
    heavy+=(clamp(+state.slowBlink||0)-heavy)*slow;
    stress.set(wound,panic,numb,heavy);
    alarm+=(clamp((+state.fear||0)+.56*panic)-alarm)*slow;
    response+=(talk-response)*slow;
    anomaly+=(clamp(+state.anomaly||0)-anomaly)*slow;
    spent+=(clamp(+state.exhaustion||0)-spent)*slow;
    injury+=(clamp(+state.injury||0)-injury)*slow;
    ice+=(cold-ice)*(1-exp(-dt*(cold>ice?.51:.139)));
    jolt=max(clamp(+state.startle||0),jolt*exp(-dt*4.8));
    weather.set(ice,clamp(+state.wet||0),time,anomaly);
    const stance=scuffle?.prepare(dt,state,gesture,climb)||0;
    const gait=stride(dt,state,moving,run,clamp(crouch+(1-crouch)*stance),climb,t,kneel);
    const phase=gait.phase,twist=cos(phase)*moving*gait.forward;
    if(age>nextBreath){
      nextBreath=age+1.26+rand()*2.57;
      catchBreath=panic*(.43+.52*rand())+.25*wound;
    }
    catchBreath*=exp(-dt*2.84);
    const pace=frequency+moving*.81+run*1.14+alarm*1.08+talk*.71+spent*1.83+panic*1.57-.29*numb;
    const wrong=anomaly*max(0,sin(t*.83+.42*sin(t*1.5)));
    cycle+=dt*pace*(1+.11*sin(.63*t)+.06*cos(1.47*t)-wrong*1.27-.62*catchBreath);
    motion.breath=.5+.5*sin(cycle);
    const air=sin(cycle)+.13*sin(2*cycle-.82);
    const reflex=1-T.MathUtils.smoothstep(numb,.08,.36);
    const shiver=cold*cold*reflex*(.23+.77*max(0,cos(t*3.48)))*(.009*sin(39*t)+.003*cos(31*t));
    const shake=shiver+reflex*(alarm*.0038*cos(28*t)+panic*.007*sin(23*t+2*sin(1.84*t)))+.009*jolt*cos(21*t);
    const twitch=pow(max(0,sin(t*1.32)),18)*anomaly;
    blinkAge+=dt;
    if(age>nextBlink||jolt>.36&&!stateInterrupted){
      const flinch=jolt>.36;
      const duration=flinch?1:1+heavy*1.89+.44*numb;
      closeFor=(.047+.017*rand())*duration;
      reopenIn=(.087+.035*rand())*duration;
      hold=.021+.015*rand()+heavy*.13;
      nextBlink=age+closeFor+reopenIn+hold+(rand()<.09?.09:1.75+rand()*3.92)*(1-.39*alarm);
      blinkAge=0;
    }
    stateInterrupted=jolt>.36;
    const q=clamp(min(blinkAge/closeFor,(closeFor+hold+reopenIn-blinkAge)/reopenIn));
    const blink=max(clamp(+state.blink||0),q*q*(3-2*q));
    if(age>nextFocus){
      nextFocus=age+.28+rand()*(1.34-.72*panic);
      avert=rand()<(talk?.18:.38)?1:0;
      focusX=(rand()-.5)*(.067+avert*.42+panic*.29);
      focusY=(rand()-.5)*.057-avert*.067;
    }
    if(age>nextFidget){
      nextFidget=age+3.46+rand()*5.28;
      side=rand()<.72?hand:-hand;
      fidget=PI;
    }
    fidget=max(0,fidget-dt*(1.22+.43*alarm));
    const nervous=sin(fidget)*(1-moving)*(1-gesture);
    let watch=0,pitch=look;
    const at=state.gaze||(gesture>.05?state.handTarget:null);
    if(at){
      const dx=at.x-root.position.x,dz=at.z-root.position.z;
      const a=atan2(-dx,-dz)-root.rotation.y;
      watch=clamp(atan2(sin(a),cos(a)),-1.16,1.16);
      pitch=clamp(atan2(at.y-root.position.y-(gait.y+.722)*root.scale.y,max(.18,hypot(dx,dz))),-.58,.52);
    }
    gazeYaw+=(watch*.76+focusX*.56-gazeYaw)*(1-exp(-dt*(talk?7.3:4.7)));
    gazePitch+=(pitch*.76+focusY*.37-gazePitch)*(1-exp(-dt*6.28));
    const defensive=.12*spent+.087*injury+.044*alarm+.064*wind+.047*numb+.027*wound;
    const respiration=air*(.01+.009*spent+.005*alarm+.008*panic)+.013*catchBreath;
    spine.rotation.x=-hunch-.205*crouch-.18*run-.092*jolt+respiration+.12*look-.208*gesture-defensive;
    const floorReach=clamp((state.handTarget?.y??root.position.y)-root.position.y-.05,0,.26);
    spine.rotation.x+=(-1.32+.81*floorReach-spine.rotation.x)*kneel;
    const reaching=state.rightHand?1:-1;
    spine.rotation.y=-.19*twist+.118*gesture*reaching+.025*sin(t*.71)+bias+.077*nervous*side+.113*watch-.017*gait.turn;
    spine.rotation.z=.035*sin(phase)*moving+(.012+.02*(1-moving))*sin(t*.85)+shake+injury*.094+
      .02*gait.turn*moving+.053*gait.lateral*moving+wind*.018*sin(t*2.9)+bias*.57;
    spine.scale.set(1+.0054*air,1+respiration*.64+.006*alarm,1+respiration*1.89);
    head.rotation.x=hunch+.075*run+.61*kneel+gazePitch-.016*air-.013*moving*cos(2*phase)-.065*gesture+
      .036*response*sin(5*t)+twitch*.091-.077*spent-.11*nervous+.145*jolt-.061*wind;
    head.rotation.y=gazeYaw+.023*sin(t*1.124)-.61*spine.rotation.y-.039*side*nervous+.078*jolt;
    head.rotation.z=.027*cos(.96*t)+.025*response*sin(3*t)+shake+twitch*.128-.47*spine.rotation.z;
    head.rotation.z+=wound*.029+.024*numb*sin(1.78*t);
    head.rotation.x-=.081*heavy+.04*wound;
    head.scale.x=headSize+.036*twitch;
    const eyeX=watch+focusX-spine.rotation.y-head.rotation.y-gait.twist;
    const eyeY=pitch+focusY-spine.rotation.x-head.rotation.x;
    const orient=1-exp(-dt*(37-19*numb));
    dartX+=(eyeX-dartX)*orient;
    dartY+=(eyeY-dartY)*orient;
    face.react(blink,alarm,response,t,dartX,dartY,twitch,air,jolt,spent,heavy,numb,wound,panic);
    mist(cycle,cold*(1-.46*wrong),talk);
    if(kit) {
      const turn=sin(root.rotation.y-lastYaw);
      lastYaw=root.rotation.y;
      const goal=clamp(.19*moving*sin(phase)-turn*.89+.048*wind*sin(time*4),-.32,.32);
      const n=max(1,Math.ceil(dt*90)), sub=dt/n;
      for(let j=0;j<n;j++){
        swaySpeed+=(goal-sway)*172*sub;
        swaySpeed*=exp(-7.3*sub);
        sway+=swaySpeed*sub;
      }
      kit.aerial.rotation.z=sway*.51;
      kit.aerial.rotation.x=.056*moving*cos(phase*2)-.07*crouch-.045*run;
      for(let j=0;j<2;j++){
        kit.tails[j].rotation.z=sway*(j?.66:.72);
        kit.tails[j].rotation.x=-.04-abs(.42*sway)-.03*run;
      }
      if(kit.load){
        kit.load.rotation.z=sway*.121;
        kit.load.rotation.x=.013*air+.018*moving*sin(phase*2)-.031*wind;
        kit.load.position.y=kit.restY-.016*run+.009*(cos(phase*2)-1)*moving;
      }
    }
    for(const leg of arms) {
      const s=leg.s,f=phase+(s>0?PI:0);
      const flash=s>0?arm:0,reach=gesture*(s===reaching?1:.18);
      const lock=max(flash,reach,climb),free=1-lock;
      const wave=cos(f)*moving*gait.forward;
      const sway=sin(phase)*moving*gait.lateral;
      const chatter=response*(.127+.097*sin(t*3+s)+.067*cos(1.87*t+s*2))*(s===hand?1.26:.55);
      const rub=nervous*(s===side?.81:.13);
      const tension=injury*(s===1?.06:.69)+alarm*.21+jolt*.4+wound*(s===1?.32:.08)+numb*.09;
      const joint=twitch*(s>0?.57:-.32);
      leg.shoulder.rotation.x=(-.125+.455*wave+.19*run*wave+chatter+.096*rub+defensive*.39)*free+
        reach*.87+flash*(.5+.45*look)+climb*(1.84+.63*sin(f));
      leg.shoulder.rotation.z=s*(.166+.056*alarm+.084*crouch+.068*run+.033*sin(t+s)+.12*chatter-.1*lock+.036*rub)+.085*sway;
      leg.shoulder.rotation.y=s*(.081+.05*wave)-.19*reach+.21*flash+s*(.184*chatter+.31*rub);
      leg.elbow.rotation.x=(.374+.168*wave+.52*run+tension+.29*crouch+1.94*chatter+1.21*rub+joint)*free+
        .64*reach+flash*(1.14+.46*look)+.43*climb;
      leg.elbow.rotation.z=-s*(.146+.051*crouch+.084*run+.18*chatter+.29*rub);
      leg.wrist.rotation.x=-.128+.055*cos(t*2.5+s)+.067*wave+.13*chatter-.31*rub+shiver*3;
      leg.wrist.rotation.z=.14*joint-.13*s*chatter+(1-lock)*(.067*panic*reflex*sin(26*t)+shiver*3+numb*.09);
      // Counterbalance the working arm above the raised knee. Keep a
      // lit torch clear of the legs while the other glove checks the ice.
      if(s!==reaching&&kneel>.001){
        const lift=.86+.23*flash;
        leg.shoulder.rotation.x+=(lift-leg.shoulder.rotation.x)*kneel;
        leg.shoulder.rotation.z+=s*.218*kneel;
        leg.elbow.rotation.x+=(1.17+.28*flash-leg.elbow.rotation.x)*kneel;
        leg.elbow.rotation.z-=s*.072*kneel;
      }
      if(s>0&&lamp){
        lamp.visible=arm>.035;
        lamp.rotation.x=look-spine.rotation.x-leg.shoulder.rotation.x-leg.elbow.rotation.x-leg.wrist.rotation.x;
        lamp.rotation.y=-.19;
        lamp.rotation.z=0;
      }
    }
    scuffle?.pose(look,moving,phase);
    touch(state.handTarget,gesture,state.rightHand||false);
  }
  update(0,{});
  return {root,update,mesh,head,motion,arms,face,scuffle};
}
