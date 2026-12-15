import * as T from 'three';
import {clamp} from './costume.js';

const {sin,cos,min,max,exp,abs,atan2,PI,pow,ceil}=Math;
const smooth=(u,a,b)=>{const f=clamp((u-a)/(b-a));return f*f*(3-2*f);};

// Damped torsion in the sound collecting vanes. The long half drags when the
// body turns, then overshoots, storing and releasing elastic strain.
function spring(rest=0){
  let x=rest,v=0;
  return (goal,dt,k,damping)=>{
    const steps=max(1,ceil(dt*100)),h=dt/steps;
    for(let i=0;i<steps;i++){
      v+=(goal-x)*k*h;
      v*=exp(-damping*h);
      x+=v*h;
    }
    return x;
  };
}

function filaments(fronds,crest,root) {
  const traces=fronds.map(({bones,s,i})=>({
    nodes:bones.map(b=>({
      bone:b,p:new T.Vector3(),last:new T.Vector3(),anchor:new T.Vector3(),target:new T.Vector3()
    })),s,i
  }));
  const correction=new T.Vector3(),temp=new T.Vector3(),inv=new T.Matrix4();
  let active=false;
  return (dt,t,full,wind,kick,ground,jump)=>{
    inv.copy(crest.matrixWorld).invert();
    for(const {nodes,s,i} of traces){
      let prev=null;
      for(let j=0;j<nodes.length;j++){
        const n=nodes[j];
        const f=j/(nodes.length-1);
        n.anchor.copy(n.bone.origin).sub(crest.origin);
        n.anchor.x+=s*.12*f*f*sin(t*2.7+.61*j+i);
        n.anchor.z-=f*.113*kick+.066*f*cos(t*2-.45*j+i);
        n.anchor.y+=f*.061*cos(t*3.1+s+i);
        n.anchor.applyMatrix4(crest.matrixWorld);
        if(!active||jump||!prev){n.p.copy(n.anchor);n.last.copy(n.anchor);}
        n.length=prev?n.anchor.distanceTo(prev.anchor):0;
        prev=n;
      }
      const floor=ground?ground(nodes[0].p.x,nodes[0].p.z):root.position.y;
      const steps=max(1,ceil(dt*105)),h=dt/steps;
      const drag=exp(-h*(6+full*1.6));
      for(let sub=0;sub<steps;sub++){
        for(let j=1;j<nodes.length;j++){
          const n=nodes[j],prev=nodes[j-1];
          temp.copy(n.p);
          n.p.addScaledVector(correction.copy(n.p).sub(n.last),drag);
          n.last.copy(temp);
          // Gravity, crosswind and nonuniform tissue stiffness.
          n.p.y-=h*h*(3.14+full*5);
          n.p.x+=wind*h*h*4.3;
          n.p.addScaledVector(correction.copy(n.anchor).sub(n.p),h*h*(189-14*j));
          correction.copy(n.p).sub(prev.p);
          n.p.copy(prev.p).addScaledVector(correction,n.length/max(.0001,correction.length()));
          n.p.y=max(floor+.018,n.p.y);
        }
      }
      // The weighted tissue uses the constrained world-space chain directly.
      for(let j=0;j<nodes.length;j++){
        const n=nodes[j];
        n.target.copy(n.p).applyMatrix4(inv);
        n.bone.position.copy(n.target);
        if(j)n.bone.position.sub(nodes[j-1].target);
      }
    }
    active=true;
  };
}

