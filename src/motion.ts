/** Small deterministic motion solver for the flat playable arena. No ragdoll simulation. */
export type Point3={x:number;y:number;z:number};
export function spring(value:number,velocity:number,target:number,dt:number,stiffness=140,damping=24){
 const steps=Math.max(1,Math.ceil(dt/(1/120))),h=dt/steps;
 for(let i=0;i<steps;i++){velocity+=(stiffness*(target-value)-damping*velocity)*h;value+=velocity*h;}
 return {value,velocity};
}
export function solveLeg(hip:Point3,foot:Point3,forward:Point3,length=.30):Point3{
 const dx=foot.x-hip.x,dy=foot.y-hip.y,dz=foot.z-hip.z;const d=Math.hypot(dx,dy,dz)||.001;
 // Project a forward knee pole perpendicular to the hip-to-ankle line.
 const dot=(forward.x*dx+forward.y*dy+forward.z*dz)/d;let px=forward.x-dx/d*dot,py=forward.y-dy/d*dot,pz=forward.z-dz/d*dot;
 const pl=Math.hypot(px,py,pz)||1;px/=pl;py/=pl;pz/=pl;
 const bend=Math.sqrt(Math.max(0,length*length-Math.min(d,length*2)**2/4));
 return {x:(hip.x+foot.x)/2+px*bend,y:(hip.y+foot.y)/2+py*bend,z:(hip.z+foot.z)/2+pz*bend};
}
export type Foot={x:number;y:number;z:number;sx:number;sz:number;tx:number;tz:number;phase:number;stepping:boolean};
export type Gait={feet:Foot[];next:number;body:number;bodyVelocity:number};
export function createGait(x:number,z:number,facing:number):Gait{return {feet:[-1,1].map(side=>({x:x+Math.cos(facing)*side*.19,y:.16,z:z-Math.sin(facing)*side*.19,sx:0,sz:0,tx:0,tz:0,phase:1,stepping:false})),next:0,body:0,bodyVelocity:0};}
export function updateGait(g:Gait,x:number,z:number,vx:number,vz:number,facing:number,dt:number){
 if(dt<=0)return;const speed=Math.hypot(vx,vz);
 const desired=[-1,1].map(side=>({x:x+Math.cos(facing)*side*.19+vx*.07,z:z-Math.sin(facing)*side*.19+vz*.07}));
 const active=g.feet.some(f=>f.stepping);
 if(!active){for(const index of [g.next,1-g.next]){const f=g.feet[index],d=desired[index];if(Math.hypot(f.x-d.x,f.z-d.z)>(speed>.15?.21:.035)){f.sx=f.x;f.sz=f.z;f.tx=d.x;f.tz=d.z;f.phase=0;f.stepping=true;g.next=1-index;break;}}}
 for(const f of g.feet){if(f.stepping){f.phase=Math.min(1,f.phase+dt/Math.max(.065,Math.min(.18,.32/Math.max(speed,1))));const t=f.phase,tween=t*t*(3-2*t);f.x=f.sx+(f.tx-f.sx)*tween;f.z=f.sz+(f.tz-f.sz)*tween;f.y=.16+Math.sin(Math.PI*t)*.13;if(t===1){f.stepping=false;f.y=.16;}}}
 // Keep the foot in the short leg's reachable envelope during fast dashes.
 for(let i=0;i<2;i++){const f=g.feet[i],side=i===0?-1:1;const hx=x+Math.cos(facing)*side*.19,hz=z-Math.sin(facing)*side*.19;const dx=f.x-hx,dz=f.z-hz,d=Math.hypot(dx,dz);if(d>.29){f.x=hx+dx/d*.29;f.z=hz+dz/d*.29;}}
 // A damped vertical spring compresses under each step, then returns to rest.
 const lift=Math.max(...g.feet.map(f=>f.y-.16));const result=spring(g.body,g.bodyVelocity,-lift*.25,dt);g.body=result.value;g.bodyVelocity=result.velocity;
}
export function screenToWorld(x:number,y:number,yaw:number){return {x:x*Math.cos(yaw)+y*Math.sin(yaw),z:y*Math.cos(yaw)-x*Math.sin(yaw)}};
