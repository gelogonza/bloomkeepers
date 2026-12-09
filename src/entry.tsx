import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BloomkeepersGame,CharacterGallery} from './main';
import {ArcadeGame,type ArcadeGameId} from './arcade/ArcadeGame';
import {OneAxisGame,type OneAxisId} from './arcade/OneAxisGames';
import {KeyboardInput,RemoteInput,combine,controllerUrl} from './input';
import {Cabinet3D,reducedMotion} from './arcade/Cabinet3D';
import {StatusPill} from './arcade/GameFrame';
import {play,isMuted,setMuted,onMuteChange} from './sfx';
import {GridironGame} from './arcade/Gridiron';
import '@fontsource/bungee/400.css';
import '@fontsource/press-start-2p/400.css';
import './arcade/arcade.css';

type GameId=ArcadeGameId|OneAxisId|'bloomkeepers'|'gridiron';
type Control=[dot:'stick'|'blue'|'white'|'green',label:string];
const move:Control=['stick','Stick — move'],exit:Control=['white','White — back to arcade'];
const games:{id:GameId;name:string;line:string;kind:string;fit:'axis'|'full';controls:Control[]}[]=[
 {id:'bloomkeepers',name:'Bloomkeepers',kind:'Main game · 3D adventure',fit:'full',line:'Restore the sleeping grove: untangle the roots, fight off the wilt, and face the guardian. Solo by default; a friend can join.',controls:[move,['blue','Blue — attack'],['white','White — block'],['green','Green — protect'],['white','Hold White + Green — back to arcade']]},
 {id:'volley',name:'Seed Volley',kind:'Duel · first to 5',fit:'axis',line:'Bat the seed past the grove spirit. Time a blue press just before it reaches you to smash it back faster.',controls:[['stick','Stick up / down — move paddle'],['blue','Blue — smash'],exit]},
 {id:'lantern',name:'Lantern Run',kind:'Survival · 60 seconds',fit:'axis',line:'Steer a lantern through the night garden. Chain fireflies for a bigger combo and pulse away the thorns.',controls:[['stick','Stick up / down — steer'],['blue','Blue — pulse (clears thorns ahead)'],exit]},
 {id:'colorball',name:'Colorball',kind:'Score attack · 45 seconds',fit:'full',line:'Paint moving targets in the direction you face and keep your combo alive.',controls:[move,['blue','Blue — fire paint'],exit]},
 {id:'asteroid',name:'Asteroid Alley',kind:'Survival · 55 seconds',fit:'full',line:'Pilot the portfolio ship through incoming rocks and shoot a path.',controls:[move,['blue','Blue — shoot'],exit]},
 {id:'firefly',name:'Firefly Courier',kind:'Timed run · 60 seconds',fit:'full',line:'Gather up to three fireflies and carry them to the nest while the maze shifts.',controls:[move,['blue','Blue — gather / deliver'],exit]},
 {id:'wires',name:'Crossed Wires',kind:'Puzzle · no timer',fit:'full',line:'One stick, two characters. Park one on a switch to open the gate for the other.',controls:[move,['blue','Blue — switch character'],exit]},
 {id:'gridiron',name:'Gridiron Grove',kind:'Football · 4 drives',fit:'full',line:'Quarterback the Keepers against the Thornbacks. Aim a pass, hit the open receiver, and break tackles to the end zone.',controls:[['stick','Stick — move / aim'],['blue','Hold blue — aim, release to throw'],['blue','Blue after the catch — burst'],['green','Green — field goal'],exit]},
];

/** How long the camera dives into the cabinet screen before the game takes over. */
const LAUNCH_MS=1100;

