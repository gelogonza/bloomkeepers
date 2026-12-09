import {idle,type Input} from './game';
export interface InputSource {read(player:number,now:number):Input;dispose():void}
/**
 * Where the controller bridge runs. On the hosted (HTTPS) site, and with ?controller=mac, the bridge is on
 * the player's own computer (127.0.0.1). Served from the Linux PC over plain HTTP, it is on that PC.
 * Browsers allow an HTTPS page to reach ws://127.0.0.1, but not other plain ws:// addresses.
 */
export const controllerUrl=()=>{const mac=new URLSearchParams(window.location.search).get('controller')==='mac'||window.location.protocol==='https:';return `ws://${mac?'127.0.0.1':window.location.hostname}:8787`;};
const maps=[['KeyA','KeyD','KeyW','KeyS','KeyF','KeyG','KeyH'],['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyK','KeyL']];
export class KeyboardInput implements InputSource {
 keys=new Set<string>();pending=new Set<string>();down=(e:KeyboardEvent)=>{if(maps.flat().includes(e.code)){e.preventDefault();if(!this.keys.has(e.code)&&maps.some(m=>m.slice(4).includes(e.code)))this.pending.add(e.code);this.keys.add(e.code);}};up=(e:KeyboardEvent)=>{this.keys.delete(e.code)};clear=()=>{this.keys.clear();this.pending.clear()};
 constructor(){window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.clear);}
 read(player:number){const [l,r,u,d,a,b,c]=maps[player];const action=(key:string)=>{const queued=this.pending.delete(key);return this.keys.has(key)||queued};return combine({x:Number(this.keys.has(r))-Number(this.keys.has(l)),y:Number(this.keys.has(d))-Number(this.keys.has(u)),attack:action(a),defend:action(b),ability:action(c)},readGamepad(player));}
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
/**
 * Eases stick x/y toward the latest reading over ~45 ms. The Pico sends every 33 ms, so without this
 * movement visibly steps; keyboard presses also get a short ramp instead of jumping to full speed.
 * Buttons pass straight through.
 */
export function stickSmoother(tau=.045){
 let x=0,y=0,last=0;
 return (input:Input,now:number):Input=>{const dt=last?Math.min(.1,(now-last)/1000):1;last=now;const k=1-Math.exp(-dt/tau);
  x+=(input.x-x)*k;y+=(input.y-y)*k;if(Math.abs(x-input.x)<.01)x=input.x;if(Math.abs(y-input.y)<.01)y=input.y;return {...input,x,y};};
}

/**
 * Any USB or Bluetooth gamepad (Gamepad API), merged into the local keyboard input: no bridge needed.
 * Standard mapping: left stick or d-pad moves; A / Cross = blue (attack), B / Circle = white (defend),
 * X / Square or Y / Triangle = green (ability). Pad n is player n+1.
 */
export function readGamepad(player:number):Input{
 const pads=typeof navigator!=='undefined'&&navigator.getGamepads?navigator.getGamepads():[];
 const pad=[...pads].filter((p):p is Gamepad=>!!p&&p.connected)[player];if(!pad)return idle();
 const dead=(v:number)=>Math.abs(v)<.15?0:(v-Math.sign(v)*.15)/.85,b=(i:number)=>!!pad.buttons[i]?.pressed;
 const x=dead(pad.axes[0]??0)+(b(15)?1:0)-(b(14)?1:0),y=dead(pad.axes[1]??0)+(b(13)?1:0)-(b(12)?1:0);
 return {x:Math.max(-1,Math.min(1,x)),y:Math.max(-1,Math.min(1,y)),attack:b(0),defend:b(1),ability:b(2)||b(3)};
}
export const gamepadConnected=()=>typeof navigator!=='undefined'&&!!navigator.getGamepads&&[...navigator.getGamepads()].some(p=>p?.connected);
