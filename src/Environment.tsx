import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {BufferGeometry,Float32BufferAttribute,SphereGeometry,Color,DoubleSide,InstancedMesh,Mesh,Object3D,ShaderMaterial,Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
function rand(i:number){const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n)}
export function BakedGrove({restoration}:{restoration:number}){
 const {scene}=useLoader(GLTFLoader,'/models/grove.glb');const uniforms=useMemo(()=>({restore:{value:0},time:{value:0}}),[]);
 useFrame(({clock})=>{uniforms.restore.value=restoration;uniforms.time.value=clock.elapsedTime});
 useEffect(()=>{scene.traverse(o=>{if(o instanceof Mesh){o.castShadow=!o.name.startsWith('Baked_ground');o.receiveShadow=true;o.userData.cameraObstacle=!o.name.startsWith('Baked_ground');
 const materials=Array.isArray(o.material)?o.material:[o.material];for(const material of materials){material.onBeforeCompile=(s: {uniforms:Record<string,unknown>;vertexShader:string;fragmentShader:string})=>{
 s.uniforms.uRestore=uniforms.restore;s.uniforms.uSunTime=uniforms.time;s.vertexShader='varying vec3 vPaintPosition;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPaintPosition=(modelMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader='varying vec3 vPaintPosition;uniform float uRestore;uniform float uSunTime;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float fleck=sin(vPaintPosition.x*31.+sin(vPaintPosition.z*17.))*sin(vPaintPosition.y*23.);
 float canopyLight=smoothstep(-.3,.75,sin(vPaintPosition.x*.7+uSunTime*.12+sin(vPaintPosition.z*.8)));
 diffuseColor.rgb *= (.97 + fleck*.035)*mix(.86,1.08,canopyLight);
 vec2 l1=vPaintPosition.xz-vec2(-4.3,2.);vec2 l2=vPaintPosition.xz-vec2(4.3,2.);
 float lamp=(exp(-dot(l1,l1)*.65)+exp(-dot(l2,l2)*.65))*.35;
 diffuseColor.rgb = mix(diffuseColor.rgb*vec3(.28,.39,.53),diffuseColor.rgb*vec3(.85,.92,.72),uRestore)+vec3(.16,.07,.014)*lamp;`);
 if(o.name.startsWith('Baked_ground'))s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n totalEmissiveRadiance *= mix(vec3(.26,.34,.47),vec3(.85,.92,.72),uRestore);`);
 };material.needsUpdate=true;}
 }});document.documentElement.dataset.groveLoaded='true';window.dispatchEvent(new Event('grove-ready'));return()=>{delete document.documentElement.dataset.groveLoaded};},[scene,uniforms]);return <primitive object={scene}/>}
