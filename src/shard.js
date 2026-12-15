// A detached voice organ. It still tries to raise the half of a face it
// carries, while a second set of joints walks on what used to be fingers.
import * as T from 'three';
import {Tailor,TAU,clamp} from './costume.js';
import {mucosa} from './tissue.js';

const {sin,cos,abs,min,max,exp,PI,hypot}=Math;
const rind=0x9d6754, marrow=0x722334, gum=0x9f4142, dermis=0xd6ac91;
const muscle=0xb43e36, vein=0x38142c, bone=0xddbb8d, enamel=0xefe1ba, sinew=0xd69271;
const line=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i));
const ease=v=>v*v*(3-2*v);
const bell=(v,c,w)=>exp(-(((v-c)/w)**2));

function trunk(g,body,index){
  // The cut spirals around the back. A distending bladder protrudes between
  // two banks of muscle, restrained by a fragment of the thoracic cage.
  g.bind(body);
  g.loft([
    [.108,.041,.087,-.02,.049,.4],[.151,.116,.232,-.014,.077,.69],
    [.231,.172,.322,.016,.034,.83],[.312,.187,.307,.022,.031,.89],
    [.366,.173,.252,-.015,.056,.93],[.423,.134,.211,-.026,.018,1],
    [.469,.081,.116,-.024,-.006,.97],[.485,.009,.031,-.018,-.003,.92]
  ],marrow,18,.89,(p,a,u,v,j)=>{
    const r=.017*sin(a*5+j*.77)+.013*g.rand();
    p[0]+=r*u;p[2]-=r*v;p[3]*=.68+.56*g.rand();
  });
  const sac=g.bone('Голосовой пузырь',body,-.056,.292,.177);
  g.zone=2;
  const tone=[0xc47055,0xad4a45,0xc58b65][index];
  g.ball(-.056,.291,.163,.157,.166,.224,tone,17,11,.96,(p,a,u,v,j)=>{
    p[0]+=.009*cos(a*6-j*.81);p[1]+=.008*sin(3*a+j*.36);
  });
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    g.zone=i%3?0:1;
    g.cord(line(11,t=>{
      const b=a+1.57*t+.071*cos(t*23+i),s=sin(t*PI);
      return [-.056+.166*cos(b)*s,.291+.169*sin(b)*s,.16-.228*cos(t*PI),.003+.007*g.rand()];
    }),.009,i%3?vein:gum,4);
  }
  g.bind(body);
  for(let i=0;i<5;i++){
    const z=-.121+.089*i;
    const arc=line(10,t=>[
      .045-(.191+.019*i)*sin(2.94*t)-.026*i*t,
      .297+(.181-.004*i)*cos(2.94*t)+.014*sin(i*3),z-.069*sin(3*t)+.017*cos(t*7+i),
      .011+.009*cos(t*1.94)+.004*sin(t*12)
    ]);
    g.zone=3;g.cord(arc,.017,i<2?sinew:bone,6);
    g.zone=1;g.cord(arc.map(([x,y,z,r])=>[x-.014,y,z+.024,r*.68]),.011,muscle,5);
  }
  // An uneven hinge and a broken arc of ribs rise far above one shoulder.
  const crown=g.bone('Веер рёбер',body,.083,.382,-.067);
  const reach=[1,.77,.94][index];
  const blade=(u,v)=>{
    const swell=sin(u*PI),k=1-v*.57,cut=1-.186*abs(sin(v*PI*3));
    return [.082+.131*u*k+.069*swell+.03*v+.008*sin(u*15+v*11),
      .349+.31*reach*k*u*cut+.059*swell-.056*v,
      -.114+.264*v+.116*u*u+.035*sin(PI*v+u*5),.72+.21*sin(v*32+u*5)];
  };
  g.zone=2;
  g.patch(9,15,rind,blade);
  g.patch(9,15,marrow,(u,v)=>{const a=blade(u,v);a[0]-=.004;return a;},true);
  for(let i=0;i<=3;i++){
    const v=i/3;
    g.zone=3;
    const ribs=line(9,(t,j)=>{
      const [x,y,z]=blade(t,v);
      return [x+.009,y,z,.023-.012*t+.004*sin(j*2.7)];
    });
    const [x,y,z]=ribs[8];
    ribs.push([x-.031,y+.03+.021*g.rand(),z+.037,.006],[x-.048,y+.059,z+.048,.001]);
    g.cord(ribs,.012,bone,6);
    g.zone=0;
    g.cord(ribs.slice(0,8).map(([x,y,z,r])=>[x+.012,y,z+.014,r*.76]),.009,muscle,5);
    for(let k=0;k<4;k++){
      const [u,h,w]=ribs[k+2];
      g.strand(u,h,w,.02,.031,.024,.006,k%2?sinew:gum);
    }
  }
  return {sac,crown};
}

