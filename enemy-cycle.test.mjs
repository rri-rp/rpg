import test from 'node:test';
import assert from 'node:assert/strict';
import {activation,driveEnemyCycle} from './enemy-cycle.mjs';
import {createBattle,perform,enemyTurn} from './engine.mjs';
import {campaignEncounter,trainingEncounter,createEncounterBattle} from './encounter.mjs';
function fixture(){
 const s=createBattle({heroIds:['grit'],opponents:[{id:'striker1',archetype:'striker'}],training:{objectiveId:'elimination'}});
 enemyTurn(s);perform(s,'combination','striker1');enemyTurn(s);perform(s,'overthrow','striker1');perform(s,'combination','striker1');
 assert.deepEqual(activation(s),{round:3,id:'striker1',turn:3,outcome:null});return s;
}
function harness(s,overrides={}){
 let state=s,active=true;const events=[],faults=[];
 const ports={current:()=>state,alive:()=>active,prepare:()=>{},wait:async()=>{},snapshot:()=>structuredClone(state),turn:enemyTurn,accept:next=>state=next,play:async(ev)=>events.push(ev),report:f=>faults.push(f),...overrides};
 return {run:()=>driveEnemyCycle(ports),state:()=>state,events,faults,stop:()=>active=false};
}
test('R7 reproduction: same striker advances round and UI drives both actions exactly once',async()=>{
 const s=fixture(),expected=structuredClone(s);enemyTurn(expected);assert.equal(expected.activeId,s.activeId);assert.equal(expected.round,4);assert.equal(expected.units.find(x=>x.id==='grit').hp,66);enemyTurn(expected);
 const h=harness(s);await h.run();assert.deepEqual(h.state(),expected);assert.equal(h.events.length,2);assert.equal(h.state().activeId,'grit');assert.equal(h.state().units.find(x=>x.id==='grit').hp,59);assert.deepEqual(h.faults,[]);
});
test('true no progress rejects candidate even when it mutated unrelated state',async()=>{
 const s=fixture(),before=structuredClone(s);const h=harness(s,{turn:c=>{c.units[0].hp=1;return {ok:true,events:[]}}});
 await h.run();assert.deepEqual(h.state(),before);assert.equal(h.faults.length,1);assert.equal(h.faults[0].committed,false);assert.match(h.faults[0].error,/did not advance/);assert.equal(h.events.length,0);
});
test('refused or throwing enemy turn leaves original unchanged and explicit retry works',async()=>{
 for(const fails of [c=>({ok:false}),c=>{c.round++;throw Error('engine failed')}]) {
  const s=fixture(),before=structuredClone(s);let first=true;const h=harness(s,{turn:c=>{if(first){first=false;return fails(c)}return enemyTurn(c)}});
  await h.run();assert.deepEqual(h.state(),before);assert.equal(h.faults[0].phase,'engine');await h.run();assert.equal(h.state().activeId,'grit');assert.equal(h.events.length,2);
 }
});
test('presentation throw after commit resumes next activation without duplicate damage',async()=>{
 const s=fixture(),expected=structuredClone(s);enemyTurn(expected);enemyTurn(expected);
 let first=true;const h=harness(s,{play:async()=>{if(first){first=false;throw Error('animation failed')}}});
 await h.run();assert.equal(h.state().round,4);assert.equal(h.faults[0].committed,true);assert.equal(h.faults[0].phase,'playback');await h.run();assert.deepEqual(h.state(),expected);
});
test('restart or exit before turn or during playback cannot commit stale actions',async()=>{
 const s=fixture(),before=structuredClone(s);let h=harness(s,{wait:async()=>h.stop()});await h.run();assert.deepEqual(h.state(),before);assert.equal(h.events.length,0);
 const expected=structuredClone(s);enemyTurn(expected);h=harness(s,{play:async()=>h.stop()});await h.run();assert.deepEqual(h.state(),expected);assert.equal(h.faults.length,0);
});
test('normal campaign and training use same driver, including Director reported squad',async()=>{
 for(const spec of [campaignEncounter(['rig','tensile','protocol']),trainingEncounter(['rig','tensile','protocol']),campaignEncounter()]){
  let s=createEncounterBattle(spec),rounds=0,actions=0;
  while(!s.outcome&&s.round<=8&&actions++<150){
   if(s.units.find(x=>x.id===s.activeId).team==='enemy'){
    const h=harness(s);await h.run();assert.deepEqual(h.faults,[]);s=h.state();
    assert.ok(s.outcome||s.units.find(x=>x.id===s.activeId).team==='hero');
   }else{
    const u=s.units.find(x=>x.id===s.activeId);
    // Use engine's legal pass or first available action, including secondary.
    const {legalTargets,legalSecondaryTargets}=await import('./engine.mjs');
    const a=u.actions.find(a=>legalTargets(s,a.id).length);
    const t=a&&legalTargets(s,a.id)[0];
    assert.ok(perform(s,a?.id??'pass',t,legalSecondaryTargets(s,a?.id,t)[0]).ok);
   }rounds=s.round;
  }
  assert.ok(s.outcome||rounds>8);
 }
});

test('allied deployable hit uses generic anchors, not a nonexistent personnel form',async()=>{
 const {personnelAnchor,visuals}=await import('./visual-pack.mjs');
 const s=createEncounterBattle(campaignEncounter(['rig','tensile','protocol']));
 enemyTurn(s);assert.equal(s.activeId,'protocol');
 assert.ok(perform(s,'patch','tensile').ok);assert.equal(s.activeId,'rig');
 assert.ok(perform(s,'pulse-cannon','mender').ok);
 const drone=s.deployables.find(x=>x.kind==='patch');
 assert.ok(drone);assert.equal(drone.team,'hero');
 assert.equal(personnelAnchor(visuals,s.units,drone.id),null);
 assert.ok(personnelAnchor(visuals,s.units,'rig'));
 assert.equal(personnelAnchor(visuals,s.units,'striker2'),null);
 const h=harness(s,{play:async events=>{
  for(const e of events)if(e.targetId)personnelAnchor(visuals,s.units,e.targetId);
 }});
 await h.run();assert.deepEqual(h.faults,[]);assert.equal(h.state().activeId,'tensile');assert.equal(h.state().deployables.find(x=>x.id===drone.id).hp,9);
});
