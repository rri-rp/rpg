import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignEncounter,trainingEncounter,createEncounterBattle,createRunGate,validateEncounter,validTrainingSquad,DEFAULT_SEED} from './encounter.mjs';
import {createReviewBattle,DEFAULT_SQUAD,emptyProgress,recordLevelOutcome,normalizeProgress,levelState} from './campaign.mjs';
import {perform,enemyTurn,legalTargets,legalSecondaryTargets,retreat} from './engine.mjs';
const solo=trainingEncounter(),camp=campaignEncounter();
const result=(r,outcome='victory')=>({runId:r.runId,mode:r.spec.mode,levelId:r.spec.levelId,outcome,koHeroIds:[]});
function finish(s,pass=false){let count=0;while(!s.outcome&&count++<500){const u=s.units.find(u=>u.id===s.activeId);let r;if(u.team==='enemy')r=enemyTurn(s);else{const choices=u.actions.map(a=>({a,ts:legalTargets(s,a.id)})).filter(x=>x.ts.length);const v=pass?choices.find(x=>x.a.target==='self'&&x.a.cost>0)??choices[0]:choices.filter(x=>x.a.d!=null).sort((a,b)=>b.a.d-a.a.d)[0]??choices[0];r=v?perform(s,v.a.id,v.ts[0],legalSecondaryTargets(s,v.a.id,v.ts[0])[0]):perform(s,'pass',u.id)}assert.ok(r.ok)}assert.ok(s.outcome);return s.outcome}
test('immutable encounter spec and exact original campaign engine output',()=>{assert.ok(Object.isFrozen(camp)&&Object.isFrozen(camp.heroIds)&&Object.isFrozen(camp.opponents[0]));assert.deepEqual(createEncounterBattle(camp),createReviewBattle(DEFAULT_SQUAD));assert.equal(solo.seed,DEFAULT_SEED);assert.deepEqual(createEncounterBattle(solo),createEncounterBattle(solo));});
test('invalid mode, scene, objective, count, unknown form/flag, duplicate identity, fabricated level, seed and rules rejected before mutation',()=>{
 const gate=createRunGate(),run=gate.begin(camp);
 for(const patch of [{mode:undefined},{version:2},{sceneId:'bogus'},{objectiveId:'survival'},{heroIds:[]},{heroIds:['kika','grit','rig','rook','bastion']},{heroIds:['held-2']},{heroIds:['grit','grit']},{heroIds:['protocol','siege']},{heroIds:['protocol','held-1']},{heroIds:['held-1','protocol']},{opponents:[]},{opponents:Array(5).fill({id:'striker1',archetype:'striker'})},{opponents:[{id:'striker1',archetype:'striker'},{id:'striker1',archetype:'striker'}]},{opponents:[{id:'kika',archetype:'striker'}]},{levelId:2},{seed:-1},{rules:{freeEnergy:true}}]){assert.throws(()=>gate.begin({...solo,...patch}));assert.equal(gate.active,run)}
 assert.throws(()=>validateEncounter({...solo,reviewPlayable:true}));assert.throws(()=>campaignEncounter(DEFAULT_SQUAD,2));assert.equal(validTrainingSquad(['kika','grit','rig','protocol']),true);
});
test('solo training uses real engine, deterministic turn order, unique Commons IDs and slots',()=>{
 const s=createEncounterBattle(solo);assert.deepEqual(s.units.map(x=>x.id),['kika','striker1']);assert.equal(s.activeId,'kika');assert.deepEqual(legalTargets(s,'impulse'),['striker1']);
 const pair=createEncounterBattle(trainingEncounter(['kika','grit','rig','protocol'],[1,2,3,4].map(n=>({id:'striker'+n,archetype:'striker'}))));
 assert.equal(pair.units.length,8);assert.equal(new Set(pair.units.map(u=>u.id)).size,8);assert.deepEqual(pair.enemySlots,['striker1','striker2','striker3','striker4']);assert.deepEqual(pair.order,createEncounterBattle(trainingEncounter(['kika','grit','rig','protocol'],[1,2,3,4].map(n=>({id:'striker'+n,archetype:'striker'})))).order);
 assert.ok(perform(s,'impulse','striker1').ok);assert.equal(s.units.find(u=>u.id==='striker1').hp,28);
});
test('training result, retreat, restart, stale callbacks and exit cannot change campaign bytes; only one active campaign terminal result qualifies',()=>{
 const gate=createRunGate();let progress=emptyProgress();const squad=JSON.stringify({squad:DEFAULT_SQUAD}),bytes=JSON.stringify(progress),apply=r=>{const accepted=gate.consume(r);if(accepted?.spec.mode==='campaign')progress=recordLevelOutcome(progress,accepted.spec.levelId,accepted.outcome)};
 let train=gate.begin(solo),battle=createEncounterBattle(solo);const out=finish(battle);apply(result(train,out));apply(result(train,out));assert.equal(JSON.stringify(progress),bytes);
 train=gate.restart();battle=createEncounterBattle(solo);assert.ok(retreat(battle,{confirm:true}).ok);apply(result(train,battle.outcome));assert.equal(JSON.stringify(progress),bytes);
 const old=gate.begin(trainingEncounter(['held-10']));const latest=gate.restart();apply(result(old));gate.leave();apply(result(latest));assert.equal(JSON.stringify(progress),bytes);
 const c=gate.begin(camp);apply(result(old));assert.equal(JSON.stringify(progress),bytes);apply(result(c,finish(createEncounterBattle(camp))));assert.equal(levelState(1,progress),'cleared');assert.equal(levelState(2,progress),'locked');const saved=JSON.stringify(progress);apply(result(c,'defeat'));assert.equal(JSON.stringify(progress),saved);assert.equal(JSON.stringify({squad:DEFAULT_SQUAD}),squad);assert.deepEqual(normalizeProgress(JSON.parse(saved)),progress);
});
test('training victory and defeat are actual resolved outcomes without campaign side effects',()=>{
 const winner=createEncounterBattle(trainingEncounter(['grit']));assert.equal(finish(winner),'victory');
 const loser=createEncounterBattle(trainingEncounter(['kika'],[{id:'striker1',archetype:'striker'},{id:'striker2',archetype:'striker'},{id:'striker3',archetype:'striker'},{id:'striker4',archetype:'striker'}]));assert.equal(finish(loser),'defeat');
});

test('all existing Common archetypes resolve with distinct IDs; preserve legacy L01',()=>{
 for(const [archetype,hp,action] of [['striker',34,'strike'],['bulwark',55,'bash'],['mender',28,'mender-pulse']]){
  const s=createEncounterBattle(trainingEncounter(['held-5'],[{id:archetype+'1',archetype}]));
  const foe=s.units.find(u=>u.team==='enemy');assert.equal(foe.id,archetype+'1');assert.equal(foe.archetype,archetype);assert.equal(foe.hp,hp);assert.equal(foe.actions[0].id,action);
 }
 assert.deepEqual(createEncounterBattle(camp),createReviewBattle(DEFAULT_SQUAD));
});
