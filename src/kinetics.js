import * as T from 'three';
import {clamp} from './costume.js';

const {cos,sin,atan2,hypot,sqrt,min,max,exp,abs,PI}=Math;
const angle=x=>atan2(sin(x),cos(x));
const ease=t=>t*t*(3-2*t);
const D=new T.Vector3(0,-1,0);

// Own the temporary vectors per chain. The pole is projected onto the plane
// perpendicular to the target, so elbow and knee cannot invert as they bend.
function twoLink(upper,lower,l1,l2) {
  const aim=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3();
  const distal=new T.Quaternion(),q0=new T.Quaternion(),q1=new T.Quaternion();
  return (goal,pole,blend=1)=>{
    if(!blend)return;
    const d=clamp(goal.length(),abs(l1-l2)+.008,l1+l2-.0001);
    aim.copy(goal).normalize();
    if(aim.lengthSq()<.5)aim.set(0,-1,0);
    axis.copy(pole).addScaledVector(aim,-pole.dot(aim));
    if(axis.lengthSq()<1e-6)axis.set(1,0,0).addScaledVector(aim,-aim.x);
    axis.normalize();
    const h=(l1*l1-l2*l2+d*d)/(2*d);
    bend.copy(aim).multiplyScalar(h).addScaledVector(axis,sqrt(max(0,l1*l1-h*h)));
    axis.copy(aim).multiplyScalar(d).sub(bend).normalize();
    q0.setFromUnitVectors(D,bend.normalize());
    distal.setFromUnitVectors(D,axis);
    q1.copy(q0).invert().multiply(distal);
    upper.quaternion.slerp(q0,blend);
    lower.quaternion.slerp(q1,blend);
    return distal;
  };
}

function foot(leg) {
  const {hip,knee,ankle,s}=leg;
  return {hip,knee,ankle,s,pose:twoLink(hip,knee,.417,.397),
    down:new T.Vector3(),toe:new T.Vector3(),from:new T.Vector3(),goal:new T.Vector3(),
    local:new T.Vector3(),kneePole:new T.Vector3(.08*s,0,-1),
    yaw:0,tilt:0,roll:0,raise:0};
}

