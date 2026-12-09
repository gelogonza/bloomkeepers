import {describe,it,expect} from 'vitest';
import {createGrid,stepGrid,setupPlay,spotBall,resolveCatch,kickChance,GOAL,DRIVES} from '../src/arcade/Gridiron';
import {idle} from '../src/game';
const never=()=>.99; // simulated opponent always punts; first route template
const playing=()=>{const s=createGrid();s.phase='playing';s.prevAttack=false;s.prevAbility=false;setupPlay(s,()=>0);return s;};
const run=(s:ReturnType<typeof createGrid>,seconds:number,input=idle())=>{for(let i=0;i<seconds*60;i++)stepGrid(s,input,1/60,never);};

describe('Gridiron Grove',()=>{
 it('snaps on a blue press and throws on release toward the aim point',()=>{const s=playing();stepGrid(s,{...idle(),attack:true},1/60,never);expect(s.play).toBe('live');stepGrid(s,idle(),1/60,never);stepGrid(s,{...idle(),attack:true},1/60,never);expect(s.aim).not.toBeNull();stepGrid(s,idle(),1/60,never);expect(s.play).toBe('air');expect(s.ball).not.toBeNull()});
 it('a receiver at the landing spot catches and becomes the runner',()=>{const s=playing();s.play='air';const r=s.recs[0];resolveCatch(s,{x:r.x,y:r.y},never);expect(s.play).toBe('run');expect(s.carrier).toBe(0)});
 it('a defender closer than the receiver intercepts and ends the drive',()=>{const s=playing();const d=s.defs[0];s.recs[0].x=d.x+.8;s.recs[0].y=d.y;resolveCatch(s,{x:d.x,y:d.y},never);expect(s.msg).toMatch(/^INTERCEPTED/);expect(s.after).toBe('drive')});
 it('an empty landing spot is incomplete and costs a down',()=>{const s=playing();resolveCatch(s,{x:s.los+20,y:15},never);expect(s.down).toBe(2);expect(s.los).toBe(25);expect(s.msg).toMatch(/INCOMPLETE/)});
 it('gaining ten yards resets to first down; four failures turn it over',()=>{const s=playing();spotBall(s,36,never);expect(s.down).toBe(1);expect(s.first).toBe(46);for(let i=0;i<3;i++)spotBall(s,36,never);expect(s.down).toBe(4);spotBall(s,36,never);expect(s.msg).toMatch(/^TURNOVER ON DOWNS/)});
 it('reaching the goal line scores a touchdown worth 7',()=>{const s=playing();s.play='run';s.carrier=0;s.recs[0].x=GOAL-.1;s.recs[0].y=15;s.defs.forEach(d=>{d.x=0;d.y=0});stepGrid(s,{...idle(),x:1},.05,never);expect(s.score[0]).toBe(7)});
 it('a rusher reaching the quarterback is a sack behind the line',()=>{const s=playing();s.play='live';s.clock=1;s.defs[3].x=s.qb.x;s.defs[3].y=s.qb.y;stepGrid(s,idle(),1/60,never);expect(s.msg).toMatch(/^SACKED/);expect(s.los).toBeLessThan(25)});
 it('field goals are only offered in range and score 3',()=>{expect(kickChance(25)).toBe(0);const s=playing();s.los=80;stepGrid(s,{...idle(),ability:true},1/60,()=>0);expect(s.score[0]).toBe(3)});
 it('the game ends after the last drive unless tied',()=>{const s=playing();s.drive=DRIVES;s.score=[7,3];spotBall(s,GOAL,never);run(s,3);expect(s.phase).toBe('won');const t=playing();t.drive=DRIVES;t.score=[0,0];spotBall(t,10,never);t.down=5;t.msgTime=0;spotBall(t,10,never);run(t,3);expect(t.phase).toBe('playing');expect(t.drive).toBe(DRIVES+1)});
});
