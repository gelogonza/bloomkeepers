// The cabinet-style window every short game sits in: marquee header, CRT stage, pixel HUD,
// attract/game-over card and a READY → GO! countdown. Same palette and type as the arcade menu.
import {useEffect,useRef,type ReactNode} from 'react';
import {play} from '../sfx';
import type {Input} from '../game';
import {gamepadConnected} from '../input';
import {ControlPanel3D,deckInput} from './ControlPanel3D';

/** Mirror the player's input on the 3D control panel under the screen. Called by each game loop every frame. */
export function showDeck(input:Input){deckInput.current=input;}

/** Game logic waits this long after a start so the READY / GO! card can play. */
export const COUNTDOWN_MS=900;

const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

export function StatusPill({status}:{status:string}){
 const on=status==='connected';
 // A plain gamepad works without the bridge, so say so instead of reporting the bridge as offline.
 if(!on&&gamepadConnected())return <span className="status-pill on">GAMEPAD CONNECTED</span>;
 return <span className={`status-pill ${on?'on':''}`}>{on?'CONTROLLER CONNECTED':`CONTROLLER ${status.toUpperCase()}`}</span>;
}

export type Hud={left:ReactNode;mid:ReactNode;right:ReactNode};
/** banner: the big animated word that slams in when a round ends, before the card. */
export type Card={kicker:string;title:string;body:string;action:string;onAction:()=>void;ready:boolean;banner?:{text:string;win:boolean}};

export function EndBanner({text,win}:{text:string;win:boolean}){
 useEffect(()=>{play(win?'win':'lose');},[win]);
 return <div className={`end-banner ${win?'win':'lose'}`} aria-live="assertive"><span className="end-banner-text">{text}</span></div>;
}

export function GameFrame({id,title,kicker,status,hud,controls,card,runId,onExit,children,data,shake=0,scoreKey}:{
 id:string;title:string;kicker:string;status:string;hud:Hud;controls:string;card:Card|null;runId:number;onExit:()=>void;children:ReactNode;data:Record<string,string|number>;
 /** Bump this number to shake the screen once (damage, a point scored). */shake?:number;
 /** Changing this replays the score cell's pop. */scoreKey?:string|number;
}){
 const stage=useRef<HTMLElement>(null);
 useEffect(()=>{if(!shake||!stage.current||reduced())return;stage.current.animate([{transform:'translate(0,0)'},{transform:'translate(-7px,4px)'},{transform:'translate(6px,-5px)'},{transform:'translate(-4px,-2px)'},{transform:'translate(3px,3px)'},{transform:'translate(0,0)'}],{duration:280,easing:'steps(5)'});},[shake]);
 // READY beep, then GO! when play starts.
 useEffect(()=>{if(!runId)return;play('ready');const t=setTimeout(()=>play('go'),COUNTDOWN_MS*.75);return()=>clearTimeout(t);},[runId]);
 const attrs=Object.fromEntries(Object.entries(data).map(([k,v])=>[`data-${k}`,String(v)]));
 return <main className={`mini-game mini-${id}`} data-game={id} {...attrs}>
  <div className="arcade-sky" aria-hidden="true"/>
  <header className="mini-header">
   <button className="pixel-btn" onClick={onExit}><span className="btn-dot white"/>◀ Arcade</button>
   <div className="mini-title"><small>{kicker}</small><h1>{title}</h1></div>
   <StatusPill status={status}/>
  </header>
  <section className="mini-stage" ref={stage}><div className="crt">{children}<div className="crt-glass" aria-hidden="true"/></div>
  {card?.banner&&<EndBanner key={card.banner.text+runId} {...card.banner}/>}
  {card&&<div className={`mini-overlay ${card.ready?'is-ready':'is-over'} ${card.banner?'after-banner':''}`} key={card.kicker+runId}>
   <span className="arcade-kicker">{card.kicker}</span>
   <h2>{card.title}</h2>
   <p>{card.body}</p>
   <button className="insert-coin" onClick={card.onAction}><span className="btn-dot blue"/>{card.action}</button>
   <p className="overlay-hint"><span className="btn-dot blue"/> BLUE / F {card.ready?'START':'RETRY'}<span className="btn-dot white"/> WHITE / G EXIT</p>
  </div>}
  {runId>0&&<div className="countdown" key={runId} aria-hidden="true"><span className="cd-ready">READY</span><span className="cd-go">GO!</span></div>}
  </section>
  <div className="mini-hud"><span className="hud-cell">{hud.left}</span><strong className="hud-cell hud-score" key={scoreKey}>{hud.mid}</strong><span className="hud-cell">{hud.right}</span></div>
  <div className="control-deck" aria-hidden="true"><ControlPanel3D/></div>
  <p className="mini-controls">{controls}</p>
</main>;
}
