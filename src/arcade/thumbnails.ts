// Animated pixel-art "attract mode" screens for the arcade cabinet. Drawn at 160×120 and
// scaled up with pixelated rendering, so every shape snaps to a chunky pixel grid.
export const THUMB_W=160,THUMB_H=120;
type Ctx=CanvasRenderingContext2D;
const px=(c:Ctx,x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
const dot=(c:Ctx,x:number,y:number,r:number,color:string)=>{for(let dy=-r;dy<=r;dy++){const w=Math.round(Math.sqrt(r*r-dy*dy));px(c,x-w,y+dy,w*2+1,1,color);}};
const tri=(t:number)=>Math.abs(((t%2)+2)%2-1); // 0→1→0 triangle wave, period 2
const stars=(c:Ctx,t:number,speed:number,color:string)=>{for(let i=0;i<34;i++){const x=((i*47.3-t*speed*(1+i%3))%THUMB_W+THUMB_W)%THUMB_W,y=(i*29.7)%THUMB_H;px(c,x,y,1+(i%3===0?1:0),1,color);}};

const scenes:Record<string,(c:Ctx,t:number)=>void>={
 bloomkeepers(c,t){
  px(c,0,0,THUMB_W,THUMB_H,'#1b0f3a');stars(c,t,1,'#5b4b9a');
  dot(c,128,22,9,'#ffe08a');px(c,0,78,THUMB_W,42,'#14532d');px(c,0,78,THUMB_W,3,'#22c55e');
  for(let i=0;i<5;i++){const x=10+i*34;px(c,x+6,48,6,30,'#5b3417');dot(c,x+9,44,13,i%2?'#16a34a':'#15803d');}
  for(let i=0;i<9;i++)px(c,8+i*18,92+(i%2)*10,3,3,['#ff4fa3','#ffd23f','#3ee0ff'][i%3]);
  const fx=50+tri(t*.4)*60;px(c,fx,86,12,10,'#e07a2e');px(c,fx+1,82,3,4,'#e07a2e');px(c,fx+8,82,3,4,'#e07a2e');px(c,fx-5,90,6,4,'#f6c18a');px(c,fx+3,88,2,2,'#1b0f3a');px(c,fx+7,88,2,2,'#1b0f3a');
  for(let i=0;i<4;i++){const b=Math.sin(t*3+i)*3;px(c,20+i*38,60+b,2,2,'#fff4a3');}
 },
 gridiron(c,t){
  for(let x=0;x<THUMB_W;x+=16)px(c,x,0,16,THUMB_H,(x/16)%2?'#2f8f3a':'#36a043');
  for(let x=8;x<THUMB_W;x+=16)px(c,x,0,1,THUMB_H,'#ffffff88');px(c,136,0,24,THUMB_H,'#a3195b');
  const k=tri(t*.45),qx=24,qy=60,rx=40+k*80,ry=30+Math.sin(t)*10;
  px(c,72,0,1,THUMB_H,'#4fb4ff');px(c,104,0,1,THUMB_H,'#ffe14f');
  for(let i=0;i<4;i++){const dx=rx+10-i*14+Math.sin(t*2+i)*3,dy=20+i*24;px(c,dx-3,dy-3,7,7,'#8a1550');px(c,dx-2,dy-2,5,5,'#ff4fa3');}
  px(c,qx-3,qy-3,7,7,'#a8740a');px(c,qx-2,qy-2,5,5,'#fff3b0');px(c,rx-3,ry-3,7,7,'#a8740a');px(c,rx-2,ry-2,5,5,'#ffd23f');
  const bx=qx+(rx-qx)*k,by=qy+(ry-qy)*k-Math.sin(k*Math.PI)*14;px(c,bx-2,by-1,5,3,'#7a3b12');px(c,bx,by,1,1,'#ffffff');
 },
 volley(c,t){
  px(c,0,0,THUMB_W,THUMB_H,'#06281f');for(let y=4;y<THUMB_H;y+=10)px(c,79,y,2,5,'#1f7a5a');
  const you=Math.floor(t/3)%6,cpu=Math.floor(t/4.2)%6;for(let i=0;i<5;i++){px(c,48+i*6,8,4,4,i<you?'#ffd23f':'#1f5a46');px(c,84+i*6,8,4,4,i<cpu?'#ff4fa3':'#1f5a46');}
  const bx=12+tri(t*.55)*136,by=10+tri(t*.83)*100;
  const ly=Math.max(8,Math.min(92,by-10)),ry=Math.max(8,Math.min(92,by-10+Math.sin(t)*8));
  px(c,6,ly,5,22,'#ffd23f');px(c,149,ry,5,22,'#ff4fa3');dot(c,bx,by,3,'#b6ff6a');
 },
 lantern(c,t){
  px(c,0,0,THUMB_W,THUMB_H,'#0b0a2e');stars(c,t,18,'#4b4fa8');
  const ly=60+Math.sin(t*1.3)*30;
  for(let i=0;i<5;i++){const x=((180-t*45-i*44)%200+200)%200-20,y=14+((i*37)%92);
   if(i%2){px(c,x-5,y-1,11,3,'#ff3b6b');px(c,x-1,y-5,3,11,'#ff3b6b');px(c,x-3,y-3,7,7,'#b3123e');}
   else{dot(c,x,y,3,'#fff27a');px(c,x-1,y-1,2,2,'#ffffff');}}
  dot(c,30,ly,10,'#ff9f1c55');dot(c,30,ly,6,'#ffd166');px(c,27,ly-10,7,3,'#7a4b1d');px(c,29,ly-4,3,3,'#fff6c9');
 },
 colorball(c,t){
  px(c,0,0,THUMB_W,THUMB_H,'#2a0b3d');for(let x=0;x<THUMB_W;x+=16)px(c,x,0,1,THUMB_H,'#3d1659');for(let y=0;y<THUMB_H;y+=16)px(c,0,y,THUMB_W,1,'#3d1659');
  const cols=['#ff4fa3','#3ee0ff','#ffd23f','#7cff6b'];
  for(let i=0;i<4;i++)dot(c,20+tri(t*.3+i*.4)*120,15+tri(t*.37+i*.6)*90,7,cols[i]);
  for(let i=0;i<6;i++)px(c,(i*53)%150+5,(i*31)%110+5,4,4,cols[i%4]+'99');
  dot(c,80,60,6,'#ffffff');px(c,86,59,4+Math.round(tri(t*2)*8),2,'#ffffff');
 },
 asteroid(c,t){
  px(c,0,0,THUMB_W,THUMB_H,'#05071a');stars(c,-t,0,'#30366b');for(let i=0;i<14;i++){const y=((i*9+t*30)%THUMB_H);px(c,0,y,THUMB_W,1,'#0f1640');}
  for(let i=0;i<5;i++){const x=(i*37+10)%150+5,y=((t*28+i*31)%140)-15,r=4+(i%3)*2;dot(c,x,y,r,'#9b8fb0');px(c,x-1,y-1,2,2,'#5d5470');}
  const sx=80+Math.sin(t*1.4)*45;px(c,sx-1,88,3,4,'#3ee0ff');px(c,sx-4,92,9,4,'#e8fbff');px(c,sx-7,96,4,5,'#e8fbff');px(c,sx+4,96,4,5,'#e8fbff');px(c,sx-1,101,3,3,'#ff9f1c');
  for(let i=0;i<3;i++){const y=86-((t*120+i*30)%86);px(c,sx,y,1,4,'#7cff6b');}
 },
 firefly(c,t){
  px(c,0,0,THUMB_W,THUMB_H,'#082b24');
  const walls=[[30,20,8,50],[30,20,40,8],[100,50,8,50],[70,92,38,8],[122,14,8,30]];for(const [x,y,w,h] of walls){px(c,x,y,w,h,'#1f8a5b');px(c,x,y,w,2,'#5ee6a0');}
  px(c,132,92,16,16,'#ffd23f');px(c,135,95,10,10,'#082b24');
  for(let i=0;i<6;i++){const x=(i*41+15)%140+8,y=(i*29+12)%100+8,on=Math.sin(t*4+i)>0;if(on)dot(c,x,y+Math.sin(t*3+i)*2,2,'#fff27a');}
  const gx=40+tri(t*.25)*80,gy=40+tri(t*.33)*40;px(c,gx-4,gy-4,9,9,'#7cff6b');px(c,gx-2,gy-2,2,2,'#082b24');px(c,gx+1,gy-2,2,2,'#082b24');
 },
 wires(c,t){
  px(c,0,0,THUMB_W,THUMB_H,'#16133a');
  const s=14,ox=31,oy=11;for(let gx=0;gx<7;gx++)for(let gy=0;gy<7;gy++){const wall=gx===3&&gy!==3;px(c,ox+gx*s,oy+gy*s,s-2,s-2,wall?'#5b5f8a':gy===3&&(gx===1||gx===5)?'#ffb02e':'#26245a');}
  const open=Math.floor(t)%4<2;px(c,ox+3*s,oy+3*s,s-2,s-2,open?'#2fbf8a':'#ff3b6b');
  const step=Math.floor(t*2)%6;dot(c,ox+1*s+6,oy+(5-Math.min(step,2))*s+6,4,'#3ee0ff');px(c,ox+5*s+2,oy+(3-Math.max(0,Math.min(step-2,2)))*s+2,9,9,'#ff4fa3');
  px(c,ox+5*s,oy+1*s,s-2,s-2,'#7cff6b44');px(c,ox+1*s,oy+1*s,s-2,s-2,'#7cff6b44');
 },
};

export function drawThumbnail(c:Ctx,id:string,t:number){(scenes[id]??scenes.bloomkeepers)(c,t);}
