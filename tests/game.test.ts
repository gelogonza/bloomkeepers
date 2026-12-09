import {describe,it,expect} from 'vitest';
import {createGame,joinDew,leaveDew,tick,idle,pads,move,RESTORE_SECONDS} from '../src/game';
import {parsePacket,combine,RemoteInput,KeyboardInput} from '../src/input';
const run=(g:ReturnType<typeof createGame>,seconds:number,inputs=[idle(),idle()])=>{for(let i=0;i<seconds*60;i++)tick(g,inputs,1/60)};
describe('solo default and optional join',()=>{
 it('completes the root puzzle with Ember alone',()=>{const g=createGame();g.phase='puzzle';expect(g.players).toHaveLength(1);Object.assign(g.players[0],pads[0]);run(g,2.1);expect(g.phase).toBe('combat')});
 it('opens the shell with Ember ability when solo',()=>{const g=createGame();g.phase='boss';run(g,.1,[{...idle(),ability:true}]);expect(g.vulnerable).toBeGreaterThan(3)});
 it('requires both pads and both abilities after Dew joins',()=>{const g=createGame();g.phase='puzzle';joinDew(g);Object.assign(g.players[0],pads[0]);run(g,2.1);expect(g.phase).toBe('puzzle');Object.assign(g.players[1],pads[1]);run(g,2.1);expect(g.phase).toBe('combat');g.phase='boss';run(g,.1,[{...idle(),ability:true},idle()]);expect(g.vulnerable).toBe(0);leaveDew(g);expect(g.players).toHaveLength(1)});
});
describe('co-op adventure',()=>{
 it('requires two occupied roots continuously',()=>{const g=createGame(2);g.phase='puzzle';Object.assign(g.players[0],pads[0]);run(g,3);expect(g.phase).toBe('puzzle');Object.assign(g.players[1],pads[1]);run(g,2.1);expect(g.phase).toBe('combat')});
 it('moves both keepers and normalizes diagonals',()=>{const g=createGame(2);g.phase='puzzle';const before=g.players.map(p=>({...p}));run(g,.5,[{...idle(),x:1},{...idle(),x:1,y:1}]);const travel=g.players.map((p,i)=>Math.hypot(p.x-before[i].x,p.z-before[i].z));expect(travel[0]).toBeGreaterThan(1.4);expect(travel[0]).toBeLessThan(1.75);expect(travel[1]).toBeCloseTo(travel[0],5)});
 it('respects rocks and arena boundaries',()=>{const g=createGame(2);const p=g.players[0];p.x=-6;p.z=-1;move(p,1,0);expect(p.x).toBe(-6);move(p,-100,100);expect(p.x).toBe(-6.5);expect(p.z).toBe(5.5)});
 it('opens shell only with nearby paired abilities',()=>{const g=createGame(2);g.phase='boss';run(g,.1,[{...idle(),ability:true},idle()]);expect(g.vulnerable).toBe(0);run(g,.1,[idle(),{...idle(),ability:true}]);expect(g.vulnerable).toBeGreaterThan(3)});
 it('revives a downed nearby keeper',()=>{const g=createGame(2);g.phase='boss';g.players[0].hp=0;run(g,.1,[idle(),{...idle(),ability:true}]);expect(g.players[0].hp).toBe(2)});
 it('supports combat to boss to restoration and replay state',()=>{const g=createGame(2);g.phase='combat';g.enemies.forEach(e=>e.hp=0);run(g,.1);expect(g.phase).toBe('boss');g.players[0].x=0;g.players[0].z=-2;g.boss.hp=1;g.vulnerable=4;run(g,.4,[{...idle(),attack:true},idle()]);expect(g.phase).toBe('restoring');run(g,RESTORE_SECONDS+.1);expect(g.phase).toBe('won');expect(g.restoration).toBe(1);expect(createGame(2).boss.hp).toBe(24)});
 it('ends when both keepers fall',()=>{const g=createGame(2);g.phase='boss';g.players.forEach(p=>p.hp=0);run(g,.1);expect(g.phase).toBe('lost')});
 it('guardian cannot be struck mid-leap',()=>{const g=createGame(2);g.phase='boss';g.players[0].x=0;g.players[0].z=-2;g.bossBrain.mode='leap';g.bossBrain.height=3;g.bossBrain.clock=.4;g.bossBrain.sx=g.bossBrain.tx=0;g.bossBrain.sz=g.bossBrain.tz=-3.4;const tick2=()=>{g.bossBrain.mode='leap';g.bossBrain.clock=.4;g.bossBrain.height=3};for(let i=0;i<30;i++){tick2();tick(g,[{...idle(),attack:true},idle()],1/60)}expect(g.boss.hp).toBe(24)});
});
describe('controller boundary',()=>{
 it('validates and clamps packets',()=>{expect(parsePacket({player:1,x:9,y:-9,attack:true,defend:false,ability:false})?.input.x).toBe(1);for(const data of [null,{}, {player:3}, {player:1,x:NaN,y:0}, {player:1,x:0,y:0,attack:'yes'}])expect(parsePacket(data)).toBeNull()});
 it('stops stale controllers independently',()=>{const fake={pending:[idle(),idle()],states:[{input:{...idle(),x:1},at:100},{input:{...idle(),y:1},at:300}]};expect(RemoteInput.prototype.read.call(fake as RemoteInput,0,400)).toEqual(idle());expect(RemoteInput.prototype.read.call(fake as RemoteInput,1,400).y).toBe(1)});
 it('merges simultaneous keyboard and remote actions',()=>{expect(combine({...idle(),x:1},{...idle(),attack:true})).toMatchObject({x:1,attack:true})});
});
it('completes the entire adventure through the input interface',()=>{
 const g=createGame(2);g.phase='puzzle';
 for(let frame=0;frame<60*180&&g.phase!=='won'&&g.phase!=='lost';frame++){
 const inputs=g.players.map((p,i)=>{
 const target=g.phase==='puzzle'?pads[i]:g.phase==='combat'?g.enemies.find(e=>e.hp>0)??p:{x:i===0?-1:1,z:-2};
 const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);const stop=g.phase==='combat'?1.2:.25;
 return {...idle(),x:d>stop?(dx-dz)/Math.SQRT2/d:0,y:d>stop?(dx+dz)/Math.SQRT2/d:0,attack:true,ability:g.phase==='boss',defend:g.phase==='boss'&&g.bossClock>2.8};
 });tick(g,inputs,1/60);
 }
 expect(g.phase).toBe('won');
});

