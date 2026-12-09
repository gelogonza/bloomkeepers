// Gridiron Grove: a retro top-down football game. You play offense; the Thornbacks' drives are simulated.
// Stick moves the quarterback. Hold blue to aim (stick moves the target), release to throw.
// After a catch the stick runs and blue is a speed burst. Green kicks a field goal. White exits.
import {useEffect,useRef,useState} from 'react';
import {KeyboardInput,RemoteInput,combine,controllerUrl,readGamepad,stickSmoother} from '../input';
import type {Input} from '../game';
import {COUNTDOWN_MS,GameFrame,showDeck} from './GameFrame';
import {play as sfx} from '../sfx';

export const FIELD_W=30;           // sideline to sideline, yards (compressed for the screen)
export const GOAL=100;             // opponent goal line; the end zone runs to 110
export const DRIVES=4;
const VIEW_W=48,PX=8;              // visible yards across, and low-res pixels per yard
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);

type Pt={x:number;y:number};
export type Receiver=Pt&{route:Pt[];leg:number};
export type Defender=Pt&{role:'cover'|'rush'|'safety';mark:number};
type Play='pre'|'live'|'air'|'run'|'dead';
export interface GridState{
 phase:'ready'|'playing'|'over'|'won';play:Play;clock:number;
 los:number;first:number;down:number;
 qb:Pt;recs:Receiver[];defs:Defender[];
 aim:Pt|null;ball:{sx:number;sy:number;tx:number;ty:number;t:number;dur:number}|null;
 carrier:number;               // -1 quarterback, 0–2 receiver
 burst:number;burstCd:number;prevAttack:boolean;prevAbility:boolean;
 score:[number,number];drive:number;msg:string;msgTime:number;after:'play'|'drive';best:number;
}

// Routes as offsets from the receiver's start; `in` means toward the middle of the field.
const ROUTES:{name:string;legs:(inward:number)=>Pt[]}[]=[
 {name:'go',legs:()=>[{x:30,y:0}]},
 {name:'slant',legs:i=>[{x:3,y:0},{x:16,y:9*i}]},
 {name:'out',legs:i=>[{x:8,y:0},{x:8,y:-9*i}]},
 {name:'curl',legs:()=>[{x:12,y:0},{x:9,y:0}]},
 {name:'post',legs:i=>[{x:9,y:0},{x:26,y:8*i}]},
];

export function createGrid():GridState{
 const s:GridState={phase:'ready',play:'pre',clock:0,los:25,first:35,down:1,qb:{x:0,y:0},recs:[],defs:[],aim:null,ball:null,carrier:-1,burst:0,burstCd:0,prevAttack:true,prevAbility:true,score:[0,0],drive:1,msg:'',msgTime:0,after:'play',best:0};
 setupPlay(s,Math.random);return s;
}

export function setupPlay(s:GridState,rand:()=>number=Math.random){
 const l=s.los;s.play='pre';s.clock=0;s.aim=null;s.ball=null;s.carrier=-1;s.burst=0;s.burstCd=0;
 s.qb={x:l-4,y:FIELD_W/2};
 const starts=[{x:l-.5,y:3.5},{x:l-.5,y:FIELD_W-3.5},{x:l-1.5,y:10}];
 s.recs=starts.map(p=>{const inward=p.y<FIELD_W/2?1:-1,legs=ROUTES[Math.floor(rand()*ROUTES.length)].legs(inward);let at={...p};const route=legs.map(o=>(at={x:at.x+o.x,y:clamp(at.y+o.y,1,FIELD_W-1)}));return {...p,route,leg:0};});
 s.defs=[...s.recs.map((r,i)=>({x:r.x+6,y:r.y,role:'cover' as const,mark:i})),{x:l+1.5,y:11,role:'rush',mark:-1},{x:l+1.5,y:19,role:'rush',mark:-1},{x:l+17,y:FIELD_W/2,role:'safety',mark:-1}];
}

