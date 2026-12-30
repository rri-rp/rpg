import test from 'node:test';
import assert from 'node:assert/strict';
import {createLab,loadLab} from './ability-lab.mjs';
import {trainingEncounter,campaignEncounter,createEncounterBattle,createRunGate} from './encounter.mjs';
import {actionCost,legalTargets,perform,enemyTurn,canPass} from './engine.mjs';
const practice={energy:'unlimited',enemy:'dummy',units:{}};
const trial=(id,options=practice)=>({...trainingEncounter([id]),rules:{practice:options}});
const actor=s=>s.units.find(u=>u.id===s.activeId);

test('zero EN pays no practice cost, still reports ten and consumes once-only flag',async()=>{
 const lab=createLab(trial('held-6',{...practice,units:{'held-6':{hp:33,energy:0}}}));
 await lab.step();
 const s=lab.state;
 assert.equal(actor(s).energy,0);
 assert.equal(actor(s).hp,33);
 assert.equal(actionCost(s,'held-6-u'),10);
 const input={action:'held-6-u',target:'held-6'};
 assert.equal((await lab.step({...input,target:'striker1'})).ok,false);
 const first=await lab.step(input);
 assert.equal(first.ok,true);
 assert.equal(first.cost,10);
 lab.restore();
 assert.deepEqual(lab.state,s);
 assert.deepEqual(await lab.step(input),first);
 await lab.step();
 assert.deepEqual(lab.inspect(input.action).targets,[]);
});
test('normal campaign after practice cannot inherit EN, dummy or survival',()=>{
 const campaign=campaignEncounter();
 const before=createEncounterBattle(campaign);
 const altered=createEncounterBattle(trial('grit'));
 assert.ok(canPass(altered));
 assert.ok(perform(altered,'pass',altered.activeId).ok);
 assert.ok(legalTargets(altered,'redline').length);
 assert.throws(()=>createEncounterBattle({...campaign,rules:{practice}}));
 assert.throws(()=>createEncounterBattle({...campaign,objectiveId:'survive-three'}));
 assert.deepEqual(createEncounterBattle(campaign),before);
});
test('basic consumes exactly one activation and has a visible fallback',async()=>{
 const lab=createLab(trial('grit',{...practice,enemy:'basic'}));
 const r=await lab.step();
 assert.equal(r.ok,true);
 assert.equal(lab.state.activeId,'grit');
 assert.ok(actor(lab.state).hp<actor(lab.state).maxHp);
 const s=createEncounterBattle(trial('grit',{...practice,enemy:'basic'}));
 actor(s).status.stun=1;
 assert.deepEqual(legalTargets(s,'strike'),[]);
 assert.ok(perform(s,'pass',s.activeId).ok);
 assert.equal(s.activeId,'grit');
});
test('three actual rounds end after ticks, no fourth activation, only one result',()=>{
 const spec={...trial('kika'),objectiveId:'survive-three'};
 const gate=createRunGate(),run=gate.begin(spec);
 const s=createEncounterBattle(spec);
 for(let round=1;round<=3;round++){
  assert.equal(s.round,round);
  assert.equal(s.activeId,'kika');
  assert.ok(perform(s,'impulse','striker1').ok);
  if(round===3)s.deployables.push({id:'test',kind:'patch',ownerId:'kika',hp:1,expires:9});
  const r=perform(s,'pass','striker1');
  assert.ok(r.ok);
  if(round===3)assert.ok(!r.events.some(e=>e.type==='turn'));
 }
 assert.equal(s.round,3);
 assert.equal(s.activeId,null);
 assert.equal(s.outcome,'victory');
 assert.equal(s.deployables.length,0);
 assert.ok(!perform(s,'impulse','striker1').ok);
 assert.ok(!enemyTurn(s).ok);
 const result={runId:run.runId,mode:'training',levelId:null,outcome:s.outcome};
 assert.ok(gate.consume(result));
 assert.equal(gate.consume(result),null);
 assert.equal(createEncounterBattle(gate.restart().spec).round,1);
});
test('malformed or obsolete practice settings leave current session untouched',()=>{
 const lab=createLab(trial('grit')),before=lab.state;
 for(const practice of [null,{enemy:'bogus'}, {energy:'full',enemy:'normal',units:{unknown:{hp:1,energy:2}}}]){
  const storage={getItem:()=>JSON.stringify({version:1,spec:{...trainingEncounter(),rules:{practice}}})};
  assert.throws(()=>loadLab(storage,'test'));
  assert.deepEqual(lab.state,before);
 }
});

// Targeting hit regions: ineligible overlay deployables cannot swallow a legal unit click.
import {readFileSync} from 'node:fs';
test('non-targetable drone does not swallow legal actor taps; lab can rewind terminal input',async()=>{
 const ui=readFileSync(new URL('./ui.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('./style.css',import.meta.url),'utf8');
 assert.match(ui,/targets\.includes\(d\.id\)\?'legal':selected\?'non-target'/);
 assert.match(css,/#actors \.drone\.non-target\{pointer-events:none;\}/);
 const lab=createLab(trial('kika',{...practice,units:{striker1:{hp:1,energy:0}}}));
 const before=lab.state;const action={action:'impulse',target:'striker1'};
 const first=await lab.step(action);assert.equal(lab.state.outcome,'victory');assert.ok(lab.canRestore);
 lab.restore();assert.deepEqual(lab.state,before);assert.deepEqual(await lab.step(action),first);
});