export function plantar(root,hips,legs,motion,index){
  const feet=legs.map(foot),last=new T.Vector3(),dir=new T.Vector3();
  const spin=new T.Quaternion(),turn=new T.Quaternion();
  const boot=new T.Euler(0,0,0,'YXZ');
  const pose={shift:0,twist:0,y:.9,turn:0,forward:1,lateral:0,bob:0,phase:0,travel:0,feet};
  let yaw=0,ready=false,swing=-1,next=index%2,progress=0,shuffle=false;
  const planned=new T.Vector3();
  function stance(f,out,base,heading,lead,drop,rest){
    const lateral=f.s*(.117+.045*drop+.006*rest)*root.scale.x;
    const ahead=lead+(f.s*.041+.01)*rest;
    out.set(base.x+cos(heading)*lateral-sin(heading)*ahead,base.y,
      base.z-sin(heading)*lateral-cos(heading)*ahead);
    return out;
  }
  function lift(i,short){
    swing=i;next=1-i;shuffle=short;progress=0;feet[i].from.copy(feet[i].down);
  }
  function advance(dt,state,stride,run,drop,climb,t,kneel=0){
    const base=root.position,h=root.rotation.y,sy=root.scale.y;
    dir.subVectors(base,last);dir.y=0;
    let length=dir.length(),spinStep=angle(h-yaw);
    if(!ready||length>.78||abs(base.y-last.y)>.9||abs(spinStep)>1.88){
      for(const f of feet){
        stance(f,f.down,base,h,0,drop,1);
        f.yaw=h;f.tilt=0;f.roll=0;
      }
      length=0;spinStep=0;ready=true;swing=-1;progress=0;
    }
    const angular=clamp(spinStep/max(.004,dt),-5,5);
    pose.turn+=(angular-pose.turn)*(1-exp(-10*dt));
    const walking=length>.00005&&dt>0;
    if(walking){
      dir.multiplyScalar(1/length);
      pose.forward+=((-sin(h)*dir.x-cos(h)*dir.z)-pose.forward)*(1-exp(-dt*13));
      pose.lateral+=((cos(h)*dir.x-sin(h)*dir.z)-pose.lateral)*(1-exp(-dt*13));
    }else{
      dir.set(-sin(h),0,-cos(h));
      pose.lateral*=exp(-dt*8);
      pose.forward+=(1-pose.forward)*(1-exp(-dt*8));
    }
    last.copy(base);yaw=h;
    const speed=min(4.5,length/max(.002,dt));
    const span=(.34+.16*clamp(speed/1.53)+.265*run)*(1-.35*drop)*sy;
    if(swing<0&&walking)lift(next,false);
    if(swing<0){
      for(const k of [next,1-next]){
        const f=feet[k];
        stance(f,planned,base,h,0,drop,1);
        if(hypot(planned.x-f.down.x,planned.z-f.down.z)>.128||abs(angle(f.yaw-h))>.38){
          lift(k,true);break;
        }
      }
    }
    if(swing>=0){
      const f=feet[swing];
      const old=progress;
      const delta=shuffle?dt*4.85:walking?max(length/span,dt*1.6):dt*5.45;
      progress=min(1,progress+delta);
      // Subtract the overshoot too. Otherwise the boot drifts by up to
      // one frame of travel just as its weight settles on the sole.
      const lead=walking?span*.5+clamp(span*(1-old-delta),-.29,.34):0;
      stance(f,planned,base,h,0,drop,walking?0:1).addScaledVector(dir,lead);
      const k=ease(progress);
      f.down.lerpVectors(f.from,planned,k);
      f.yaw+=angle(h-f.yaw)*(k>.94?1:1-exp(-dt*20));
      pose.phase=PI*(progress+swing);
      if(progress>=1){
        motion.contact++;motion.foot=f.s;
        motion.plant={x:f.down.x,z:f.down.z,facing:f.yaw}
        swing=-1;
        if(walking){lift(next,false);progress=clamp(old+delta-1,0,.7);}
      }
    }
    const swingWeight=swing<0?0:sin(progress*PI);
    pose.shift=((swing<0?0:feet[swing].s)*(-.033+.015*run)*swingWeight)
      +.012*sin(t*.71+index)*(.96-stride);
    pose.twist=.091*cos(pose.phase)*stride*pose.forward;
    pose.travel+=length;
    pose.bob=(.036+.059*run)*(1-swingWeight)*stride;
    const pelvis=.913-.292*drop-.034*run-pose.bob;
    const touchSide=state.rightHand?1:-1;
    hips.position.set(pose.shift-.012*touchSide*kneel,pelvis+(.413-pelvis)*kneel,
      .09*drop*(1-kneel)+.032*kneel);
    hips.rotation.y=pose.twist;
    let lowest=hips.position.y;
    for(let i=0;i<2;i++){
      const f=feet[i],p=f.down;
      const lift=swing===i?swingWeight:0;
      f.raise=(shuffle?.041:.083+.102*run)*lift**1.45;
      const floor=state.ground;
      const here=floor?clamp(floor(p.x,p.z)-base.y,-.18,.18):0;
      const fwd=floor?floor(p.x-.15*sin(f.yaw),p.z-.15*cos(f.yaw))-base.y-here:0;
      const side=floor?floor(p.x+.12*cos(f.yaw),p.z-.12*sin(f.yaw))-base.y-here:0;
      f.tilt+=(clamp(atan2(fwd,.15),-.49,.49)-f.tilt)*(1-exp(-dt*20));
      f.roll+=(clamp(atan2(side,.12),-.26,.26)-f.roll)*(1-exp(-dt*20));
      const dx=p.x-base.x,dz=p.z-base.z;
      let x=(dx*cos(h)-dz*sin(h))/root.scale.x;
      let z=(dx*sin(h)+dz*cos(h))/root.scale.z;
      z+=climb*(-.32+.087*f.s);
      let y=.111+here/sy+f.raise+climb*(.11+.18*(.5+.5*f.s));
      p.y=base.y+y*sy;
      if(kneel){
        // Roll the rear boot onto its toe and open the opposite knee away
        // from the working arm. Use the actual floor at each new foothold.
        const rear=touchSide===f.s;
        x+=(f.s*(rear?.159:.226)-x)*kneel;
        z+=((rear?.18:-.274)-z)*kneel;
        const gx=base.x+cos(h)*x*root.scale.x+sin(h)*z*root.scale.z;
        const gz=base.z-sin(h)*x*root.scale.x+cos(h)*z*root.scale.z;
        const support=floor?clamp(floor(gx,gz)-base.y,-.18,.18):here;
        y+=(support-here)/sy+(rear?.118:0)*kneel+.061*sin(kneel*PI);
      }
      // Preserve actual foot contact on slopes. Singular targets are clamped
      // before reaching maximum extension instead of snapping the knee straight.
      f.local.set(x-hips.position.x,0,z-hips.position.z).applyAxisAngle(T.Object3D.DEFAULT_UP,-pose.twist);
      f.local.sub(f.hip.position);f.local.y=y;
      const power=f.local.x*f.local.x+f.local.z*f.local.z;
      lowest=min(lowest,y+sqrt(max(.28,.808*.808-power)));
    }
    hips.position.y=max(.51-.146*kneel,lowest);
    pose.y=hips.position.y;
    spin.setFromAxisAngle(T.Object3D.DEFAULT_UP,-pose.twist);
    for(let i=0;i<2;i++){
      const f=feet[i];
      f.local.y-=pose.y;
      const distal=f.pose(f.local,f.kneePole);
      const lift=i===swing?swingWeight:0;
      const roll=f.tilt-lift*cos(PI*progress)*(.32+.18*run)*pose.forward-(touchSide===f.s?.97:0)*kneel;
      boot.set(roll,clamp(angle(f.yaw-h),-.5,.5)-.08*f.s,f.roll);
      turn.setFromEuler(boot);
      f.ankle.quaternion.copy(distal).invert().multiply(spin).multiply(turn);
    }
    return pose;
  }
  return advance;
}

// The hand target is a point in world space at the centre of the glove.
// Project unreachable controls onto the arm's reach instead of scaling bones.
export function hands(root,legs){
  const goal=new T.Vector3(),pole=new T.Vector3(),inverse=new T.Matrix4();
  const solvers=legs.map(({shoulder,elbow})=>twoLink(shoulder,elbow,.288,.36));
  return (target,amount,right=false)=>{
    if(!target||amount<.001)return;
    const i=+right,l=legs[i];
    l.shoulder.parent.updateWorldMatrix(true,false);
    inverse.copy(l.shoulder.parent.matrixWorld).invert();
    goal.copy(target).applyMatrix4(inverse).sub(l.shoulder.position);
    pole.set(l.s*.69,-1,.28);
    solvers[i](goal,pole,amount);
    l.wrist.rotation.x*=1-amount;
  };
}
