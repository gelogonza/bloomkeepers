import {useEffect,useRef,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {Shape} from 'three';
import {KeyboardInput,RemoteInput,combine,controllerUrl,readGamepad,stickSmoother} from '../input';
import {idle,type Input} from '../game';
import {COUNTDOWN_MS,GameFrame,showDeck} from './GameFrame';
import {play} from '../sfx';

export type ArcadeGameId='colorball'|'asteroid'|'firefly'|'wires';
type Dot={x:number;z:number;vx?:number;vz?:number;r?:number};
type MiniState={phase:'ready'|'playing'|'over'|'won';time:number;score:number;combo:number;best:number;hp:number;x:number;z:number;fx:number;fz:number;cooldown:number;spawn:number;targets:Dot[];shots:Dot[];sparks:Dot[];carry:number;delivered:number;mazeFlip:boolean;selected:0|1;pawns:[{x:number;z:number},{x:number;z:number}];moveClock:number;lastSwitch:boolean};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const distance=(a:Dot,b:Dot)=>Math.hypot(a.x-b.x,a.z-b.z);
const random=(a:number,b:number)=>a+Math.random()*(b-a);
const duration:Record<ArcadeGameId,number>={colorball:45,asteroid:55,firefly:60,wires:0};
const info:Record<ArcadeGameId,{name:string;kicker:string;intro:string;control:string}>={
 colorball:{name:'Colorball',kicker:'SCORE ATTACK · 45 SECONDS',intro:'Paint moving targets. Keep landing hits to grow your combo before time runs out.',control:'STICK (WASD) MOVE · BLUE (F) FIRE · WHITE (G) EXIT'},
 asteroid:{name:'Asteroid Alley',kicker:'SURVIVAL · 55 SECONDS',intro:'Fly the portfolio ship through incoming rocks. Shoot a path and chase a high score.',control:'STICK (WASD) STEER · BLUE (F) SHOOT · WHITE (G) EXIT'},
 firefly:{name:'Firefly Courier',kicker:'TIMED RUN · 60 SECONDS',intro:'Gather up to three fireflies, then bring them to the glowing nest. The maze changes.',control:'STICK (WASD) MOVE · BLUE (F) GATHER / DELIVER · WHITE (G) EXIT'},
 wires:{name:'Crossed Wires',kicker:'PUZZLE · NO TIMER',intro:'One stick, two characters. Leave one on a switch to hold the center gate open.',control:'STICK (WASD) MOVE · BLUE (F) SWITCH CHARACTER · WHITE (G) EXIT'},
};
export function createState(id:ArcadeGameId):MiniState{return {phase:'ready',time:duration[id],score:0,combo:0,best:0,hp:3,x:0,z:id==='asteroid'?3:0,fx:0,fz:-1,cooldown:0,spawn:0,targets:id==='colorball'?Array.from({length:6},()=>({x:random(-4,4),z:random(-4,4),vx:random(-1.5,1.5),vz:random(-1.5,1.5)})):[],shots:[],sparks:id==='firefly'?Array.from({length:7},()=>({x:random(-3.4,3.4),z:random(-3.4,3.4)})):[],carry:0,delivered:0,mazeFlip:false,selected:0,pawns:[{x:1,z:5},{x:5,z:5}],moveClock:0,lastSwitch:false};}
const walls=(flip:boolean)=>[{x:-2,z:-1},{x:-2,z:0},{x:-2,z:1},{x:2,z:-1},{x:2,z:0},{x:2,z:1},...(flip?[{x:0,z:2}]:[{x:0,z:-2}])];
function finish(s:MiniState,id:ArcadeGameId){s.phase='over';s.best=Math.max(s.best,s.score);try{localStorage.setItem(`bloomkeepers-${id}-best`,String(s.best));}catch{/* Storage may be disabled. */}}
export function step(s:MiniState,id:ArcadeGameId,input:Input,dt:number){if(s.phase!=='playing')return;dt=clamp(dt,0,.05);s.cooldown=Math.max(0,s.cooldown-dt);s.time=Math.max(0,s.time-dt);if(id!=='wires'&&s.time===0){finish(s,id);return;}
 if(id==='wires'){
  const pressed=input.attack&&!s.lastSwitch;s.lastSwitch=input.attack;if(pressed)s.selected=s.selected===0?1:0;
  s.moveClock-=dt;if(s.moveClock<=0&&(Math.abs(input.x)>.45||Math.abs(input.y)>.45)){
   const p=s.pawns[s.selected],dx=Math.abs(input.x)>Math.abs(input.y)?Math.sign(input.x):0,dz=dx?0:Math.sign(input.y),nx=p.x+dx,nz=p.z+dz;
   const gateOpen=s.pawns.some(q=>(q.x===1&&q.z===3)||(q.x===5&&q.z===3));
   if(nx>=0&&nx<7&&nz>=0&&nz<7&&!(nx===3&&(nz!==3||!gateOpen))&&!s.pawns.some((q,i)=>i!==s.selected&&q.x===nx&&q.z===nz)){p.x=nx;p.z=nz;}
   s.moveClock=.17;
  }
  if(s.pawns[0].x===5&&s.pawns[0].z===1&&s.pawns[1].x===1&&s.pawns[1].z===1){s.phase='won';s.score=1;}
  return;
 }
 const speed=id==='asteroid'?5:3.5;const magnitude=Math.max(1,Math.hypot(input.x,input.y));let nx=clamp(s.x+input.x/magnitude*speed*dt,-4.3,4.3),nz=clamp(s.z+input.y/magnitude*speed*dt,-4.3,4.3);
 if(id==='firefly'&&walls(s.mazeFlip).some(w=>Math.abs(nx-w.x)<.55&&Math.abs(nz-w.z)<.55)){nx=s.x;nz=s.z;}
 if(Math.abs(input.x)+Math.abs(input.y)>.15&&id!=='asteroid'){s.fx=input.x/magnitude;s.fz=input.y/magnitude;}
 s.x=nx;s.z=nz;
 if(id==='colorball'){
  for(const t of s.targets){t.x+=t.vx!*dt;t.z+=t.vz!*dt;if(Math.abs(t.x)>4)t.vx!*=-1;if(Math.abs(t.z)>4)t.vz!*=-1;t.x=clamp(t.x,-4,4);t.z=clamp(t.z,-4,4);}
  if(input.attack&&s.cooldown===0){s.cooldown=.32;const target=s.targets.filter(t=>{const d=distance(t,{x:s.x,z:s.z});return d<3.5&&d>.15&&((t.x-s.x)*s.fx+(t.z-s.z)*s.fz)/d>.45}).sort((a,b)=>distance(a,{x:s.x,z:s.z})-distance(b,{x:s.x,z:s.z}))[0];if(target){s.combo++;s.score+=10*s.combo;target.x=random(-4,4);target.z=random(-4,4);target.vx=random(-1.5,1.5);target.vz=random(-1.5,1.5);}else s.combo=0;}
 }else if(id==='asteroid'){
  s.spawn-=dt;if(s.spawn<=0){s.targets.push({x:random(-4.2,4.2),z:-5.5,vx:random(-.35,.35),vz:random(1.7,2.8),r:random(.35,.7)});s.spawn=random(.42,.8);}
  if(input.attack&&s.cooldown===0){s.cooldown=.19;s.shots.push({x:s.x,z:s.z-.65,vz:-9});}
  for(const shot of s.shots)shot.z+=shot.vz!*dt;
  s.shots=s.shots.filter(shot=>shot.z>-6);
  for(const rock of s.targets){rock.x+=rock.vx!*dt;rock.z+=rock.vz!*dt;const hit=s.shots.find(shot=>distance(shot,rock)<rock.r!+.2);if(hit){s.score+=10;s.shots.splice(s.shots.indexOf(hit),1);rock.z=10;}if(distance(rock,{x:s.x,z:s.z})<rock.r!+.38){s.hp--;rock.z=10;if(s.hp<=0){finish(s,id);break;}}}
  s.targets=s.targets.filter(rock=>rock.z<6);
 }else if(id==='firefly'){
  s.mazeFlip=Math.floor(s.time/8)%2===0;
  if(input.attack&&s.cooldown===0){s.cooldown=.28;const nest={x:3.5,z:3.5};if(distance({x:s.x,z:s.z},nest)<.9&&s.carry){s.delivered+=s.carry;s.score+=s.carry*10;s.carry=0;}else if(s.carry<3){const spark=s.sparks.find(f=>distance(f,{x:s.x,z:s.z})<.9);if(spark){s.carry++;spark.x=random(-3.4,3.4);spark.z=random(-3.4,3.4);}}}
 }
}

// These four polygons are the ship mark used by the portfolio 404 DodgeGame.
const shipPolygons=['199.07 0 108.39 151.36 289.75 151.36 199.07 0','324.3 385.98 218.8 203.49 292.64 160.91 398.14 343.41 324.3 385.98','73.84 385.98 179.34 203.49 105.5 160.91 0 343.41 73.84 385.98','199.07 165.13 108.39 281.8 289.75 281.8 199.07 165.13','179.34 203.49 218.8 203.49 292.64 160.91 105.5 160.91'];
const shipShapes=shipPolygons.map(poly=>{const n=poly.split(' ').map(Number),shape=new Shape();shape.moveTo((n[0]-199.07)/220,(n[1]-193)/220);for(let i=2;i<n.length;i+=2)shape.lineTo((n[i]-199.07)/220,(n[i+1]-193)/220);shape.closePath();return shape;});
// Neon palette shared with the arcade menu; the canvas renders at a low pixel ratio and is scaled up
// with image-rendering:pixelated, so the 3D reads as chunky pixels.
const floorColor:Record<string,string>={asteroid:'#0d0221',firefly:'#120a33',colorball:'#1a0b3d'};
function Arena3D({id,s}:{id:ArcadeGameId;s:MiniState}){const bg=id==='asteroid'?'#05010f':'#0d0221';return <Canvas dpr={.45} gl={{antialias:false}} camera={{position:[0,9.2,7.4],fov:50}} onCreated={({camera})=>camera.lookAt(0,0,0)}><color attach="background" args={[bg]}/><fog attach="fog" args={[bg,14,26]}/><ambientLight intensity={.9}/><directionalLight position={[4,9,5]} intensity={2.2}/><pointLight position={[-5,3,-4]} intensity={30} color="#ff2e88"/><pointLight position={[5,3,4]} intensity={24} color="#21e6ff"/><gridHelper args={[10,10,'#ff2e88','#4b1f7a']} position={[0,.01,0]}/><mesh rotation={[-Math.PI/2,0,0]} position={[0,-.06,0]}><planeGeometry args={[10,10]}/><meshStandardMaterial color={floorColor[id]} roughness={.9}/></mesh>
 {id==='asteroid'&&Array.from({length:30},(_,i)=><mesh key={'star'+i} position={[((i*3.7)%14)-7,-.2,(((i*5.3+(55-s.time)*(2+i%3))%16)-9)]}><boxGeometry args={[.06,.06,.06+(i%3)*.12]}/><meshBasicMaterial color={['#4a3a7a','#7a68b8','#c6b4ff'][i%3]}/></mesh>)}
 {id==='asteroid'?<group position={[s.x,.18,s.z]} rotation={[Math.PI/2,0,0]}>{shipShapes.map((shape,i)=><mesh key={i}><shapeGeometry args={[shape]}/><meshStandardMaterial color="#fff6e0" emissive="#21e6ff" emissiveIntensity={.6} side={2}/></mesh>)}</group>:<mesh position={[s.x,.45,s.z]}><sphereGeometry args={[.42,12,12]}/><meshStandardMaterial color={id==='firefly'?'#7cff4f':'#ffd60a'} emissive={id==='firefly'?'#2c9a1a':'#ff7b00'} emissiveIntensity={.6}/></mesh>}
 {id==='colorball'&&<><mesh position={[s.x+s.fx*.8,.2,s.z+s.fz*.8]}><boxGeometry args={[.22,.22,.22]}/><meshBasicMaterial color="#fff6e0"/></mesh>{s.targets.map((t,i)=><mesh key={i} position={[t.x,.55,t.z]}><sphereGeometry args={[.5,12,12]}/><meshStandardMaterial color={['#ff2e88','#21e6ff','#ffd60a','#7cff4f'][i%4]} emissive={['#ff2e88','#21e6ff','#ffd60a','#7cff4f'][i%4]} emissiveIntensity={.45}/></mesh>)}</>}
 {id==='asteroid'&&<>{s.targets.map((r,i)=><mesh key={i} position={[r.x,r.r!*.7,r.z]} rotation={[r.z*.4,r.x*.2,0]}><dodecahedronGeometry args={[r.r,0]}/><meshStandardMaterial color="#8a7aa8" roughness={.8} flatShading/></mesh>)}{s.shots.map((shot,i)=><mesh key={i} position={[shot.x,.3,shot.z]}><boxGeometry args={[.12,.12,.5]}/><meshBasicMaterial color="#21e6ff"/></mesh>)}</>}
 {id==='firefly'&&<><mesh position={[3.5,.03,3.5]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.5,.85,4]}/><meshBasicMaterial color="#ffd60a" side={2}/></mesh>{walls(s.mazeFlip).map((w,i)=><mesh key={i} position={[w.x,.5,w.z]}><boxGeometry args={[.9,1,.9]}/><meshStandardMaterial color="#2a0a5e" emissive="#ff2e88" emissiveIntensity={.15} roughness={1}/></mesh>)}{s.sparks.map((f,i)=><mesh key={i} position={[f.x,.65+Math.sin(s.time*3+i)*.15,f.z]}><boxGeometry args={[.22,.22,.22]}/><meshBasicMaterial color="#ffd60a"/></mesh>)}</>}
 </Canvas>}