function fragment(g,body){
  const skull=g.bone('Оттиск',body,-.014,.334,-.157);
  g.zone=0;
  g.ball(-.024,.364,-.219,.173,.183,.143,marrow,17,12,.9,(p,a,u,v,j)=>{
    p[0]+=.013*sin(a*4+j*.79);p[2]+=.011*cos(6*a);p[3]*=.78+.42*g.rand();
  });
  // The human side ends on a jagged oblique fault crossing the nose.
  function face(u,v){
    const h=max(0,sin(v*PI)),edge=.019+v*.056+.01*sin(32*v)+.006*sin(v*81);
    const x=edge-u*(edge+.079+.099*h**.58);
    const y=.302+.245*v-.051*u*u+.016*sin(5*v+u)+.007*cos(u*6);
    let z=-.415+.173*u**3+.117*(2*v-1)**4;
    z+=.018*bell(u,.502,.185)*bell(v,.576,.103);
    z-=.023*bell(u,.46,.39)*bell(v,.682,.071);
    z-=.034*bell(u,.179,.093)*bell(v,.421,.217);
    z-=.021*bell(u,.535,.214)*bell(v,.332,.095);
    z+=.004*sin(74*v+u*4)*h;
    return [x,y,z,.84+.092*sin(35*v+4*u)-.24*bell(u,0,.117)];
  }
  g.zone=6;
  g.patch(16,24,dermis,face,true);
  for(const side of [0,1]){
    g.zone=side?6:1;
    g.patch(5,24,side?rind:muscle,(u,v)=>{
      const [x,y,z]=face(side,v);
      return [x+.026*u+.047*sin(u*PI)*(side?-1:1),y-.036*u,z-(z+.178)*u,.91-.48*u];
    },!side);
    g.patch(16,5,side?rind:gum,(u,v)=>{
      const [x,y,z]=face(u,side);
      return [x-v*.018,y+(side?.021:-.024)*sin(v*PI),z-(z+.199)*v,.93-.59*v];
    },!!side);
  }
  // One cloudy, independently tracking eye and its partly detached eyelid.
  const [x,y,z]=face(.5,.587);
  const optic=g.bone('Око',skull,x,y,z-.007);
  g.zone=7;
  g.ball(x,y,z-.007,.038,.03,.034,0xe9d8b7,14,9);
  g.ball(x+.006,y+.002,z-.038,.02,.018,.006,0x597269,12,6);
  g.ball(x+.007,y+.003,z-.042,.01,.012,.004,0x0d0e13,10,6);
  g.ball(x-.001,y+.009,z-.045,.004,.004,.002,0xf6edd7,6,4);
  g.bind(skull);
  for(const s of [-1,1]){
    g.zone=6;
    const lid=(u,v)=>[x+(.043+v*.009)*cos(PI*u),
      y+s*((.018+.016*v)*sin(PI*u)+.003+v*.01)+u*.005,
      z-(.036-.018*v)*sin(PI*u)+v*.014,.72+.17*v];
    g.patch(12,4,s>0?rind:dermis,lid,s>0);
    g.zone=4;
    g.cord(line(13,u=>[...lid(u,0).slice(0,3),.0036]),.004,s>0?vein:gum,4);
  }
  g.zone=6;
  const [nx,ny,nz]=face(.204,.346);
  g.ball(nx,ny,nz,.022,.014,.017,rind,9,6);
  g.ball(nx+.004,ny-.006,nz-.014,.012,.005,.006,0x341822,8,4);
  for(let i=0;i<59;i++){
    const brow=i<29;
    const [x,y,z]=face(.128+g.rand()*.568,(brow?.668:.952)+.059*g.rand());
    g.strand(x,y,z,-.012,brow?.004:.018+g.rand()*.028,brow?-.01:.028,.0024,0x37211e);
  }
  for(let i=0;i<6;i++){
    g.zone=i%3?0:1;
    g.cord(line(12,(t,k)=>{
      const [x,y,z]=face(0,t);
      return [x+.024*i*sin(PI*t)+.007*cos(13*t+i),y-.057*i/5,
        z+.015*i+.007*sin(k*2),.009+.011*g.rand()+.01*i/6];
    }),.013,i%4?muscle:sinew,5);
  }
  // The jaw has dropped from its socket. A web of dark, elastic tissue
  // joins it to the cheek. The saliva strings stretch between both bones.
  const jaw=g.bone('Нёбо',skull,.057,.301,-.196);
  const rim=(u,v)=>{
    const a=PI*u;
    return [.012+.147*cos(a)+.045*v,.302-.091*v-.021*sin(a*2)-.018*sin(a)*v,
      -.262-(.164+.024*v)*sin(a)+.009*cos(a*5)];
  };
  for(const side of [0,1]){
    g.bind(side?jaw:skull);g.zone=4;
    g.cord(line(20,t=>[...rim(t,side),.023+.008*cos(t*15)]),.024,gum,7);
    g.zone=3;
    for(let i=0;i<12;i++){
      const u=.082+i*.072,[x,y,z]=rim(u,side),s=side?1:-1;
      const h=.025+.035*g.rand()+(i===2?.028:0);
      g.cord([[x,y,z,.012],[x,y+.018*s,z-.016,.011],[x-.009*cos(u*PI),y+s*h,z-.023,.004],
        [x-.014*cos(u*PI),y+s*(h+.009),z-.019,.001]],.009,i%3?enamel:bone,5);
    }
  }
  g.bind(skull);g.zone=4;
  g.patch(18,6,0x341123,(u,v)=>{
    const [x,y,z]=rim(u,v);
    return [x*.88,y,z+.055+.042*sin(PI*v),.64+.24*cos(32*u),jaw,v];
  });
  for(let i=0;i<6;i++){
    g.zone=i%2?8:4;
    g.cord(line(5,t=>{
      const [x,y,z]=rim(.12+i*.138,t);
      return [x+.014*sin(t*PI),y,z-.009+.024*sin(PI*t),.002+.003*abs(2*t-1)];
    }),.003,i%2?0xb58d81:gum,4,false,k=>[jaw,k/4]);
  }
  return {skull,optic,jaw};
}

