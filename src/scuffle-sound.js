// Each cue is a small, synthesized mono buffer. A source is played through
// either the station's world acoustics or a short stereo arc at the listener.
// The last two columns, where present, are the start and end of that arc.
const cues={
  melee0:[.36,.37,-.63,.65], melee1:[.78,.44,.27,-.17],
  torrent:[.415,.41,.13,-.04], teeth:[.43,.34,-.16,.22],
  melee2:[.91,.37,.74,-.69], pulse:[.94,.42,-.19,.25],
  dash:[.39,.33,.32,-.34], parry:[.71,.38,-.29,.34],
  guard:[.35,.31,.16,-.11], equip:[.3,.24,.31,.09],
  crack:[.39,.47], shed:[.79,.39], skitter:[.32,.27],
  leap:[.54,.44], shatter:[1.02,.42]
};
const drums={floor:[.45],rib:[.26],rime:[.16]};
const tau=Math.PI*2;

// Use a private noise stream. Sound generation must never advance a saved
// scenario's random state. Different playbacks drift slightly in pitch.
function synth(ctx,key,duration){
  const rate=Math.min(32000,ctx.sampleRate);
  const buffer=ctx.createBuffer(1,Math.ceil(duration*rate),rate);
  const a=buffer.getChannelData(0);
  let seed=127;
  for(const letter of key)seed=Math.imul(seed,31)+letter.charCodeAt(0);
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);

  // Pitch bends with independently timed attack and exponential damping.
  // A low modulation index gives the fleshy sounds uneven, paired harmonics.
  function ring(at,length,hz,to,level,attack=.002,bend=0){
    const start=Math.round(at*rate),n=Math.min(a.length-start,Math.round(length*rate));
    const rise=Math.max(1,Math.round(attack*rate)),decay=Math.exp(-6/Math.max(1,n-rise));
    let phase=0,omega=tau*hz/rate;
    const step=tau*(to-hz)/(rate*n);
    for(let i=0;i<n;i++){
      const sample=bend?Math.sin(phase+bend*Math.sin(phase*2.08)):Math.sin(phase);
      a[start+i]+=sample*level*Math.min(1,i/rise);
      if(i>=rise)level*=decay;
      phase+=omega;omega+=step;
    }
  }
  // A moving band of wind, obtained from the difference of two damped
  // noise signals. Keep all per-sample coefficients in the stable range.
  function rush(at,length,hz,to,level,attack=.004){
    const start=Math.round(at*rate),n=Math.min(a.length-start,Math.round(length*rate));
    const rise=Math.max(1,Math.round(attack*rate)),decay=Math.exp(-5.4/Math.max(1,n-rise));
    const pole=f=>1-Math.exp(-tau*f/rate);
    let high=pole(1.7*hz),low=pole(.41*hz),x=0,y=0;
    const dh=(pole(1.7*to)-high)/n,dl=(pole(.41*to)-low)/n;
    for(let i=0;i<n;i++){
      const v=noise();
      x+=high*(v-x);y+=low*(v-y);
      a[start+i]+=(x-y)*level*Math.min(1,i/rise);
      if(i>=rise)level*=decay;
      high+=dh;low+=dl;
    }
  }
  function splinters(start,count,spacing,pitch,level){
    for(let i=0;i<count;i++){
      const t=start+spacing*(i+.13*noise());
      const f=pitch*(1+.41*noise()),energy=level/(1+i*.16);
      ring(t,.124,f,f*.76,energy);
      rush(t,.061,f*1.44,f*.49,energy*2.1);
    }
  }
  function drops(at,count,gap,hz){
    for(let i=0;i<count;i++){
      const f=hz*(1+.31*noise()),t=at+gap*(i+.17*noise());
      ring(t,.13,f,f*.34,.29,.003,.68);
      rush(t,.082,f*3,181,.83);
    }
  }
  switch(key){
    case 'torrent':
      // Overlap short moving bands across consecutive flame pulses.
      for(let i=0;i<6;i++){
        rush(i*.043,.19,340+i*48,132,2.1,.035)
        rush(i*.043,.17,2540,630,.42,.042)
        ring(i*.043,.163,83+i*3,45,.21,.03,.35)
      }
      break;
    case 'teeth':
      ring(0,.41,89,196,.57,.047,.76)
      for(let i=0;i<22;i++){
        const t=i*.014
        ring(t,.094,324+4*i,225,.32,.003,.6)
        rush(t,.091,2080,828,.87)
      }
      break;
    case 'melee0':
      rush(0,.27,317,3340,1.96,.07);
      ring(.025,.19,311,1055,.18,.048,.29);
      ring(.09,.25,648,238,.37,.005,.41);
      splinters(.096,3,.023,1770,.13);break;
    case 'melee1':
      rush(0,.41,539,161,1.44,.105);
      ring(.008,.37,61,126,.36,.1,.32);
      ring(.11,.59,115,41,.86,.006,.12);
      for(const f of [281,463,827,1362])ring(.119,.64,f,f*.94,.13);
      splinters(.138,4,.034,1231,.15);break;
    case 'melee2':
      rush(0,.62,133,1662,1.78,.185);
      ring(.02,.52,116,342,.29,.156,.8);
      ring(.192,.63,242,55,.52,.034,.68);
      rush(.225,.67,1628,105,1.39,.04);
      drops(.3,5,.078,263);break;
    case 'pulse':
      ring(0,.47,79,306,.5,.058);
      rush(.016,.68,4254,280,1.93,.047);
      ring(.059,.57,124,39,.63);
      for(const f of [734,1112,1651,2286])ring(.073,.86,f,f*1.095,.125,.043);
      splinters(.094,8,.052,3155,.18);break;
    case 'dash':
      rush(0,.32,2140,178,1.61,.043);
      rush(.079,.29,274,1240,1.53,.036);
      ring(.008,.28,171,56,.37,.051);
      rush(.205,.17,2773,986,.64);break;
    case 'guard':
      rush(0,.2,440,187,1.46);
      ring(0,.31,144,74,.81,.005,.29);
      ring(.011,.17,367,186,.31);
      rush(.073,.24,1373,357,.63,.03);break;
    case 'parry':
      ring(0,.26,103,63,.56);
      rush(0,.24,1714,348,1.65);
      for(const f of [527,709,1358,2041])ring(.01,.66,f,f*1.033,.205);
      ring(.073,.54,802,1657,.28,.036);break;
    case 'equip':
      rush(0,.22,719,2096,1.25,.04);
      ring(.015,.17,324,156,.39,.002,.22);
      ring(.091,.18,643,504,.27);
      rush(.089,.12,2256,366,.79);break;
    case 'crack':
      ring(0,.32,223,52,.84,.003,.52);
      rush(0,.24,2867,351,1.78);
      splinters(.012,4,.019,1836,.27);
      drops(.052,3,.047,413);break;
    case 'shed':
      rush(0,.57,902,109,1.69,.019);
      ring(0,.58,151,47,.53,.013,.78);
      drops(.02,7,.084,347);
      splinters(.433,4,.058,1246,.12);break;
    case 'skitter':
      for(const [i,t] of [0,.054,.143,.187].entries()){
        rush(t,.108,2167,777,1.2-.084*i);
        ring(t,.101,i%2?715:486,275,.25,.002,.44);
      }
      rush(.033,.27,932,2512,.71,.049);break;
    case 'leap':
      rush(0,.39,233,1939,1.69,.082);
      ring(.003,.22,336,722,.56,.022,.42);
      ring(.104,.42,499,1324,.34,.047,.61);
      ring(.13,.33,238,528,.38,.034,.16);
      rush(.189,.32,1773,298,.91);break;
    case 'shatter':
      ring(0,.52,385,75,.44,.016,.8);
      ring(.055,.65,136,35,.53);
      rush(.017,.79,3341,112,1.69,.014);
      splinters(.042,13,.059,2177,.33);
      for(const f of [663,963,1714])ring(.115,.89,f,f*.768,.19);
      drops(.13,4,.146,242);break;
    case 'floor':
      ring(0,.44,89,36,.7,.006);
      ring(0,.23,153,84,.37,.003,.12);
      rush(.002,.16,418,94,.85);break;
    case 'rib':
      ring(0,.25,212,87,.53,.005,.35);
      rush(0,.219,858,203,1.64);
      ring(.018,.18,363,153,.22);break;
    case 'rime':
      rush(0,.116,2471,691,1.2);
      ring(.009,.14,866,795,.19);break;
  }
  let peak=.001;
  for(let i=0;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]));
  const gain=.94/peak;
  for(let i=0;i<a.length;i++)a[i]*=gain*Math.min(1,(a.length-1-i)/(.005*rate));
  return buffer;
}