const toward=(p:Pt,t:Pt,speed:number,dt:number)=>{const d=dist(p,t);if(d<1e-4)return;const k=Math.min(1,speed*dt/d);p.x+=(t.x-p.x)*k;p.y+=(t.y-p.y)*k;};
/** Distance from a receiver to the nearest defender. */
export const separation=(s:GridState,r:Pt)=>Math.min(...s.defs.map(d=>dist(d,r)));
const carrierOf=(s:GridState):Pt=>s.carrier<0?s.qb:s.recs[s.carrier];

function endPlay(s:GridState,msg:string,after:'play'|'drive',time=1.3){s.play='dead';s.clock=0;s.msg=msg;s.msgTime=time;s.after=after;s.ball=null;s.aim=null;}

/** Spot the ball after a tackle, sack, incompletion or run out of bounds. */
export function spotBall(s:GridState,spot:number,rand:()=>number=Math.random){
 if(spot>=GOAL){s.score[0]+=7;return endDrive(s,'TOUCHDOWN!',rand);}
 if(spot<=0){s.score[1]+=2;return endDrive(s,'SAFETY',rand);}
 s.los=spot;
 if(s.los>=s.first){s.down=1;s.first=Math.min(GOAL,Math.round(s.los)+10);return endPlay(s,'FIRST DOWN','play');}
 s.down++;
 if(s.down>4)return endDrive(s,'TURNOVER ON DOWNS',rand);
 endPlay(s,`${ordinal(s.down)} & ${s.first>=GOAL?'GOAL':Math.max(1,Math.round(s.first-s.los))}`,'play',1.1);
}

/** Your drive is over: the Thornbacks get theirs (simulated), then you start again at your 25. */
export function endDrive(s:GridState,headline:string,rand:()=>number=Math.random){
 const r=rand();let theirs='THORNBACKS PUNT';
 if(r<.33){s.score[1]+=7;theirs='THORNBACKS SCORE A TD';}else if(r<.58){s.score[1]+=3;theirs='THORNBACKS KICK A FG';}
 endPlay(s,`${headline}|${theirs}`,'drive',2.6);
}

function nextDrive(s:GridState){
 s.best=Math.max(s.best,s.score[0]);
 if(s.drive>=DRIVES&&s.score[0]!==s.score[1]){s.phase=s.score[0]>s.score[1]?'won':'over';return;}
 s.drive++;s.los=25;s.first=35;s.down=1;setupPlay(s);
}

export function kickChance(los:number){const yards=GOAL-los+17;return yards>60?0:clamp(1.3-yards/60,.05,.97);}