function limb(g,body,s,rear){
  const prominent=s===-1&&!rear;
  const axis=rear?1:-1;
  const x=s*.112,y=rear?.263:.279,z=rear?.163:-.126;
  const X=s*(rear?.326:prominent?.44:.355),Y=rear?.319:prominent?.435:.362,Z=rear?.312:-.193;
  const u=X+s*.019,v=.036,w=rear?.334:-.316;
  const arm=g.bone('Сухожилие',body,x,y,z);
  const elbow=g.bone('Сгиб',null,X,Y,Z);
  const palm=g.bone('Запястье',null,u,v,w);
  g.bind(arm);
  for(let j=0;j<3;j++){
    g.zone=j?0:3;
    g.cord(line(7,t=>{
      const f=sin(t*PI),b=t*2+j*2.13;
      return [x+(X-x)*t,y+(Y-y)*t+f*(.041+.032*sin(b)),z+(Z-z)*t+.041*f*cos(b),
        .034-.012*t+f*(j?.016:-.006)];
    }),.027,[sinew,marrow,muscle][j],6,false,i=>[elbow,i/6]);
  }
  g.bind(elbow);
  g.zone=1;
  g.ball(X,Y,Z,.043,.051,.056,rind,8,6,.86);
  g.zone=3;
  g.cord([[X,Y-.033,Z,.034],[X+s*.024,Y+.024,Z-.018,.029],
    [X+s*.057,Y+.063,Z-.035,.013],[X+s*.072,Y+.091,Z-.038,.002]],.028,bone,6);
  for(let j=0;j<3;j++){
    g.zone=j?0:3;
    g.cord(line(8,t=>{
      const f=sin(t*PI),b=t*1.36+j*2.11;
      return [X+(u-X)*t+.029*f*cos(b),Y+(v-Y)*t,Z+(w-Z)*t+f*(.043*sin(b)-.052*axis),
        j===0?.025-.006*f:.012+.016*f];
    }),.021,[bone,muscle,marrow][j],6,false,i=>[palm,i/7]);
  }
  g.bind(palm);
  g.zone=prominent?6:1;
  g.ball(u,v,w,.056,.029,.054,prominent?rind:gum,9,5);
  const digits=prominent?5:3;
  for(let i=0;i<digits;i++){
    const k=i-(digits-1)/2;
    const tx=u+.049*k,tz=w+axis*(.156-.018*abs(k)+.017*g.rand());
    g.zone=prominent?6:1;
    g.cord([[u,v,w,.019],[u+.023*k,v+.021,w+.057*axis,.017],
      [tx,v+.011,tz-.036*axis,.012],[tx+.005,.019,tz,.009]],.017,
      prominent?dermis:i%2?sinew:muscle,6);
    g.zone=3;
    g.cord([[tx,.025,tz-.009*axis,.011],[tx+.003,.019,tz+.013*axis,.007],
      [tx+.009,.004,tz+.022*axis,.001]],.008,bone,5);
  }
  return {arm,elbow,palm,s,axis,rear,plant:new T.Vector3(),fixed:false};
}

