import {AdditiveBlending,DoubleSide} from 'three';
import type {Game} from './game';
export function BossEffects({game:g}:{game:Game}){return <>
 {g.hazards.map(h=>{const ready=h.age>=h.warning;const charge=Math.min(1,h.age/h.warning);const color=ready?'#ffe6a0':h.kind==='slam'?'#ff9c70':'#d6ee78';return <group key={h.id} position={[h.x,.09,h.z]}>
 <mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[h.radius-.09,h.radius,64]}/><meshBasicMaterial color={color} transparent opacity={.8} side={DoubleSide} depthWrite={false}/></mesh>
 <mesh rotation={[-Math.PI/2,0,0]} scale={ready?1:charge}><circleGeometry args={[h.radius,64]}/><meshBasicMaterial color={color} transparent opacity={ready?.3:.10+charge*.12} depthWrite={false}/></mesh>
 {[0,1,2,3].map(i=><mesh key={i} position={[Math.cos(i*Math.PI/2)*h.radius,0,Math.sin(i*Math.PI/2)*h.radius]} rotation={[-Math.PI/2,0,i*Math.PI/2]}><planeGeometry args={[.13,.45]}/><meshBasicMaterial color={color} depthWrite={false}/></mesh>)}
 {ready&&Array.from({length:10},(_,i)=>{const a=i*2.4,r=(i%3+1)/4*h.radius;const height=Math.sin(Math.min(1,(h.age-h.warning)/h.active)*Math.PI)*(.4+(i%3)*.3);return <mesh key={i} position={[Math.sin(a)*r,height/2,Math.cos(a)*r]} rotation={[.15*Math.sin(a),a,.15*Math.cos(a)]}><coneGeometry args={[.15,height+.02,5]}/><meshStandardMaterial color={h.kind==='quake'?'#637c45':'#7e7563'} emissive="#b48032" emissiveIntensity={.3}/></mesh>})}
 </group>})}
 {g.thornballs.map(f=><group key={f.id} position={[f.x,1,f.z]} rotation={[f.age*5,f.age*7,0]}><mesh><icosahedronGeometry args={[.24,1]}/><meshBasicMaterial color="#d9ff8f"/></mesh><mesh scale={1.7}><icosahedronGeometry args={[.24,1]}/><meshBasicMaterial color="#86da55" transparent opacity={.3} blending={AdditiveBlending} depthWrite={false}/></mesh>{Array.from({length:6},(_,i)=><mesh key={i} position={[Math.sin(i*2.4)*.3,Math.cos(i*1.8)*.3,Math.cos(i*2.4)*.3]} rotation={[i,i*.3,i*.7]}><coneGeometry args={[.08,.3,4]}/><meshBasicMaterial color={i%2?'#ffbf61':'#8fca57'}/></mesh>)}</group>)}
 </>}
