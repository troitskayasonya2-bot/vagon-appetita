// Original music is unchanged. Local CC0 recordings supply the train horn and ticket foley.
const effects={horn:'sfx-train-horn.mp3',ticketIn:'sfx-ticket-in.mp3',ticketOut:'sfx-ticket-out.mp3'};
const hz=midi=>440*2**((midi-69)/12);
const chords=[[60,64,67,71],[57,60,64,67],[62,65,69,72],[55,59,62,67]];
const tunes=[
  [76,null,79,81,null,79,76,74], [72,null,76,79,null,76,72,null],
  [74,77,null,81,79,null,77,74], [71,null,74,76,74,null,71,null],
  [79,null,83,81,79,null,76,74], [76,79,null,81,79,76,null,72],
  [77,null,81,84,81,null,79,77], [74,76,74,null,71,null,72,null]
];
export function voice(ctx,bus,midi,at,duration,volume,kind='keys'){
  const env=ctx.createGain();env.connect(bus);
  env.gain.setValueAtTime(.00001,at);env.gain.exponentialRampToValueAtTime(volume,at+.012);
  env.gain.exponentialRampToValueAtTime(volume*.25,at+Math.min(.22,duration*.4));
  env.gain.exponentialRampToValueAtTime(.00001,at+duration);
  const partials=kind==='bass'?[[1,1],[2,.16]]:[[1,1],[2,.20],[3,.045]];
  let remaining=partials.length;
  for(const [multiple,level]of partials){
    const osc=ctx.createOscillator(),g=ctx.createGain();osc.type='sine';osc.frequency.value=hz(midi)*multiple;g.gain.value=level;
    osc.connect(g);g.connect(env);osc.start(at);osc.stop(at+duration+.03);
    osc.onended=()=>{osc.disconnect();g.disconnect();if(!--remaining)env.disconnect();};
  }
}
export function noiseBuffer(ctx){
  const b=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),d=b.getChannelData(0);let seed=501;
  for(let i=0;i<d.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;d[i]=seed/2147483648-1;}
  return b;
}
function wheel(ctx,bus,noise,at,volume,tone=850){
  const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain();s.buffer=noise;
  filter.type='bandpass';filter.frequency.value=tone;filter.Q.value=.65;
  env.gain.setValueAtTime(.00001,at);env.gain.linearRampToValueAtTime(volume,at+.003);env.gain.exponentialRampToValueAtTime(.00001,at+.075);
  s.connect(filter);filter.connect(env);env.connect(bus);s.start(at);s.stop(at+.09);
  s.onended=()=>{s.disconnect();filter.disconnect();env.disconnect();};
}
function kick(ctx,bus,at){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(105,at);o.frequency.exponentialRampToValueAtTime(42,at+.10);
  g.gain.setValueAtTime(.07,at);g.gain.exponentialRampToValueAtTime(.00001,at+.15);o.connect(g);g.connect(bus);o.start(at);o.stop(at+.16);o.onended=()=>{o.disconnect();g.disconnect();};
}
export function composeBar(ctx,bus,noise,mode,index,at){
  const chord=chords[index%4];
  if(mode!=='game'){
    // The previous game theme now belongs to the title screen.
    const beat=60/112;
    chord.forEach((n,i)=>voice(ctx,bus,n,at+i*.025,beat*3.7,.017));
    for(const b of [0,2])voice(ctx,bus,chord[b===0?0:2]-24,at+b*beat,beat*1.7,.075,'bass');
    tunes[index%tunes.length].forEach((n,i)=>{if(n!==null)voice(ctx,bus,n,at+i*beat/2+(i%2?.045:0),beat*.8,.065);});
    return beat*4;
  }
  // Brighter, shorter offbeat chords and an active bass line for the timed round.
  const beat=60/132;
  for(const b of [.5,1.5,2.5,3.5])chord.slice(1).forEach((n,i)=>voice(ctx,bus,n+12,at+b*beat+i*.006,beat*.3,.015));
  const bass=[chord[0]-24,chord[2]-24,chord[0]-12,chord[2]-24];
  bass.forEach((n,i)=>voice(ctx,bus,n,at+i*beat,beat*.55,.07,'bass'));
  const motifs=[[72,79,76,79,81,79,76,74],[72,76,79,76,72,76,79,83],[74,81,77,81,84,81,77,76],[71,74,79,74,76,74,71,74]];
  motifs[index%4].forEach((n,i)=>voice(ctx,bus,n,at+i*beat/2+(i%2?.012:0),beat*.37,.055));
  for(let i=0;i<4;i++){
    kick(ctx,bus,at+i*beat);
    wheel(ctx,bus,noise,at+i*beat,.021,i%2?720:1100);
    wheel(ctx,bus,noise,at+i*beat+.085,.015,620);
    wheel(ctx,bus,noise,at+(i+.5)*beat,.014,4300);
  }
  for(const b of [1,3])wheel(ctx,bus,noise,at+b*beat,.035,2200);
  return beat*4;
}
export class RailSound {
  constructor({muted=false,saveMuted=()=>{}}={}){this.muted=muted;this.saveMuted=saveMuted;this.mode='calm';this.ctx=null;this.bar=0;this.next=0;this.horns=0;this.buffers={};this.loading=this.preload();}
  async preload(){
    const loaded=await Promise.all(Object.entries(effects).map(async([key,file])=>{
      try{const response=await fetch(new URL('./assets/'+file,import.meta.url));if(!response.ok)throw Error(response.status);return [key,await response.arrayBuffer()];}
      catch{return [key,null];}
    }));
    return Object.fromEntries(loaded);
  }
  async decodeEffects(){
    if(!this.ctx)return;
    if(!this.decoding)this.decoding=this.loading.then(data=>Promise.all(Object.entries(data).map(async([key,bytes])=>{
      if(bytes)try{this.buffers[key]=await this.ctx.decodeAudioData(bytes.slice(0));}catch{/* Failed effects never block a round. */}
    })));
    await this.decoding;
  }
  async unlock(){
    try{
      if(!this.ctx){
        this.ctx=new(window.AudioContext||window.webkitAudioContext)();this.gain=this.ctx.createGain();
        const compressor=this.ctx.createDynamicsCompressor();compressor.threshold.value=-15;compressor.ratio.value=3;
        this.gain.connect(compressor);compressor.connect(this.ctx.destination);this.noise=noiseBuffer(this.ctx);
        this.music=this.ctx.createGain();this.music.connect(this.gain);
        this.bus=this.ctx.createGain();this.bus.connect(this.music);this.gain.gain.value=this.muted?0:1.6;
        this.next=this.ctx.currentTime+.04;
      }
      if(this.ctx.state!=='running')await this.ctx.resume();
      this.decodeEffects();this.tick();
    }catch{/* Missing or denied audio never blocks the game. */}
  }
  setMuted(value){this.muted=value;this.saveMuted(value);if(this.gain)this.gain.gain.setTargetAtTime(value?0:1.6,this.ctx.currentTime,.035);}
  setMode(mode){
    if(this.mode===mode)return;this.mode=mode;this.bar=0;
    if(this.ctx){
      const old=this.bus,at=this.ctx.currentTime;old.gain.setTargetAtTime(0,at,.09);
      this.bus=this.ctx.createGain();this.bus.gain.value=0;this.bus.connect(this.music);this.bus.gain.setTargetAtTime(1,at,.12);
      this.next=at+.04;
    }
  }
  tick(){
    if(!this.ctx||this.ctx.state!=='running')return;
    if(this.next<this.ctx.currentTime-.2)this.next=this.ctx.currentTime+.03;
    while(this.next<this.ctx.currentTime+.15)this.next+=composeBar(this.ctx,this.bus,this.noise,this.mode,this.bar++,this.next);
  }
  async effect(key,{volume=.65,delay=0,duck=false}={}){
    if(!this.ctx||this.ctx.state!=='running')return;
    const requested=this.ctx.currentTime+delay;
    await this.decodeEffects();
    const buffer=this.buffers[key];
    // Do not replay a delayed effect when returning from another tab.
    if(!buffer||this.ctx.state!=='running'||document.hidden||this.ctx.currentTime-requested>.3)return;
    const at=Math.max(requested,this.ctx.currentTime+.005),source=this.ctx.createBufferSource(),level=this.ctx.createGain();
    source.buffer=buffer;level.gain.value=volume;source.connect(level);level.connect(this.gain);
    if(duck){
      const gain=this.music.gain;gain.cancelScheduledValues(at);gain.setTargetAtTime(.3,at,.025);
      gain.setTargetAtTime(1,at+buffer.duration-.12,.22);
    }
    source.onended=()=>{source.disconnect();level.disconnect();};source.start(at);
  }
  horn(){if(this.ctx?.state==='running'){this.horns++;this.effect('horn',{volume:.55,duck:true});}}
  ticket(direction,delay=0){this.unlock().then(()=>this.effect(direction==='in'?'ticketIn':'ticketOut',{volume:.7,delay}));}
  cue(kind){
    if(!this.ctx||this.ctx.state!=='running')return;
    if(kind==='finish'){this.horn();return;}
    const notes={place:[76],success:[72,76,79],error:[43,40],warning:[74]}[kind]||[];
    notes.forEach((n,i)=>voice(this.ctx,this.gain,n,this.ctx.currentTime+i*.09,.20,kind==='place'?.045:.09));
  }
  pause(){this.ctx?.suspend().catch(()=>{});}
}
