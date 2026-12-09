import {createBossBrain,updateBoss,type Hazard,type Thornball} from './boss';
import {screenToWorld} from './motion';
export type Input = {x:number;y:number;attack:boolean;defend:boolean;ability:boolean};
export const idle = ():Input => ({x:0,y:0,attack:false,defend:false,ability:false});
export type Actor = {x:number;z:number;hp:number;cooldown:number;invincible:number;abilityCooldown:number;flash:number;vx:number;vz:number;facing:number;attackAnim:number;abilityAnim:number;pendingHit:boolean;defending:boolean;blockHit:number;flinch:number};
export type Phase = 'title'|'puzzle'|'combat'|'boss'|'restoring'|'won'|'lost';
/** Length of the guardian's death sequence and the grove's regrowth after the final hit. */
export const RESTORE_SECONDS=4.5;
export const pads = [{x:-3,z:2},{x:3,z:2}];
export const rocks = [{x:-5,z:-1,r:.8},{x:5,z:0,r:.8},{x:0,z:4.8,r:.7}];
export const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export const actor=(x:number,z:number):Actor=>({x,z,hp:6,cooldown:0,invincible:0,abilityCooldown:0,flash:0,vx:0,vz:0,facing:Math.PI,attackAnim:0,abilityAnim:0,pendingHit:false,defending:false,blockHit:0,flinch:0});
export type Effect={id:number;kind:'slash'|'bolt'|'impact'|'heal'|'shield'|'block'|'slam'|'quake'|'thornHit';x:number;z:number;tx:number;tz:number;age:number;duration:number;player:number;target?:Actor};
export type CombatText={id:number;text:string;x:number;z:number;y:number;age:number;color:string};
export type DamageRecord={time:number;amount:number;source:number};
export function createGame(playerCount:1|2=1){return {phase:'title' as Phase,players:playerCount===2?[actor(-1.6,4),actor(1.6,4)]:[actor(-1.6,4)],enemies:[{...actor(-3,-2),hp:4},{...actor(3,-2),hp:4}],boss:{...actor(0,-3.4),hp:24},time:0,charge:0,restoration:0,bossClock:0,pulse:0,vulnerable:0,link:[0,0],attackKind:0,effects:[] as Effect[],nextEffect:1,cameraYaw:Math.PI/4,bossBrain:createBossBrain(),hazards:[] as Hazard[],thornballs:[] as Thornball[],combatText:[] as CombatText[],damageHistory:[] as DamageRecord[]};}
export function joinDew(g:Game){if(g.players.length===1&&g.phase!=='won'&&g.phase!=='lost'){const ember=g.players[0];g.players.push(actor(Math.min(6.5,ember.x+1),ember.z));g.charge=0;}}
export function leaveDew(g:Game){if(g.players.length===2){g.players.pop();g.link=[0,0];g.charge=0;}}
export type Game=ReturnType<typeof createGame>;
export function move(a:Actor,x:number,z:number){const nx=Math.max(-6.5,Math.min(6.5,a.x+x)),nz=Math.max(-5.5,Math.min(5.5,a.z+z));if(!rocks.some(r=>Math.hypot(nx-r.x,nz-r.z)<r.r+.35)){a.x=nx;a.z=nz;}}
function effect(g:Game,kind:Effect['kind'],p:Actor,i:number,target={x:p.x,z:p.z},duration=.6){const e:Effect={id:g.nextEffect++,kind,x:p.x,z:p.z,tx:target.x,tz:target.z,age:0,duration,player:i};g.effects.push(e);return e;}
function hitText(g:Game,a:Actor,text:string,color:string){g.combatText.push({id:g.nextEffect++,text,x:a.x,z:a.z,y:a===g.boss?3:1.8,age:0,color});}
function applyDamage(g:Game,a:Actor,n:number,source:number){if(a.hp<=0)return;const amount=Math.min(n,a.hp);a.hp-=amount;a.flash=.25;a.flinch=a===g.boss?.14:.24;a.pendingHit=false;a.attackAnim=0;a.abilityAnim=0;a.vx*= -.2;a.vz*= -.2;hitText(g,a,`−${amount}`,source>=0?'#fff0ae':'#ff8b88');if(source>=0)g.damageHistory.push({time:g.time,amount,source});}
function receiveHit(g:Game,p:Actor,i:number,n:number,blockable=true){if(blockable&&i===0&&p.defending&&p.hp>0){if(p.blockHit<=0){effect(g,'block',p,i,{x:p.x+Math.sin(p.facing),z:p.z+Math.cos(p.facing)},.35);hitText(g,p,'BLOCK','#ffdd98');}p.blockHit=.25;return;}if(p.invincible<=0&&p.hp>0){applyDamage(g,p,n,-1);p.invincible=1;}}
// Every strike chips the guardian; opening its shell with an ability doubles the damage.
export const bossDamage=(g:Game)=>g.vulnerable>0?2:1;
export function damagePerSecond(g:Game,player:number){return g.damageHistory.filter(e=>e.source===player&&g.time-e.time<5).reduce((n,e)=>n+e.amount,0)/5;}
export function tick(g:Game,inputs:Input[],dt:number){
 if(['title','won','lost'].includes(g.phase))return;
 dt=Math.min(Math.max(dt,0),.05);g.time+=dt;g.combatText.forEach(t=>t.age+=dt);g.combatText=g.combatText.filter(t=>t.age<1.1);g.damageHistory=g.damageHistory.filter(t=>g.time-t.time<5);g.effects.forEach(e=>{e.age+=dt;if(e.kind==='bolt'&&e.target&&e.age>=e.duration){if(e.target.hp>0&&(e.target!==g.boss||g.bossBrain.height<.6)){applyDamage(g,e.target,e.target===g.boss?bossDamage(g):1,e.player);effect(g,'impact',e.target,e.player,e.target,.45);}delete e.target;}});g.effects=g.effects.filter(e=>e.age<e.duration);g.pulse=Math.max(0,g.pulse-dt);g.vulnerable=Math.max(0,g.vulnerable-dt);
 if(g.phase==='restoring'){g.restoration=Math.min(1,g.restoration+dt/RESTORE_SECONDS);if(g.restoration===1)g.phase='won';return;}
 g.players.forEach((p,i)=>{const a=inputs[i]??idle();p.flinch=Math.max(0,p.flinch-dt);p.cooldown-=dt;p.invincible-=dt;p.flash=Math.max(0,p.flash-dt);p.abilityCooldown-=dt;p.abilityAnim=Math.max(0,p.abilityAnim-dt);p.attackAnim=Math.max(0,p.attackAnim-dt);g.link[i]=Math.max(0,g.link[i]-dt);p.blockHit=Math.max(0,p.blockHit-dt);p.defending=a.defend&&p.hp>0;if(p.hp<=0){p.vx=0;p.vz=0;p.pendingHit=false;return;}if(p.flinch>0){p.defending=false;p.vx*=Math.exp(-18*dt);p.vz*=Math.exp(-18*dt);move(p,p.vx*dt,p.vz*dt);return;}if(p.defending){p.pendingHit=false;p.attackAnim=0;}
 const len=Math.max(1,Math.hypot(a.x,a.y));const speed=a.defend?(i===0?1.3:6):3.5;
 const direction=screenToWorld(a.x/len,a.y/len,g.cameraYaw);const drag=1-Math.exp(-18*dt);
 p.vx+=(direction.x*speed-p.vx)*drag;p.vz+=(direction.z*speed-p.vz)*drag;
 const oldX=p.x,oldZ=p.z;move(p,p.vx*dt,p.vz*dt);if(dt>0){p.vx=(p.x-oldX)/dt;p.vz=(p.z-oldZ)/dt;}
 if(Math.hypot(p.vx,p.vz)>.1&&p.attackAnim<=0)p.facing=Math.atan2(p.vx,p.vz);
 if(a.ability&&p.abilityCooldown<=0){p.abilityCooldown=5;p.abilityAnim=1.1;effect(g,i===0?'shield':'heal',p,i,p,1.4);g.link[i]=2;if(i===0)g.players.forEach(q=>{if(distance(p,q)<4)q.invincible=2;});else g.players.forEach(q=>{if(distance(p,q)<4)q.hp=Math.min(6,q.hp+2);});}
 if(a.defend&&i===1)p.invincible=Math.max(p.invincible,.08);
 if(a.attack&&!p.defending&&p.cooldown<=0&&p.attackAnim<=0){p.cooldown=i===0?.6:.8;p.attackAnim=i===0?.6:.8;p.pendingHit=true;
 const targets=g.phase==='combat'?g.enemies.filter(e=>e.hp>0):g.phase==='boss'?[g.boss]:[];
 const target=targets.filter(e=>distance(p,e)<(i===0?2.1:5.2)).sort((a,b)=>distance(p,a)-distance(p,b))[0];if(target)p.facing=Math.atan2(target.x-p.x,target.z-p.z);
 }
 // Damage and cast graphics happen on the animation's contact frame, not on keydown.
 if(p.pendingHit&&p.attackAnim<=(i===0?.36:.55)){
 p.pendingHit=false;const range=i===0?1.9:5.2;const targets=g.phase==='combat'?g.enemies.filter(e=>e.hp>0):g.phase==='boss'?[g.boss]:[];
 const target=targets.filter(e=>distance(p,e)<range).sort((a,b)=>distance(p,a)-distance(p,b))[0];
 const aim=target??{x:p.x+Math.sin(p.facing)*range,z:p.z+Math.cos(p.facing)*range};const shot=effect(g,i===0?'slash':'bolt',p,i,aim,i===0?.3:.35);if(i===1&&target)shot.target=target;
 if(i===0&&target&&(g.phase!=='boss'||g.bossBrain.height<.6)){applyDamage(g,target,g.phase==='boss'?bossDamage(g):1,i);effect(g,'impact',target,i,target,.45);}
 }

 });
 if(g.players.every(p=>p.hp<=0)){g.phase='lost';g.hazards=[];g.thornballs=[];return;}
 if(g.phase==='puzzle'){const occupied=g.players.length===1?distance(g.players[0],pads[0])<.85:pads.every(pad=>g.players.some(p=>p.hp>0&&distance(p,pad)<.85));g.charge=occupied?Math.min(2,g.charge+dt):Math.max(0,g.charge-dt);if(g.charge>=2)g.phase='combat';}
 if(g.phase==='combat'){g.enemies.forEach(e=>{e.flash=Math.max(0,e.flash-dt);e.flinch=Math.max(0,e.flinch-dt);if(e.hp<=0||e.flinch>0)return;const target=g.players.filter(p=>p.hp>0).sort((a,b)=>distance(a,e)-distance(b,e))[0];if(!target)return;const d=distance(e,target);if(d>.7)move(e,(target.x-e.x)/d*dt*1.15,(target.z-e.z)/d*dt*1.15);if(d<.9){const i=g.players.indexOf(target);receiveHit(g,target,i,1);}});if(g.enemies.every(e=>e.hp<=0)){g.phase='boss';g.players.forEach(p=>p.hp=6);}}
 if(g.phase==='boss'){
 if(g.players.length===2&&g.link.every(v=>v>0)&&distance(g.players[0],g.players[1])<4){g.vulnerable=4;g.link=[0,0];}
 if(g.players.length===1&&g.link[0]>0){g.vulnerable=4;g.link[0]=0;}
 updateBoss(g,dt,(p,i,n,blockable)=>receiveHit(g,p,i,n,blockable),(kind,x,z,duration)=>{effect(g,kind,{...g.boss,x,z},-1,{x,z},duration);});
 if(g.players.every(p=>p.hp<=0)){g.phase='lost';g.hazards=[];g.thornballs=[];}

 }
}
