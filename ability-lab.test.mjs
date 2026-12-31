import test from 'node:test';
import assert from 'node:assert/strict';
import {createLab,loadLab,practiceCost,practicePass} from './ability-lab.mjs';
import {campaignEncounter,trainingEncounter,createEncounterBattle} from './encounter.mjs';
import {perform} from './engine.mjs';
const rules={energy:'full',enemy:'normal',units:{}};
test('four exact injury bands on engine fixture',()=>{
  const totals=[];
  for(const hp of [100,75,50,25]){
    const s=createEncounterBattle(trainingEncounter(['held-5']));
    s.activeId='held-5';
    s.units.find(u=>u.id==='held-5').hp=hp;
    assert.ok(perform(s,'held-5-b','striker1').ok);
    totals.push(34-s.units.find(u=>u.id==='striker1').hp);
  }
  assert.deepEqual(totals,[8,12,14,18]);
});
test('single activation, undo, replay, restart and busy lock',async()=>{
  const lab=createLab(trainingEncounter(['held-5']));
  const initial=lab.state;
  await lab.step();
  const ready=lab.state,input={action:'held-5-b',target:'striker1'};
  const first=await lab.step(input,async()=>{
    assert.throws(()=>lab.restart());
    await assert.rejects(lab.step());
  });
  lab.restore();
  assert.deepEqual(lab.state,ready);
  assert.deepEqual(await lab.step(input),first);
  assert.equal(JSON.parse(lab.reproduce('test-build')).inputs.length,2);
  lab.restart();
  assert.deepEqual(lab.state,initial);
});
test('once per battle persists with full resources and restores with snapshot',async()=>{
  const lab=createLab(trainingEncounter(['held-6']),rules);
  await lab.step();
  const input={action:'held-6-u',target:'held-6'};
  const first=await lab.step(input);
  assert.equal(first.cost,10);
  lab.restore();
  assert.deepEqual(await lab.step(input),first);
  await lab.step();
  assert.deepEqual(lab.inspect(input.action).targets,[]);
});
test('helper eligibility and independent named preset validation',()=>{
  const solo=createLab(trainingEncounter(['held-10']));
  assert.match(solo.inspect('held-10-b').reason,/helper/);
  const pair=createLab(trainingEncounter(['held-10','grit']),{...rules,units:{grit:{hp:1,energy:0}}});
  assert.deepEqual(pair.inspect('held-10-b').targets,['grit']);
  const data=new Map(),storage={setItem:data.set.bind(data),getItem:data.get.bind(data)};
  pair.save(storage,'pair');
  assert.deepEqual(loadLab(storage,'pair').state,pair.state);
  const [key,value]=[...data][0];
  data.set(key,value.replace('grit','obsolete'));
  assert.throws(()=>loadLab(storage,'pair'));
});
test('resource bounds and policy isolation',()=>{
  const spec=trainingEncounter(['held-6']);
  for(const [hp,energy] of [[0,10],[67,3],[1,-1],[1,11]])
    assert.throws(()=>createLab(spec,{...rules,units:{'held-6':{hp,energy}}}));
  assert.throws(()=>createLab(campaignEncounter()));
  const s=createLab(spec,{...rules,energy:'unlimited',enemy:'dummy'}).state;
  const hero=s.units.find(u=>u.team==='hero'),enemy=s.units.find(u=>u.team==='enemy');
  assert.equal(practiceCost(s,hero,10),0);
  assert.equal(practicePass(s,enemy),true);
  const campaign=createEncounterBattle(campaignEncounter());
  assert.equal(practiceCost(campaign,hero,10),10);
  assert.equal(practicePass(campaign,enemy),false);
});
test('held-1 lab exposes precise Vent and forced-cooling reasons under unlimited EN, restart clears test heat',async()=>{
  const lab=createLab(trainingEncounter(['held-1']),{energy:'unlimited',enemy:'dummy',units:{}});
  await lab.step();
  assert.match(lab.inspect('held-1-s4').reason,/requires 1–2 heat/);
  for(let i=0;i<2;i++){
    assert((await lab.step({action:'held-1-s3',target:'held-1'})).ok);await lab.step();
  }
  assert((await lab.step({action:'held-1-s1',target:'striker1'})).ok);await lab.step();
  assert.match(lab.inspect('held-1-u').reason,/Overheated/);
  assert.match(lab.inspect('held-1-s4').reason,/Overheated/);
  assert((await lab.step({action:'held-1-b',target:'striker1'})).ok);
  assert(!lab.state.units.find(u=>u.id==='held-1').status.heat);
  lab.restart();await lab.step();assert.match(lab.inspect('held-1-s4').reason,/requires 1–2 heat/);
});
