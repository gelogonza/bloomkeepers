import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DataTexture,RedFormat,NearestFilter,Mesh,MeshToonMaterial,Group,Vector3,Color,Quaternion,Object3D,DoubleSide,ShaderMaterial} from 'three';
import {actor as createActor,type Actor,type Game} from './game';
import {createGait,updateGait,solveLeg} from './motion';
const ramp=new DataTexture(new Uint8Array([50,112,196,255]),4,1,RedFormat);ramp.minFilter=NearestFilter;ramp.magFilter=NearestFilter;ramp.needsUpdate=true;
function useCharacter(url:string){const {scene}=useLoader(GLTFLoader,url);return useMemo(()=>{const clone=scene.clone(true);clone.traverse(o=>{if(o instanceof Mesh){o.castShadow=true;o.receiveShadow=true;const old=Array.isArray(o.material)?o.material:[o.material];const made=old.map(m=>new MeshToonMaterial({color:m.color??new Color('white'),gradientMap:ramp,side:m.side}));made.forEach(m=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`float shade=dot(outgoingLight,vec3(.2126,.7152,.0722));
 outgoingLight=mix(outgoingLight*vec3(.62,.72,1.12),outgoingLight,smoothstep(.04,.45,shade));
 float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.5);
 outgoingLight+=vec3(.15,.24,.32)*rim*.35;
 #include <opaque_fragment>`);}});o.material=Array.isArray(o.material)?made:made[0];}});return clone},[scene]);}