export function stepGrid(s:GridState,input:Input,dt:number,rand:()=>number=Math.random){
 if(s.phase!=='playing')return;dt=clamp(dt,0,.05);s.clock+=dt;
 const pressed=input.attack&&!s.prevAttack,released=!input.attack&&s.prevAttack,kick=input.ability&&!s.prevAbility;
 s.prevAttack=input.attack;s.prevAbility=input.ability;
 const len=Math.max(1,Math.hypot(input.x,input.y)),sx=input.x/len,sy=input.y/len;

 if(s.play==='dead'){s.msgTime-=dt;if(s.msgTime<=0){s.msg='';if(s.after==='drive')nextDrive(s);else setupPlay(s,rand);}return;}
 if(s.play==='pre'){
  if(kick&&kickChance(s.los)>0){const ok=rand()<kickChance(s.los),yards=Math.round(GOAL-s.los+17);if(ok)s.score[0]+=3;endDrive(s,ok?`${yards}-YD FIELD GOAL IS GOOD`:`${yards}-YD KICK NO GOOD`,rand);return;}
  if(pressed){s.play='live';s.clock=0;}return;
 }

 // Receivers run their routes until the ball is caught.
 if(s.play==='live'||s.play==='air')for(const r of s.recs){const t=r.route[r.leg];if(t){toward(r,t,7.4,dt);if(dist(r,t)<.3&&r.leg<r.route.length-1)r.leg++;}}

 if(s.play==='live'){
  if(s.aim){s.aim.x=clamp(s.aim.x+sx*20*dt,s.qb.x-5,s.qb.x+42);s.aim.y=clamp(s.aim.y+sy*20*dt,0,FIELD_W);}
  else{s.qb.x=Math.max(s.los-15,s.qb.x+sx*6.5*dt);s.qb.y=clamp(s.qb.y+sy*6.5*dt,.5,FIELD_W-.5);}
  if(pressed&&!s.aim){const open=[...s.recs].sort((a,b)=>separation(s,b)-separation(s,a))[0];s.aim={x:open.x+3,y:open.y};}
  if(released&&s.aim){const throwTo={...s.aim};const d=dist(s.qb,throwTo);s.ball={sx:s.qb.x,sy:s.qb.y,tx:throwTo.x,ty:throwTo.y,t:0,dur:d/21+.15};s.aim=null;s.play='air';}
  else if(s.qb.x>s.los+.3){s.aim=null;s.play='run';s.carrier=-1;}
 }
 if(s.play==='air'&&s.ball){
  const b=s.ball,target={x:b.tx,y:b.ty};b.t+=dt;
  // Anyone close enough breaks off to play the ball.
  for(const r of s.recs)if(dist(r,target)<6)toward(r,target,7.6,dt);
  for(const d of s.defs)if(d.role!=='rush'&&dist(d,target)<5)toward(d,target,6.2,dt);
  if(b.t>=b.dur)return resolveCatch(s,target,rand);
 }

 // Defense.
 const ball=carrierOf(s);
 for(const d of s.defs){
  if(s.play==='run'){toward(d,{x:ball.x+1,y:ball.y},d.role==='rush'?6.4:6.9,dt);continue;}
  if(s.ball&&d.role!=='rush'&&dist(d,{x:s.ball.tx,y:s.ball.ty})<5)continue; // already playing the ball
  if(d.role==='rush'){if(s.clock>1)toward(d,s.qb,4.6,dt);}
  else if(d.role==='cover'){const r=s.recs[d.mark];toward(d,{x:r.x-1.3,y:r.y+(r.y<FIELD_W/2?1:-1)},6.6,dt);} // trails the receiver
  else{const deep=[...s.recs].sort((a,b)=>b.x-a.x)[0];toward(d,{x:Math.max(d.x,deep.x+4),y:deep.y},5.2,dt);}
 }

 if(s.play==='live'&&s.defs.some(d=>d.role==='rush'&&dist(d,s.qb)<.8)){spotBall(s,s.qb.x,rand);s.msg=`SACKED · ${s.msg}`;return;}
 if(s.play==='run'){
  s.burst=Math.max(0,s.burst-dt);s.burstCd=Math.max(0,s.burstCd-dt);
  if(pressed&&s.burstCd===0){s.burst=.5;s.burstCd=2.5;}
  const c=carrierOf(s),speed=(s.carrier<0?7:7.6)*(s.burst>0?1.6:1);
  c.x+=sx*speed*dt;c.y+=sy*speed*dt;
  if(c.x>=GOAL)return spotBall(s,GOAL,rand);
  if(c.y<0||c.y>FIELD_W){c.y=clamp(c.y,0,FIELD_W);spotBall(s,c.x,rand);s.msg=`OUT OF BOUNDS · ${s.msg}`;return;}
  if(s.defs.some(d=>dist(d,c)<.75))return spotBall(s,c.x,rand);
 }
}

