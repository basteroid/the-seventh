import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Sound} from '../src/sound.js';

// Keep real Float32 samples, scheduling and graph connections inspectable in
// Node. Only platform audio output and the advancing hardware clock are fake.
function audio(sampleRate=48000){
  const starts=[];
  const param=()=>({
    value:0,
    setValueAtTime(v,t){this.value=v;this.initial=v;this.at=t;},
    setTargetAtTime(v){this.value=v;},
    linearRampToValueAtTime(v,t){this.value=v;this.until=t;},
    exponentialRampToValueAtTime(v){this.value=v;}
  });
  const node=props=>({...props,connect(out){this.out=out;},disconnect(){this.disconnected=true;}});
  const ctx={
    sampleRate,currentTime:0,state:'running',destination:node(),
    createBuffer(channels,length,hz){
      const data=Array.from({length:channels},()=>new Float32Array(length));
      return {duration:length/hz,sampleRate:hz,getChannelData:i=>data[i]};
    },
    createBufferSource(){
      return node({
        playbackRate:param(),
        start(at){this.at=at;if(!this.loop)starts.push(this);},
        stop(at){this.cut=at;}
      });
    },
    createDynamicsCompressor:()=>node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}),
    createGain:()=>node({gain:param()}),
    createDelay:()=>node({delayTime:param()}),
    createStereoPanner:()=>node({pan:param()}),
    createPanner:()=>node({positionX:param(),positionY:param(),positionZ:param()}),
    createBiquadFilter:()=>node({Q:param(),frequency:param()}),
    createConvolver:()=>node()
  };
  const sound=new Sound();
  sound.ctx=ctx;sound.setup();sound.ready=true;sound.set();
  // Isolate musical hits from footsteps, incidental cues and breathing.
  sound.ambient=sound.nextCue=sound.nextBreath=1000;
  const s={room:'mess',health:100,power:true,fight:{danger:0}};
  const advance=(dt,paused=false)=>{
    ctx.currentTime+=dt;
    for(const src of starts){
      if(src.disconnected)continue;
      if(src.cut<=ctx.currentTime||src.at+src.buffer.duration/src.playbackRate.value<=ctx.currentTime)src.onended?.();
    }
    sound.update(dt,{s,paused});
  };
  return {sound,ctx,s,starts,advance};
}

test('Fifteen distinct envelopes are finite, bounded, faded and cached at both common and reduced rates',()=>{
  const names=['melee0','melee1','melee2','pulse','dash','parry','guard','crack','shed','skitter','leap','shatter','equip','torrent','teeth'];
  for(const sampleRate of [48000,22050]){
    const {sound,starts,advance}=audio(sampleRate);
    const samples=new Set();
    let bytes=0;
    for(const name of names){
      sound.play(name);
      const first=starts.at(-1),buffer=first.buffer;
      assert.equal(first.out.out.out,sound.bus);
      assert.equal(buffer.sampleRate,Math.min(32000,sampleRate));
      const data=buffer.getChannelData(0);
      let peak=0,power=0;
      for(const value of data){
        peak=Math.max(peak,Math.abs(value));power+=value*value;
      }
      assert(peak>.9&&peak<.95,name+' peak '+peak);
      assert(Math.sqrt(power/data.length)>.012,name);
      assert(Math.abs(data[0])<.00001&&Math.abs(data.at(-1))<.00001);
      bytes+=data.byteLength;samples.add(power);
      advance(.11);
      sound.play(name);
      assert.equal(starts.at(-1).buffer,buffer);
      advance(1.13);
    }
    assert.equal(samples.size,names.length);
    assert(bytes<1.2e6);
    assert.equal(sound.scuffle.live.size,0);
    assert(starts.every(n=>n.disconnected&&n.out.disconnected));
  }
});

test('Local arcs cross the stereo field and creature cues use the existing spatial graph and expire',()=>{
  const {sound,starts,advance}=audio();
  sound.play('melee0',sound.player);
  const pan=starts[0].out.out.pan;
  assert(pan.initial<0&&pan.value>0&&pan.until>0);
  assert.equal(sound.sources.length,0);
  const target={x:-3,y:.1,z:0};
  for(let i=0;i<100;i++)sound.play('skitter',target);
  assert.equal(starts.length,2);
  assert.equal(sound.sources.length,1);
  const origin=sound.sources[0];
  assert.equal(starts[1].out.out,origin.gain);
  assert(origin.pan.positionX.value<0);
  target.x=2;
  advance(.11);
  assert(origin.pan.positionX.value>0);
  advance(.6);
  assert.equal(sound.sources.length,0);
  for(let i=0;i<50;i++){
    sound.ctx.currentTime+=.03;
    sound.play('crack',target);
  }
  assert(sound.scuffle.live.size<=16);
});

test('Close danger adds faster stereo percussion through the music bus with no accumulated beats after stalls',()=>{
  const {sound,s,advance,starts}=audio();
  const run=danger=>{
    const before=starts.length;
    s.fight.danger=danger;
    for(let i=0;i<260;i++)advance(.04);
    return starts.length-before;
  };
  assert.equal(run(0),0);
  const low=run(.16),high=run(1);
  assert(low>0&&high>3*low);
  assert(starts.every(n=>n.out.out.out===sound.score));
  assert(starts.some(n=>n.out.out.pan.value>0)&&starts.some(n=>n.out.out.pan.value<0));
  const before=starts.length;
  advance(3);
  assert(starts.length<=before+1);
  sound.set(.5,0);
  assert.equal(run(1),0);
  sound.play('pulse');
  assert.equal(starts.at(-1).out.out.out,sound.bus);
});

test('Pausing, opening a dialogue and muting suppress action sounds without re-triggering old cues',()=>{
  const {sound,ctx,s,advance,starts}=audio();
  s.fight.danger=1;
  advance(.12);sound.play('shatter');
  assert.equal(starts.length,2);
  advance(.03,true);
  assert(starts.every(source=>source.cut<=ctx.currentTime+.07));
  sound.set(.68,.75);
  assert.equal(sound.score.gain.value,0);
  sound.play('leap');
  advance(2,true);
  assert.equal(starts.length,2);
  s.dialog={};advance(.1);sound.play('skitter');advance(.9);
  assert.equal(starts.length,2);
  s.dialog=null;advance(.12);
  assert.equal(starts.length,3);
  assert.equal(sound.score.gain.value,.75);
  sound.set(0,.52);sound.play('pulse');advance(.13);
  assert.equal(starts.length,3);
  sound.set(.5,.4);ctx.state='suspended';
  sound.play('parry');advance(.5);
  assert.equal(starts.length,3);
});
