import {describe,it,expect} from 'vitest';
import {axisOf,createVolley,stepVolley,createLantern,stepLantern,PADDLE_HALF,VOLLEY_TARGET,PULSE_COOLDOWN,H} from '../src/arcade/OneAxisGames';
import {idle} from '../src/game';

describe('one-axis games',()=>{
 it('reads whichever axis is moving, so a sideways stick still works',()=>{expect(axisOf({...idle(),y:-1})).toBe(-1);expect(axisOf({...idle(),x:.8})).toBe(.8);expect(axisOf({...idle(),x:.2,y:-.6})).toBe(-.6);});
 it('Seed Volley moves the paddle with up/down only and keeps it on the field',()=>{const s=createVolley();s.phase='playing';s.serve=10;for(let i=0;i<60;i++)stepVolley(s,{...idle(),y:-1},.05);expect(s.you).toBe(PADDLE_HALF);for(let i=0;i<60;i++)stepVolley(s,{...idle(),x:1},.05);expect(s.you).toBe(H-PADDLE_HALF);});
 it('Seed Volley returns the ball, and a timed blue press smashes it faster',()=>{
  const s=createVolley();s.phase='playing';s.serve=0;s.you=4.5;s.ball={x:1.4,y:4.5,vx:-8,vy:0};stepVolley(s,idle(),.05);expect(s.ball.vx).toBeGreaterThan(0);const normal=Math.hypot(s.ball.vx,s.ball.vy);
  const t=createVolley();t.phase='playing';t.serve=0;t.you=4.5;t.ball={x:1.4,y:4.5,vx:-8,vy:0};stepVolley(t,{...idle(),attack:true},.05);expect(Math.hypot(t.ball.vx,t.ball.vy)).toBeGreaterThan(normal*1.3);expect(t.rally).toBe(1);});
 it('Seed Volley scores a missed ball and ends at the target',()=>{const s=createVolley();s.phase='playing';s.serve=0;s.points=[VOLLEY_TARGET-1,0];s.cpu=1.3;s.ball={x:15.9,y:8,vx:10,vy:0};for(let i=0;i<5;i++)stepVolley(s,idle(),.05);expect(s.points[0]).toBe(VOLLEY_TARGET);expect(s.phase).toBe('won');});
 it('Lantern Run collects fireflies, loses light on thorns, and pulses thorns away',()=>{
  const s=createLantern();s.phase='playing';s.spawn=99;s.things=[{x:3,y:s.y,r:.3,kind:'firefly'}];stepLantern(s,idle(),.016);expect(s.score).toBe(10);expect(s.combo).toBe(1);
  s.things=[{x:3,y:s.y,r:.5,kind:'thorn'}];stepLantern(s,idle(),.016);expect(s.hp).toBe(2);expect(s.combo).toBe(0);
  s.things=[{x:5,y:s.y+1,r:.5,kind:'thorn'}];stepLantern(s,{...idle(),attack:true},.016);expect(s.things).toHaveLength(0);expect(s.score).toBe(15);expect(s.cooldown).toBeCloseTo(PULSE_COOLDOWN,1);});
 it('Lantern Run ends when the light runs out',()=>{const s=createLantern();s.phase='playing';s.spawn=99;s.hp=1;s.things=[{x:3,y:s.y,r:.5,kind:'thorn'}];stepLantern(s,idle(),.016);expect(s.phase).toBe('over');});
});
