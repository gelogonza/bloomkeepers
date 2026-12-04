// Games that need only one stick axis plus Attack (blue / F). Defend (white-green / G) exits.
// They read whichever axis is moving, so they work however the stick is mounted.
import {useEffect,useRef,useState} from 'react';
import {KeyboardInput,RemoteInput,combine,controllerUrl} from '../input';
import {idle,type Input} from '../game';

export type OneAxisId='volley'|'lantern';
export const W=16,H=9;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const random=(a:number,b:number)=>a+Math.random()*(b-a);
/** The stronger of the two axes; positive = down/right. */
export const axisOf=(input:Input)=>Math.abs(input.y)>=Math.abs(input.x)?input.y:input.x;

type Phase='ready'|'playing'|'over'|'won';

// ---------- Seed Volley: paddle duel against the grove spirit ----------
export const VOLLEY_TARGET=5;
export const PADDLE_HALF=1.25;
const PADDLE_X=[0.9,W-0.9] as const;
export interface VolleyState{phase:Phase;you:number;cpu:number;ball:{x:number;y:number;vx:number;vy:number};points:[number,number];serve:number;swing:number;cooldown:number;flash:number;rally:number;best:number}
export function createVolley():VolleyState{return {phase:'ready',you:H/2,cpu:H/2,ball:{x:W/2,y:H/2,vx:0,vy:0},points:[0,0],serve:.8,swing:0,cooldown:0,flash:0,rally:0,best:0};}
function serveBall(s:VolleyState,towardYou:boolean){const speed=7;s.ball={x:W/2,y:random(2.5,H-2.5),vx:towardYou?-speed:speed,vy:random(-2.5,2.5)};s.rally=0;}
export function stepVolley(s:VolleyState,input:Input,dt:number){
 if(s.phase!=='playing')return;dt=clamp(dt,0,.05);
 s.cooldown=Math.max(0,s.cooldown-dt);s.swing=Math.max(0,s.swing-dt);s.flash=Math.max(0,s.flash-dt);
 if(input.attack&&s.cooldown===0){s.swing=.28;s.cooldown=.6;}
 s.you=clamp(s.you+axisOf(input)*9*dt,PADDLE_HALF,H-PADDLE_HALF);
 // The spirit tracks the ball only while it is coming its way, and gets quicker as you score.
 const cpuSpeed=4.6+s.points[0]*.45,target=s.ball.vx>0?s.ball.y:H/2;
 s.cpu=clamp(s.cpu+clamp(target-s.cpu,-cpuSpeed*dt,cpuSpeed*dt),PADDLE_HALF,H-PADDLE_HALF);
 if(s.serve>0){s.serve-=dt;if(s.serve<=0)serveBall(s,s.points[1]>s.points[0]);return;}
 const b=s.ball;b.x+=b.vx*dt;b.y+=b.vy*dt;
 if(b.y<.25){b.y=.25;b.vy=Math.abs(b.vy);}if(b.y>H-.25){b.y=H-.25;b.vy=-Math.abs(b.vy);}
 const hit=(paddleY:number,side:0|1)=>{const speed=Math.min(16,Math.hypot(b.vx,b.vy)+.45);const offset=clamp((b.y-paddleY)/PADDLE_HALF,-1,1);let out=speed;if(side===0&&s.swing>0){out=Math.min(19,speed*1.45);s.flash=.35;s.swing=0;}b.vx=(side===0?1:-1)*out*Math.cos(offset*.9);b.vy=out*Math.sin(offset*.9);b.x=side===0?PADDLE_X[0]+.3:PADDLE_X[1]-.3;s.rally++;s.best=Math.max(s.best,s.rally);};
 if(b.vx<0&&b.x<=PADDLE_X[0]+.3&&b.x>PADDLE_X[0]-.4&&Math.abs(b.y-s.you)<=PADDLE_HALF+.25)hit(s.you,0);
 if(b.vx>0&&b.x>=PADDLE_X[1]-.3&&b.x<PADDLE_X[1]+.4&&Math.abs(b.y-s.cpu)<=PADDLE_HALF+.25)hit(s.cpu,1);
 if(b.x<-.5||b.x>W+.5){const youScored=b.x>W;s.points[youScored?0:1]++;b.vx=b.vy=0;b.x=W/2;b.y=H/2;
  if(s.points[0]>=VOLLEY_TARGET)s.phase='won';else if(s.points[1]>=VOLLEY_TARGET)s.phase='over';else s.serve=.9;}
}

