import {AdditiveBlending,DoubleSide} from 'three';
import type {Game} from './game';
import {RESTORE_SECONDS} from './game';

const PETALS=Array.from({length:56},(_,i)=>{const a=i*2.399963,up=.35+((i*37)%11)/11;return {dx:Math.cos(a),dz:Math.sin(a),up,reach:1.8+((i*53)%7)/2.2,spin:i%2?1:-1,color:['#c5e8a2','#ffd6e8','#fff3c4','#b9ed75','#f6b6d6'][i%5],size:.07+(i%4)*.025};});
const band=(r:number,a:number,b:number)=>Math.min(1,Math.max(0,(r-a)/(b-a)));
/** The guardian's death: a hit flash, a shock ring, a pillar of light and a burst of petals that drift down. */
export function GuardianDeath({game:g}:{game:Game}){
 if(g.phase!=='restoring')return null;
 const r=g.restoration,x=g.boss.x,z=g.boss.z,t=r*RESTORE_SECONDS;
 const flash=Math.max(0,1-r/.12),ring=band(r,.55,.8),pillar=band(r,.5,.68)*(1-band(r,.85,1)),burst=band(r,.6,1);
 return <group position={[x,0,z]}>
  {flash>0&&<mesh position={[0,1.2,0]} scale={1.4+(1-flash)*1.5}><sphereGeometry args={[1,24,16]}/><meshBasicMaterial color="#fff6e0" transparent opacity={flash*.75} blending={AdditiveBlending} depthWrite={false}/></mesh>}
  {ring>0&&ring<1&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.12,0]} scale={.5+ring*7}><ringGeometry args={[.85,1,64]}/><meshBasicMaterial color="#fff3c4" transparent opacity={(1-ring)*.9} side={DoubleSide} blending={AdditiveBlending} depthWrite={false}/></mesh>}
  {pillar>0&&<mesh position={[0,4,0]} scale={[.35+pillar*.5,1,.35+pillar*.5]}><cylinderGeometry args={[1,1.25,8,32,1,true]}/><meshBasicMaterial color="#fff1b8" transparent opacity={pillar*.55} side={DoubleSide} blending={AdditiveBlending} depthWrite={false}/></mesh>}
  {burst>0&&PETALS.map((p,i)=>{const e=1-(1-burst)**3,y=.9+p.up*4*e-2.6*burst*burst;return <mesh key={i} position={[p.dx*p.reach*e,Math.max(.05,y),p.dz*p.reach*e]} rotation={[t*3*p.spin,t*2,i]} scale={p.size*(1-band(r,.92,1)*.6)}><octahedronGeometry args={[1,0]}/><meshBasicMaterial color={p.color} transparent opacity={1-band(r,.9,1)}/></mesh>;})}
 </group>;
}
export function BossEffects({game:g}:{game:Game}){return <>
 {g.hazards.map(h=>{const ready=h.age>=h.warning;const charge=Math.min(1,h.age/h.warning);const color=ready?'#ffe6a0':h.kind==='slam'?'#ff9c70':'#d6ee78';return <group key={h.id} position={[h.x,.09,h.z]}>
 <mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[h.radius-.09,h.radius,64]}/><meshBasicMaterial color={color} transparent opacity={.8} side={DoubleSide} depthWrite={false}/></mesh>
 <mesh rotation={[-Math.PI/2,0,0]} scale={ready?1:charge}><circleGeometry args={[h.radius,64]}/><meshBasicMaterial color={color} transparent opacity={ready?.3:.10+charge*.12} depthWrite={false}/></mesh>
 {[0,1,2,3].map(i=><mesh key={i} position={[Math.cos(i*Math.PI/2)*h.radius,0,Math.sin(i*Math.PI/2)*h.radius]} rotation={[-Math.PI/2,0,i*Math.PI/2]}><planeGeometry args={[.13,.45]}/><meshBasicMaterial color={color} depthWrite={false}/></mesh>)}
 {ready&&Array.from({length:10},(_,i)=>{const a=i*2.4,r=(i%3+1)/4*h.radius;const height=Math.sin(Math.min(1,(h.age-h.warning)/h.active)*Math.PI)*(.4+(i%3)*.3);return <mesh key={i} position={[Math.sin(a)*r,height/2,Math.cos(a)*r]} rotation={[.15*Math.sin(a),a,.15*Math.cos(a)]}><coneGeometry args={[.15,height+.02,5]}/><meshStandardMaterial color={h.kind==='quake'?'#637c45':'#7e7563'} emissive="#b48032" emissiveIntensity={.3}/></mesh>})}
 </group>})}
 {g.thornballs.map(f=><group key={f.id} position={[f.x,1,f.z]} rotation={[f.age*5,f.age*7,0]}><mesh><icosahedronGeometry args={[.24,1]}/><meshBasicMaterial color="#d9ff8f"/></mesh><mesh scale={1.7}><icosahedronGeometry args={[.24,1]}/><meshBasicMaterial color="#86da55" transparent opacity={.3} blending={AdditiveBlending} depthWrite={false}/></mesh>{Array.from({length:6},(_,i)=><mesh key={i} position={[Math.sin(i*2.4)*.3,Math.cos(i*1.8)*.3,Math.cos(i*2.4)*.3]} rotation={[i,i*.3,i*.7]}><coneGeometry args={[.08,.3,4]}/><meshBasicMaterial color={i%2?'#ffbf61':'#8fca57'}/></mesh>)}</group>)}
 </>}
