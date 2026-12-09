// Chiptune sound effects synthesised with Web Audio: no audio files. Browsers keep audio locked
// until the first click or key press on the page, so `unlock` resumes the context on that gesture.
// M toggles mute anywhere; the choice is remembered.

type Wave=OscillatorType;
let ctx:AudioContext|null=null,master:GainNode|null=null,noiseBuffer:AudioBuffer|null=null;
const MUTE_KEY='bloomkeepers-muted';
let muted=(()=>{try{return localStorage.getItem(MUTE_KEY)==='1'}catch{return false}})();
const listeners=new Set<(m:boolean)=>void>();

function audio(){
 if(typeof window==='undefined'||typeof AudioContext==='undefined')return null;
 if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.gain.value=muted?0:.32;master.connect(ctx.destination);
  noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
 return ctx;
}
export function unlock(){const a=audio();if(a&&a.state==='suspended')void a.resume();}
if(typeof window!=='undefined'){
 for(const ev of ['pointerdown','keydown'])window.addEventListener(ev,unlock,{capture:true});
 window.addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat)setMuted(!muted);});
}
export const isMuted=()=>muted;
export function setMuted(m:boolean){muted=m;try{localStorage.setItem(MUTE_KEY,m?'1':'0')}catch{/* ignore */}if(master&&ctx)master.gain.setTargetAtTime(m?0:.32,ctx.currentTime,.02);listeners.forEach(f=>f(m));if(!m)play('select');}
export function onMuteChange(f:(m:boolean)=>void){listeners.add(f);return()=>{listeners.delete(f)};}

/** One oscillator note with a fast attack and exponential release; `to` slides the pitch. */
function tone(freq:number,dur:number,{wave='square' as Wave,vol=.5,to=0,at=0,vibrato=0}={}){
 const a=audio();if(!a||!master||muted||a.state!=='running')return;const t=a.currentTime+at;
 const o=a.createOscillator(),g=a.createGain();o.type=wave;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
 if(vibrato){const l=a.createOscillator(),lg=a.createGain();l.frequency.value=vibrato;lg.gain.value=freq*.03;l.connect(lg).connect(o.frequency);l.start(t);l.stop(t+dur);}
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g).connect(master);o.start(t);o.stop(t+dur+.02);
}
/** Filtered white noise: explosions, swipes, hits. */
function noise(dur:number,{vol=.5,freq=1200,to=0,type='lowpass' as BiquadFilterType,at=0}={}){
 const a=audio();if(!a||!master||!noiseBuffer||muted||a.state!=='running')return;const t=a.currentTime+at;
 const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=noiseBuffer;f.type=type;f.frequency.setValueAtTime(freq,t);if(to)f.frequency.exponentialRampToValueAtTime(to,t+dur);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f).connect(g).connect(master);s.start(t);s.stop(t+dur+.02);
}
const notes=(list:number[],step:number,opts:Parameters<typeof tone>[2]={},len=step*1.2)=>list.forEach((f,i)=>tone(f,len,{...opts,at:(opts?.at??0)+i*step}));

const C5=523.25,E5=659.25,G5=783.99,C6=1046.5,E6=1318.5,G4=392,E4=329.63,C4=261.63;
const sounds={
 move:()=>tone(880,.05,{vol:.25}),
 select:()=>notes([988,1319],.07,{vol:.35}),
 launch:()=>{tone(180,.7,{wave:'sawtooth',to:1400,vol:.28});noise(.7,{freq:400,to:6000,type:'bandpass',vol:.25});},
 back:()=>tone(660,.12,{to:300,vol:.3}),
 ready:()=>tone(440,.14,{vol:.35}),
 go:()=>tone(880,.32,{vol:.4}),
 score:()=>notes([C6,G5*2],.06,{vol:.25}),
 hit:()=>tone(520,.06,{vol:.35}),
 smash:()=>{tone(700,.18,{to:1800,vol:.35});noise(.12,{freq:3000,vol:.3});},
 point:()=>notes([C5,E5,G5],.07,{wave:'triangle',vol:.45}),
 lostPoint:()=>tone(330,.3,{wave:'sawtooth',to:110,vol:.3}),
 shoot:()=>tone(1400,.09,{to:280,vol:.22}),
 explode:()=>{noise(.45,{freq:2400,to:120,vol:.6});tone(120,.3,{wave:'triangle',to:40,vol:.4});},
 hurt:()=>{tone(320,.28,{wave:'sawtooth',to:70,vol:.4});noise(.2,{freq:900,vol:.3});},
 pickup:()=>notes([E6,G5*2],.05,{vol:.25}),
 pulse:()=>tone(180,.3,{wave:'sine',to:1100,vol:.45}),
 deliver:()=>notes([C5,E5,G5,C6],.06,{vol:.3}),
 step:()=>tone(240,.03,{wave:'triangle',vol:.3}),
 switch:()=>notes([440,660],.05,{vol:.25}),
 whistle:()=>tone(2100,.35,{wave:'sine',vol:.25,vibrato:30}),
 snap:()=>{noise(.06,{freq:1500,vol:.4});tone(200,.06,{vol:.25});},
 throw:()=>noise(.25,{freq:600,to:2400,type:'bandpass',vol:.3}),
 catch:()=>tone(660,.08,{vol:.3}),
 tackle:()=>{noise(.18,{freq:500,vol:.55});tone(110,.15,{wave:'triangle',vol:.4});},
 touchdown:()=>notes([C5,E5,G5,C6,G5,C6],.09,{vol:.35}),
 slash:()=>noise(.13,{freq:2600,to:900,type:'bandpass',vol:.45}),
 cast:()=>tone(500,.2,{wave:'triangle',to:1200,vol:.25}),
 impact:()=>{noise(.1,{freq:1800,vol:.4});tone(160,.08,{vol:.3});},
 block:()=>{tone(1800,.08,{wave:'triangle',vol:.3});noise(.06,{freq:4000,type:'highpass',vol:.25});},
 shield:()=>tone(300,.35,{wave:'sine',to:900,vol:.3}),
 heal:()=>notes([E5,G5,C6],.06,{wave:'sine',vol:.3}),
 slam:()=>{noise(.5,{freq:800,to:80,vol:.6});tone(70,.4,{wave:'triangle',to:35,vol:.5});},
 bossDie:()=>{noise(1.2,{freq:3000,to:100,vol:.55});tone(400,1.2,{wave:'sawtooth',to:50,vol:.3});notes([C5,E5,G5,C6,E6],.11,{wave:'triangle',vol:.35,at:1.3},.5);},
 win:()=>{notes([C5,E5,G5],.11,{vol:.35});tone(C6,.6,{vol:.35,at:.33});tone(E6,.6,{wave:'triangle',vol:.25,at:.33});},
 lose:()=>{notes([G4,E4],.18,{wave:'sawtooth',vol:.3});tone(C4,.7,{wave:'sawtooth',to:C4*.7,vol:.3,at:.36});},
};
export type Sound=keyof typeof sounds;
export function play(name:Sound){try{sounds[name]();}catch{/* audio is decoration; never break the game */}}
