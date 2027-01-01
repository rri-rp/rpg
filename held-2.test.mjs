import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,perform,legalTargets,previewCandidateAction} from './engine.mjs';
import {cleanseTaggedNegatives} from './candidate-status.mjs';
import {candidatePlan} from './candidate-review.mjs';
import {trainingEncounter} from './encounter.mjs';
import {createLab} from './ability-lab.mjs';
const H='held-2',G='grit',A='striker1',B='striker2';
const fresh=(heroIds=[H,G,'kika'])=>createBattle({heroIds,candidateIds:heroIds.filter(x=>x.startsWith('held-'))});
const get=(s,id)=>s.units.find(v=>v.id===id);
function turn(s,id,en=10){s.activeId=id;get(s,id).energy=en;return get(s,id);}
function act(s,id,key,target){
 turn(s,id);
 const result=perform(s,id===H?H+'-'+key:key,target);
 assert.ok(result.ok,key);
 return result.events.filter(e=>e.type==='impact').map(e=>[e.targetId,e.amount]);
}
function shot(s,id,n,target=G,mode='direct'){
 const v=get(s,id);
 v.actions=v.actions.map(a=>a.id==='strike'?{...a,d:n,mode}:a);
 return act(s,id,'strike',target);
}
test('gated chassis, six exact costs, immutable plans and commits',()=>{
 assert.throws(()=>createBattle({heroIds:[H]}));
 for(const [i,target] of [A,A,G,H,A,H].entries()){
  const s=fresh(),u=turn(s,H, i?10:3),a=u.actions[i];
  assert.deepEqual([u.hp,u.initiative,a.cost],[132,6,[0,2,3,4,5,10][i]]);
  const before=structuredClone(s),plan=previewCandidateAction(s,a.id,target);
  assert.ok(candidatePlan(s,a.id,target).lines.length);
  assert.deepEqual(s,before);
  const result=perform(s,a.id,target);
  assert.ok(result.ok);
  assert.deepEqual(result.events.filter(e=>e.type!=='turn'),plan.resolution.events);
  assert.equal(u.energy,i?10-a.cost:4);
 }
});
test('Challenge enforces direct targets, permits self and area, expires and cleanses',()=>{
 const s=fresh(),v=get(s,'bulwark');
 act(s,H,'s1',v.id);turn(s,v.id);
 assert.deepEqual(legalTargets(s,'bash'),[H]);
 assert.ok(legalTargets(s,'brace').includes(v.id));
 v.actions=v.actions.map(a=>a.id==='bash'?{...a,mode:'area'}:a);
 assert.ok(legalTargets(s,'bash').includes(G));
 act(s,v.id,'brace',v.id);assert.ok(!v.status.taunt);
 act(s,H,'s1',A);cleanseTaggedNegatives(s,get(s,G),get(s,A));assert.ok(!get(s,A).status.taunt);
});
test('Challenge rejects locks before paying and respects Insulate',()=>{
 for(const key of ['pursuit','commitment','taunt','stun','controlWard','recover','zeroHourSkip','clinch']){
  const s=fresh();turn(s,H);get(s,A).status[key]=G;const before=structuredClone(s);
  assert.match(previewCandidateAction(s,H+'-s1',A).disabledReason,/conflicting/);
  assert.ok(!perform(s,H+'-s1',A).ok);assert.deepEqual(s,before);
 }
 const s=fresh();get(s,A).status.insulate={expiresAt:9};act(s,H,'s1',A);
 assert.ok(!get(s,A).status.taunt&&!get(s,A).status.insulate);
});
test('Cover takes full action including follow-up, then expires or is replaced',()=>{
 const s=fresh(),u=get(s,H);act(s,H,'s2',G);get(s,A).status.light=1;
 assert.deepEqual(shot(s,A,12),[[H,12],[H,6]]);
 assert.deepEqual(shot(s,B,8),[[G,8]]);
 act(s,H,'u',H);act(s,H,'s2',G);assert.ok(!u.status.lastLine);
 act(s,H,'u',H);assert.ok(!u.status.coverAlly);
 s.done=s.order.filter(x=>x!==H);act(s,H,'s2',G);
 s.done=s.order.filter(x=>x!==H);act(s,A,'strike','kika');assert.equal(s.activeId,H);assert.ok(!u.status.coverAlly);
});
test('Last Line snapshots living foes and expires independently on self, skip and area',()=>{
 const s=fresh(),u=get(s,H);get(s,'mender').hp=0;
 act(s,H,'u',H);assert.deepEqual(new Set(u.status.lastLine),new Set([A,B,'bulwark']));
 act(s,'bulwark','brace','bulwark');assert.ok(!u.status.lastLine.includes('bulwark'));
 assert.deepEqual(shot(s,A,12),[[H,9]]);
 assert.deepEqual(shot(s,B,12,G,'area'),[[G,12]]);assert.ok(!u.status.lastLine);
 act(s,H,'u',H);get(s,A).status.stun=1;act(s,A,'pass',A);
 assert.deepEqual(shot(s,A,13),[[G,13]]);assert.deepEqual(shot(s,B,13),[[H,10]]);
});
test('5 HP lethal first packet, Light falls back to original victim, KO clears all tokens',()=>{
 const s=fresh(),u=get(s,H);u.hp=5;act(s,H,'u',H);get(s,A).status.light=1;
 assert.deepEqual(shot(s,A,12),[[H,5],[G,6]]);
 assert.ok(!u.status.lastLine);assert.deepEqual(s.events.filter(e=>e.type==='routed-packet').map(e=>e.originalTargetId),[G,G]);
});
test('native three-pellet burst returns to original after interceptor KO',()=>{
 const s=fresh([H,G,'rig']);get(s,'rig').team='enemy';get(s,H).hp=5;
 act(s,H,'s2',G);assert.deepEqual(act(s,'rig','pulse-cannon',G),[[H,3],[H,2],[G,3]]);
});
test('Open Guard wins once, then Cover. A dormant future tether is untouched by preview and commit',()=>{
 const s=fresh([H,G,'held-5','held-6']);get(s,'held-6').team='enemy';
 const victim=get(s,G);victim.status.tether={ownerId:'held-12',charges:1};
 act(s,H,'s2',G);act(s,'held-5','held-5-s3',G);
 const attacker=turn(s,'held-6'),key=attacker.actions[0].id;
 const preview=previewCandidateAction(s,key,G);
 assert.deepEqual(preview.resolution.events.filter(e=>e.type.endsWith('-intercept')).map(e=>e.actorId),['held-5']);
 assert.equal(get(s,H).status.coverAlly,G);
 act(s,attacker.id,key,G);assert.deepEqual(shot(s,A,10),[[H,10]]);assert.equal(victim.status.tether.charges,1);
});
test('evade and Bulwark preserve later Cover',()=>{
 const s=fresh([H,G,'tensile']);act(s,H,'s2',G);get(s,G).status.evade=true;
 assert.deepEqual(shot(s,A,12),[]);
 get(s,'tensile').status.tensileGuard={targetId:G,charges:1};
 assert.deepEqual(shot(s,B,12),[['tensile',7]]);
 assert.deepEqual(shot(s,A,12),[[H,12]]);
});
test('Brace ignores 9, absorbs before shield, expires after two own activations',()=>{
 const s=fresh(),u=get(s,H);act(s,H,'s3',H);
 assert.deepEqual(shot(s,A,9,H),[[H,9]]);u.shield=2;
 assert.deepEqual(shot(s,B,10,H),[[H,0]]);assert.equal(u.shield,2);
 assert.deepEqual(shot(s,A,18,H),[[H,16]]);
 act(s,H,'s3',H);u.turns++;act(s,H,'b',A);assert.ok(u.status.braceThrough);
 u.turns++;act(s,H,'b',A);assert.ok(!u.status.braceThrough);
});
test('Cable Fist frees exactly the matching ally on contact only, no summon',()=>{
 for(const key of ['clinch','pursuit']){
  const s=fresh(),a=get(s,A),g=get(s,G);
  if(key==='clinch')g.status.clinch=A;else a.status.pursuit=G;
  a.status.commitment=G;a.status.evade=true;
  assert.deepEqual(act(s,H,'s4',A),[]);assert.equal(a.status.commitment,G);
  assert.deepEqual(act(s,H,'s4',A),[[A,18]]);
  assert.ok(!g.status.clinch&&!a.status.pursuit&&!a.status.commitment);assert.equal(s.deployables.length,0);
 }
});
test('solo lab rejects empty stances, restart drops Brace and trace',async()=>{
 const lab=createLab(trainingEncounter([H]),{energy:'unlimited',enemy:'dummy',units:{}});
 await lab.step();
 for(const slot of ['s2','u'])assert.match(lab.inspect(H+'-'+slot).reason,/helper/);
 assert.ok((await lab.step({action:H+'-s3',target:H})).ok);
 assert.ok(get(lab.state,H).status.braceThrough);lab.restart();
 assert.deepEqual(get(lab.state,H).status,{});assert.equal(JSON.parse(lab.reproduce('test')).inputs.length,0);
});
test('lazy tether fixture is never charged by an earlier winner',async()=>{
 const {candidateRoute}=await import('./held-2.mjs');
 const s=fresh([H,G,'held-5']),v=get(s,G),a=get(s,A);
 let charges=2;
 const tryTether=()=>{charges--;return {kind:'held-12'};};
 act(s,H,'s2',G);act(s,'held-5','held-5-s3',G);
 for(const kind of ['held-5',H,'held-12']){
  const winner=candidateRoute(s,a,v,tryTether);
  assert.equal(winner.kind,kind);assert.equal(charges,kind==='held-12'?1:2);
 }
});
test('Piston hits a hostile construct for base only, no Light or attached mark',()=>{
 const s=fresh(),drone={id:'fixture',kind:'guard',hp:12,maxHp:12,status:{},team:'enemy',ownerId:A,targetId:B};
 s.deployables.push(drone);get(s,H).status.light=1;
 assert.deepEqual(act(s,H,'b',drone.id),[[drone.id,7]]);
 assert.deepEqual(drone.status,{});
});
test('Screen spends before Cover, and KO of protected ally removes the stance',()=>{
 const s=fresh(),u=get(s,H);act(s,H,'s2',G);
 s.deployables.push({id:'screen',kind:'bastion-screen',hp:20,status:{},team:'hero',ownerId:G});
 assert.deepEqual(shot(s,A,12,G,'projectile'),[['screen',12]]);
 assert.equal(u.status.coverAlly,G);get(s,G).hp=1;
 shot(s,B,12,G,'area');assert.ok(!u.status.coverAlly);
});
