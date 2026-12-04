import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BloomkeepersGame,CharacterGallery} from './main';
import {ArcadeGame,type ArcadeGameId} from './arcade/ArcadeGame';
import {KeyboardInput,RemoteInput,combine,controllerUrl} from './input';
import './arcade/arcade.css';

const games:{id:ArcadeGameId|'bloomkeepers';name:string;line:string;kind:string}[]=[
 {id:'bloomkeepers',name:'Bloomkeepers',line:'Restore the sleeping grove. Solo by default; a friend can join.',kind:'MAIN GAME · 3D'},
 {id:'colorball',name:'Colorball',line:'Paint moving targets and keep your combo alive.',kind:'SCORE ATTACK · 3D'},
 {id:'asteroid',name:'Asteroid Alley',line:'Pilot the portfolio ship, shoot hazards, and survive.',kind:'SURVIVAL · 3D'},
 {id:'firefly',name:'Firefly Courier',line:'Carry fireflies through a shifting garden maze.',kind:'TIMED RUN · 3D'},
 {id:'wires',name:'Crossed Wires',line:'Switch between two characters and open the route together.',kind:'PUZZLE · 2D'},
];

function Arcade(){const [selected,setSelected]=useState<ArcadeGameId|'bloomkeepers'|null>(null);const [focused,setFocused]=useState(0);const [connection,setConnection]=useState('offline');const focus=useRef(0);useEffect(()=>{if(selected)return;const keyboard=new KeyboardInput(),remote=new RemoteInput(controllerUrl());let raf=0,lastMove=0,lastAttack=false,lastPaint=0;const loop=(now:number)=>{const input=combine(keyboard.read(0),remote.read(0,now));if(Math.abs(input.y)>.5&&now-lastMove>220){focus.current=(focus.current+(input.y>0?1:games.length-1))%games.length;setFocused(focus.current);lastMove=now;}if(input.attack&&!lastAttack)setSelected(games[focus.current].id);lastAttack=input.attack;if(now-lastPaint>500){setConnection(remote.status);lastPaint=now;}raf=requestAnimationFrame(loop)};raf=requestAnimationFrame(loop);return()=>{cancelAnimationFrame(raf);keyboard.dispose();remote.dispose()}},[selected]);useEffect(()=>{if(!selected)document.querySelectorAll('.arcade-card')[focused]?.scrollIntoView({block:'nearest'});},[focused,selected]);if(selected==='bloomkeepers')return <BloomkeepersGame onExit={()=>setSelected(null)}/>;if(selected)return <ArcadeGame key={selected} id={selected} onExit={()=>setSelected(null)}/>;return <main className="arcade-home"><div className="arcade-orbit" aria-hidden="true"/><header className="arcade-header"><div className="arcade-mark">✳ <span>BLOOMKEEPERS<br/>ARCADE</span></div><span>CONTROLLER {connection.toUpperCase()} · FIVE GAMES</span></header><section className="arcade-intro"><p className="arcade-kicker">CHOOSE A GAME</p><h1>Five games.<br/><em>One controller.</em></h1><p>Start with the grove, or jump into a quick round. Every game works with one controller and a keyboard.</p></section><section className="arcade-grid" aria-label="Arcade games">{games.map((game,index)=><button key={game.id} className={`arcade-card arcade-card-${game.id} ${focused===index?'is-focused':''}`} onClick={()=>setSelected(game.id)}><span className="card-number">0{index+1}</span><span className="card-kind">{game.kind}</span><strong>{game.name}</strong><span className="card-line">{game.line}</span><span className="card-play">PLAY ↗</span></button>)}</section><footer className="arcade-footer">JOYSTICK UP / DOWN TO CHOOSE · ATTACK / F TO PLAY</footer></main>}

createRoot(document.getElementById('root')!).render(<React.StrictMode>{new URLSearchParams(location.search).has('characters')?<CharacterGallery/>:<Arcade/>}</React.StrictMode>);
