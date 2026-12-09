// Games that need only one stick axis plus Attack (blue / F). Defend (white / G) exits.
// They read whichever axis is moving, so they work however the stick is mounted.
import {useEffect,useRef,useState} from 'react';
import {KeyboardInput,RemoteInput,combine,controllerUrl,readGamepad,stickSmoother} from '../input';
import {idle,type Input} from '../game';
import {COUNTDOWN_MS,GameFrame,showDeck} from './GameFrame';
import {play} from '../sfx';

/** Sounds for whatever changed during one step. */
function sfxDiff(id:OneAxisId,a:Snapshot,s:AnyState){
 if(id==='volley'){const v=s as VolleyState;if(v.points[0]>a.p0)play('point');else if(v.points[1]>a.p1)play('lostPoint');else if(v.flash>0&&a.flash<=0)play('smash');else if(v.rally!==a.rally&&v.rally>0)play('hit');}
 else{const l=s as LanternState;if(l.hp<a.hp)play('hurt');if(l.combo>a.combo)play('pickup');if(l.pulse>0&&a.pulse<=0)play('pulse');if(l.score>a.score&&l.combo===a.combo&&l.hp===a.hp)play('explode');}
}
type Snapshot={p0:number;p1:number;flash:number;rally:number;hp:number;combo:number;pulse:number;score:number};
const snap=(s:AnyState):Snapshot=>{const v=s as VolleyState,l=s as LanternState;return {p0:v.points?.[0]??0,p1:v.points?.[1]??0,flash:v.flash??0,rally:v.rally??0,hp:l.hp??0,combo:l.combo??0,pulse:l.pulse??0,score:l.score??0};};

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
// Drawn into a small fixed-size buffer and scaled up with nearest-neighbour, so it reads as pixels.
const PX=20;
type AnyState=VolleyState|LanternState;
const NEON={ink:'#0d0221',night:'#1a0b3d',pink:'#ff2e88',cyan:'#21e6ff',yellow:'#ffd60a',orange:'#ff7b00',lime:'#7cff4f'};
function draw(ctx:CanvasRenderingContext2D,id:OneAxisId,s:AnyState,t:number){
 ctx.setTransform(PX,0,0,PX,0,0);ctx.imageSmoothingEnabled=false;
 const px=1/PX;
 const glow=(color:string,blur:number)=>{ctx.shadowColor=color;ctx.shadowBlur=blur*PX;};
 const circle=(x:number,y:number,r:number,fill:string)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();};
 const text=(str:string,x:number,y:number,size:number,fill:string,shadow?:string)=>{ctx.font=`${size}px "Press Start 2P", monospace`;ctx.textAlign='center';ctx.textBaseline='middle';if(shadow){ctx.fillStyle=shadow;ctx.fillText(str,x+size*.12,y+size*.12);}ctx.fillStyle=fill;ctx.fillText(str,x,y);};
 ctx.shadowBlur=0;
 if(id==='volley'){
  const v=s as VolleyState;
  ctx.fillStyle=NEON.ink;ctx.fillRect(0,0,W,H);
  // Court: faint pixel grid, a dashed centre net and a border.
  ctx.fillStyle='#ffffff08';for(let x=0;x<W;x++)ctx.fillRect(x,0,px,H);for(let y=0;y<H;y++)ctx.fillRect(0,y,W,px);
  ctx.fillStyle=NEON.pink+'88';for(let y=.15;y<H;y+=.6)ctx.fillRect(W/2-.05,y,.1,.3);
  ctx.fillStyle=NEON.pink+'55';ctx.fillRect(0,0,W,.1);ctx.fillRect(0,H-.1,W,.1);
  text(String(v.points[0]),W/2-2,1.6,1.6,NEON.yellow+'cc',NEON.pink+'88');text(String(v.points[1]),W/2+2,1.6,1.6,NEON.cyan+'99');
  // Ball trail.
  if(v.ball.vx||v.ball.vy)for(let k=1;k<=4;k++){ctx.fillStyle=`rgba(255,246,224,${.18-k*.035})`;const r=.26-k*.03;ctx.fillRect(v.ball.x-v.ball.vx*k*.018-r,v.ball.y-v.ball.vy*k*.018-r,r*2,r*2);}
  glow(v.swing>0?NEON.cyan:NEON.yellow,v.swing>0?.8:.35);ctx.fillStyle=v.swing>0?'#bff8ff':NEON.yellow;ctx.fillRect(PADDLE_X[0]-.2,v.you-PADDLE_HALF,.4,PADDLE_HALF*2);
  glow(NEON.pink,.35);ctx.fillStyle=NEON.pink;ctx.fillRect(PADDLE_X[1]-.2,v.cpu-PADDLE_HALF,.4,PADDLE_HALF*2);
  glow(v.flash>0?'#fff':NEON.lime,v.flash>0?1:.5);ctx.fillStyle=v.flash>0?'#ffffff':'#e6ffd6';ctx.fillRect(v.ball.x-.26,v.ball.y-.26,.52,.52);
  ctx.shadowBlur=0;if(v.flash>0)text('SMASH!',PADDLE_X[0]+2.6,v.you-1.4,.55,NEON.cyan,NEON.ink);
 }else{
  const l=s as LanternState;
  const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,NEON.ink);sky.addColorStop(1,NEON.night);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  // Three layers of parallax stars, square like old hardware.
  for(let i=0;i<48;i++){const layer=i%3,x=((i*7.3-t*.5*(1+layer))%W+W)%W,y=(i*3.7)%H,sz=(layer+1)*px;ctx.fillStyle=['#3a2a6a','#5e4c9a','#a99bc9'][layer];ctx.fillRect(x,y,sz,sz);}
  // Hills scrolling along the bottom.
  ctx.fillStyle='#2a0a5e';for(let x=0;x<=W;x+=.5){const h=.6+Math.sin((x+t*1.2)*.7)*.25+Math.sin((x+t*1.2)*1.9)*.1;ctx.fillRect(x,H-h,.5,h);}
  for(const th of l.things){if(th.kind==='thorn'){glow(NEON.pink,.3);ctx.fillStyle='#c41f6a';ctx.beginPath();for(let k=0;k<8;k++){const a=k/8*Math.PI*2+t*.8,r=k%2?th.r*.45:th.r;ctx.lineTo(th.x+Math.cos(a)*r,th.y+Math.sin(a)*r);}ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=NEON.pink;ctx.fillRect(th.x-.08,th.y-.08,.16,.16);}
   else{glow(NEON.yellow,.6);const r=th.r*.6,y=th.y+Math.sin(t*4+th.y)*.08;ctx.fillStyle=NEON.yellow;ctx.fillRect(th.x-r,y-r,r*2,r*2);}}
  ctx.shadowBlur=0;
  if(l.pulse>0){ctx.strokeStyle=`rgba(33,230,255,${l.pulse/.35})`;ctx.lineWidth=.15;ctx.beginPath();ctx.arc(LANTERN_X,l.y,1+(.35-l.pulse)*12,-.9,.9);ctx.stroke();}
  const blink=l.hurt>0&&Math.floor(t*12)%2===0;
  if(!blink){glow(NEON.orange,1);circle(LANTERN_X,l.y,.45,'#ffd98a');ctx.shadowBlur=0;ctx.fillStyle='#fff6e0';ctx.fillRect(LANTERN_X-.15,l.y-.15,.3,.3);ctx.fillStyle='#5a2a10';ctx.fillRect(LANTERN_X-.2,l.y-.7,.4,.18);}
  if(l.combo>1)text(`x${Math.min(l.combo,5)}`,LANTERN_X,l.y-1.1,.5,NEON.yellow,NEON.ink);
 }
 ctx.shadowBlur=0;
}

