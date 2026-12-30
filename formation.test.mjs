import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingEncounter,campaignEncounter,createEncounterBattle,createRunGate} from './encounter.mjs';
import {formationFor,fourByFour} from './formation.mjs';
import {legalTargets,perform,enemyTurn} from './engine.mjs';
import {visualPosition} from './presentation.mjs';

const full=fourByFour();
for(let a=1;a<=4;a++) for(let b=1;b<=4;b++) test('formation '+a+'v'+b,()=>{
  const spec=trainingEncounter(full.heroIds.slice(0,a),full.opponents.slice(0,b));
  const gate=createRunGate(),run=gate.begin(spec),s=createEncounterBattle(run.spec);
  const layout=formationFor(spec);
  const ids=[...spec.heroIds,...spec.opponents.map(x=>x.id)];
  assert.equal(new Set(s.order).size,ids.length);
  for (const width of [568,844]) {
    const boxes=ids.map(id=>layout.touch(id,width));
    for(let i=1;i<boxes.length;i++) assert.ok(boxes[i-1].right<=boxes[i].left);
  }
  const u=s.units.find(u=>u.id===s.activeId);
  const action=u.actions.find(x=>legalTargets(s,x.id).length);
  assert.ok(action);
  const target=legalTargets(s,action.id)[0];
  assert.ok((u.team==='hero'?perform(s,action.id,target):enemyTurn(s)).ok);
  const victim=s.units.find(x=>x.id===ids.at(-1));
  const knockout=createEncounterBattle(spec);
  const targetUnit=knockout.units.find(x=>x.id===victim.id);
  knockout.activeId='grit';
  targetUnit.hp=1;
  assert.ok(perform(knockout,'combination',targetUnit.id).ok);
  assert.equal(targetUnit.hp,0);
  assert.notEqual(knockout.activeId,targetUnit.id);
  assert.equal(knockout.outcome,b===1?'victory':null);
  assert.equal(layout.position(victim.id).slot,b-1);
  assert.deepEqual(createEncounterBattle(gate.restart().spec),createEncounterBattle(spec));
  gate.leave();
  assert.equal(gate.active,null);
});
test('fourth slots, interior KO and paired return',()=>{
  const s=createEncounterBattle(full),layout=formationFor(full);
  assert.equal(layout.position('rig').slot,3);
  const grit=s.units.find(u=>u.id==='grit');
  s.activeId='grit';
  assert.ok(legalTargets(s,'combination').includes('striker4'));
  s.activeId='protocol';
  assert.ok(legalTargets(s,'patch').includes('rig'));
  s.units.find(u=>u.id==='striker2').hp=0;
  assert.deepEqual(layout.neighbors(s,'striker1'),[]);
  assert.equal(layout.position('striker4').slot,3);
  grit.status.commitment='striker4';
  assert.equal(layout.body(s,'grit').x,layout.position('striker4').x-9.3);
  delete grit.status.commitment;
  assert.equal(layout.body(s,'grit').x,layout.position('grit').x);
  assert.throws(()=>layout.position('striker5'));
});
test('legacy squad and marks',()=>{
  const spec=campaignEncounter(),layout=formationFor(spec),s=createEncounterBattle(spec);
  for (const u of s.units) assert.equal(layout.position(u.id).x,visualPosition(s,u.id).x);
});
