import {byId} from './layout.js';
import {roomAt,route} from './navigation.js';
import {ScuffleSound} from './scuffle-sound.js';

const tau=Math.PI*2;
const clip=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const choose=list=>list[Math.floor(Math.random()*list.length)];
const jitter=(f=.1)=>1+(Math.random()-.5)*2*f;
const spatial=(p,q)=>Math.hypot(p.x-q.x,(p.y||0)-(q.y||0),p.z-q.z);
const approach=(p,value,t,lag=.13)=>p.setTargetAtTime(value,t,lag);

// Web Audio voices use procedural buffers only. No stream, microphone or network.
export class Sound {
  constructor() {
    this.volume=.68; this.music=.48;
    this.room=byId.mess; this.player={x:0,y:0,z:0,yaw:0};
    this.stride=0; this.foot=1; this.ambient=7; this.nextBreath=2.7;
    this.sources=[];this.inhale=[];this.tension=0;this.nextBody=0;this.nextCue=12; this.nextPulse=0; this.mixAt=0; this.hushed=false;
  }
  set(volume=this.volume,music=this.music) {
    this.volume=clip(volume); this.music=clip(music);
    if(this.ready) {
      const t=this.ctx.currentTime;
      approach(this.master.gain,this.volume,t,.04);
      approach(this.score.gain,this.hushed?0:this.music,t,.04);
    }
  }
  start() {
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Context||this.unavailable)return;
    try {
      if(!this.ctx){
        this.ctx=new Context({latencyHint:'interactive'});
        this.setup();
        this.ready=true;
        this.set();
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    } catch(error) {
      this.unavailable=true;this.ready=false;
      this.ctx?.close?.().catch(()=>{});
      console.warn('Звук недоступен',error);
    }
  }
  gain(level,out) {
    const g=this.ctx.createGain();
    g.gain.value=level;
    if(out)g.connect(out);
    return g;
  }
  filter(type,freq,q,out) {
    const f=this.ctx.createBiquadFilter();
    f.type=type;f.frequency.value=freq;f.Q.value=q;
    if(out)f.connect(out);
    return f;
  }
  buffer(seconds,sample) {
    const sr=this.ctx.sampleRate,frames=Math.floor(sr*seconds);
    const buf=this.ctx.createBuffer(1,frames,sr),a=buf.getChannelData(0);
    for(let i=0;i<frames;i++)a[i]=sample(i/sr,i);
    return buf;
  }
  setup(){
    const c=this.ctx,limiter=c.createDynamicsCompressor();
    limiter.threshold.value=-14;limiter.knee.value=9;limiter.ratio.value=5;
    limiter.attack.value=.008;limiter.release.value=.24;
    limiter.connect(c.destination);
    this.master=this.gain(0,limiter);
    this.score=this.gain(0,this.master);
    this.bus=this.gain(1,this.master);
    this.scuffle=new ScuffleSound(this);
    this.beds=this.gain(1,this.bus);
    this.wet=this.gain(.1,this.master);
    // Three independently damped early reflections / feedback tails.
    this.returns=[.0371,.0637,.1049].map((time,i)=>{
      const tap=c.createDelay(.4),pan=c.createStereoPanner();
      tap.delayTime.value=time;pan.pan.value=[-.65,.67,-.23][i];
      const damping=this.filter('lowpass',2200,.38,pan);
      const feedback=this.gain(.28,tap);
      this.bus.connect(tap);tap.connect(damping);
      damping.connect(feedback);pan.connect(this.wet);
      return {damping,feedback};
    });
    // Stereo wall returns use different predelay, spacing, and frequency-dependent decay.
    this.rooms=[.43,1.37].map((tail,k)=>{
      const ir=c.createBuffer(2,Math.floor(tail*c.sampleRate),c.sampleRate)
      for(let side=0;side<2;side++){
        const channel=ir.getChannelData(side)
        let low=0
        for(let i=0;i<channel.length;i++){
          const elapsed=i/c.sampleRate-.013-.004*side
          if(elapsed<0)continue
          const v=Math.random()*2-1
          low+=(v-low)*.38
          channel[i]=(low*.72+v*.28*Math.exp(-14*elapsed/tail))*Math.exp(-6*elapsed/tail)
        }
        for(const [t,g] of [[.017,.94],[.022,.8],[.038,.6],[.059,-.45],[.074,.34]])channel[Math.floor((1+k)*c.sampleRate*t*(1+.11*side))]+=g*3.2
      }
      const node=c.createConvolver(),out=this.gain(0,this.master)
      node.buffer=ir
      this.bus.connect(node);node.connect(out)
      return out.gain
    })
    this.white=this.buffer(4,()=>Math.random()*2-1);
    // A six-cylinder firing order with crankshaft wobble, metal rattle and exhaust.
    this.motor=this.buffer(4,t=>{
      const phase=t*12.5+.012*Math.sin(t*tau*.75)+.007*Math.sin(t*tau*2);
      const combustion=(phase*3)%1;
      return .23*Math.sin(tau*phase*3)+.29*Math.sin(tau*phase*6)
        +.19*Math.sin(tau*phase*8)+.12*Math.sin(tau*phase*14)
        +Math.exp(-combustion*6)*(.25+.32*(Math.random()-.5));
    });
    this.throat=this.buffer(6,t=>{
      const phase=tau*t*47+Math.sin(t*tau*1.5)*.8+Math.sin(t*tau*4);
      const swell=.56+.36*Math.sin(t*tau/3)+.08*Math.sin(23*t);
      return swell*(.3*Math.sin(phase)+.18*Math.sin(phase*2)+
        .135*Math.sin(phase*3.012)+.12*Math.sin(phase*5)+.19*(Math.random()-.5));
    });
    this.diesel=this.bed(this.motor,'lowpass',1800,.5);
    this.mouth=this.bed(this.throat,'lowpass',920,.61);
    this.duct=this.bed(this.white,'bandpass',117,1.3,.77);
    this.burner=this.bed(this.white,'bandpass',1018,.53,1.32);
    this.wind=this.bed(this.white,'lowpass',265,.67,.91);
    this.whistle=this.bed(this.white,'bandpass',605,5.1,1.116);
    this.iceBed=this.bed(this.white,'bandpass',73,.89,.86);
    this.hum=this.bed(this.buffer(1,t=>.5*Math.sin(t*tau*50)+.3*Math.sin(t*tau*100)+.04*Math.sin(t*tau*350)),'lowpass',425,.3);
  }
  bed(buf,type,hz,q,rate=1) {
    const c=this.ctx,src=c.createBufferSource(),amp=this.gain(0,this.beds);
    const pan=c.createStereoPanner();pan.connect(amp);
    const filter=this.filter(type,hz,q,pan);
    src.buffer=buf;src.loop=true;src.playbackRate.value=rate;
    src.connect(filter);src.start(0,Math.random()*buf.duration);
    return {src,filter,pan:pan.pan,level:amp.gain,output:amp};
  }
  // Four-bladed rotor pressure pulses are phase-locked to a synthesized
  // turboshaft and blade wash. This bus remains active during ending cards.
  rotor(level) {
    if(!this.ready||this.ctx.state==='closed')return;
    if(!this.aircraft&&level>0){
      const samples=this.buffer(4,t=>{
        const wobble=.084*Math.sin(t*tau*.5);
        const blade=t*17.75+wobble;
        const pressure=Math.exp(-((blade%1)*8));
        const wash=(Math.random()-.5)*(.15+.45*pressure);
        const shaft=.13*Math.sin(tau*blade*3)+.118*Math.sin(tau*blade*5);
        const fan=.025*Math.sin(t*tau*648+Math.sin(t*21)*.51);
        return (wash+shaft+fan+pressure*(.23*Math.sin(tau*blade*8)))*(.89+.1*Math.sin(tau*t*4.5));
      });
      this.aircraft=this.bed(samples,'lowpass',2200,.65);
      this.aircraft.output.disconnect();
      this.aircraft.output.connect(this.bus);
    }
    if(this.aircraft){
      const t=this.ctx.currentTime,a=clip(level);
      approach(this.aircraft.level,.93*a,t,.19);
      approach(this.aircraft.filter.frequency,426+a*2485,t,.21);
      approach(this.aircraft.src.playbackRate,.884+.113*a,t,.31);
    }
  }
  // Sound follows openings between compartments. A quieter component crosses
  // the building structure even when the direct path is completely blocked.
  acoustics(p) {
    const q=this.player, target=roomAt(p),d=spatial(q,p)
    const doorPath=route(this.room.id,target.id)
    const walls=Math.max(0,doorPath.length-1)
    let transmission=1,extra=0
    for(let i=1;i<doorPath.length;i++){
      const left=doorPath[i-1],right=doorPath[i]
      const door=this.game?.bulk.all.find(a=>(a.from===left&&a.to===right)||(a.to===left&&a.from===right))
      const passage=door?door.open:.92
      transmission*=.21+.75*passage
      extra+=.004+.014*(1-passage)
    }
    const blocked=this.game&&!this.game.nav.visible(
      {x:q.x,y:q.y+1.54-(q.duck||0)*.47,z:q.z},
      {x:p.x,y:Math.max(p.y??target.y,target.y+.92),z:p.z},.03)
    if(blocked)transmission*=.49
    const structural=(this.room.y!==target.y?.06:target.outside||this.room.outside?.085:.16)/(1+walls*.41)
    const loss=clip(transmission+structural)
    const dx=p.x-q.x,dz=p.z-q.z,c=Math.cos(q.yaw||0),s=Math.sin(q.yaw||0)
    const x=dx*c-dz*s,z=dx*s+dz*c,y=(p.y??target.y)+((p.y??target.y)===target.y?1.32:0)-q.y-1.42
    const hz=355+11800*transmission**1.58
    return {level:loss/(1+.24*Math.max(0,d-1.6)),x,y,z,pan:clip(x/Math.max(1,d),-.97,.97),hz,d,delay:clip(d/338+extra,0,.26)}
  }
  orient(source,a,lag=0){
    const t=this.ctx.currentTime
    const set=(p,v)=>lag?approach(p,v,t,lag):p.value=v
    set(source.filter.frequency,a.hz)
    set(source.gain.gain,a.level)
    set(source.pan.positionX,a.x);set(source.pan.positionY,a.y);set(source.pan.positionZ,a.z)
  }
  location(p,lifetime=3.1) {
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return this.bus
    const c=this.ctx,a=this.acoustics(p)
    const pan=c.createPanner(),delay=c.createDelay(.3)
    pan.panningModel=this.sources.length<12?'HRTF':'equalpower'
    pan.rolloffFactor=0
    delay.delayTime.value=a.delay
    pan.connect(delay);delay.connect(this.bus)
    const filter=this.filter('lowpass',a.hz,.52,pan)
    const source={p,pan,filter,gain:this.gain(a.level,filter),until:c.currentTime+lifetime}
    this.orient(source,a);this.sources.push(source)
    return source.gain
  }
  // AudioTime scheduling keeps transients independent of frame duration.
  voice(source,delay,duration,level,attack,out) {
    const t=this.ctx.currentTime+delay,amp=this.gain(0,out);
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(level,t+attack);
    amp.gain.exponentialRampToValueAtTime(.00001,t+duration);
    source.connect(amp);
    source.start(t);source.stop(t+duration+.01);
    return source;
  }
  tone(hz,to,time,level,delay=0,out=this.bus,shape='sine',attack=.009) {
    const src=this.ctx.createOscillator(),t=this.ctx.currentTime+delay;
    src.type=shape;src.frequency.setValueAtTime(hz,t);
    src.frequency.exponentialRampToValueAtTime(to,t+time);
    this.voice(src,delay,time,level,attack,out);
  }
  noise(hz,length,volume,delay=0,out=this.bus,attack=.005,q=.67,end=hz,buf=this.white) {
    const c=this.ctx, src=c.createBufferSource(),t=c.currentTime+delay;
    const bp=this.filter('bandpass',hz,q,out);
    bp.frequency.setValueAtTime(hz,t);bp.frequency.exponentialRampToValueAtTime(end,t+length);
    src.buffer=buf;src.loop=true;src.playbackRate.value=jitter(.19);
    const amp=this.gain(0,bp);
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(volume,t+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t+length);
    src.connect(amp);src.start(t,Math.random()*buf.duration);
    src.stop(t+length+.01);
  }
  footfall(out,energy=1,delay=0,room=this.room,voice=1) {
    const snow=room.outside,ice=room.id==='cave',wood=['quarters','mess'].includes(room.id)
    const pitch=jitter(.095)*voice
    this.noise((wood?91:123)*pitch,.21,.53*energy,delay,out,.014,.77,63)
    this.tone((snow?83:ice?162:116)*pitch,49,.16,.085*energy,delay,out)
    if(snow||ice){
      for(let i=0;i<5;i++)this.noise(jitter(.43)*(ice?2820:2375),.136,.069*energy,delay+.018+i*.022,out,.018,1.33,786)
      if(ice)this.tone(763*pitch,380,.31,.015*energy,delay+.022,out,'triangle')
    }else{
      this.noise(721,.2,.11*energy,delay+.02,out,.029,.72,284)
      if(wood)this.noise(354,.31,.11*energy,delay+.064,out,.04,5,183)
      else for(const f of [332,582,869])this.tone(f*pitch,f*.96,.17,.011*energy,delay+.038,out,'triangle')
    }
    this.noise(1833,.339,.036*energy,delay+.078,out,.071,1.1,688)
  }
  steps(dt,game,speed,run,crouch){
    const contact=(actor,model,level,voice)=>{
      const m=model?.motion
      if(!m)return
      if(actor.lastStep!==undefined&&m.contact!==actor.lastStep&&level>.02){
        const position={x:actor.x+.134*m.foot*Math.cos(actor.yaw),y:actor.y+.09,z:actor.z-.134*m.foot*Math.sin(actor.yaw)}
        this.footfall(this.location(position),level,0,roomAt(actor),voice)
      }
      if(actor===game.p)this.playerStep=m.contact
      else actor.lastStep=m.contact
    }
    const hero=game.hero.motion
    if(hero&&this.playerStep!==undefined&&hero.contact!==this.playerStep&&speed>.07){
      const pan=this.ctx.createStereoPanner()
      pan.pan.value=hero.foot*.116;pan.connect(this.bus)
      this.footfall(pan,crouch?.22:run?1.1:.63)
      this.noise(1144,.28,run?.047:.022,.065,pan,.063,1.35,543)
    }
    this.playerStep=hero?.contact
    for(const a of game.actors){
      if(!a.model.root.visible||spatial(a,this.player)>11)continue
      const voice=[1,.94,1.16,.85,1.08,.97][a.model.index]||1
      contact(a,a.model,a.speed>.1?.51:0,voice)
      const breath=a.model.motion?.breath
      if(breath>.72&&this.inhale[a.id]<.72&&spatial(a,this.player)<4.4){
        const out=this.location({x:a.x,y:a.y+1.55,z:a.z})
        const energy=.044+.032*clip(game.s.npcs[a.id-1].fear)
        this.noise(511*voice,.82,energy,0,out,.177,1.72,966*voice)
        this.noise(448*voice,1.31,energy*1.28,.6,out,.214,1.91,236*voice)
      }
      this.inhale[a.id]=breath
    }
  }
  play(name,position) {
    if(!this.ready||this.ctx.state==='closed')return;
    if(this.scuffle?.play(name,position))return;
    if(name==='growl'&&!position)position=this.creature;
    const out=this.location(position);
    const t=(hz,to,len,g,at=0,type='sine',attack=.006)=>this.tone(hz,to,len,g,at,out,type,attack);
    const n=(hz,len,g,at=0,attack=.006,q=.75,end=hz,buf)=>this.noise(hz,len,g,at,out,attack,q,end,buf);
    const impact=(at=0,e=1)=>{
      n(145,.44,.8*e,at);t(94,59,.55,.12*e,at);
      for(const h of [312,517,741])t(h*jitter(),h,.32,.022*e,at);
    };
    switch(name) {
      case 'slide':case 'latch':{
        const close=name==='latch'
        impact(0,.19);n(511,.74,.19,.018,.118,1.16,close?188:903)
        t(close?162:87,close?81:154,.69,.048,.045,'triangle',.102)
        n(2177,.65,.056,.073,.178,3,1116)
        impact(close?.77:.49,close?.48:.31);break
      }
      case 'duct':n(218,2.1,.23,0,.23,3,89);impact(.18,.26);impact(.63,.14);break
      case 'inhale':n(377,1.52,.234,0,.267,2,1141);n(560,.81,.19,1.07,.108,1.51,138);break
      case 'sizzle':
        n(3491,.91,.105,0,.021,1.61,1880);n(1967,.56,.091,.18,.1,1.7,456)
        for(let i=0;i<8;i++)n(2244*jitter(.49),.071,.061,.53*Math.random())
        break
      case 'drag':
        n(248,2.4,.74,0,.28,1.84,93)
        for(let i=0;i<9;i++){
          const at=.086*i+.006*i*i
          t(491*jitter(.15),253,.16,.026,at,'triangle')
          n(821,.23,.13,at,.029,1.86,436)
        }
        break
      case 'tear':
        impact(0,.64);impact(.38,.47)
        n(171,1.93,.7,0,.056,.77,68,this.throat);t(129,39,1.39,.12,.028,'triangle')
        for(const h of [482,948,1274])n(h,1.65,.18,.11,.177,3.8,h*.39,this.throat)
        n(1931,.6,.26,.043,.041,1.61,366)
        // The last wet impacts trail the initial tear.
      case 'wet':
        for(let i=0;i<(name==='tear'?20:9);i++){
          const at=Math.random()**1.5*1.35
          n(jitter(.52)*533,.27,.15,at,.014,2.3,154)
          t(264*jitter(.37),123*jitter(),.147,.038,at)
        }
        break
      case 'glass':for(const h of [638,1128,2391])t(h,h*.994,.53,.029);n(1296,.66,.097,.04,.14,4,814);break
      case 'page':n(2760,.38,.117,0,.07,1.25,1440);n(2911,.29,.08,.137,.04,1.62,763);break
      case 'lever':impact(0,.28);t(418,119,.168,.034,.04,'triangle');n(721,.29,.18,.013,.047,1.1,463);break
      case 'relay':impact(0,.21);n(2713,.13,.09,.16);break
      case 'contract':case 'fold':case 'chord':{
        const stage=['contract','fold','chord'].indexOf(name)
        n(96,1.7,.41,0,.12,1.9,41,this.throat);t(62,34,.81,.064)
        for(let i=0;i<3+stage*2;i++){
          const at=.04+i*.094*jitter(.37)
          n(733*jitter(.48),.236,.087,at,.023,2.62,188)
          t(179*jitter(.24),64,.116,.026,at+.013,'triangle')
        }
        if(stage)for(const h of [384,932,1467])n(h,.92,.19,.27,.11,4.2,h*.61,this.throat)
        if(stage===2){n(293,1.56,.63,.36,.15,1.31,87,this.throat);t(111,44,1.7,.074,.29,'triangle',.147)}
        break
      }
      case 'radio':
        n(2033,.69,.19);t(1284,1188,.129,.034,.031);
        for(let i=0;i<6;i++)n(866*jitter(.37),.32,.1,.152+i*.145,.03,2.1,1764);
        n(1744,.28,.126,1.02);break;
      case 'tape':
        impact(0,.27);n(2583,2.44,.038,.06,.111);
        t(734,662,.67,.018,.099);n(492,1.353,.083,.176,.126,2.3,365);break;
      case 'switch':case 'select':case 'click':
        t(588,263,.057,.032);n(2432,.057,.078);
        if(name==='switch')n(886,.098,.14,.054);break;
      case 'item':
        n(1941,.344,.119);t(467,362,.14,.056,.031,'triangle');
        t(988,771,.086,.041,.113);break;
      case 'power':
        impact(0,.81);t(146,41,1.798,.143,.085,'triangle');
        n(674,.91,.216,.132,.069,1,147);t(52,47,1.6,.137,.22);break;
      case 'door':
        impact(0,.5);n(693,.854,.259,.041,.104,1,172);
        t(147,92,.778,.078,.064,'triangle');impact(.541,.79);break;
      case 'knock':
        impact(0,.91);impact(.284,.58);if(Math.random()<.54)impact(.823,.48);break;
      case 'ice':
        t(343,74,1.783,.117,0,'sine',.054);
        n(1499,.627,.144,.052,.044,4.2,622);
        t(71,23,3.83,.133,.119);n(253,2.089,.36,.19,.211,.92,84);
        for(let j=0;j<7;j++)n(991*jitter(.6),.198,.099,Math.random()*.823);
        break;
      case 'alarm':
        for(let i=0;i<3;i++){t(488,442,.6,.078,i*.69,'triangle',.056);t(729,686,.61,.037,i*.69);}
        break;
      case 'breathe':
        n(624,.897,.115,0,.194,1.59,1121);n(472,1.256,.13,.764,.267,1.114,247);break;
      case 'hurt':
        impact(0,1.21);n(723,.58,.219,.054,.021,1.54,224);
        t(126,65,.611,.095,.028,'triangle');break;
      case 'steps':
        for(let j=0;j<4;j++)this.footfall(out,.54,j*.437*jitter(.054));break;
      case 'growl':case 'scream':{
        const shriek=name==='scream';
        n(171,2.35,.67,0,.212,.72,76,this.throat);
        n(shriek?929:399,1.716,.226,0,.161,3,242);
        for(let j=0;j<4;j++) {
          const hz=(shriek?398:87)*jitter(.17);
          t(hz,hz*.51,1.464,.038,j*.031,'triangle',.096);
        }
        break;
      }
    }
  }
  // Two slowly beating fundamentals, an unstable third and a broken pulse.
  // Cues are separated by long stretches of environmental sound only.
  motif(danger) {
    const root=choose([36.708,41.203,43.654,48.999]);
    for(const [ratio,offset,g] of [[1,0,.091],[1.013,.443,.071],[2.002,1.611,.038],[danger?2.12:2.99,4.06,.023]]) {
      const hz=root*ratio;
      this.tone(hz,hz*jitter(.019),18+Math.random()*9,g,offset,this.score,'sine',3.3+Math.random()*2);
    }
    for(let i=0;i<(danger?7:3);i++) {
      const start=3.1+i*(danger?1.27:2.7)+Math.random()*.36;
      this.tone(root*2.166,root,1.637,.137,start,this.score,'triangle',.039);
      this.tone(root*1.89,root,1.392,.069,start+.37,this.score,'sine',.049);
    }
  }
  update(dt,{s,player,paused,menu,creature,speed=0,room,run,crouch,game}={}) {
    if(!this.ready)return;
    const t=this.ctx.currentTime;
    this.player=player||this.player;
    this.creature=creature;
    this.room=(typeof room==='string'?byId[room]:room)||byId[s?.room]||roomAt(this.player);
    const pause=!!(paused||menu||!s);
    this.scuffle?.update(dt,s?.fight?.danger,pause||!!s?.dialog||!!s?.ending);
    if(pause!==this.hushed) {
      this.hushed=pause;
      approach(this.beds.gain,pause?.083:1,t);
      approach(this.score.gain,pause?0:this.music,t);
    }
    if(!s||pause)return;
    const id=this.room.id,exposed=this.room.outside,deep=this.room.y<0;
    this.game=game
    const cold=(s.temp??37)<35.2
    const dread=clip((s.panic||0)*.0042+(s.power?0:.26)+(cold?.19:0)+(1-s.health/100)*.53+(1-(s.stamina??100)/100)*.26+
      (s.stage>=2?.2:0)+(s.stage>=6?.14:0)+(s.dialog?.interrupt?.15:0)+(game?.jolt||0)*.2)
    this.tension+=(dread-this.tension)*(1-Math.exp(-dt*.51))
    const pressure=this.tension>.51
    if(this.mixAt<=t) {
      this.mixAt=t+.069;
      this.sources=this.sources.filter(source=>{
        if(source.until<t)return false
        this.orient(source,this.acoustics(source.p),.044)
        return true
      })
      const wind=clip(s.air?.gust??s.storm??.25),strength=(.78+.22*Math.sin(t*.73))*(.45+wind*.82);
      const move=(bed,amp,hz,pan,lag=.19)=>{
        approach(bed.level,amp,t,lag);approach(bed.filter.frequency,hz,t,lag);
        approach(bed.pan,pan,t,lag);
      };
      const machinery=this.acoustics(byId.gen);
      move(this.diesel,s.power?.53*machinery.level:0,machinery.hz,machinery.pan,.45);
      const monster=creature&&s.creature?.active&&Number.isFinite(creature.x)&&Number.isFinite(creature.z);
      if(monster){
        const a=this.acoustics(creature);
        const stage=game?.creature.motion?.stage??Math.min(2,Math.floor((s.creature?.reveal||0)*3))
        move(this.mouth,a.level*(.145+.133*stage),Math.min(331+stage*172,a.hz),a.pan)
        if(a.d<13&&t>this.nextBody){
          this.play(['contract','fold','chord'][Math.round(stage)],creature)
          this.nextBody=t+(8.3-2.94*stage)*jitter(.32)
        }
      }else approach(this.mouth.level,0,t);
      move(this.burner,s.heat?.134:0,822+Math.sin(t*7.9)*69,.18)
      move(this.duct,exposed?0:s.power?.139:.072,113+Math.sin(t*.19)*11,-.33);
      move(this.hum,s.power&&!exposed?(id==='radio'?.056:.026):0,421,.24);
      move(this.iceBed,deep?.358:.073,62+Math.sin(t*.4)*11,Math.sin(t*.036)*.66);
      move(this.wind,(exposed?.756:deep?.041:.181)*strength,exposed?243+559*wind:152,Math.sin(t*.58)*.6,.49);
      move(this.whistle,(exposed?.218:.029)*strength,414+Math.sin(t*.524)*84+wind*42,-Math.sin(t*.29)*.7,.54);
      const hall=deep||id==='garage'||id==='drill'
      approach(this.rooms[0],exposed?.016:hall?.054:.16,t,.37)
      approach(this.rooms[1],exposed?.012:hall?.231:.036,t,.45)
      approach(this.wet.gain,exposed?.015:deep?.158:.079,t);
      for(const tap of this.returns) {
        approach(tap.feedback.gain,deep?.69:exposed?.06:id==='garage'?.46:.26,t);
        approach(tap.damping.frequency,deep?2874:exposed?1161:1819,t);
      }
    }
    if(game)this.steps(dt,game,speed,run,crouch)
    else if(speed>.19) {
      this.stride+=speed*dt;
      if(this.stride>(crouch?.552:run?1.198:.818)){
        this.stride=0;this.foot*=-1;
        const pan=this.ctx.createStereoPanner();pan.pan.value=this.foot*.102;pan.connect(this.bus);
        this.footfall(pan,crouch?.27:run?1.1:.69);
      }
    } else this.stride=.38;
    this.nextBreath-=dt;
    if(this.nextBreath<0){
      this.nextBreath=(run||pressure?1.8:cold?2.7:5.72)*jitter(.18);
      const amp=run||pressure||cold?.139:.045;
      this.noise(716,.895,amp,0,this.bus,.173,1.83,914);
      this.noise(428,1.437,amp*1.39,.715,this.bus,.278,1.37,231);
    }
    this.ambient-=dt;
    if(this.ambient<0){
      this.ambient=15+Math.random()*37;
      const p=this.player;
      this.play(choose(['ice','ice','knock']),{x:p.x+jitter(.4)*choose([-7,7]),z:p.z+jitter(.4)*choose([-5,5]),y:p.y});
    }
    this.nextCue-=dt;
    if(this.nextCue<=0){
      this.motif(this.tension>.31);this.nextCue=78-this.tension*41+Math.random()*93;
    }
    this.nextPulse-=dt;
    if((pressure||s.health<35)&&this.nextPulse<=0) {
      this.nextPulse=(pressure?.62:1.04)*jitter(.088);
      this.tone(77,37,.375,.104,0,this.score);
      this.tone(67,39,.32,.081,.204,this.score);
    }
  }
}
