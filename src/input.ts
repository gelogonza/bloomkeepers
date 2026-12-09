import {idle,type Input} from './game';
export interface InputSource {read(player:number,now:number):Input;dispose():void}
export const controllerUrl=()=>`ws://${new URLSearchParams(window.location.search).get('controller')==='mac'?'127.0.0.1':window.location.hostname}:8787`;
const maps=[['KeyA','KeyD','KeyW','KeyS','KeyF','KeyG','KeyH'],['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyK','KeyL']];
export class KeyboardInput implements InputSource {
 keys=new Set<string>();pending=new Set<string>();down=(e:KeyboardEvent)=>{if(maps.flat().includes(e.code)){e.preventDefault();if(!this.keys.has(e.code)&&maps.some(m=>m.slice(4).includes(e.code)))this.pending.add(e.code);this.keys.add(e.code);}};up=(e:KeyboardEvent)=>{this.keys.delete(e.code)};clear=()=>{this.keys.clear();this.pending.clear()};
 constructor(){window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.clear);}
 read(player:number){const [l,r,u,d,a,b,c]=maps[player];const action=(key:string)=>{const queued=this.pending.delete(key);return this.keys.has(key)||queued};return {x:Number(this.keys.has(r))-Number(this.keys.has(l)),y:Number(this.keys.has(d))-Number(this.keys.has(u)),attack:action(a),defend:action(b),ability:action(c)};}
 dispose(){window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.clear);}
}
export function parsePacket(data:unknown):{player:number;input:Input}|null{
 if(!data||typeof data!=='object')return null;const p=data as Record<string,unknown>;
 if(![1,2].includes(p.player as number)||typeof p.x!=='number'||typeof p.y!=='number'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||![p.attack,p.defend,p.ability].every(v=>typeof v==='boolean'))return null;
 return {player:(p.player as number)-1,input:{x:Math.max(-1,Math.min(1,p.x)),y:Math.max(-1,Math.min(1,p.y)),attack:p.attack as boolean,defend:p.defend as boolean,ability:p.ability as boolean}};
}
export class RemoteInput implements InputSource {
 states=[{input:idle(),at:-Infinity},{input:idle(),at:-Infinity}];pending=[idle(),idle()];socket?:WebSocket;timer?:ReturnType<typeof setTimeout>;closed=false;link='offline';
 /** 'connected' only while Pico packets are arriving; 'no input' means the bridge is up but nothing reaches it. */
 get status(){const now=performance.now();return this.link!=='connected'?this.link:this.states.some(s=>now-s.at<1000)?'connected':'no input';}
 constructor(private url:string){this.connect();}
 connect(){if(this.closed)return;this.link='connecting';this.socket=new WebSocket(this.url);this.socket.onopen=()=>{this.link='connected'};this.socket.onmessage=e=>{try{const p=parsePacket(JSON.parse(e.data));if(p){const old=this.states[p.player].input;for(const key of ['attack','defend','ability'] as const)if(p.input[key]&&!old[key])this.pending[p.player][key]=true;this.states[p.player]={input:p.input,at:performance.now()};}}catch{/* Ignore malformed datagrams. */}};this.socket.onclose=()=>{this.link='offline';this.states.forEach(s=>s.at=-Infinity);this.pending=[idle(),idle()];if(!this.closed)this.timer=setTimeout(()=>this.connect(),1500);};this.socket.onerror=()=>this.socket?.close();}
 read(player:number,now:number){const s=this.states[player];const queued=this.pending[player];this.pending[player]=idle();return now-s.at<250?combine(s.input,queued):idle();}
 recentlySeen(player:number,now:number){return now-this.states[player].at<2000;}
 dispose(){this.closed=true;clearTimeout(this.timer);this.socket?.close();}
}
export function combine(a:Input,b:Input):Input{return {x:Math.max(-1,Math.min(1,a.x+b.x)),y:Math.max(-1,Math.min(1,a.y+b.y)),attack:a.attack||b.attack,defend:a.defend||b.defend,ability:a.ability||b.ability};}
