import {useEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {PerspectiveCamera,Vector3,Raycaster,Mesh} from 'three';
import type {Game} from './game';
export const cameraControls={yaw:0,pitch:.42,zoom:1,reset:()=>{cameraControls.yaw=0;cameraControls.pitch=.42;cameraControls.zoom=1}};
export function CameraRig({game}:{game:Game}){
 const {camera,gl,scene}=useThree();const target=useRef(new Vector3(0,1,3));const desired=useRef(new Vector3());const drag=useRef<{x:number;y:number}|null>(null);const keys=useRef(new Set<string>());const ray=useRef(new Raycaster());const scan=useRef(0);const obstruction=useRef(Infinity);
 useEffect(()=>{const el=gl.domElement;
 const down=(e:PointerEvent)=>{if(e.button!==0&&e.button!==2)return;drag.current={x:e.clientX,y:e.clientY};el.setPointerCapture(e.pointerId)};
 const move=(e:PointerEvent)=>{if(!drag.current)return;cameraControls.yaw-=(e.clientX-drag.current.x)*.006;cameraControls.pitch=Math.max(.12,Math.min(.65,cameraControls.pitch+(e.clientY-drag.current.y)*.004));drag.current={x:e.clientX,y:e.clientY}};
 const up=()=>{drag.current=null};const wheel=(e:WheelEvent)=>{e.preventDefault();cameraControls.zoom=Math.max(.75,Math.min(1.7,cameraControls.zoom+e.deltaY*.001))};
 const keydown=(e:KeyboardEvent)=>{if(['KeyQ','KeyE','KeyR'].includes(e.code)){e.preventDefault();keys.current.add(e.code);if(e.code==='KeyR')cameraControls.reset()}};const keyup=(e:KeyboardEvent)=>keys.current.delete(e.code);const blur=()=>{keys.current.clear();up()};const context=(e:Event)=>e.preventDefault();
 el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('contextmenu',context);window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);
 return()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('lostpointercapture',up);el.removeEventListener('wheel',wheel);el.removeEventListener('contextmenu',context);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur)};
 },[gl]);
 useFrame((_,frameDt)=>{const dt=Math.min(frameDt,.05);cameraControls.yaw+=(Number(keys.current.has('KeyQ'))-Number(keys.current.has('KeyE')))*dt*1.3;
 const living=game.players.filter(p=>p.hp>0);const players=living.length?living:game.players;const cx=players.reduce((a,p)=>a+p.x,0)/players.length,cz=players.reduce((a,p)=>a+p.z,0)/players.length;
 const title=game.phase==='title';const vx=players.reduce((a,p)=>a+p.vx,0)/players.length,vz=players.reduce((a,p)=>a+p.vz,0)/players.length;const aim=new Vector3(title?0:cx+vx*.12,1.1,title?0:cz+vz*.12);target.current.lerp(aim,1-Math.exp(-5*dt));
 const cam=camera as PerspectiveCamera;const yaw=cameraControls.yaw,pitch=cameraControls.pitch;const offset=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 // Fit both character bounding spheres using the actual perspective frustum.
 const tan=Math.tan(cam.fov*Math.PI/360);let fit=0;
 for(const p of players){const dx=p.x-target.current.x,dz=p.z-target.current.z;const horizontal=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw));const depth=dx*offset.x+dz*offset.z;fit=Math.max(fit,(horizontal+1.15)/(tan*cam.aspect)+depth,1.6/tan+depth);}
 let distance=Math.max(9*cameraControls.zoom,fit+1);if(title)distance=12;
 // Near scenery shortens the camera boom. Keep a minimum body clearance.
 scan.current+=dt;if(scan.current>.15){scan.current=0;const obstacles:Mesh[]=[];scene.traverse(o=>{if(o instanceof Mesh&&o.userData.cameraObstacle)obstacles.push(o)});ray.current.set(target.current,offset);ray.current.near=.7;ray.current.far=distance;const hit=ray.current.intersectObjects(obstacles,false)[0];obstruction.current=hit?hit.distance-.35:Infinity;}
 distance=Math.max(3,Math.min(distance,obstruction.current));desired.current.copy(target.current).addScaledVector(offset,distance);desired.current.y=Math.max(1.8,desired.current.y);camera.position.lerp(desired.current,1-Math.exp(-7*dt));const impact=Math.min(.12,game.effects.reduce((n,e)=>Math.max(n,(['impact','block','slash','slam','quake'].includes(e.kind)?(e.kind==='slam'||e.kind==='quake'?.12:e.kind==='block'?.065:e.kind==='impact'?.045:.018):0)*(1-e.age/e.duration)**2),0));camera.position.x+=Math.sin(game.time*53)*impact;camera.position.y+=Math.cos(game.time*41)*impact*.6;camera.lookAt(target.current.clone().add(new Vector3(0,Math.sin(game.time*7)*Math.min(1,Math.hypot(vx,vz))*.008,0)));
 // Input follows the real smoothed camera, not its unsmoothed target angle.
 game.cameraYaw=Math.atan2(camera.position.x-target.current.x,camera.position.z-target.current.z);
 gl.domElement.dataset.cameraYaw=game.cameraYaw.toFixed(3);gl.domElement.dataset.cameraDistance=camera.position.distanceTo(target.current).toFixed(2);
 },-2);
 return null;
}
