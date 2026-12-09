import type {Actor,Game,Effect} from './game';
export type BossMode='roam'|'windup'|'leap'|'cast'|'quake'|'recover';
export type BossBrain={mode:BossMode;clock:number;cycle:number;height:number;sx:number;sz:number;tx:number;tz:number};
export type Hazard={id:number;kind:'slam'|'quake';x:number;z:number;radius:number;age:number;warning:number;active:number;erupted:boolean};
export type Thornball={id:number;x:number;z:number;vx:number;vz:number;age:number};
export const createBossBrain=():BossBrain=>({mode:'roam',clock:0,cycle:0,height:0,sx:0,sz:-3.4,tx:0,tz:0});
const obstacles=[{x:-5,z:-1,r:.8},{x:5,z:0,r:.8},{x:0,z:4.8,r:.7}];
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export function landingPoint(x:number,z:number){x=Math.max(-5.4,Math.min(5.4,x));z=Math.max(-4.5,Math.min(4.5,z));for(const r of obstacles){const d=Math.hypot(x-r.x,z-r.z);if(d<r.r+1){const a=Math.atan2(z-r.z,x-r.x);x=r.x+Math.cos(a)*(r.r+1);z=r.z+Math.sin(a)*(r.r+1);}}return {x:Math.max(-5.4,Math.min(5.4,x)),z:Math.max(-4.5,Math.min(4.5,z))};}
export function segmentDistance(px:number,pz:number,ax:number,az:number,bx:number,bz:number){const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(px-ax-t*dx,pz-az-t*dz)}
type Hit=(p:Actor,i:number,damage:number,blockable?:boolean)=>void;
type Emit=(kind:Effect['kind'],x:number,z:number,duration:number)=>void;
export function updateBoss(g:Game,dt:number,hit:Hit,emit:Emit){
 if(dt<=0)return;const b=g.boss,s=g.bossBrain;const living=g.players.filter(p=>p.hp>0);if(!living.length)return;
 if(b.hp<=0){g.hazards=[];g.thornballs=[];s.height=0;g.phase='restoring';return;}
 b.flash=Math.max(0,b.flash-dt);b.flinch=Math.max(0,b.flinch-dt);s.clock+=dt;
 for(const h of g.hazards){h.age+=dt;if(h.age>=h.warning){if(!h.erupted){h.erupted=true;emit(h.kind,h.x,h.z,.65);}if(h.age<h.warning+h.active)g.players.forEach((p,i)=>{if(p.hp>0&&dist(p,h)<h.radius+.25)hit(p,i,2,h.kind==='slam');});}}
 g.hazards=g.hazards.filter(h=>h.age<h.warning+h.active);
 g.thornballs=g.thornballs.filter(f=>{const ox=f.x,oz=f.z;f.age+=dt;f.x+=f.vx*dt;f.z+=f.vz*dt;if(f.age>3.5||Math.abs(f.x)>8||Math.abs(f.z)>7)return false;
 for(let i=0;i<g.players.length;i++){const p=g.players[i];if(p.hp>0&&segmentDistance(p.x,p.z,ox,oz,f.x,f.z)<.62){hit(p,i,1,true);emit('thornHit',f.x,f.z,.35);return false;}}
 if(obstacles.some(r=>segmentDistance(r.x,r.z,ox,oz,f.x,f.z)<r.r+.2)){emit('thornHit',f.x,f.z,.35);return false;}return true;});
 const target=living[s.cycle%living.length];
 if(s.mode==='roam'){
 const d=dist(b,target),angle=Math.atan2(target.x-b.x,target.z-b.z);b.facing=angle;
 // Circle the target while approaching, so the guardian doesn't remain a stationary turret.
 const dx=(Math.sin(angle)*(d>2.8?1:-.25)+Math.cos(angle)*.38)*dt*1.15*(b.flinch>0?.25:1);
 const dz=(Math.cos(angle)*(d>2.8?1:-.25)-Math.sin(angle)*.38)*dt*1.15*(b.flinch>0?.25:1);
 const p=landingPoint(b.x+dx,b.z+dz);b.vx=(p.x-b.x)/dt;b.vz=(p.z-b.z)/dt;b.x=p.x;b.z=p.z;
 if(s.clock>=2){s.clock=0;b.vx=0;b.vz=0;const attack=s.cycle%3;const point=landingPoint(target.x,target.z);s.tx=point.x;s.tz=point.z;s.sx=b.x;s.sz=b.z;
 if(attack===0){s.mode='windup';g.hazards.push({id:g.nextEffect++,kind:'slam',x:s.tx,z:s.tz,radius:2.25,age:0,warning:1.8,active:.4,erupted:false});}
 else if(attack===1)s.mode='cast';
 else{s.mode='quake';g.players.filter(p=>p.hp>0).forEach((p,i)=>g.hazards.push({id:g.nextEffect++,kind:'quake',x:p.x,z:p.z,radius:1.5,age:0,warning:1.2+i*.3,active:.65,erupted:false}));}
 }
 }else if(s.mode==='windup'&&s.clock>=1){s.mode='leap';s.clock=0;}
 else if(s.mode==='leap'){const t=Math.min(1,s.clock/.8),e=t*t*(3-2*t);b.x=s.sx+(s.tx-s.sx)*e;b.z=s.sz+(s.tz-s.sz)*e;s.height=Math.sin(t*Math.PI)*3.5;if(t===1){s.height=0;s.mode='recover';s.clock=0;g.vulnerable=Math.max(g.vulnerable,1.8);}}
 else if(s.mode==='cast'&&s.clock>=.85){for(const p of living){const angle=Math.atan2(p.x-b.x,p.z-b.z);for(const spread of [-.2,0,.2]){const a=angle+spread;g.thornballs.push({id:g.nextEffect++,x:b.x+Math.sin(a)*1.35,z:b.z+Math.cos(a)*1.35,vx:Math.sin(a)*4.2,vz:Math.cos(a)*4.2,age:0});}}s.mode='recover';s.clock=0;}
 else if(s.mode==='quake'&&s.clock>=2.1){s.mode='recover';s.clock=0;}
 else if(s.mode==='recover'&&s.clock>=1.25){s.mode='roam';s.clock=0;s.cycle++;}
}
export function bossCue(g:Game){const s=g.bossBrain;return s.mode==='windup'||s.mode==='leap'?'LEAP SLAM — leave the marked circle':s.mode==='cast'?'THORNFIRE — sidestep or block':s.mode==='quake'?'ROOTQUAKE — move off the marked ground':g.vulnerable>0?'SHELL OPEN — double damage':g.players.length===1?'Strike! Use H to open the shell for double damage':'Strike! Pair H + L nearby for double damage';}