export class ScuffleSound {
  constructor(sound){
    this.sound=sound;
    this.buffers=new Map();
    this.last=new Map();
    this.live=new Set();
    this.amount=0;this.next=0;this.step=0;this.paused=false;
  }
  strike(key,at,level,position,pan,to,music=false){
    const sound=this.sound,c=sound.ctx;
    if(!this.buffers.has(key))this.buffers.set(key,synth(c,key,(music?drums:cues)[key][0]));
    const source=c.createBufferSource(),amp=sound.gain(level);
    source.buffer=this.buffers.get(key);
    source.playbackRate.value=.965+Math.random()*.07;
    const duration=source.buffer.duration/source.playbackRate.value;
    let stereo;
    if(!music&&Number.isFinite(position?.x)&&Number.isFinite(position?.z)){
      amp.connect(sound.location(position,duration+.17));
    }else{
      stereo=c.createStereoPanner();
      stereo.pan.setValueAtTime(pan,at);
      if(pan!==to)stereo.pan.linearRampToValueAtTime(to,at+duration*.48);
      amp.connect(stereo);stereo.connect(music?sound.score:sound.bus);
    }
    const voice={amp,source};
    this.live.add(voice);
    source.onended=()=>{
      this.live.delete(voice);
      source.disconnect();amp.disconnect();stereo?.disconnect();
    };
    source.connect(amp);source.start(at);
  }
  play(name,position){
    if(!Object.hasOwn(cues,name))return false;
    const sound=this.sound,c=sound.ctx,t=c.currentTime;
    if(this.paused||sound.hushed||!sound.volume||c.state!=='running')return true;
    // Coalesce a shower of fragments into a single spatial voice.
    const gap=name==='skitter'||name==='shed'?.085:.029;
    if(t-(this.last.get(name)??-1)<gap||this.live.size>=16)return true;
    this.last.set(name,t);
    const [,level,left,right]=cues[name];
    const near=left!==undefined&&position&&Math.hypot(position.x-sound.player.x,position.z-sound.player.z)<1.55;
    this.strike(name,t,level,near?null:position,left??0,right??0);
    return true;
  }
  update(dt,danger,paused){
    const sound=this.sound,c=sound.ctx,t=c.currentTime;
    this.paused=paused;
    if(paused||!sound.volume||c.state!=='running'){
      if(!this.live.size&&!this.last.size&&!this.amount)return;
      for(const {amp,source} of this.live){
        amp.gain.setTargetAtTime(0,t,.013);
        source.stop(t+.061);
      }
      this.live.clear();this.last.clear();
      this.next=0;this.step=0;this.amount=0;
      return;
    }
    const target=Math.max(0,Math.min(1,danger||0));
    this.amount+=(target-this.amount)*(1-Math.exp(-dt/(target>this.amount?.09:.32)));
    const a=this.amount;
    if(a<.075||!sound.music){this.step=0;this.next=0;return;}
    // A two-bar, eight-note grid on the audio clock. Drop missed beats
    // after a slow frame rather than replaying them in a burst.
    if(this.next>t+.064)return;
    const when=Math.max(t,this.next),step=this.step;
    this.next=when+30/(69+76*a);
    this.step=(step+1)%16;
    const accent=step===0||step===8;
    if(accent||a>.32&&(step===6||step===14)){
      this.strike('floor',when,(accent?.39:.26)*a,null,0,0,true);
    }else if(a>.21&&(step===3||step===11||a>.64&&(step===5||step===13))){
      const side=step<8?-.25:.25;
      this.strike('rib',when,.247*a,null,side,side,true);
    }else if(a>.55&&step%2){
      const side=step<8?.43:-.43;
      this.strike('rime',when,.109*a,null,side,side,true);
    }
  }
}
