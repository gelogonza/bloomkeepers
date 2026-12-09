// The Blender-built arcade cabinet (tools/build_arcade_cabinet.py). Its 'Screen' mesh plays the
// selected game's pixel-art preview and its 'Marquee' mesh shows the game's name.
import {Suspense,useEffect,useMemo,useRef} from 'react';
import {Canvas,useFrame,useLoader,useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CanvasTexture,Mesh,MeshStandardMaterial,NearestFilter,SRGBColorSpace,Vector3,type Group} from 'three';
import {drawThumbnail,THUMB_W,THUMB_H} from './thumbnails';

function makeTexture(canvas:HTMLCanvasElement,pixel:boolean){const t=new CanvasTexture(canvas);t.flipY=false;t.colorSpace=SRGBColorSpace;if(pixel){t.magFilter=NearestFilter;t.minFilter=NearestFilter;}return t;}

function drawMarquee(canvas:HTMLCanvasElement,name:string){
 const c=canvas.getContext('2d')!,w=canvas.width,h=canvas.height;
 const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#ff7b00');g.addColorStop(.5,'#ff2e88');g.addColorStop(1,'#21e6ff');
 c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#0d0221';c.fillRect(10,10,w-20,h-20);
 let size=h*.5;c.font=`${size}px Bungee, Impact, sans-serif`;while(c.measureText(name.toUpperCase()).width>w-60&&size>10){size-=2;c.font=`${size}px Bungee, Impact, sans-serif`;}
 c.textAlign='center';c.textBaseline='middle';const text=name.toUpperCase();
 c.fillStyle='#ff2e88';c.fillText(text,w/2+5,h/2+5);c.fillStyle='#ffd60a';c.fillText(text,w/2,h/2);
}

// Camera framing for the zoom: REST shows the whole cabinet; CLOSE frames the screen with the joystick
// and buttons below it. Positions come from tools/build_arcade_cabinet.py (Blender z-up, front -Y,
// everything shifted 0.40 back) → three.js (x, z, 0.40 - y), then the group's -0.92 drop.
const REST={pos:new Vector3(0,.05,3.35),look:new Vector3(0,.05,0)};
const SCREEN=new Vector3(0,1.30-.92,.40-.16),PANEL=new Vector3(0,1.005-.92,.40-.04);
const CLOSE_LOOK=SCREEN.clone().lerp(PANEL,.42);
const CLOSE={pos:CLOSE_LOOK.clone().add(new Vector3(0,.42,1).normalize().multiplyScalar(1.05)),look:CLOSE_LOOK};
export const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease=(x:number)=>x*x*(3-2*x);
/** Cabinet palette by Blender material name: deep teal body with a faint self-glow, magenta and yellow neon trim. */
const CABINET_LOOK:Record<string,{color:string;emissive:string;glow:number;roughness?:number}>={
 'Cabinet purple':{color:'#0c5f6b',emissive:'#0fb5c8',glow:.16,roughness:.35},
 'Neon pink trim':{color:'#ff1f7a',emissive:'#ff0a6c',glow:1.25},
 'Neon cyan':{color:'#ffd60a',emissive:'#ffb000',glow:1.2},
 'Gloss black':{color:'#05070d',emissive:'#0fb5c8',glow:.05,roughness:.2},
};

function Cabinet({id,name,launching}:{id:string;name:string;launching:boolean}){
 const {camera}=useThree();
 // 1 = inside the screen, 0 = resting view. Every mount (site load, back from a game) starts inside and pulls out.
 const zoom=useRef(reducedMotion()?0:1);const look=useRef(new Vector3());
 const {scene}=useLoader(GLTFLoader,'/models/arcade-cabinet.glb');
 const group=useRef<Group>(null);const turn=useRef(0);
 const screen=useMemo(()=>{const c=document.createElement('canvas');c.width=THUMB_W;c.height=THUMB_H;return c},[]);
 const marquee=useMemo(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;return c},[]);
 const textures=useMemo(()=>({screen:makeTexture(screen,true),marquee:makeTexture(marquee,false)}),[screen,marquee]);
 // Recolour the Blender materials here so the palette can change without re-exporting the model.
 const glow=useRef<{m:MeshStandardMaterial;base:number}[]>([]);
 useEffect(()=>{const seen=new Set<MeshStandardMaterial>();glow.current=[];scene.traverse(o=>{if(!(o instanceof Mesh)||!(o.material instanceof MeshStandardMaterial)||seen.has(o.material))return;const m=o.material;seen.add(m);const look=CABINET_LOOK[m.name];if(!look)return;
  m.color.set(look.color);m.emissive.set(look.emissive);m.emissiveIntensity=look.glow;if(look.roughness!==undefined)m.roughness=look.roughness;if(look.glow>1)glow.current.push({m,base:look.glow});});},[scene]);
 useEffect(()=>{scene.traverse(o=>{if(!(o instanceof Mesh))return;
  if(o.name==='Screen')o.material=new MeshStandardMaterial({map:textures.screen,emissiveMap:textures.screen,emissive:'#ffffff',emissiveIntensity:1.1,roughness:.3});
  if(o.name==='Marquee')o.material=new MeshStandardMaterial({map:textures.marquee,emissiveMap:textures.marquee,emissive:'#ffffff',emissiveIntensity:1,roughness:.4});});},[scene,textures]);
 // Redraw the marquee once the font has loaded, and spin a little whenever the game changes.
 useEffect(()=>{let live=true;const paint=()=>{if(live){drawMarquee(marquee,name);textures.marquee.needsUpdate=true;}};paint();document.fonts?.load('40px Bungee').then(paint);turn.current=1;return()=>{live=false}},[name,marquee,textures]);
 const start=useRef(performance.now());
 useFrame((_,dt)=>{const ctx=screen.getContext('2d');if(ctx){drawThumbnail(ctx,id,(performance.now()-start.current)/1000);textures.screen.needsUpdate=true;}
  turn.current=Math.max(0,turn.current-dt*1.6);
  {const t=performance.now()/1000;for(const g of glow.current)g.m.emissiveIntensity=g.base*(.85+.15*Math.sin(t*2.2));}
  const target=launching?1:0;zoom.current+=(target-zoom.current)*Math.min(1,dt*(launching?4.5:1.8));if(Math.abs(target-zoom.current)<.002)zoom.current=target;
  const z=ease(zoom.current),idle=1-z;
  camera.position.lerpVectors(REST.pos,CLOSE.pos,z);look.current.lerpVectors(REST.look,CLOSE.look,z);camera.lookAt(look.current);
  const g=group.current;if(g){const t=performance.now()/1000;g.rotation.y=(-.42+Math.sin(t*.5)*.12+Math.sin(turn.current*Math.PI)*.35)*idle;g.position.y=-.92+Math.sin(t*1.1)*.012*idle;}});
 return <group ref={group} position={[0,-.92,0]}><primitive object={scene}/></group>;
}

export function Cabinet3D({id,name,launching=false}:{id:string;name:string;launching?:boolean}){
 return <Canvas camera={{position:[0,.05,3.35],fov:38}} dpr={[1,2]} gl={{antialias:true,alpha:true}}>
  <ambientLight intensity={.9}/>
  <directionalLight position={[2,3,3]} intensity={2.2}/>
  <pointLight position={[-1.6,.8,1]} intensity={8} color="#ff2e88"/>
  <pointLight position={[1.6,-.2,1.2]} intensity={6} color="#21e6ff"/>
  <Suspense fallback={null}><Cabinet id={id} name={name} launching={launching}/></Suspense>
 </Canvas>;
}