const games:Record<OneAxisId,{name:string;kicker:string;intro:string;control:string;create:()=>AnyState;step:(s:never,i:Input,dt:number)=>void}>={
 volley:{name:'Seed Volley',kicker:'DUEL · FIRST TO 5',intro:`Bat the seed past the grove spirit. Press blue just before the seed reaches you to smash it back faster. First to ${VOLLEY_TARGET} wins.`,control:'STICK ▲▼ (W/S) MOVE · BLUE (F) SMASH · WHITE (G) EXIT',create:createVolley,step:stepVolley as never},
 lantern:{name:'Lantern Run',kicker:'SURVIVAL · 60 SECONDS',intro:`Steer the lantern through the night garden for ${LANTERN_TIME} seconds. Collect fireflies in a row for a bigger combo, and press blue to pulse away thorns ahead. Three thorn hits ends the run.`,control:'STICK ▲▼ (W/S) STEER · BLUE (F) PULSE · WHITE (G) EXIT',create:createLantern,step:stepLantern as never},
};
export const oneAxisInfo=games;

export function OneAxisGame({id,onExit}:{id:OneAxisId;onExit:()=>void}){
 const game=games[id];const state=useRef<AnyState>(game.create());const canvas=useRef<HTMLCanvasElement>(null);const [,render]=useState(0);const [status,setStatus]=useState('connecting');
 const [runId,setRunId]=useState(0);const startAt=useRef(0);
 const key=`bloomkeepers-${id}-best`;
 const restart=()=>{const best=state.current.best;state.current=game.create();state.current.best=best;state.current.phase='playing';startAt.current=performance.now()+COUNTDOWN_MS;setRunId(r=>r+1);render(v=>v+1);};
 useEffect(()=>{
  const keyboard=new KeyboardInput(),remote=new RemoteInput(controllerUrl()),smooth=stickSmoother();
  const buffer=document.createElement('canvas');buffer.width=W*PX;buffer.height=H*PX;
  try{state.current.best=Number(localStorage.getItem(key))||0;}catch{/* Storage may be disabled. */}
  let raf=0,last=0,lastAttack=false,lastDefend=false,lastPaint=0,lastPhase=state.current.phase,first=true;
  const loop=(now:number)=>{
   const pad=remote.read(0,now),input=smooth(combine(keyboard.read(0),pad),now);
   // A controller button still held from the menu press must not also start or exit the game.
   if(first){const held=combine(pad,readGamepad(0));lastAttack=held.attack;lastDefend=held.defend;first=false;}showDeck(input);
   if(input.defend&&!lastDefend){onExit();return;}lastDefend=input.defend;
   if(state.current.phase!=='playing'&&input.attack&&!lastAttack)restart();
   lastAttack=input.attack;
   if(now>=startAt.current){const before=snap(state.current);game.step(state.current as never,input,(now-(last||now))/1000);sfxDiff(id,before,state.current);}last=now;
   const s=state.current;if(s.phase!==lastPhase){lastPhase=s.phase;if(s.phase==='over'||s.phase==='won'){try{localStorage.setItem(key,String(s.best));}catch{/* ignore */}}render(v=>v+1);}
   const b=buffer.getContext('2d'),c=canvas.current;
   if(b&&c){draw(b,id,s,now/1000);const dpr=window.devicePixelRatio||1,w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    const ctx=c.getContext('2d');if(ctx){ctx.imageSmoothingEnabled=false;ctx.fillStyle=NEON.ink;ctx.fillRect(0,0,w,h);const k=Math.min(w/buffer.width,h/buffer.height);ctx.drawImage(buffer,Math.round((w-buffer.width*k)/2),Math.round((h-buffer.height*k)/2),Math.round(buffer.width*k),Math.round(buffer.height*k));}}
   if(now-lastPaint>200){setStatus(remote.status);render(v=>v+1);lastPaint=now;}
   raf=requestAnimationFrame(loop);
  };
  raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);keyboard.dispose();remote.dispose();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[id]);
 const s=state.current;
 const hud=id==='volley'?(()=>{const v=s as VolleyState;return {left:`RALLY ${v.rally}`,mid:`${v.points[0]} – ${v.points[1]}`,right:`BEST RALLY ${v.best}`,score:v.points[0]};})():(()=>{const l=s as LanternState;return {left:<><span className="hud-glyph">{'♥'.repeat(Math.max(0,l.hp))}<span className="hud-dim">{'♥'.repeat(3-Math.max(0,l.hp))}</span></span>&nbsp;PULSE {l.cooldown===0?'READY':Math.ceil(l.cooldown)+'s'}</>,mid:String(l.score).padStart(5,'0'),right:`TIME ${Math.ceil(l.time)} · HI ${l.best}`,score:l.score};})();
 const ending=id==='volley'?(s.phase==='won'?['YOU WIN','The spirit bows.','YOU WIN!']:['GAME OVER','The spirit takes this one.','YOU LOST']):(s.phase==='won'?['DAWN REACHED',`Score ${hud.score}`,'DAWN!']:['GAME OVER',`Score ${hud.score}`,'GAME OVER']);
 const hits=id==='volley'?(s as VolleyState).points[0]+(s as VolleyState).points[1]:3-(s as LanternState).hp;
 const ready=s.phase==='ready';
 return <GameFrame id={id} title={game.name} kicker={game.kicker} status={status} runId={runId} onExit={onExit} controls={game.control}
  data={{phase:s.phase,score:hud.score}} hud={hud} shake={hits} scoreKey={hud.score}
  card={s.phase==='playing'?null:{ready,banner:ready?undefined:{text:ending[2],win:s.phase==='won'},kicker:ready?'INSERT COIN':ending[0],title:ready?game.name:ending[1],body:ready?game.intro:'Press blue to play again, or white to go back.',action:ready?'Start round':'Play again',onAction:restart}}>
  <canvas ref={canvas} className="pixel-canvas" aria-label={`${game.name} playfield`}/>
 </GameFrame>;
}