const upAxis=new Vector3(0,1,0);
function placeBone(mesh:Mesh|null,a:Vector3,b:Vector3){if(!mesh)return;mesh.position.copy(a).add(b).multiplyScalar(.5);const dir=b.clone().sub(a);mesh.scale.set(1,dir.length(),1);mesh.quaternion.setFromUnitVectors(upAxis,dir.normalize());}
export function Keeper({actor,index,time}:{actor:Actor;index:number;time:number}){
 const model=useCharacter(`/models/${index===0?'ember':'dew'}.glb`);const root=useRef<Group>(null),body=useRef<Group>(null);const thigh=[useRef<Mesh>(null),useRef<Mesh>(null)],shin=[useRef<Mesh>(null),useRef<Mesh>(null)];
 const rig=useMemo(()=>{const puppet=model.clone(true);puppet.updateMatrixWorld(true);const feet:Object3D[]=[];const arms:Group[]=[];
 for(const side of [-1,1]){const foot=puppet.getObjectByName(`Boot_${side}`);if(foot){puppet.remove(foot);foot.position.set(0,0,0);feet.push(foot)}
 const shoulder=new Group();shoulder.position.set(side*.29,.95,0);puppet.add(shoulder);puppet.updateMatrixWorld(true);
 const parts:Object3D[]=[];puppet.traverse(o=>{if(o.name===`Sleeve_${side}`||o.name===`Paw_${side}`||(side===1&&['Walking','Seed_lantern','Staff_blossom','Blossom_center'].some(n=>o.name.startsWith(n))))parts.push(o)});parts.forEach(o=>shoulder.attach(o));arms.push(shoulder);
 }
 // Source files include connected rest-pose legs; the IK meshes replace them at runtime.
 puppet.traverse(o=>{if(o.name.startsWith('Thigh_')||o.name.startsWith('Shin_'))o.visible=false});return {model:puppet,feet,arms};
 },[model]);
 const gait=useRef(createGait(actor.x,actor.z,actor.facing));const last=useRef(time);const prev=useRef({x:actor.x,z:actor.z});const facingState=useRef(actor.facing);const guard=useRef(0);const guardMesh=useRef<Group>(null);
 useFrame(()=>{const dt=Math.min(Math.max(0,time-last.current),.05);last.current=time;
 if(Math.hypot(actor.x-prev.current.x,actor.z-prev.current.z)>1||time===0)gait.current=createGait(actor.x,actor.z,actor.facing);prev.current={x:actor.x,z:actor.z};
 const delta=Math.atan2(Math.sin(actor.facing-facingState.current),Math.cos(actor.facing-facingState.current));facingState.current+=delta*(1-Math.exp(-14*dt));if(time===0)facingState.current=actor.facing;const facing=facingState.current;guard.current+=((actor.defending?1:0)-guard.current)*(1-Math.exp(-14*dt));const defense=guard.current;updateGait(gait.current,actor.x,actor.z,actor.vx,actor.vz,facing,dt);const bob=gait.current.body-defense*.055;const speed=Math.hypot(actor.vx,actor.vz);
 const strike=actor.attackAnim>0?1-actor.attackAnim/(index===0?.6:.8):0;const casting=actor.abilityAnim>0?Math.sin(Math.PI*(1-actor.abilityAnim/1.1)):0;
 const ease=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 // Anticipation → quick contact → longer recovery, with zero velocity at each end.
 const swing=actor.attackAnim<=0?0:strike<.25?-.65*ease(strike/.25):strike<.44?-.65+1.65*ease((strike-.25)/.19):1-ease((strike-.44)/.56);
 const envelope=Math.sin(Math.PI*strike);
 if(root.current)root.current.rotation.y=facing;
 if(body.current){body.current.position.y=bob+Math.sin(time*2.5)*.006*(1-defense);body.current.rotation.x+=(Math.min(.1,speed*.02)+Math.sin(strike*Math.PI)*.10+defense*.16+actor.blockHit*.3-actor.flinch*.9-body.current.rotation.x)*(1-Math.exp(-18*dt));body.current.rotation.y+=((actor.attackAnim>0?swing*.3:0)-body.current.rotation.y)*(1-Math.exp(-20*dt));}
 rig.arms.forEach((arm,i)=>{const normal=casting*(-1.6)+(actor.attackAnim>0?(i===1?(-.65*envelope+swing*1.4):envelope*.25):Math.sin(time*11+i*Math.PI)*Math.min(.35,speed*.1));const guarded=i===0?-1.25:-.65;const target=normal*(1-defense)+guarded*defense;const alpha=1-Math.exp(-22*dt);arm.rotation.x+=(target-arm.rotation.x)*alpha;arm.rotation.z+=((i===0?1:-1)*(casting*.45+defense*.3)-arm.rotation.z)*alpha;});
 if(guardMesh.current){guardMesh.current.visible=index===0&&defense>.015;guardMesh.current.scale.setScalar(.6+defense*.4+actor.blockHit*.3);guardMesh.current.position.z=.66-actor.blockHit*.25;}
 const c=Math.cos(facing),sn=Math.sin(facing);
 gait.current.feet.forEach((f,i)=>{const side=i===0?-1:1;const dx=f.x-actor.x,dz=f.z-actor.z;const foot=new Vector3(dx*c-dz*sn,f.y,dx*sn+dz*c);const hip=new Vector3(side*.19,.67+bob,0);const knee=solveLeg(hip,foot,{x:0,y:0,z:1},.30);const k=new Vector3(knee.x,knee.y,knee.z);placeBone(thigh[i].current,hip,k);placeBone(shin[i].current,k,foot);if(rig.feet[i]){rig.feet[i].position.copy(foot);rig.feet[i].rotation.x=f.stepping?Math.sin(f.phase*Math.PI)*-.18:0;}});
 });
 return <group position={[actor.x,0,actor.z]} rotation={actor.hp<=0?[0,0,.9]:[0,0,0]}>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,.018,0]}><circleGeometry args={[.48,32]}/><meshBasicMaterial color="#263e37" transparent opacity={.17} depthWrite={false}/></mesh>
 <group ref={root}>
 <group ref={body}><primitive object={rig.model}/></group><group ref={guardMesh} position={[0,.96,.66]}><mesh><sphereGeometry args={[.62,24,16,0,Math.PI]}/><meshBasicMaterial color="#e7bc72" transparent opacity={.17} side={DoubleSide} depthWrite={false}/></mesh><mesh><torusGeometry args={[.58,.027,8,48]}/><meshBasicMaterial color="#ffd88c"/></mesh><mesh rotation={[0,0,Math.PI/4]}><ringGeometry args={[.16,.20,4]}/><meshBasicMaterial color="#ffe5a8" side={DoubleSide}/></mesh></group>
 {[0,1].map(i=><group key={i}><mesh ref={thigh[i]} castShadow><cylinderGeometry args={[.105,.09,1,12]}/><meshToonMaterial color={index===0?'#703d28':'#264c50'} gradientMap={ramp}/></mesh><mesh ref={shin[i]} castShadow><cylinderGeometry args={[.09,.08,1,12]}/><meshToonMaterial color={index===0?'#703d28':'#264c50'} gradientMap={ramp}/></mesh>{rig.feet[i]&&<primitive object={rig.feet[i]}/>}</group>)}
 </group>
 {actor.invincible>0&&<mesh position={[0,1,0]}><sphereGeometry args={[1.05,24,16]}/><meshBasicMaterial color={index===0?'#ffd986':'#b3e9f3'} transparent opacity={.1} depthWrite={false}/></mesh>}
 </group>
}
export function Guardian({time,restored,vulnerable,game}:{time:number;restored:boolean;vulnerable:boolean;game?:Game}){const model=useCharacter('/models/guardian.glb');const root=useRef<Group>(null);const facing=useRef(0);useFrame((_,dt)=>{if(root.current){const b=game?.boss,s=game?.bossBrain;const goal=b?.facing??0;facing.current+=Math.atan2(Math.sin(goal-facing.current),Math.cos(goal-facing.current))*(1-Math.exp(-6*Math.min(dt,.05)));root.current.rotation.y=facing.current;const crouch=s?.mode==='windup'?Math.min(1,s.clock)*.18:s?.mode==='leap'?-.08:s?.mode==='recover'?Math.max(0,.15-s.clock*.25):0;root.current.scale.set(1+crouch*.35,1-crouch+Math.sin(time*1.4)*.018,1+crouch*.35);root.current.rotation.z=s?.mode==='roam'?Math.sin(time*5)*.035:Math.sin(time*.7)*.015;root.current.rotation.x=(s?.mode==='cast'?-.12:s?.mode==='quake'?Math.sin(s.clock*9)*.09:0)-(b?.flinch??0)*.9;
 // Death: convulse, drop to its knees, then shrink and rise away as light (see GuardianDeath).
 const dying=game&&(game.phase==='restoring'||game.phase==='won');root.current.position.y=0;
 if(dying){const r=game.phase==='won'?1:game.restoration,band=(a:number,b:number)=>{const x=Math.min(1,Math.max(0,(r-a)/(b-a)));return x*x*(3-2*x);};
  const shake=Math.max(0,1-r/.25),kneel=band(.18,.6),fade=band(.62,.95);
  root.current.rotation.z=Math.sin(time*48)*.13*shake;root.current.rotation.x=.55*kneel;
  const k=1-fade;root.current.scale.set((1+.12*shake)*k,(1-.22*kneel)*k+.0001,(1+.12*shake)*k);root.current.position.y=-.35*kneel+fade*1.2;}
}});return <group position={[game?.boss.x??0,game?.bossBrain.height??0,game?.boss.z??-3.4]}><group ref={root}><primitive object={model}/></group><mesh position={[0,1.15,.72]} rotation={[0,0,time*.15]}><octahedronGeometry args={[.15]}/><meshToonMaterial color={restored?'#c5e8a2':vulnerable?'#ffe3a5':'#c298c8'} gradientMap={ramp}/></mesh>{game?.bossBrain.mode==='cast'&&<mesh position={[0,1.4,0]} scale={.2+game.bossBrain.clock*.9}><sphereGeometry args={[1,16,12]}/><meshBasicMaterial color="#b9ed75" transparent opacity={.18} depthWrite={false}/></mesh>}</group>}