function grassClump(){const positions:number[]=[];const uvs:number[]=[];const indices:number[]=[];
 for(let blade=0;blade<5;blade++){const a=blade*2.4;const base=positions.length/3;for(let j=0;j<=4;j++){const t=j/4;const w=(1-t)*.18;const bend=t*t*.45;for(const side of [-1,1]){positions.push(Math.cos(a)*(side*w+bend),t*(.6+blade*.09),Math.sin(a)*(side*w+bend));uvs.push((side+1)/2,t)}}for(let j=0;j<4;j++){const k=base+j*2;indices.push(k,k+1,k+2,k+1,k+3,k+2)}}
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(positions,3));g.setAttribute('uv',new Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return g;}
function blossom(){const petals=Array.from({length:5},(_,i)=>{const a=i/5*Math.PI*2;return new SphereGeometry(1,8,6).scale(.55,.16,.3).rotateY(-a).translate(Math.cos(a)*.5,0,Math.sin(a)*.5)});return mergeGeometries(petals);}
export function Meadow({restoration}:{restoration:number}){
 const grass=useRef<InstancedMesh>(null),flowers=useRef<InstancedMesh>(null);const grassGeometry=useMemo(grassClump,[]);const flowerGeometry=useMemo(blossom,[]);
 const shader=useMemo(()=>({time:{value:0},restoration:{value:0}}),[]);
 useEffect(()=>{const obj=new Object3D();let count=0;let flowerCount=0;
 for(let i=0;i<6500;i++){
 const x=(rand(i*3)-.5)*27,z=(rand(i*3+1)-.5)*23;
 // Keep the main path, roots, and combat space legible.
 if((Math.abs(x)<6.5&&Math.abs(z)<5.5&&i%3!==0)||Math.hypot((x-9)/2,(z-3)/3)<1.1||Math.abs(x-Math.sin((5.4-z)/.46*.39)*.6)<1.1||Math.hypot(x+3,z-2)<1||Math.hypot(x-3,z-2)<1||Math.hypot(x,z+3.4)<2)continue;
 const edge=Math.max(0,Math.abs(x)-7,Math.abs(z)-6);const y=-.065+Math.min(edge*.22,1.7)*(.55+.35*Math.sin(x*.6)*Math.cos(z*.7));
 const h=.12+rand(i+27)*.35;obj.position.set(x,y,z);obj.rotation.set(0,rand(i+6)*6.28,0);obj.scale.set(.12+rand(i+9)*.12,h,1);obj.updateMatrix();grass.current!.setMatrixAt(count,obj.matrix);grass.current!.setColorAt(count,new Color().setHSL(.2+rand(i)*.07,.36,.26+rand(i+7)*.15));count++;
 if(i%8===0&&flowerCount<700){obj.position.y=y+h*.85;obj.scale.setScalar(.13+rand(i+5)*.06);obj.updateMatrix();flowers.current!.setMatrixAt(flowerCount,obj.matrix);flowers.current!.setColorAt(flowerCount,new Color(['#f3dd9e','#fff4d0','#b4bce2','#e6a8ad'][Math.floor(i/8)%4]));flowerCount++;}
 }
 grass.current!.count=count;grass.current!.instanceMatrix.needsUpdate=true;grass.current!.instanceColor!.needsUpdate=true;flowers.current!.count=flowerCount;flowers.current!.instanceMatrix.needsUpdate=true;flowers.current!.instanceColor!.needsUpdate=true;
 },[]);
 useFrame(({clock})=>{shader.time.value=clock.elapsedTime;shader.restoration.value=restoration});
 return <><instancedMesh ref={grass} args={[undefined,undefined,6500]} frustumCulled={false}>
 <primitive object={grassGeometry} attach="geometry"/><meshStandardMaterial side={DoubleSide} roughness={1} onBeforeCompile={s=>{s.uniforms.uTime=shader.time;s.uniforms.uRestore=shader.restoration;s.vertexShader='uniform float uTime;\nvarying vec3 vMeadow;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>

 vec3 root = vec3(instanceMatrix[3]);
 transformed.x += sin(uTime*1.5 + root.x*.8 + root.z*.45)*.28*position.y*position.y;
 vMeadow = root;`);s.fragmentShader='uniform float uTime;uniform float uRestore;varying vec3 vMeadow;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float dapple = smoothstep(.1,.8,sin(vMeadow.x*.9+sin(vMeadow.z*1.4)+uTime*.08));
 diffuseColor.rgb *= mix(vec3(.32,.48,.56),vec3(.75,.95,.7),uRestore)*(mix(.7,1.1,dapple));`);}}/></instancedMesh>
 <instancedMesh ref={flowers} args={[undefined,undefined,700]}><primitive object={flowerGeometry} attach="geometry"/><meshStandardMaterial roughness={.8}/></instancedMesh></>;
}
export function Pond(){const material=useRef<ShaderMaterial>(null);useFrame(({clock})=>{if(material.current)material.current.uniforms.uTime.value=clock.elapsedTime});return <group position={[9,.4,3]}><mesh rotation={[-Math.PI/2,0,0]} scale={[2,3,1]}><circleGeometry args={[1,64]}/><shaderMaterial ref={material} transparent uniforms={{uTime:{value:0}}} vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`} fragmentShader={`uniform float uTime;varying vec2 vUv;void main(){float d=length(vUv-.5)*2.;float rip=sin(d*52.-uTime*1.5+sin(vUv.x*23.)*.5);float rim=smoothstep(.88,.99,d);vec3 col=mix(vec3(.13,.37,.35),vec3(.43,.68,.57),smoothstep(.86,1.,rip)*.35+rim*.6);gl_FragColor=vec4(col,.88);}`}/></mesh></group>}
export function Motes(){const data=useMemo(()=>{const a=new Float32Array(180*3);for(let i=0;i<180;i++){a[i*3]=(rand(i*3)-.5)*24;a[i*3+1]=rand(i*3+1)*5+.3;a[i*3+2]=(rand(i*3+2)-.5)*22;}return a},[]);const mat=useRef<ShaderMaterial>(null);useFrame(({clock})=>{if(mat.current)mat.current.uniforms.t.value=clock.elapsedTime});return <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[data,3]}/></bufferGeometry><shaderMaterial ref={mat} transparent depthWrite={false} uniforms={{t:{value:0}}} vertexShader={`uniform float t;varying float a;void main(){vec3 p=position;p.x+=sin(t*.3+p.z)*.45;p.y+=sin(t*.6+p.x)*.2;a=.2+.6*pow(sin(t*.7+p.x)*.5+.5,3.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=4.;}`} fragmentShader={`varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.95,.93,.65,smoothstep(.5,0.,d)*a);}`}/></points>}
