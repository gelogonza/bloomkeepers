// The cabinet's real control panel (from public/models/arcade-cabinet.glb), shown under the game
// screen: the joystick tilts and the three buttons press down with the player's input.
import {Suspense,useMemo,useRef} from 'react';
import {Canvas,useFrame,useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Color,Group,Mesh,MeshStandardMaterial,PointLight,Vector3,type Object3D} from 'three';
import {idle,type Input} from '../game';

/** Latest input, written every frame by the game loops (showDeck) and read by the panel's render loop. */
export const deckInput:{current:Input}={current:idle()};

// Blender's panel tilt: atan2(1.06 - 1.00, .10 + .02); "up" out of the panel in three.js coordinates.
const TILT=Math.atan2(.06,.12);
const PANEL_UP=new Vector3(0,Math.cos(TILT),Math.sin(TILT));
// Each button's lit colour: the cap turns this colour and a small light pools it onto the panel.
const BUTTONS:[name:string,key:'attack'|'defend'|'ability',lit:string][]=[['Button blue','attack','#1f6bff'],['Button white','defend','#fff6e0'],['Button green','ability','#14e05a']];
type Btn={o:Object3D;key:'attack'|'defend'|'ability';rest:Vector3;mat:MeshStandardMaterial;base:Color;lit:Color;glow:number;light:PointLight;level:number};

function Panel(){
 const {scene}=useLoader(GLTFLoader,'/models/arcade-cabinet.glb');
 // Own copy, with its own materials, so pressing a button never lights up the menu cabinet.
 const rig=useMemo(()=>{
  const root=scene.clone(true);root.traverse(o=>{if(o instanceof Mesh&&o.material instanceof MeshStandardMaterial)o.material=o.material.clone();});
  // GLTFLoader sanitises node names (spaces become underscores), so look up both spellings.
  const find=(name:string)=>root.getObjectByName(name)??root.getObjectByName(name.replace(/ /g,'_'));
  // Pivot the shaft and ball around the joystick base so the stick tilts like the real one.
  const base=find('Joystick base');const pivot=new Group();
  if(base){pivot.position.copy(base.position);root.add(pivot);for(const n of ['Joystick shaft','Joystick ball']){const o=find(n);if(o)pivot.attach(o);}}
  const buttons=BUTTONS.flatMap(([name,key,lit])=>{const o=find(name) as Mesh|undefined;if(!o)return [];const mat=o.material as MeshStandardMaterial;
   const light=new PointLight(lit,0,.3,1.2);light.position.copy(o.position).addScaledVector(PANEL_UP,.09);root.add(light);
   return [{o,key,rest:o.position.clone(),mat,base:mat.color.clone(),lit:new Color(lit),glow:key==='defend'?0:mat.emissiveIntensity,light,level:0} as Btn];});
  for(const b of buttons)b.mat.emissive.copy(b.lit);
  const ball=find('Joystick ball') as Mesh|undefined,ballMat=ball?.material as MeshStandardMaterial|undefined;
  if(ballMat)ballMat.emissive.set('#ff2e88');
  const stickLight=new PointLight('#ff2e88',0,.4,1.5);if(base){stickLight.position.copy(base.position).addScaledVector(PANEL_UP,.09);root.add(stickLight);}
  return {root,pivot,buttons,ballMat,stickLight};
 },[scene]);
 const tilt=useRef({x:0,y:0});
 useFrame((_,dt)=>{
  const i=deckInput.current,k=1-Math.exp(-dt*25);
  tilt.current.x+=(i.x-tilt.current.x)*k;tilt.current.y+=(i.y-tilt.current.y)*k;
  // Push the stick toward the input direction: forward/back about x (along the panel), left/right about z.
  rig.pivot.rotation.set(tilt.current.y*.5,0,-tilt.current.x*.5);
  // Buttons sink, turn their lit colour and glow; the light eases out on release instead of snapping off.
  for(const b of rig.buttons){const down=i[b.key];b.level+=((down?1:0)-b.level)*(1-Math.exp(-dt*(down?40:10)));
   b.o.position.copy(b.rest).addScaledVector(PANEL_UP,-.006*b.level);b.mat.color.copy(b.base).lerp(b.lit,b.level);
   b.mat.emissiveIntensity=b.glow+b.level*(b.key==='defend'?.8:1.2);b.light.intensity=b.level*.12;}
  // The ball glows harder the further the stick is pushed.
  const push=Math.min(1,Math.hypot(tilt.current.x,tilt.current.y));
  if(rig.ballMat)rig.ballMat.emissiveIntensity=.15+push*2.2;rig.stickLight.intensity=push*.25;
 });
 return <primitive object={rig.root}/>;
}

export function ControlPanel3D(){
 // Looking down over the player's shoulder at the tilted panel.
 return <Canvas className="panel-canvas" dpr={[1,2]} gl={{antialias:true,alpha:true}} camera={{fov:15,position:[0,1.5,.92]}} onCreated={({camera})=>camera.lookAt(0,1.035,.37)}>
  <ambientLight intensity={1}/>
  <directionalLight position={[1.5,3,2]} intensity={2.4}/>
  <pointLight position={[-.9,1.5,.8]} intensity={4} color="#ff2e88"/>
  <pointLight position={[.9,1.4,.9]} intensity={3} color="#21e6ff"/>
  <Suspense fallback={null}><Panel/></Suspense>
 </Canvas>;
}
