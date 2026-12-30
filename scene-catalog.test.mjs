import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignEncounter,trainingEncounter} from './encounter.mjs';
import {facility,sceneCatalog} from './scene-catalog.mjs';
import {levels} from './campaign.mjs';
const base=trainingEncounter(),drill={...base,objectiveId:'survive-three'};
const {rehearse,previewScene}=sceneCatalog();
test('identical facility, different end conditions, no animation or skip credit',()=>{
  const a=rehearse(base),b=rehearse(drill);
  assert.deepEqual(a.state.units,b.state.units);
  for(let i=0;i<8;i++) assert.equal(b.check(2),null);
  assert.equal(a.check(3),null);
  assert.equal(b.check(3),'victory');
  assert.equal(b.check(3),null);
  a.exit();
  assert.equal(a.check(3),null);
  assert.equal(rehearse(drill).check(0),null);
});
test('last tick wipes outrank survival and enemy elimination',()=>{
  for(const team of ['hero','enemy','both']){
    const run=rehearse(drill);
    for(const u of run.state.units) if(team==='both'||team===u.team) u.hp=0;
    assert.equal(run.check(team==='enemy'?0:3),team==='enemy'?'victory':'defeat');
  }
});
test('preview, invalid combinations and separate rehearsal with edited lineup',()=>{
  assert.equal(previewScene(campaignEncounter()).reason,null);
  assert.throws(()=>rehearse(campaignEncounter()));
  assert.ok(previewScene({...campaignEncounter(),objectiveId:drill.objectiveId}).reason);
  assert.match(previewScene({...base,sceneId:'unknown'}).reason,/gameplay/);
  assert.match(sceneCatalog({installed:[]}).previewScene(base).reason,/art/);
  assert.throws(()=>rehearse({...base,objectiveId:'unknown'}));
  const second={...facility,id:'test-room'};
  const catalog=sceneCatalog({scenes:[facility,second]});
  const run=catalog.rehearse({...drill,sceneId:second.id,heroIds:['grit','rig']});
  assert.deepEqual(run.state.heroSlots,['grit','rig']);
  assert.equal(levels.length,30);
});