function feeler(g,parent,s,i,index){
  const tail=i===2;
  const n=5,bones=[];
  const reach=(i===1?.74:1)*(.87+g.rand()*.17+.05*index);
  for(let j=0;j<n;j++){
    const u=j/(n-1),f=sin(PI*u);
    const xyz=tail?[.01-.158*u+.066*sin(5*u),.3-.16*u+.082*f,.232+.373*reach*u]:
      [s*(.114+.16*u+.049*sin(4*u)),.329+(i===1?-.118:.193)*u+.113*f,
        -.226-.324*u*reach+.046*sin(5*u)];
    bones.push(g.bone('Ус',bones[j-1]||parent,...xyz));
  }
  for(let j=0;j<n-1;j++){
    const a=bones[j],b=bones[j+1];
    const p=a.origin,q=b.origin;
    g.bind(a);g.zone=j%2?2:0;
    const r=(.034-.006*j)*(tail?1.32:1);
    g.cord([[p.x,p.y,p.z,r],[(p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,r*.81],
      [q.x,q.y,q.z,r-.005]],r,i%2?gum:muscle,6,false,k=>[b,k*.5]);
    g.zone=3;
    g.cord([[p.x,p.y,p.z,r*.66],[p.x+s*.037,p.y+.006,p.z-.018,r*.36],
      [p.x+s*.052,p.y+.039,p.z-.013,.001]],.01,j%2?sinew:bone,5);
  }
  const end=bones.at(-1),p=end.origin;
  g.bind(end);g.zone=3;
  for(const k of [-1,1]){
    g.cord([[p.x,p.y,p.z,.016],[p.x+.023*k,p.y+.018,p.z+(tail?.031:-.031),.009],
      [p.x+.017*k,p.y+.061,p.z+(tail?.05:-.061),.001]],.012,bone,6);
  }
  return {i,s,bones};
}

export function makeShard(index=0){
  index=abs(index|0)%3;
  const g=new Tailor(0xa6c0+index*1327);
  const body=g.bone('Зоб',null,0,.288,0);
  const {sac,crown}=trunk(g,body,index);
  const {skull,optic,jaw}=fragment(g,body);
  const legs=[limb(g,body,-1,false),limb(g,body,1,false),limb(g,body,-1,true),limb(g,body,1,true)];
  const cords=[feeler(g,skull,1,0,index),feeler(g,skull,-1,1,index),feeler(g,body,-1,2,index)];
  const material=mucosa(),mesh=g.finish(material),root=g.root;
  mesh.boundingSphere.set(new T.Vector3(0,.761,0),1.25);
  root.name='Осколок '+(index+1);
  return {root,mesh,update:animate({index,root,material,body,sac,crown,skull,optic,jaw,legs,cords})};
}

function animate({index,root,material,body,sac,crown,skull,optic,jaw,legs,cords}){
  const last=new T.Vector3(),stump=new T.Vector3();
  let age=0,pulse=0,phase=index*2.437,turn=0,land=0,flight=0,ready=false;
  return function update(dt=0,state={}){
    dt=clamp(dt,0,.1);
    const dead=clamp(state.dead||0),down=ease(dead),life=1-down;
    const stun=clamp((state.stun||0)*2.46)*life,hurt=clamp(state.hurt||0)*life;
    const leap=clamp(state.leap||0)*life,wind=clamp(state.windup||0)*(life-stun);
    const speed=clamp(state.speed||0,0,5),gait=clamp(speed*1.3)*(life-stun)*(1-leap);
    const {position:p,rotation}=root,yaw=rotation.y,dx=cos(yaw),dz=sin(yaw);
    const dist=last.distanceTo(p),jump=!ready||dist>.7||abs(yaw-turn)>1.24;
    const twist=jump?0:clamp((yaw-turn)/max(.01,dt),-5,5);
    if(!jump&&flight>0&&leap<=0)land=1;
    land=jump?0:land*exp(-dt*13);
    last.copy(p);turn=yaw;ready=true;flight=leap;
    age+=dt;
    const t=(state.time??age)+1.693*index;
    // Slow the membrane to rest without rewinding the whole scene clock.
    pulse=dead?pulse+dt*life:t;
    const twitch=sin(47*t)*(.12*wind+.22*hurt+.17*stun);
    phase+=max(jump?0:dist,speed*dt)*9.17*gait;
    const breath=(.5+.5*cos(t*5.74+.93*sin(2.36*t)))**4*life;
    const rattle=sin(43*dead)*sin(dead*PI),fall=stun*.76+down;
    const lift=.86*leap-.044*land*life;
    material.userData.wave.value.set(pulse,.73*life,breath+.66*wind,leap);
    material.userData.release.value.set(.24*hurt,1,0);
    // Load the rear legs and draw the airway open, then throw the head out
    // before the hands leave the floor. All motion is local to the root.
    body.position.set(.026*sin(phase)*gait+.048*hurt+.04*fall,
      .288+.023*gait*cos(phase*2)+.014*breath+lift-.079*wind+.049*hurt-.101*fall+.009*stun,
      .092*wind-.057*leap+.086*hurt+.018*sin(phase)*gait);
    body.scale.set(1+.071*breath-.32*fall,1-.16*wind+.21*leap-.47*fall,1+.098*leap);
    body.rotation.set(.051*gait*sin(phase*2)+.093*wind+.102*leap+.19*hurt-.036*fall,
      .125*cos(phase)*gait-.041*twist+.24*hurt+.12*rattle,
      .102*gait*sin(phase)-.116*wind+.25*leap+.114*twitch-.43*hurt-.57*stun-1.22*down+.14*rattle);
    sac.scale.setScalar(1+.123*breath+.18*wind-.173*fall);
    crown.rotation.set(-.247*wind-.57*leap+.24*hurt,.14*sin(3.2*t)*life+.41*wind,
      .083*cos(6*t)*life-.34*wind+.71*fall-.16*twitch);
    skull.rotation.set(.229+.051*sin(3.22*t)*life+.51*wind-.18*leap+.194*hurt-.209*fall,
      -.114+.088*cos(2*t)*life+.13*stun+.28*hurt-.028*twist,
      .131+.144*sin(t*2.66)*life+.39*wind+.37*twitch+.21*hurt);
    skull.position.set(-.014,.046+.057*wind+.041*leap,-.157-.093*leap+.046*hurt);
    jaw.rotation.set(-.102-.221*breath-.86*wind-.68*leap-.113*twitch-.351*stun-.26*down,
      -.18*wind+.077*sin(8*t)*life,.07+.141*hurt-.41*fall);
    optic.rotation.set(.077+.061*sin(t*4.18)*life+.84*fall,.155*Math.tanh(5*sin(t*3.1))*life,0);
    for(const {i,s,bones} of cords){
      for(let j=0;j<bones.length;j++){
        const tail=i===2,f=t*5.53+1.677*i-.697*j;
        const trail=sin(f)*.129*life-.055*twist+.25*hurt;
        bones[j].rotation.set(.086*cos(f*.83)*life+(tail?-.161:.142)*wind+
          (tail?-.194:.113)*leap+.139*twitch-.076*fall,
          s*(trail-.134*wind+.113*leap),.153*cos(f)*life+.113*rattle);
      }
    }
    for(const leg of legs){
      const {elbow,palm,s,axis,rear,plant}=leg;
      const f=phase+(s<0?PI:0)+(rear?PI+.38:0);
      const step=max(0,sin(f))*gait;
      const grab=s===-1&&!rear?wind*wind:0;
      const x=palm.origin.x+s*(.061*wind-.129*leap+.082*stun-.074*down);
      const z=palm.origin.z+.177*cos(f)*gait+axis*(.109*leap+.029*wind-.051*fall)-.127*grab;
      const worldX=p.x+dx*x+dz*z,worldZ=p.z-dz*x+dx*z;
      // Plant each diagonal pair until its next swing. The swing phase is
      // distance-driven, so the feet still articulate on very short runs.
      const moving=step>.013||jump||!leg.fixed||leap>0||fall>0||wind>0||gait===0;
      if(moving||hypot(worldX-plant.x,worldZ-plant.z)>.379)plant.set(worldX,p.y,worldZ);
      leg.fixed=step<=.013&&!leap;
      const floor=state.ground?clamp(state.ground(plant.x,plant.z)-p.y,-.16,.16):0;
      const px=dx*(plant.x-p.x)-dz*(plant.z-p.z),pz=dz*(plant.x-p.x)+dx*(plant.z-p.z);
      palm.position.set(px,.036+floor+.126*step+leap*(rear?1.012:1.168)+.024*abs(twitch)+.295*grab,pz);
      palm.rotation.set(-.43*axis*step-.97*axis*leap+.81*grab,.156*s*step+.41*s*leap+.51*grab,s*(.42*leap+.076*fall));
      elbow.position.set(elbow.origin.x+(px-palm.origin.x)*.69+s*(.055*step+.058*wind+.046*fall),
        elbow.origin.y*(1-.82*fall-.28*wind)+lift+.55*floor+.071*step+.043*hurt+.052*twitch+.254*grab,
        elbow.origin.z+.69*(pz-palm.origin.z)+.058*hurt);
      elbow.rotation.set(-.26*step*axis,0,s*(.31*step-.21*wind-1.1*fall));
    }
    // The displaced left forelimb now belongs to the world effect. Pull its
    // skin weights into the torn socket and restore them when the rig is reused.
    const {arm,elbow,palm}=legs[0];
    const sever=clamp(state.sever||0),size=1-.988*sever;
    arm.scale.setScalar(size);
    elbow.scale.setScalar(size);
    palm.scale.setScalar(size);
    if(sever){
      body.updateMatrix();
      stump.set(-.211,.018,-.128).applyMatrix4(body.matrix);
      elbow.position.lerp(stump,sever);
      palm.position.lerp(stump,sever);
    }
  };
}