export function resolveCatch(s:GridState,target:Pt,rand:()=>number=Math.random){
 const near=<T extends Pt>(list:T[])=>list.map((p,i)=>({i,d:dist(p,target)})).sort((a,b)=>a.d-b.d)[0];
 const r=near(s.recs),d=near(s.defs.filter(x=>x.role!=='rush'));
 if(d&&d.d<.8&&d.d<r.d-.3)return endDrive(s,'INTERCEPTED',rand);
 if(r.d<1.4){s.carrier=r.i;s.play='run';s.ball=null;const c=s.recs[r.i];c.x=target.x;c.y=target.y;if(c.x>=GOAL)spotBall(s,GOAL,rand);return;}
 spotBall(s,s.los,rand);s.msg=`${d&&d.d<1.4?'BROKEN UP':'INCOMPLETE'} · ${s.msg}`;
}

export const ordinal=(n:number)=>['1ST','2ND','3RD','4TH'][n-1]??`${n}TH`;
export const ballOn=(los:number)=>los>=50?(los===50?'50':`OPP ${Math.round(GOAL-los)}`):`OWN ${Math.round(los)}`;

// ---------- Rendering: drawn into a low-res buffer and scaled up for chunky pixels ----------
const YOU='#ffd23f',YOU_DARK='#a8740a',THEM='#ff4fa3',THEM_DARK='#8a1550';
function drawField(c:CanvasRenderingContext2D,s:GridState,t:number){
 const H=FIELD_W*PX,Wd=VIEW_W*PX;const focus=s.ball?{x:s.ball.sx+(s.ball.tx-s.ball.sx)*Math.min(1,s.ball.t/s.ball.dur)}:s.play==='pre'||s.play==='live'?{x:s.los+8}:carrierOf(s);
 const cam=clamp(focus.x-VIEW_W*.4,-10,110-VIEW_W);const X=(x:number)=>Math.round((x-cam)*PX),Y=(y:number)=>Math.round(y*PX);
 const box=(x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
 for(let y=-10;y<110;y+=5)box(X(y),0,5*PX+1,H,Math.floor(y/5)%2?'#2f8f3a':'#36a043');
 box(X(-10),0,10*PX,H,'#5b2a86');box(X(GOAL),0,10*PX,H,'#a3195b');
 c.fillStyle='#ffffff66';c.font='8px "Press Start 2P", monospace';c.textAlign='center';
 for(let y=0;y<=GOAL;y+=5){box(X(y),0,1,H,y%10?'#ffffff40':'#ffffffaa');if(y%10===0&&y>0&&y<GOAL){const n=String(y<=50?y:GOAL-y);c.fillText(n,X(y),20);c.fillText(n,X(y),H-12);}}
 for(let y=1;y<GOAL;y++){box(X(y),Y(FIELD_W*.33),1,3,'#ffffff55');box(X(y),Y(FIELD_W*.67)-3,1,3,'#ffffff55');}
 c.save();c.fillStyle='#ffffff30';c.font='14px "Press Start 2P", monospace';c.translate(X(GOAL+5),H/2);c.rotate(Math.PI/2);c.fillText('THORNBACKS',0,6);c.restore();
 box(X(s.los)-1,0,2,H,'#4fb4ff');if(s.first<GOAL)box(X(s.first)-1,0,2,H,'#ffe14f');
 const person=(p:Pt,body:string,dark:string,lit=false)=>{const x=X(p.x),y=Y(p.y);box(x-3,y+3,7,2,'#00000040');box(x-3,y-4,7,7,dark);box(x-2,y-3,5,5,body);if(lit){box(x-5,y-6,11,1,'#ffffff');box(x-5,y+5,11,1,'#ffffff');}};
 for(const d of s.defs)person(d,THEM,THEM_DARK);
 for(const [i,r] of s.recs.entries())person(r,YOU,YOU_DARK,s.carrier===i&&s.play==='run');
 person(s.qb,'#fff3b0',YOU_DARK,s.carrier<0&&s.play==='run');
 const football=(x:number,y:number,lift:number)=>{box(x-2,y+2,5,2,'#00000055');box(x-3,y-1-lift,6,3,'#7a3b12');box(x-1,y-lift,2,1,'#ffffff');};
 if(s.aim){const ax=X(s.aim.x),ay=Y(s.aim.y);c.fillStyle='#21e6ff';for(let k=0;k<1;k+=.06){const px=X(s.qb.x)+(ax-X(s.qb.x))*k,py=Y(s.qb.y)+(ay-Y(s.qb.y))*k;c.fillRect(Math.round(px),Math.round(py),1,1);}const r=4+Math.round(Math.sin(t*10)+1);box(ax-r,ay,r*2+1,1,'#21e6ff');box(ax,ay-r,1,r*2+1,'#21e6ff');}
 if(s.ball){const k=Math.min(1,s.ball.t/s.ball.dur);football(X(s.ball.sx+(s.ball.tx-s.ball.sx)*k),Y(s.ball.sy+(s.ball.ty-s.ball.sy)*k),Math.round(Math.sin(k*Math.PI)*Math.min(18,s.ball.dur*14)));box(X(s.ball.tx)-1,Y(s.ball.ty)-1,3,3,'#21e6ff88');}
 else if(s.play!=='dead'){const c2=carrierOf(s);football(X(c2.x)+4,Y(c2.y),0);}
 if(s.msg){const lines=s.msg.split('|');box(0,H/2-14-(lines.length-1)*8,Wd,28+(lines.length-1)*16,'#0d0221cc');c.textAlign='center';lines.forEach((line,i)=>{c.font=`${i===0?12:8}px "Press Start 2P", monospace`;c.fillStyle=i===0?YOU:'#ffb3cf';c.fillText(line,Wd/2,H/2+4-(lines.length-1)*8+i*20);});}
 else if(s.play==='pre'){c.font='8px "Press Start 2P", monospace';c.textAlign='center';c.fillStyle='#0d0221';c.fillText('PRESS BLUE TO SNAP',Wd/2+1,H-29);c.fillStyle='#fff6e0';c.fillText('PRESS BLUE TO SNAP',Wd/2,H-30);
  if(kickChance(s.los)>0){c.fillStyle='#7cff4f';c.fillText(`GREEN: FIELD GOAL ${Math.round(kickChance(s.los)*100)}%`,Wd/2,H-16);}}
}

export function GridironGame({onExit}:{onExit:()=>void}){
 const state=useRef<GridState>(createGrid());const canvas=useRef<HTMLCanvasElement>(null);const [,render]=useState(0);const [status,setStatus]=useState('connecting');const [runId,setRunId]=useState(0);const startAt=useRef(0);
 const key='bloomkeepers-gridiron-best';
 const restart=()=>{const best=state.current.best;state.current=createGrid();state.current.best=best;state.current.phase='playing';startAt.current=performance.now()+COUNTDOWN_MS;setRunId(r=>r+1);render(v=>v+1);};
 useEffect(()=>{
  const keyboard=new KeyboardInput(),remote=new RemoteInput(controllerUrl()),smooth=stickSmoother();const buffer=document.createElement('canvas');buffer.width=VIEW_W*PX;buffer.height=FIELD_W*PX;
  try{state.current.best=Number(localStorage.getItem(key))||0;}catch{/* Storage may be disabled. */}
  let raf=0,last=0,lastAttack=false,lastDefend=false,lastPaint=0,lastPhase=state.current.phase,first=true;
  const loop=(now:number)=>{
   const pad=remote.read(0,now),input=smooth(combine(keyboard.read(0),pad),now);
   if(first){const held=combine(pad,readGamepad(0));lastAttack=held.attack;lastDefend=held.defend;first=false;}showDeck(input);
   if(input.defend&&!lastDefend){onExit();return;}lastDefend=input.defend;
   if(state.current.phase!=='playing'&&input.attack&&!lastAttack)restart();lastAttack=input.attack;
   if(now>=startAt.current){const g=state.current,before={play:g.play,score:g.score[0]+g.score[1],mine:g.score[0],burst:g.burst};stepGrid(g,input,(now-(last||now))/1000);
    // Sounds: snap, throw, catch, burst, whistle/tackle, and a jingle on any score.
    if(g.score[0]+g.score[1]>before.score)sfx(g.score[0]>before.mine?'touchdown':'lostPoint');
    else if(g.play!==before.play){if(g.play==='live')sfx('snap');else if(g.play==='air')sfx('throw');else if(g.play==='run'&&before.play==='air')sfx('catch');else if(g.play==='dead')sfx(before.play==='air'?'whistle':'tackle');}
    if(g.burst>before.burst+.01)sfx('smash');}last=now;
   const s=state.current;if(s.phase!==lastPhase){lastPhase=s.phase;s.best=Math.max(s.best,s.score[0]);if(s.phase==='over'||s.phase==='won'){try{localStorage.setItem(key,String(s.best));}catch{/* ignore */}}render(v=>v+1);}
   const b=buffer.getContext('2d'),cv=canvas.current;
   if(b&&cv){drawField(b,s,now/1000);const dpr=window.devicePixelRatio||1,w=Math.round(cv.clientWidth*dpr),h=Math.round(cv.clientHeight*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    const ctx=cv.getContext('2d');if(ctx){ctx.imageSmoothingEnabled=false;ctx.fillStyle='#0d0221';ctx.fillRect(0,0,w,h);const k=Math.min(w/buffer.width,h/buffer.height);ctx.drawImage(buffer,(w-buffer.width*k)/2,(h-buffer.height*k)/2,buffer.width*k,buffer.height*k);}}
   if(now-lastPaint>150){setStatus(remote.status);render(v=>v+1);lastPaint=now;}
   raf=requestAnimationFrame(loop);
  };
  raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);keyboard.dispose();remote.dispose();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const s=state.current;
 const downText=`${ordinal(Math.min(4,s.down))} & ${s.first>=GOAL?'GOAL':Math.max(1,Math.round(s.first-s.los))} · BALL ON ${ballOn(s.los)}`;
 const ending=s.phase==='won'?['FINAL · YOU WIN',`Keepers ${s.score[0]} – ${s.score[1]} Thornbacks`]:['FINAL',`Keepers ${s.score[0]} – ${s.score[1]} Thornbacks`];
 const ready=s.phase==='ready';
 return <GameFrame id="gridiron" title="Gridiron Grove" kicker="FOOTBALL · 4 DRIVES" status={status} runId={runId} onExit={onExit}
  controls="STICK (WASD) MOVE · HOLD BLUE (F) AIM, RELEASE TO THROW · BLUE AFTER CATCH = BURST · GREEN (H) FIELD GOAL · WHITE (G) EXIT"
  data={{phase:s.phase,play:s.play,score:`${s.score[0]}-${s.score[1]}`}} shake={s.score[0]+s.score[1]} scoreKey={`${s.score[0]}-${s.score[1]}`}
  hud={{left:downText,mid:<>KEEPERS {s.score[0]} <span className="hud-dim">–</span> {s.score[1]} THORN</>,right:`${s.drive>DRIVES?'OVERTIME':`DRIVE ${s.drive}/${DRIVES}`} · HI ${s.best}`}}
  card={s.phase==='playing'?null:{ready,banner:ready?undefined:{text:s.phase==='won'?'YOU WIN!':'YOU LOST',win:s.phase==='won'},kicker:ready?'KICKOFF':ending[0],title:ready?'Gridiron Grove':ending[1],body:ready?`You have ${DRIVES} drives to outscore the Thornbacks. Press blue to snap. Hold blue to aim, then release to throw to an open receiver. After the catch, run for it. Get 10 yards in four downs to keep the drive alive. In range, press green for a field goal.`:'Press blue to play again, or white to go back.',action:ready?'Kick off':'Play again',onAction:restart}}>
  <canvas ref={canvas} className="pixel-canvas" aria-label="Gridiron Grove field"/>
 </GameFrame>;
}