// ---------- Lantern Run: steer through the night garden ----------
export const LANTERN_TIME=60;
const LANTERN_X=3;
export interface Thing{x:number;y:number;r:number;kind:'thorn'|'firefly'}
export interface LanternState{phase:Phase;y:number;time:number;score:number;combo:number;hp:number;things:Thing[];spawn:number;cooldown:number;pulse:number;hurt:number;best:number}
export function createLantern():LanternState{return {phase:'ready',y:H/2,time:LANTERN_TIME,score:0,combo:0,hp:3,things:[],spawn:.5,cooldown:0,pulse:0,hurt:0,best:0};}
export const PULSE_COOLDOWN=2.5;
export function stepLantern(s:LanternState,input:Input,dt:number){
 if(s.phase!=='playing')return;dt=clamp(dt,0,.05);
 s.time=Math.max(0,s.time-dt);s.cooldown=Math.max(0,s.cooldown-dt);s.pulse=Math.max(0,s.pulse-dt);s.hurt=Math.max(0,s.hurt-dt);
 s.y=clamp(s.y+axisOf(input)*7.5*dt,.6,H-.6);
 const elapsed=LANTERN_TIME-s.time,speed=4.2+elapsed*.07;
 s.spawn-=dt;if(s.spawn<=0){const thorn=Math.random()<.55+elapsed*.004;s.things.push({x:W+1,y:random(.7,H-.7),r:thorn?random(.45,.85):.32,kind:thorn?'thorn':'firefly'});s.spawn=random(.35,.75)*Math.max(.55,1-elapsed/120);}
 if(input.attack&&s.cooldown===0){s.cooldown=PULSE_COOLDOWN;s.pulse=.35;for(const t of s.things)if(t.kind==='thorn'&&t.x>LANTERN_X-.5&&t.x<LANTERN_X+4.5&&Math.abs(t.y-s.y)<2.2){t.x=-10;s.score+=5;}}
 for(const t of s.things){t.x-=speed*dt*(t.kind==='firefly'?.85:1);
  if(t.x>-5&&Math.hypot(t.x-LANTERN_X,t.y-s.y)<t.r+.45){
   if(t.kind==='firefly'){s.combo++;s.score+=10*Math.min(s.combo,5);t.x=-10;}
   else if(s.hurt===0){s.hp--;s.combo=0;s.hurt=1;t.x=-10;}
  }}
 s.things=s.things.filter(t=>t.x>-2);
 if(s.hp<=0||s.time===0){s.phase=s.hp<=0?'over':'won';s.best=Math.max(s.best,s.score);}
}

