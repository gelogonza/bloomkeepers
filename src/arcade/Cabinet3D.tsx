// The Blender-built arcade cabinet (tools/build_arcade_cabinet.py). Its 'Screen' mesh plays the
// selected game's pixel-art preview and its 'Marquee' mesh shows the game's name.
import {Suspense,useEffect,useMemo,useRef} from 'react';
import {Canvas,useFrame,useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CanvasTexture,Mesh,MeshStandardMaterial,NearestFilter,SRGBColorSpace,type Group} from 'three';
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

function Cabinet({id,name}:{id:string;name:string}){
 const {scene}=useLoader(GLTFLoader,'/models/arcade-cabinet.glb');
 const group=useRef<Group>(null);const turn=useRef(0);
 const screen=useMemo(()=>{const c=document.createElement('canvas');c.width=THUMB_W;c.height=THUMB_H;return c},[]);
 const marquee=useMemo(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;return c},[]);
 const textures=useMemo(()=>({screen:makeTexture(screen,true),marquee:makeTexture(marquee,false)}),[screen,marquee]);
 useEffect(()=>{scene.traverse(o=>{if(!(o instanceof Mesh))return;
  if(o.name==='Screen')o.material=new MeshStandardMaterial({map:textures.screen,emissiveMap:textures.screen,emissive:'#ffffff',emissiveIntensity:1.1,roughness:.3});
  if(o.name==='Marquee')o.material=new MeshStandardMaterial({map:textures.marquee,emissiveMap:textures.marquee,emissive:'#ffffff',emissiveIntensity:1,roughness:.4});});},[scene,textures]);
 // Redraw the marquee once the font has loaded, and spin a little whenever the game changes.
 useEffect(()=>{let live=true;const paint=()=>{if(live){drawMarquee(marquee,name);textures.marquee.needsUpdate=true;}};paint();document.fonts?.load('40px Bungee').then(paint);turn.current=1;return()=>{live=false}},[name,marquee,textures]);
 const start=useRef(performance.now());
 useFrame((_,dt)=>{const ctx=screen.getContext('2d');if(ctx){drawThumbnail(ctx,id,(performance.now()-start.current)/1000);textures.screen.needsUpdate=true;}
  turn.current=Math.max(0,turn.current-dt*1.6);const g=group.current;if(g){const t=performance.now()/1000;g.rotation.y=-.42+Math.sin(t*.5)*.12+Math.sin(turn.current*Math.PI)*.35;g.position.y=-.92+Math.sin(t*1.1)*.012;}});
 return <group ref={group} position={[0,-.92,0]}><primitive object={scene}/></group>;
}

export function Cabinet3D({id,name}:{id:string;name:string}){
 return <Canvas camera={{position:[0,.05,3.35],fov:38}} dpr={[1,2]} gl={{antialias:true,alpha:true}}>
  <ambientLight intensity={.9}/>
  <directionalLight position={[2,3,3]} intensity={2.2}/>
  <pointLight position={[-1.6,.8,1]} intensity={8} color="#ff2e88"/>
  <pointLight position={[1.6,-.2,1.2]} intensity={6} color="#21e6ff"/>
  <Suspense fallback={null}><Cabinet id={id} name={name}/></Suspense>
 </Canvas>;
}