// Separate art-review camera: inspect the shipped meshes at a useful size.
export function CharacterGallery(){return <div style={{height:'100dvh',background:'#e9e2c8'}}><GalleryCanvas/><div style={{position:'absolute',left:40,top:30,color:'#31443e'}}><a href="/" style={{color:'inherit'}}>← Back to the grove</a><h1 style={{fontSize:34,margin:'18px 0'}}>The Bloomkeepers</h1><p>Ember · the protector &nbsp; / &nbsp; Dew · the mender</p></div></div>}
import {Canvas} from '@react-three/fiber';
import {Suspense} from 'react';
function GalleryCanvas(){return <Canvas shadows orthographic camera={{position:[4,5,11],zoom:125}} onCreated={({camera})=>camera.lookAt(0,1,0)}><color attach="background" args={['#e9e2c8']}/><hemisphereLight args={['#deedff','#8a7188',.85]}/><directionalLight position={[-5,8,5]} intensity={2.8} color="#ffe2a6" castShadow shadow-normalBias={.035} shadow-bias={-.0002} shadow-mapSize={[2048,2048]}/><mesh rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[200,200]}/><meshStandardMaterial color="#e9e2c8"/></mesh><Suspense fallback={null}><Keeper actor={{...createActor(-1.4,1),facing:.35}} index={0} time={0}/><Keeper actor={{...createActor(1,1),facing:.35}} index={1} time={0}/><Guardian time={0} restored={true} vulnerable={false}/></Suspense></Canvas>}