// ---------- Rendering ----------
type AnyState=VolleyState|LanternState;
function draw(ctx:CanvasRenderingContext2D,id:OneAxisId,s:AnyState,t:number){
 const {width:cw,height:ch}=ctx.canvas,scale=Math.min(cw/W,ch/H),ox=(cw-W*scale)/2,oy=(ch-H*scale)/2;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=id==='volley'?'#0f2222':'#0a1326';ctx.fillRect(0,0,cw,ch);
 ctx.setTransform(scale,0,0,scale,ox,oy);ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
 const glow=(color:string,blur:number)=>{ctx.shadowColor=color;ctx.shadowBlur=blur*scale;};
 const circle=(x:number,y:number,r:number,fill:string)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();};
 if(id==='volley'){
  const v=s as VolleyState;
  ctx.fillStyle='#132a2a';ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#2f5a4f';ctx.lineWidth=.06;ctx.setLineDash([.3,.3]);ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2,H);ctx.stroke();ctx.setLineDash([]);
  ctx.font='bold 2.4px Georgia, serif';ctx.textAlign='center';ctx.fillStyle='#2f5a4f';ctx.fillText(String(v.points[0]),W/2-2,2.8);ctx.fillText(String(v.points[1]),W/2+2,2.8);
  glow(v.swing>0?'#8fd3ff':'#f5d79d',v.swing>0?.9:.4);ctx.fillStyle=v.swing>0?'#bfe6ff':'#f5d79d';ctx.fillRect(PADDLE_X[0]-.2,v.you-PADDLE_HALF,.4,PADDLE_HALF*2);
  glow('#d48fd0',.4);ctx.fillStyle='#d9a6d6';ctx.fillRect(PADDLE_X[1]-.2,v.cpu-PADDLE_HALF,.4,PADDLE_HALF*2);
  glow(v.flash>0?'#ffffff':'#c8f0a0',v.flash>0?1.2:.6);circle(v.ball.x,v.ball.y,.28,v.flash>0?'#ffffff':'#d6f5b0');
 }else{
  const l=s as LanternState;
  ctx.fillStyle='#0d1830';ctx.fillRect(0,0,W,H);
  ctx.shadowBlur=0;for(let i=0;i<40;i++){const x=((i*7.3-t*.6*(1+i%3))%W+W)%W,y=(i*3.7)%H;circle(x,y,.03+(i%3)*.015,'#6f86a8');}
  for(const th of l.things){if(th.kind==='thorn'){glow('#000',0);ctx.fillStyle='#6b3a4a';ctx.beginPath();for(let k=0;k<8;k++){const a=k/8*Math.PI*2+t*.8,r=k%2?th.r*.45:th.r;ctx.lineTo(th.x+Math.cos(a)*r,th.y+Math.sin(a)*r);}ctx.closePath();ctx.fill();}
   else{glow('#ffe89b',.7);circle(th.x,th.y+Math.sin(t*4+th.y)*.08,th.r*.7,'#ffe89b');}}
  if(l.pulse>0){ctx.shadowBlur=0;ctx.strokeStyle=`rgba(143,211,255,${l.pulse/.35})`;ctx.lineWidth=.12;ctx.beginPath();ctx.arc(LANTERN_X,l.y,1+(.35-l.pulse)*12,-.9,.9);ctx.stroke();}
  const blink=l.hurt>0&&Math.floor(t*12)%2===0;
  if(!blink){glow('#ffc970',1.1);circle(LANTERN_X,l.y,.45,'#ffd98a');ctx.shadowBlur=0;ctx.fillStyle='#5a4630';ctx.fillRect(LANTERN_X-.18,l.y-.68,.36,.16);}
 }
 ctx.shadowBlur=0;ctx.restore();
}

const games:Record<OneAxisId,{name:string;intro:string;control:string;create:()=>AnyState;step:(s:never,i:Input,dt:number)=>void}>={
 volley:{name:'Seed Volley',intro:`Bat the seed past the grove spirit. Press blue just before the seed reaches you to smash it back faster. First to ${VOLLEY_TARGET} wins.`,control:'Stick up/down (W/S) move · Blue (F) smash · White/Green (G) exits',create:createVolley,step:stepVolley as never},
 lantern:{name:'Lantern Run',intro:`Steer the lantern through the night garden for ${LANTERN_TIME} seconds. Collect fireflies in a row for a bigger combo, and press blue to pulse away thorns ahead. Three thorn hits ends the run.`,control:'Stick up/down (W/S) steer · Blue (F) pulse · White/Green (G) exits',create:createLantern,step:stepLantern as never},
};
export const oneAxisInfo=games;

