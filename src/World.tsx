import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {useRef,Suspense} from 'react';
import {CombatNumbers} from './CombatNumbers';
import {BossEffects,GuardianDeath} from './BossEffects';
import {CameraRig} from './CameraRig';
import {ActionEffects,ProceduralLight} from './Effects';
import {Keeper,Guardian} from './Characters';
import {BakedGrove,Meadow,Pond,Motes} from './Environment';
import {Group,ACESFilmicToneMapping,PCFSoftShadowMap} from 'three';
import {pads,type Game,type Actor} from './game';
function Stone({position,scale=1,color='#637676'}:{position:[number,number,number];scale?:number;color?:string}){return <mesh position={position} scale={scale} castShadow receiveShadow><dodecahedronGeometry args={[1,0]}/><meshStandardMaterial color={color} roughness={1}/></mesh>}
function Scene({game,step}:{game:Game;step:(dt:number)=>void}){const root=useRef<Group>(null);useFrame((_,dt)=>{step(dt);});const alive=game.restoration>.45;return <><CameraRig game={game}/><ActionEffects game={game}/><BossEffects game={game}/><GuardianDeath game={game}/><CombatNumbers entries={game.combatText}/><ProceduralLight game={game}/>
 <color attach="background" args={['#121d2b']}/><fog attach="fog" args={['#121d2b',14,45]}/><hemisphereLight args={['#748bb9','#261c39',.6]}/><ambientLight intensity={.07}/><directionalLight castShadow position={[-6,9,5]} intensity={2.0} color="#c4d7ff" shadow-mapSize={[2048,2048]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-normalBias={.04} shadow-bias={-.0001} shadow-radius={4}/>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.6,0]}><planeGeometry args={[200,200]}/><meshStandardMaterial color="#142b2c"/></mesh>
 <group ref={root}>
 {[-4.3,4.3].map(x=><pointLight key={x} position={[x,2.1,2]} color="#ffb65c" intensity={5} distance={6} decay={2}/>)}
 <mesh receiveShadow rotation={[-Math.PI/2,0,0]} position={[0,.003,0]}><planeGeometry args={[14,11]}/><shadowMaterial transparent opacity={.22} depthWrite={false}/></mesh>
 <Suspense fallback={null}><BakedGrove restoration={game.restoration}/></Suspense><Meadow restoration={game.restoration}/><Pond/><Motes/>
 {pads.slice(0,game.players.length).map((p,i)=><group key={i} position={[p.x,.03,p.z]}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.65,.85,32]}/><meshStandardMaterial color={i===0?'#ffc787':'#91d9eb'} emissive={i===0?'#ffc787':'#91d9eb'} emissiveIntensity={game.charge/2}/></mesh><mesh position={[0,.04,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.63,32]}/><meshStandardMaterial color="#718b80"/></mesh></group>)}
 <Suspense fallback={null}>{game.players.map((p,i)=><Keeper key={i} actor={p} index={i} time={game.time}/>)}</Suspense>
 {game.phase==='combat'&&game.enemies.filter(e=>e.hp>0).map((e,i)=><group key={i} position={[e.x,.55,e.z]}><Stone position={[0,0,0]} scale={.55} color={e.flash>0?'#fff':'#a18ba9'}/><mesh position={[0,.12,.45]}><boxGeometry args={[.4,.08,.1]}/><meshStandardMaterial color="#edb2de" emissive="#edb2de"/></mesh></group>)}
 <Suspense fallback={null}><Guardian game={game} time={game.time} restored={alive} vulnerable={game.vulnerable>0}/></Suspense>

 </group></>}
export function World(props:{game:Game;step:(dt:number)=>void}){return <Canvas shadows camera={{position:[0,4,12],fov:55,near:.1,far:100}} dpr={[1,1.5]} gl={{toneMapping:ACESFilmicToneMapping,toneMappingExposure:1}} onCreated={({camera,gl})=>{camera.lookAt(0,1,3);gl.shadowMap.type=PCFSoftShadowMap}}><Scene {...props}/></Canvas>}
