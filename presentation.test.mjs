import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,perform,legalTargets} from './engine.mjs';
import {engagement,visualPosition,gritPose,MARKS} from './presentation.mjs';
function fresh(){const s=createBattle();s.activeId='grit';const g=s.units.find(u=>u.id==='grit');g.energy=10;return [s,g];}
test('Pursuit stays in target area and ends after next Grit action',()=>{
 const [s,g]=fresh();
 assert.equal(perform(s,'pursuit','striker1').ok,true);
 assert.equal(engagement(s).target,'striker1');assert.equal(gritPose(s),'stance');
 assert.ok(visualPosition(s,'grit').x>MARKS.grit);
 s.activeId='grit';assert.deepEqual(legalTargets(s,'combination'),['striker1']);
 assert.equal(perform(s,'combination','striker1').ok,true);
 assert.equal(engagement(s),null);assert.equal(visualPosition(s,'grit').x,MARKS.grit);
});
test('Clinch keeps physical hold through the follow-up after restriction is consumed',()=>{
 const [s,g]=fresh();
 assert.equal(perform(s,'clinch','striker1').ok,true);assert.equal(gritPose(s),'clinch');
 s.activeId='striker1';assert.deepEqual(legalTargets(s,'strike'),['grit']);
 assert.equal(perform(s,'strike','grit').ok,true);
 assert.equal(gritPose(s),'clinch');assert.equal(engagement(s).restrained,false);assert.equal(engagement(s).target,'striker1');
 s.activeId='grit';assert.equal(perform(s,'overthrow','striker1').ok,true);
 assert.equal(gritPose(s),'idle');
});
test('Dead target never keeps Grit outside formation',()=>{
 const [s,g]=fresh();g.status.pursuit='striker1';s.units.find(u=>u.id==='striker1').hp=0;
 assert.equal(engagement(s),null);assert.equal(gritPose(s),'idle');
});