export function OneAxisGame({id,onExit}:{id:OneAxisId;onExit:()=>void}){
 const game=games[id];const state=useRef<AnyState>(game.create());const canvas=useRef<HTMLCanvasElement>(null);const [,render]=useState(0);const [status,setStatus]=useState('connecting');
 const key=`bloomkeepers-${id}-best`;
 const restart=()=>{const best=state.current.best;state.current=game.create();state.current.best=best;state.current.phase='playing';render(v=>v+1);};
 useEffect(()=>{
  const keyboard=new KeyboardInput(),remote=new RemoteInput(controllerUrl());
  try{state.current.best=Number(localStorage.getItem(key))||0;}catch{/* Storage may be disabled. */}
  let raf=0,last=0,lastAttack=false,lastDefend=false,lastPaint=0,lastPhase=state.current.phase,first=true;
  const loop=(now:number)=>{
   const pad=remote.read(0,now),input=combine(keyboard.read(0),pad);
   // A controller button still held from the menu press must not also start or exit the game.
   if(first){lastAttack=pad.attack;lastDefend=pad.defend;first=false;}
   if(input.defend&&!lastDefend){onExit();return;}lastDefend=input.defend;
   if(state.current.phase!=='playing'&&input.attack&&!lastAttack)restart();
   lastAttack=input.attack;
   game.step(state.current as never,input,(now-(last||now))/1000);last=now;
   const s=state.current;if(s.phase!==lastPhase){lastPhase=s.phase;if(s.phase==='over'||s.phase==='won'){try{localStorage.setItem(key,String(s.best));}catch{/* ignore */}}render(v=>v+1);}
   const c=canvas.current;if(c){const dpr=window.devicePixelRatio||1,w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}const ctx=c.getContext('2d');if(ctx)draw(ctx,id,s,now/1000);}
   if(now-lastPaint>200){setStatus(remote.status);render(v=>v+1);lastPaint=now;}
   raf=requestAnimationFrame(loop);
  };
  raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);keyboard.dispose();remote.dispose();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[id]);
 const s=state.current;
 const hud=id==='volley'?(()=>{const v=s as VolleyState;return {left:`RALLY ${v.rally}`,mid:`YOU ${v.points[0]} · ${v.points[1]} SPIRIT`,right:`LONGEST RALLY ${v.best}`,score:v.points[0]};})():(()=>{const l=s as LanternState;return {left:`LIGHT ${'♥'.repeat(Math.max(0,l.hp))} · PULSE ${l.cooldown===0?'READY':Math.ceil(l.cooldown)+'s'}`,mid:`SCORE ${l.score}`,right:`${Math.ceil(l.time)}s · BEST ${l.best}`,score:l.score};})();
 const ending=id==='volley'?(s.phase==='won'?['YOU WIN','The spirit bows.']:['ROUND OVER','The spirit takes this one.']):(s.phase==='won'?['DAWN REACHED',`Score ${hud.score}`]:['LANTERN OUT',`Score ${hud.score}`]);
 return <main className={`mini-game mini-${id}`} data-game={id} data-phase={s.phase} data-score={hud.score}>
  <header className="mini-header"><button className="quiet" onClick={onExit}>← Arcade</button><div><small>UP / DOWN + ONE BUTTON</small><h1>{game.name}</h1></div><span className={`status-pill ${status==='connected'?'on':''}`}>{status==='connected'?'CONTROLLER CONNECTED':'CONTROLLER '+status.toUpperCase()}</span></header>
  <section className="mini-stage"><canvas ref={canvas} aria-label={`${game.name} playfield`}/></section>
  <div className="mini-hud"><span>{hud.left}</span><strong>{hud.mid}</strong><span>{hud.right}</span></div>
  <p className="mini-controls">{game.control}</p>
  {s.phase!=='playing'&&<div className="mini-overlay"><span className="arcade-kicker">{s.phase==='ready'?'READY':ending[0]}</span><h2>{s.phase==='ready'?game.name:ending[1]}</h2><p>{s.phase==='ready'?game.intro:'Press blue to play again, or white/green to go back.'}</p><button className="primary" onClick={restart}>{s.phase==='ready'?'Start round':'Play again'} ↗</button><p className="overlay-hint"><span className="btn-dot blue"/> Blue / F to {s.phase==='ready'?'start':'retry'} · <span className="btn-dot wg"/> White-Green / G to exit</p></div>}
 </main>;
}