export function animateBody(body) {
  const {root,thorax,bell,crest,mirror,legs,fronds,fins,plates,material,face,signal,clothes,spray}=body;
  const motion={contact:0,foot:0,breath:0,stage:0};
  const wave=material.userData.wave.value;
  const neck=spring(.06),lean=spring(),weight=spring(),sac=spring();
  const jaw=spring(),jawReturn=spring(),blink=spring(),split=spring();
  const armLift=spring(),wrist=spring(),rags=spring();
  const settle=filaments(fronds,crest,root);
  for(const blade of fins)blade.returning=spring();
  for(const plate of plates)plate.returning=spring();
  for(const leg of legs){
    leg.plant=new T.Vector3();leg.anchor=new T.Vector3();leg.target=new T.Vector3();
    leg.ground=false;
  }
  const last=new T.Vector3(),inv=new T.Matrix4();
  let phase=0,age=0,gait=0,awake=0,started=false,lastYaw=0,voice=0,lunge=0,bursting=false;
  function update(dt=0,state={}){
    dt=clamp(dt,0,.1);
    age+=dt;
    const t=state.time??age;
    const burst=state.rupture?clamp(state.burst??1):1,active=burst<1;
    // A tall false silhouette at first. The cheeks separate before the
    // supporting limbs uncoil. Two independent rebounds run down the spine.
    const folded=1-smooth(burst,.134,.633),sever=smooth(burst,.092,.272);
    const jerk=(1-smooth(burst,.46,.88))*sever;
    const shock=exp(-((burst-.263)**2)/.0031)+.57*exp(-((burst-.511)**2)/.0048);
    const quake=jerk*(.56*sin(burst*91)+.28*sin(burst*143));
    const target=active?.322+.678*smooth(burst,.181,.726):clamp(state.reveal??1);
    const speed=min(5,abs(state.speed||0));
    const yaw=root.rotation.y,dy=atan2(sin(yaw-lastYaw),cos(yaw-lastYaw));
    const distance=root.position.distanceTo(last),jump=!started||distance>.76||abs(dy)>1.65||(active&&!bursting);
    const turning=jump?0:clamp(dy/max(.01,dt),-5,5);
    last.copy(root.position);lastYaw=yaw;
    if(!started||dt===0||active&&!bursting)awake=target;
    else awake+=(target-awake)*(1-exp(-dt*(target>awake?7.2:3.58)));
    bursting=active;
    started=true;
    const legsOpen=smooth(awake,.18,.55),full=smooth(awake,.56,.94),closed=1-legsOpen;
    // Keep the host reveal independent of combat. An impact travels from
    // the breast through the crest and finally into the unsupported folds.
    const responsive=(1-jerk)*(.27+.73*legsOpen);
    const dazed=responsive*smooth(state.stun||0,0,.49);
    const hit=responsive*clamp(state.hurt||0);
    const recoil=hit*(1.12-.49*cos(hit*9.41));
    const throwHead=(responsive-dazed)*clamp(state.leap||0);
    const brace=(responsive-dazed-throwHead)*clamp(state.windup||0);
    const shudder=sin(t*39+.51*sin(t*9))*(hit*.097+dazed*.042+brace*.027);
    // At the walls and in the station's 4 m links the body contracts, so the
    // sensory sail and the supporting joints can clear the bulkhead aperture.
    const edge=max(abs(root.position.x-16*Math.round(root.position.x/16)),abs(root.position.z-16*Math.round(root.position.z/16)));
    const narrow=smooth(edge,4.14,6.12);
    const listen=legsOpen*(1-full);
    const hunt=+!!state.hunt;
    lunge+=(hunt-lunge)*(1-exp(-dt*5.7));
    motion.stage=awake<.34?0:awake<.71?1:2;
    gait+=(clamp(speed/1.26)-gait)*(1-exp(-dt*9));
    phase+=(jump?0:distance)*(8.4-3.1*full)+dt*(1.9*closed+.62*listen+.31*full);
    voice+=dt*(2.62+listen*1.3+full*2.5+.62*gait);
    const throb=pow(max(0,cos(voice+.37*sin(voice*.55))),5);
    const rebound=pow(max(0,cos(voice-.94)),7);
    motion.breath=.5+.5*sin(voice);
    wave.set(t,awake,max(throb,shock,brace,hit),lunge);
    material.userData.release.value.set(max(shock,.45*hit),burst,jerk);
    const g=state.ground;
    const roll=lean(.085*sin(phase)*gait-.026*turning+.057*full,dt,71,7.9);
    const sink=weight(-.056*gait*abs(sin(phase))-.12*lunge+.049*throb,dt,106,12);
    const vent=sac(throb-.28*rebound,dt,126,9);
    // Closed: long, low folded chambers. Listening: a broad, still, asymmetric
    // mantle. In pursuit: the throat lengthens and the crown snaps forward.
    thorax.scale.set((.475+.417*legsOpen+.178*full+.104*shock)*(1-.183*narrow),.324+.433*legsOpen+.309*full+.508*folded-.049*narrow*full,
      .98+.21*closed+.094*full-.61*folded);
    thorax.scale.y*=1-.32*dazed-.139*brace;
    thorax.position.y=(.736+sink)*thorax.scale.y-.041*closed+.144*folded+.048*shock+
      .108*throwHead+.096*dazed+.137*closed*responsive*lunge;
    thorax.position.x=.092*closed*sin(phase*1.64)+.081*recoil-.135*dazed;
    thorax.position.z=.114*brace-.154*throwHead+.075*recoil;
    thorax.rotation.x=.066*sin(phase)*gait+.028*sin(2*t)-.12*lunge-.126*quake+.114*brace-.119*throwHead+.072*recoil;
    thorax.rotation.z=roll+.179*quake-.16*shock-.163*recoil+.159*dazed+shudder;
    thorax.rotation.y=.108*cos(phase)*gait+.19*closed*sin(phase);
    bell.scale.set(1+.26*vent+.38*closed,1+.25*vent+.44*closed,1+.088*vent+.18*closed);
    bell.rotation.x=.09*sin(voice-.28);
    bell.rotation.z=-.18*roll;
    const strike=neck(.054+.22*legsOpen+.369*full+.082*throb-.093*gait-.086*lunge,dt,94,10);
    const spasm=pow(max(0,cos(voice*.541+1.013)),14)*sin(t*21.22);
    crest.rotation.x=(-.891*closed+.051*sin(1.72*t)+.066*throb-.083*lunge)*(1-folded)+.219*shock+
      .166*brace-.079*throwHead+.171*recoil-.263*dazed;
    crest.rotation.y=(.123+.167*listen)*sin(t*.72)+.087*sin(t*2.35)-.032*turning+.154*quake+.32*recoil-.224*brace+shudder;
    crest.rotation.z=.083+.149*sin(t*.58)-.23*listen-.13*rebound-.291*shock+.093*spasm-.253*recoil+.377*dazed;
    crest.position.y=strike+folded*(.751-strike)+.054*shock+.109*brace-.093*dazed;
    crest.position.z=-.265-.163*lunge-.081*full+.116*folded+.168*brace-.279*throwHead+.102*recoil;
    crest.scale.set(.485+.511*legsOpen+.214*full+.066*shock,.439+.434*legsOpen+.18*full-.113*folded,.661+.319*legsOpen+.14*full);
    const scream=pow(max(0,cos(voice*.676+1.127*sin(voice*.43))),3);
    const open=jaw((.083+.207*listen+.28*full+.267*scream+.111*throb+.057*spasm)*sever+
      .79*shock+.366*brace+.241*throwHead+.152*hit,dt,178,11.4);
    const loose=jawReturn(open,dt,64,7.36);
    const twist=split(.106*sin(t*4.85)+.22*quake+.174*throb,dt,271,17.4);
    const {a,b}=face;
    for(const side of [a,b]){
      const {hinge,s}=side;
      const w=s<0?.423*open:.646*open+.47*loose;
      hinge.position.x=hinge.origin.x-crest.origin.x+s*(.123*w-.026*folded);
      hinge.position.y=hinge.origin.y-crest.origin.y+(s<0?.066:-.24)*w;
      hinge.position.z=hinge.origin.z-crest.origin.z-.049*w;
      hinge.rotation.z=-s*w*.264+(s<0?-.159:.16)*twist;
      hinge.rotation.y=-s*(.477*w+.026*full);
      hinge.rotation.x=s<0?.026+.096*w:-.093-.226*w+twist;
    }
    const eye=a.optic,blinkMotion=blink(pow(max(0,cos(t*1.013+.91*sin(.78*t))),142),dt,710,29);
    eye.orb.rotation.y=.114*sin(t*.53)+.087*Math.tanh(5*sin(3.37*t))+.22*jerk;
    eye.orb.rotation.x=-.072+.147*sin(t*1.52)+.163*shock;
    eye.lid.rotation.x=-.778*blinkMotion+.074*throb;
    mirror.scale.set(.71+.359*open,.798+.338*loose+.11*vent,1.022+.121*vent);
    mirror.rotation.z=.158*sin(t*4)+.097*spasm;
    for(const {base,tip,s,j,returning} of fins){
      const late=smooth(awake,.41+.042*j,.82+.04*j);
      const flex=returning(s*(.19*sin(t*2+j*.51)+.39*throb+.41*brace-.55*dazed)-.041*turning+.54*hit,dt,94-j*8,6.1);
      base.scale.setScalar(.097+.852*late*(1-.364*narrow));
      const corkscrew=-.283+.345*j+.309*narrow;
      base.rotation.z=s*(-1.97*(1-late)+corkscrew*late)+flex;
      base.rotation.y=.118+.238*j+.11*cos(t*3+j)+.126*quake;
      tip.rotation.z=flex*.84-.23*s*rebound+late*(.38-.093*j);
      tip.rotation.x=.32*sin(2.34*t+j*.78+s)+.04*turning+.38*throwHead-.42*recoil;
    }
    for(const {base,s,j,returning} of plates){
      const open=smooth(awake,.221+.034*j,.51+.036*j);
      const flex=returning(.22*throb-.04*j+.14*cos(voice-j*.43)-.022*turning,dt,68,6.3);
      base.rotation.z=s*(closed*.25-.84*open-.54*full+flex+.38*quake+.46*brace-.22*throwHead+.49*dazed);
      base.rotation.y=s*(.062*j+.08*sin(phase*.67+j));
      base.scale.set(1+.21*listen,1-.28*full,1-.35*full);
    }
    // Recognition precedes loss of control. The fingers curl in sequence,
    // but the forearm continues its gesture after the shoulder has recoiled.
    const unfold=smooth(awake,.302,.741);
    const beckon=armLift(.169*cos(t*2.7)+.09*sin(voice*1.63)-.077*turning+.763*shock,dt,119,8.17);
    signal.upper.scale.setScalar(.039+unfold*.947);
    signal.upper.rotation.z=-1.24*(1-unfold)+.161+beckon+.47*brace-.69*dazed+.137*hit;
    signal.upper.rotation.y=.043+.187*cos(.98*t)+.18*spasm+.998*throwHead-.37*brace;
    signal.mid.rotation.z=-.42+.273*cos(t*2.9)+.464*open;
    signal.mid.rotation.x=-.086-.52*lunge+.221*sin(voice+.71)-.44*throwHead+.31*brace;
    const twistHand=wrist(.255*sin(voice*1.18)+.431*beckon+.18*spasm,dt,89,6.32);
    signal.hand.rotation.set(-.238+twistHand,-.244+.313*sin(t*3.91),.312+.261*twistHand);
    for(let i=0;i<signal.digits.length;i++){
      const curve=.5+.5*cos(t*3.64-i*.496+1.02*cos(voice));
      signal.digits[i].rotation.x=-.13-(i===0?.37:1.04)*curve-.269*spasm;
      signal.digits[i].rotation.z=.081*sin(voice+.693*i);
    }
    const drag=rags(.571*shock+.171*gait+.078*cos(voice),dt,83,7.44);
    for(const {s,shoulder,flap} of clothes){
      shoulder.scale.setScalar(state.rupture?1:.001);
      shoulder.rotation.z=s*(.107+.52*sever-.23*folded+drag*.36);
      shoulder.rotation.x=-.127-.286*sever*full;
      flap.rotation.z=s*(.47*sever+.238*drag+.174*sin(t*3.127+s));
      flap.rotation.x=.242*quake+.138*cos(4.21*t+s)-.193*lunge;
    }
    root.updateMatrixWorld(true);
    spray(burst,active);
    for(const leg of legs){
      const {shoulder,joint,toe,i,s,long,plant,target,anchor}=leg;
      const f=phase+i*PI*.72+(s<0?PI:0), lift=max(0,sin(f))*gait;
      const extension=(.21+.71*legsOpen+.08*full)*(1-.117*narrow);
      shoulder.scale.set(extension,1,.43+.57*legsOpen);
      shoulder.rotation.y=.24*s*cos(f)*gait+s*(i-1)*.39*closed;
      shoulder.rotation.z=s*(lift*.31+.021*sin(3*t+i)-.29*closed);
      joint.rotation.x=(i===2?-.21:.24)*gait*cos(f);
      joint.rotation.z=-s*lift*.19;
      shoulder.updateMatrixWorld(true);
      const localX=toe.origin.x*extension*thorax.scale.x;
      // During swing, carry the toe from behind the pelvis to the
      // leading edge of its arc. Keep a contact fixed in world space.
      const localZ=toe.origin.z*thorax.scale.z+(.195+.106*full)*cos(f)*gait+.143*closed*sin(f);
      anchor.set(root.position.x+cos(yaw)*localX+sin(yaw)*localZ,root.position.y,
        root.position.z-sin(yaw)*localX+cos(yaw)*localZ);
      if(jump||!leg.ground||lift>.024||Math.hypot(anchor.x-plant.x,anchor.z-plant.z)>.49+.16*full)plant.copy(anchor);
      if(leg.ground===false&&lift<=.024&&long&&!jump){motion.foot=s;motion.contact++;}
      leg.ground=lift<=.024;
      const here=g?clamp(g(plant.x,plant.z)-root.position.y,-.32,.32):0;
      toe.rotation.x=.18*lift-joint.rotation.x-thorax.rotation.x;
      toe.rotation.z=-roll-shoulder.rotation.z-joint.rotation.z;
      toe.updateMatrixWorld(true);
      const m=toe.matrixWorld.elements;
      let low=-.057*thorax.scale.y;
      for(const [x,y,z] of leg.contact)low=min(low,x*m[1]+y*m[5]+z*m[9]);
      target.copy(plant);target.y=root.position.y+here-low+.0016+lift*(.08+.136*legsOpen);
      inv.copy(joint.matrixWorld).invert();
      toe.position.copy(target.applyMatrix4(inv));
    }
    settle(dt,t,full,clamp(+state.wind||0),lunge+throb+throwHead-hit,state.ground,jump);
  }
  return {motion,update};
}
