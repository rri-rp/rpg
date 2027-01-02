import test from 'node:test';
import assert from 'node:assert/strict';
import {perform,createBattle} from './engine.mjs';
import {candidatePlan,basicRange} from './candidate-review.mjs';
import {packetRecipient,contactSlot} from './presentation.mjs';
const H='held-2',A='striker1';
const fresh=()=>createBattle({heroIds:[H,'protocol','kika'],candidateIds:[H]});
const unit=(s,id)=>s.units.find(u=>u.id===id);
function move(s,id,action,target){
 s.activeId=id;unit(s,id).energy=10;
 const result=perform(s,action,target);
 assert.ok(result.ok,action);
 return result.events;
}
function plan(s){
 s.activeId=H;
 const before=structuredClone(s),lines=candidatePlan(s,'held-2-b',A).lines;
 assert.deepEqual(s,before);
 return lines.join(' ');
}
test('Piston separates the current hit from a subsequent Repair',()=>{
 const s=fresh();unit(s,A).hp=33;
 assert.match(plan(s),/7 HP lost on hit.*33 → 26 HP/);
 move(s,H,'held-2-b',A);assert.equal(unit(s,A).hp,26);
 move(s,'mender','repair',A);assert.equal(unit(s,A).hp,32);
});
test('Piston mitigation and same-action regeneration',()=>{
 const s=fresh();unit(s,A).status.protection={expires:2};
 Object.assign(unit(s,H),{hp:100,status:{regen:1}});
 const lines=plan(s);
 assert.match(lines,/4 HP lost on hit/);assert.match(lines,/34 → 30 HP/);
 assert.match(lines,/recovered 7 HP/);assert.match(lines,/100 → 107 HP/);
});
for(const [id,action] of [['kika','impulse'],['protocol','pulse']]){
 test(action+' forecast mirrors actual mitigated HP without committing',()=>{
  const s=fresh();s.activeId=id;unit(s,A).status.protection={expires:2};
  const before=structuredClone(s);
  assert.equal(basicRange(s,action,A),'34→31 HP');assert.deepEqual(s,before);
  move(s,id,action,A);assert.equal(unit(s,A).hp,31);
 });
}
test('Bash shows Last Line receiver without rewriting the command',()=>{
 const s=fresh();move(s,H,'held-2-u',H);
 const events=move(s,'bulwark','bash','kika'),copy=structuredClone(events);
 const i=events.findIndex(e=>e.type==='approach');
 assert.equal(events[i].targetId,'kika');assert.equal(packetRecipient(events,i),H);
 assert.equal(unit(s,H).hp,129);assert.deepEqual(events,copy);
});
test('lethal interception and evasion respect native packet boundaries',()=>{
 const s=createBattle({heroIds:[H,'rig','kika'],candidateIds:[H]});
 unit(s,'rig').team='enemy';unit(s,H).hp=2;
 move(s,H,'held-2-s2','kika');
 const events=move(s,'rig','pulse-cannon','kika');
 assert.deepEqual(events.flatMap((e,i)=>e.type==='projectile'?[packetRecipient(events,i)]:[]),[H,'kika','kika']);
 const shot={type:'projectile',actorId:'a',targetId:'x'};
 assert.equal(packetRecipient([shot,{...shot,type:'evaded'},shot,{...shot,type:'impact',targetId:'y'}],0),'x');
 assert.equal(packetRecipient([shot,{type:'intercept',actorId:'screen',targetId:'x'},{...shot,type:'impact',targetId:'screen'}],0),'screen');
});
test('blocked flank prevents overlap, clear Rush leaves a gap',()=>{
 const ally={x:19,width:10.5,bottom:20},other={...ally,x:31},foe={...ally,x:75};
 assert.equal(contactSlot(foe,ally,[other]),null);
 assert.ok(contactSlot(foe,other,[ally]).x>other.x+other.width);
});