const wireGoal=(x:number,z:number)=>x===5&&z===1?'a':x===1&&z===1?'b':null;
function Wires({s}:{s:MiniState}){const open=s.pawns.some(q=>(q.x===1&&q.z===3)||(q.x===5&&q.z===3));return <div className="wire-board" role="img" aria-label="Two characters, two goals, and a gate opened by floor switches">{Array.from({length:49},(_,i)=>{const x=i%7,z=Math.floor(i/7),pawn=s.pawns.findIndex(p=>p.x===x&&p.z===z),wall=x===3,plate=(x===1||x===5)&&z===3,goal=wireGoal(x,z);return <div key={i} className={`wire-cell ${wall?'wall':''} ${wall&&z===3&&open?'open':''} ${plate?'plate':''} ${goal?'goal':''} ${pawn>=0?'occupied':''} ${pawn===s.selected?'selected':''}`}>{pawn>=0?pawn===0?'●':'◆':plate?'✦':goal?goal.toUpperCase():''}</div>})}</div>}
export function ArcadeGame({id,onExit}:{id:ArcadeGameId;onExit:()=>void}){
 const state=useRef(createState(id));const [,render]=useState(0);const [status,setStatus]=useState('connecting');const [runId,setRunId]=useState(0);const startAt=useRef(0);
 const start=()=>{const best=state.current.best;state.current=createState(id);state.current.best=best;state.current.phase='playing';startAt.current=performance.now()+COUNTDOWN_MS;setRunId(r=>r+1);render(v=>v+1);};
 useEffect(()=>{const keyboard=new KeyboardInput(),remote=new RemoteInput(controllerUrl()),smooth=stickSmoother();try{state.current.best=Number(localStorage.getItem(`bloomkeepers-${id}-best`))||0;}catch{/* Storage may be disabled. */}
  let raf=0,last=0,lastAttack=false,lastDefend=false,lastPaint=0,first=true;
  const loop=(now:number)=>{const pad=remote.read(0,now),input=smooth(combine(keyboard.read(0),pad),now);
   // A controller button still held from the menu press must not also start or exit the game.
   if(first){const held=combine(pad,readGamepad(0));lastAttack=held.attack;lastDefend=held.defend;first=false;}showDeck(input);
   if(input.defend&&!lastDefend){onExit();return;}lastDefend=input.defend;
   if(state.current.phase!=='playing'&&input.attack&&!lastAttack)start();lastAttack=input.attack;
   if(now>=startAt.current){const b=state.current,before={score:b.score,combo:b.combo,hp:b.hp,shots:b.shots.length,cooldown:b.cooldown,carry:b.carry,delivered:b.delivered,sel:b.selected,pawns:JSON.stringify(b.pawns)};step(b,id,input,(now-(last||now))/1000);
    // Sounds for whatever changed during this step.
    if(id==='colorball'){if(b.combo>before.combo)play('hit');else if(b.cooldown>before.cooldown)play('shoot');}
    else if(id==='asteroid'){if(b.hp<before.hp)play(b.hp>0?'hurt':'explode');if(b.score>before.score)play('explode');if(b.shots.length>before.shots)play('shoot');}
    else if(id==='firefly'){if(b.delivered>before.delivered)play('deliver');else if(b.carry>before.carry)play('pickup');}
    else{if(b.selected!==before.sel)play('switch');else if(JSON.stringify(b.pawns)!==before.pawns)play('step');}}last=now;
   if(now-lastPaint>200){setStatus(remote.status);lastPaint=now;}
   render(v=>v+1);raf=requestAnimationFrame(loop)};
  raf=requestAnimationFrame(loop);return()=>{cancelAnimationFrame(raf);keyboard.dispose();remote.dispose()}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[id]);
 const s=state.current;const gateOpen=s.pawns.some(q=>(q.x===1&&q.z===3)||(q.x===5&&q.z===3));const ready=s.phase==='ready';
 const hearts=<span className="hud-glyph">{'♥'.repeat(Math.max(0,s.hp))}<span className="hud-dim">{'♥'.repeat(3-Math.max(0,s.hp))}</span></span>;
 const hud=id==='wires'?{left:<>MOVING <span className="hud-glyph">{s.selected===0?'●':'◆'}</span></>,mid:'GET BOTH HOME',right:`GATE ${gateOpen?'OPEN':'SHUT'}`}
  :{left:id==='firefly'?`HOME ${s.delivered} · BAG ${s.carry}/3`:id==='asteroid'?<>HULL {hearts}</>:`COMBO x${s.combo}`,mid:String(s.score).padStart(5,'0'),right:`TIME ${Math.ceil(s.time)} · HI ${s.best}`};
 return <GameFrame id={id} title={info[id].name} kicker={info[id].kicker} status={status} runId={runId} onExit={onExit} controls={info[id].control}
  data={{phase:s.phase,score:s.score}} hud={hud} shake={id==='asteroid'?3-s.hp:0} scoreKey={s.score}
  card={s.phase==='playing'?null:{ready,banner:ready?undefined:id==='wires'?{text:'SOLVED!',win:true}:id==='asteroid'?(s.hp>0?{text:'SURVIVED!',win:true}:{text:'GAME OVER',win:false}):{text:'TIME UP!',win:s.score>0},kicker:ready?'INSERT COIN':s.phase==='won'?'PUZZLE SOLVED':'GAME OVER',title:ready?info[id].name:s.phase==='won'?'Both paths are open.':`Score ${s.score}`,body:ready?info[id].intro:s.phase==='won'?'You brought both characters home.':'Take another run or try a different game.',action:ready?'Start round':'Play again',onAction:start}}>
  {id==='wires'?<Wires s={s}/>:<Arena3D id={id} s={s}/>}
 </GameFrame>;
}
