import {useEffect,useRef,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {Shape} from 'three';
import {KeyboardInput,RemoteInput,combine,controllerUrl} from '../input';
import {idle,type Input} from '../game';

export type ArcadeGameId='colorball'|'asteroid'|'firefly'|'wires';
type Dot={x:number;z:number;vx?:number;vz?:number;r?:number};
type MiniState={phase:'ready'|'playing'|'over'|'won';time:number;score:number;combo:number;best:number;hp:number;x:number;z:number;fx:number;fz:number;cooldown:number;spawn:number;targets:Dot[];shots:Dot[];sparks:Dot[];carry:number;delivered:number;mazeFlip:boolean;selected:0|1;pawns:[{x:number;z:number},{x:number;z:number}];moveClock:number;lastSwitch:boolean};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const distance=(a:Dot,b:Dot)=>Math.hypot(a.x-b.x,a.z-b.z);
const random=(a:number,b:number)=>a+Math.random()*(b-a);
const duration:Record<ArcadeGameId,number>={colorball:45,asteroid:55,firefly:60,wires:0};
const info:Record<ArcadeGameId,{name:string;intro:string;control:string}>={
 colorball:{name:'Colorball',intro:'Paint moving targets. Keep landing hits to grow your combo before time runs out.',control:'Joystick / WASD move · Attack / F fires · Defend / G exits'},
 asteroid:{name:'Asteroid Alley',intro:'Fly the portfolio ship through incoming rocks. Shoot a path and chase a high score.',control:'Joystick / WASD steer · Attack / F shoots · Defend / G exits'},
 firefly:{name:'Firefly Courier',intro:'Gather up to three fireflies, then bring them to the glowing nest. The maze changes.',control:'Joystick / WASD move · Attack / F gathers or delivers · Defend / G exits'},
 wires:{name:'Crossed Wires',intro:'One stick, two characters. Leave one on a switch to hold the center gate open.',control:'Joystick / WASD move · Attack / F switches · Defend / G exits'},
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
function Arena3D({id,s}:{id:ArcadeGameId;s:MiniState}){return <Canvas camera={{position:[0,11,10],fov:48}} onCreated={({camera})=>camera.lookAt(0,0,0)}><color attach="background" args={[id==='asteroid'?'#09121e':id==='firefly'?'#102321':'#1b1833']}/><ambientLight intensity={1.2}/><directionalLight position={[4,9,5]} intensity={2.5}/><gridHelper args={[10,10,id==='asteroid'?'#31536b':'#4a5a62','#263943']} position={[0,.01,0]}/><mesh rotation={[-Math.PI/2,0,0]} position={[0,-.06,0]}><planeGeometry args={[10,10]}/><meshStandardMaterial color={id==='asteroid'?'#0b1928':id==='firefly'?'#18382e':'#302449'} roughness={.9}/></mesh>
 {id==='asteroid'?<group position={[s.x,.18,s.z]} rotation={[Math.PI/2,0,0]}>{shipShapes.map((shape,i)=><mesh key={i}><shapeGeometry args={[shape]}/><meshStandardMaterial color="#dff7f1" emissive="#3ea5c3" emissiveIntensity={.4} side={2}/></mesh>)}</group>:<mesh position={[s.x,.45,s.z]}><sphereGeometry args={[.42,16,16]}/><meshStandardMaterial color={id==='firefly'?'#a8d4a0':'#ffca78'} emissive={id==='firefly'?'#4a9b67':'#ec745f'} emissiveIntensity={.45}/></mesh>}
 {id==='colorball'&&<><mesh position={[s.x+s.fx*.8,.2,s.z+s.fz*.8]}><sphereGeometry args={[.12,8,8]}/><meshBasicMaterial color="#fff7ca"/></mesh>{s.targets.map((t,i)=><mesh key={i} position={[t.x,.55,t.z]}><sphereGeometry args={[.5,16,16]}/><meshStandardMaterial color={['#ff5d8f','#70daf0','#f6d36d','#a8e090'][i%4]} emissive={['#b82056','#247b9a','#a77a19','#468c54'][i%4]} emissiveIntensity={.6}/></mesh>)}</>}
 {id==='asteroid'&&<>{s.targets.map((r,i)=><mesh key={i} position={[r.x,r.r!*.7,r.z]} rotation={[r.z*.4,r.x*.2,0]}><dodecahedronGeometry args={[r.r,0]}/><meshStandardMaterial color="#a099a6" roughness={.8}/></mesh>)}{s.shots.map((shot,i)=><mesh key={i} position={[shot.x,.3,shot.z]}><sphereGeometry args={[.12,8,8]}/><meshBasicMaterial color="#8de8ff"/></mesh>)}</>}
 {id==='firefly'&&<><mesh position={[3.5,.03,3.5]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.5,.85,24]}/><meshBasicMaterial color="#f9df8c" side={2}/></mesh>{walls(s.mazeFlip).map((w,i)=><mesh key={i} position={[w.x,.5,w.z]}><boxGeometry args={[.9,1,.9]}/><meshStandardMaterial color="#426750" roughness={1}/></mesh>)}{s.sparks.map((f,i)=><mesh key={i} position={[f.x,.65+Math.sin(s.time*3+i)*.15,f.z]}><sphereGeometry args={[.15,8,8]}/><meshBasicMaterial color="#ffe89b"/></mesh>)}</>}
 </Canvas>}
const wireGoal=(x:number,z:number)=>x===5&&z===1?'a':x===1&&z===1?'b':null;
function Wires({s}:{s:MiniState}){const open=s.pawns.some(q=>(q.x===1&&q.z===3)||(q.x===5&&q.z===3));return <div className="wire-board" role="img" aria-label="Two characters, two goals, and a gate opened by floor switches">{Array.from({length:49},(_,i)=>{const x=i%7,z=Math.floor(i/7),pawn=s.pawns.findIndex(p=>p.x===x&&p.z===z),wall=x===3,plate=(x===1||x===5)&&z===3,goal=wireGoal(x,z);return <div key={i} className={`wire-cell ${wall?'wall':''} ${wall&&z===3&&open?'open':''} ${plate?'plate':''} ${goal?'goal':''} ${pawn>=0?'occupied':''} ${pawn===s.selected?'selected':''}`}>{pawn>=0?pawn===0?'●':'◆':plate?'✦':goal?goal.toUpperCase():''}</div>})}</div>}
export function ArcadeGame({id,onExit}:{id:ArcadeGameId;onExit:()=>void}){const state=useRef(createState(id));const keyboard=useRef<KeyboardInput|null>(null);const remote=useRef<RemoteInput|null>(null);const [frame,render]=useState(0);const [connected,setConnected]=useState(false);useEffect(()=>{keyboard.current=new KeyboardInput();remote.current=new RemoteInput(controllerUrl());setConnected(true);try{state.current.best=Number(localStorage.getItem(`bloomkeepers-${id}-best`))||0;}catch{/* Storage may be disabled. */}let raf=0,last=0,lastAttack=false,lastDefend=false;const loop=(now:number)=>{const input=combine(keyboard.current?.read(0)??idle(),remote.current?.read(0,now)??idle());if(input.defend&&!lastDefend)onExit();lastDefend=input.defend;if(state.current.phase!=="playing"&&input.attack&&!lastAttack){const best=state.current.best;state.current=createState(id);state.current.best=best;state.current.phase="playing";}lastAttack=input.attack;step(state.current,id,input,(now-(last||now))/1000);last=now;render(v=>v+1);raf=requestAnimationFrame(loop)};raf=requestAnimationFrame(loop);return()=>{cancelAnimationFrame(raf);keyboard.current?.dispose();remote.current?.dispose()}},[id]);const s=state.current;const start=()=>{state.current=createState(id);state.current.best=s.best;state.current.phase='playing';render(v=>v+1)};const toggle=()=>{if(remote.current){remote.current.dispose();remote.current=null;setConnected(false)}else{remote.current=new RemoteInput(controllerUrl());setConnected(true)}};return <main className={`mini-game mini-${id}`} data-game={id} data-phase={s.phase} data-score={s.score}><header className="mini-header"><button className="quiet" onClick={onExit}>← Arcade</button><div><small>{id==='wires'?'PUZZLE':'ONE-CONTROLLER ARCADE'}</small><h1>{info[id].name}</h1></div><button className="quiet" onClick={toggle}>{connected?`Controller: ${remote.current?.status}`:'Connect controller'}</button></header><section className="mini-stage">{id==='wires'?<Wires s={s}/>:<Arena3D id={id} s={s}/>}</section><div className="mini-hud"><span>{id==='wires'?`SELECTED ${s.selected===0?'●':'◆'}`:id==='firefly'?`DELIVERED ${s.delivered} · CARRYING ${s.carry}/3`:id==='asteroid'?`HULL ${'♥'.repeat(Math.max(0,s.hp))}`:`COMBO ×${s.combo}`}</span><strong>{id==='wires'?'GET BOTH HOME':`SCORE ${s.score}`}</strong><span>{id==='wires'?'GATE '+(s.pawns.some(q=>(q.x===1&&q.z===3)||(q.x===5&&q.z===3))?'OPEN':'CLOSED'):`${Math.ceil(s.time)}s · BEST ${s.best}`}</span></div><p className="mini-controls">{info[id].control}</p>{s.phase!=='playing'&&<div className="mini-overlay"><span className="arcade-kicker">{s.phase==='ready'?'READY TO PLAY':s.phase==='won'?'PUZZLE SOLVED':'ROUND COMPLETE'}</span><h2>{s.phase==='ready'?info[id].name:s.phase==='won'?'Both paths are open.':`Score ${s.score}`}</h2><p>{s.phase==='ready'?info[id].intro:s.phase==='won'?'You brought both characters home.':'Take another run or try a different game.'}</p><button className="primary" onClick={start}>{s.phase==='ready'?'Start round':'Play again'} ↗</button></div>}</main>}