function Arcade(){
 const [selected,setSelected]=useState<GameId|null>(null);const [focused,setFocused]=useState(0);const [connection,setConnection]=useState('offline');const focus=useRef(0);
 const [muted,setMutedState]=useState(isMuted());useEffect(()=>onMuteChange(setMutedState),[]);
 const exitGame=()=>{play('back');setSelected(null);};
 const [launching,setLaunching]=useState<GameId|null>(null);const launchTimer=useRef<ReturnType<typeof setTimeout>>(undefined);
 const choose=(id:GameId)=>{if(launchTimer.current)return;play('select');const index=games.findIndex(g=>g.id===id);focus.current=index;setFocused(index);
  if(reducedMotion()){setSelected(id);return;}
  play('launch');setLaunching(id);launchTimer.current=setTimeout(()=>{launchTimer.current=undefined;setLaunching(null);setSelected(id);},LAUNCH_MS);};
 useEffect(()=>()=>clearTimeout(launchTimer.current),[]);
 useEffect(()=>{if(selected)return;const keyboard=new KeyboardInput(),remote=new RemoteInput(controllerUrl());let raf=0,lastMove=0,lastAttack=true,lastPaint=0;
  const loop=(now:number)=>{const input=combine(keyboard.read(0),remote.read(0,now));const axis=Math.abs(input.y)>=Math.abs(input.x)?input.y:input.x;
   if(Math.abs(axis)>.5&&now-lastMove>220&&!launchTimer.current){focus.current=(focus.current+(axis>0?1:games.length-1))%games.length;setFocused(focus.current);lastMove=now;play('move');}
   if(input.attack&&!lastAttack)choose(games[focus.current].id);lastAttack=input.attack;
   if(now-lastPaint>500){setConnection(remote.status);lastPaint=now;}raf=requestAnimationFrame(loop)};
  raf=requestAnimationFrame(loop);return()=>{cancelAnimationFrame(raf);keyboard.dispose();remote.dispose()}},[selected]);
 useEffect(()=>{if(!selected)document.querySelectorAll('.arcade-card')[focused]?.scrollIntoView({block:'nearest'});},[focused,selected]);
 if(selected==='bloomkeepers')return <BloomkeepersGame onExit={exitGame}/>;
 if(selected==='gridiron')return <GridironGame onExit={exitGame}/>;
 if(selected==='volley'||selected==='lantern')return <OneAxisGame key={selected} id={selected} onExit={exitGame}/>;
 if(selected)return <ArcadeGame key={selected} id={selected} onExit={exitGame}/>;
 const game=games[focused];
 return <main className={`arcade-home ${launching?'is-launching':''}`}>
  {launching&&<div className="launch-flash" aria-hidden="true"/>}
  <div className="boot-flash" aria-hidden="true"/>
  <div className="arcade-sky" aria-hidden="true"/>
  <header className="arcade-header"><h2 className="marquee-title"><span className="marquee-top">BLOOMKEEPERS</span><span className="marquee-bottom">ARCADE</span></h2><StatusPill status={connection}/></header>
  <div className="arcade-body">
   <nav className="arcade-grid" aria-label="Arcade games" role="region"><p className="list-title">SELECT GAME</p>{games.map((g,index)=><button key={g.id} className={`arcade-card ${focused===index?'is-focused':''}`} onMouseEnter={()=>{if(launchTimer.current||focus.current===index)return;focus.current=index;setFocused(index);play('move')}} onFocus={()=>{focus.current=index;setFocused(index)}} onClick={()=>choose(g.id)}><span className="card-cursor" aria-hidden="true">▶</span><strong>{g.name}</strong><span className={`fit-chip ${g.fit}`}>{g.fit==='axis'?'▲▼':'✥'}<span className="sr-only">{g.fit==='axis'?' Up / down':' Full stick'}</span></span></button>)}</nav>
   <section className="cabinet" aria-label={`${game.name} arcade cabinet`}><Cabinet3D id={game.id} name={game.name} launching={!!launching}/></section>
   <section className="arcade-preview" aria-live="polite">
    <p className="arcade-kicker">{game.kind}</p>
    <h1>{game.name}</h1>
    <p className="preview-line">{game.line}</p>
    <ul className="preview-controls">{game.controls.map(([dot,label],i)=><li key={i}><span className={`btn-dot ${dot}`}/>{label}</li>)}</ul>
    <p className={`preview-fit ${game.fit}`}>{game.fit==='axis'?'▲▼ UP / DOWN ONLY':'✥ NEEDS FULL STICK'}</p>
    <button className="primary insert-coin" onClick={()=>choose(game.id)}><span className="btn-dot blue"/> PRESS BLUE TO PLAY</button>
   </section>
  </div>
  <footer className="arcade-footer"><span>▲▼ STICK OR W/S — CHOOSE</span><span><span className="btn-dot blue"/> BLUE OR F — PLAY</span><button className="sound-toggle" onClick={()=>setMuted(!muted)} aria-pressed={!muted}>{muted?'♪ SOUND OFF':'♪ SOUND ON'} · M</button></footer>
 </main>;
}


createRoot(document.getElementById('root')!).render(<React.StrictMode>{new URLSearchParams(location.search).has('characters')?<CharacterGallery/>:<Arcade/>}</React.StrictMode>);
