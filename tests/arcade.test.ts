import {describe,it,expect} from 'vitest';
import {createState,step} from '../src/arcade/ArcadeGame';
import {idle} from '../src/game';

describe('arcade rounds',()=>{
 it('Colorball rewards a hit in the direction of travel and resets a missed combo',()=>{const s=createState('colorball');s.phase='playing';s.targets=[{x:0,z:-1,vx:0,vz:0}];step(s,'colorball',{...idle(),attack:true},.016);expect(s.score).toBe(10);expect(s.combo).toBe(1);s.cooldown=0;s.targets=[{x:4,z:4,vx:0,vz:0}];step(s,'colorball',{...idle(),attack:true},.016);expect(s.combo).toBe(0)});
 it('Asteroid Alley shoots and removes a hit rock',()=>{const s=createState('asteroid');s.phase='playing';s.spawn=10;s.targets=[{x:0,z:1,r:.5,vx:0,vz:0}];step(s,'asteroid',{...idle(),attack:true},.016);for(let i=0;i<15;i++)step(s,'asteroid',idle(),.05);expect(s.score).toBe(10);expect(s.targets).toHaveLength(0)});
 it('Firefly Courier gathers and delivers at the nest',()=>{const s=createState('firefly');s.phase='playing';s.sparks=[{x:0,z:0}];step(s,'firefly',{...idle(),attack:true},.016);expect(s.carry).toBe(1);s.x=3.5;s.z=3.5;s.cooldown=0;step(s,'firefly',{...idle(),attack:true},.016);expect(s.delivered).toBe(1);expect(s.score).toBe(10)});
 it('Crossed Wires uses one switch button and keeps the gate closed until a plate is held',()=>{const s=createState('wires');s.phase='playing';s.pawns[0]={x:2,z:3};step(s,'wires',{...idle(),x:1},.05);expect(s.pawns[0].x).toBe(2);s.pawns[1]={x:5,z:3};for(let i=0;i<4;i++)step(s,'wires',{...idle(),x:1},.05);expect(s.pawns[0].x).toBe(3);step(s,'wires',{...idle(),attack:true},.016);expect(s.selected).toBe(1)});
});