it('waits for strike contact and emits a single hit per attack',()=>{const g=createGame(2);g.phase='boss';Object.assign(g.players[0],{x:0,z:-2});run(g,.15,[{...idle(),attack:true},idle()]);expect(g.boss.hp).toBe(24);run(g,.15);expect(g.boss.hp).toBe(23);expect(g.effects.some(e=>e.kind==='slash')).toBe(true);run(g,.15);expect(g.boss.hp).toBe(23)});
it('produces distinct heal and shield effects without bypassing cooldowns',()=>{const g=createGame(2);g.phase='puzzle';run(g,.2,[{...idle(),ability:true},{...idle(),ability:true}]);expect(g.effects.map(e=>e.kind).sort()).toEqual(['heal','shield']);run(g,2,[{...idle(),ability:true},{...idle(),ability:true}]);expect(g.effects).toHaveLength(0)});
it('movement follows the camera and decelerates when released',()=>{const g=createGame(2);g.phase='puzzle';g.cameraYaw=0;const z=g.players[0].z;run(g,.5,[{...idle(),y:-1},idle()]);expect(g.players[0].z).toBeLessThan(z);expect(g.players[0].x).toBeCloseTo(-1.6);run(g,.4);expect(Math.abs(g.players[0].vz)).toBeLessThan(.01)});

it('captures quick action taps between rendered frames exactly once',()=>{const fake={keys:new Set<string>(),pending:new Set<string>(['KeyL'])};const first=KeyboardInput.prototype.read.call(fake as KeyboardInput,1);expect(first.ability).toBe(true);expect(KeyboardInput.prototype.read.call(fake as KeyboardInput,1).ability).toBe(false)});

it('applies ranged damage on projectile arrival, not the cast frame',()=>{const g=createGame(2);g.phase='boss';Object.assign(g.players[1],{x:1,z:-1});run(g,.3,[idle(),{...idle(),attack:true}]);expect(g.effects.some(e=>e.kind==='bolt')).toBe(true);expect(g.boss.hp).toBe(24);run(g,.4);expect(g.boss.hp).toBe(23)});

it('blocks damage with a visible impact and releases the defensive state',()=>{const g=createGame(2);g.phase='combat';g.players[0].x=-3;g.players[0].z=-2;run(g,.1,[{...idle(),defend:true},idle()]);expect(g.players[0].hp).toBe(6);expect(g.players[0].defending).toBe(true);expect(g.players[0].blockHit).toBeGreaterThan(0);expect(g.effects.some(e=>e.kind==='block')).toBe(true);run(g,.1);expect(g.players[0].defending).toBe(false);expect(g.players[0].hp).toBeLessThan(6)});
it('guard cancels an uncommitted strike and prevents attacking through defense',()=>{const g=createGame(2);g.phase='boss';g.vulnerable=4;Object.assign(g.players[0],{x:0,z:-2});run(g,.1,[{...idle(),attack:true},idle()]);run(g,.5,[{...idle(),attack:true,defend:true},idle()]);expect(g.boss.hp).toBe(24);expect(g.players[0].pendingHit).toBe(false)});

it('chips the guardian with the shell closed and doubles damage when it is open',()=>{const g=createGame();g.phase='boss';Object.assign(g.players[0],{x:0,z:-2});run(g,.4,[{...idle(),attack:true}]);expect(g.boss.hp).toBe(23);run(g,.4);g.vulnerable=4;run(g,.4,[{...idle(),attack:true}]);expect(g.boss.hp).toBe(21)});
