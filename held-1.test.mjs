import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,legalTargets,perform,previewCandidateAction,enemyTurn,canPass} from './engine.mjs';
import {candidatePlan,candidateDisabledReason} from './candidate-review.mjs';
import {held1Heat} from './held-1.mjs';
import {createReviewBattle,validSquad,recoverSelection,DEFAULT_SQUAD,byId} from './campaign.mjs';
import {trainingEncounter,validTrainingSquad,createEncounterBattle} from './encounter.mjs';
import {cleanseTaggedNegatives} from './candidate-status.mjs';
import {statusMarks} from './presentation.mjs';
const H='held-1',a=k=>H+'-'+k,unit=(s,id)=>s.units.find(u=>u.id===id);
function fresh(ids=[H,'grit','kika']){return createBattle({heroIds:ids,candidateIds:[H],rngSeed:2626});}
const large=(s)=>{for(const u of s.units)u.hp=u.maxHp=500;return s;};
function go(s,id=H,en=10){s.activeId=id;unit(s,id).energy=en;s.events=[];return s}
function act(s,id,action,target,en=10){go(s,id,en);const r=perform(s,action,target);assert.ok(r.ok,id+' '+action+' '+target);return r.events}
const impacts=(e)=>e.filter(x=>x.type==='impact').map(x=>[x.targetId,x.amount,x.mode]);
function preview(s,action,target){const b=JSON.stringify(s);const p=previewCandidateAction(s,action,target);assert.equal(JSON.stringify(s),b);return p}
function denied(s,action,target){const b=JSON.stringify(s);assert.equal(preview(s,action,target).legal,false);assert.equal(perform(s,action,target).ok,false);assert.equal(JSON.stringify(s),b);}
function solo(s,target){for(const u of s.units)if(u.team==='enemy'&&u.id!==target)u.hp=0;return s;}

test('Gate: 104 HP/6 initiative, six action IDs/costs and Standard review-only; Protocol frames mutually exclusive at all entry points',()=>{
 const u=unit(fresh(),H);
 assert.deepEqual([u.maxHp,u.initiative,u.name,held1Heat(u)],[104,6,'Held slot 1',0]);
 assert.deepEqual(u.actions.map(v=>[v.id,v.cost]),[['b',0],['s1',2],['s2',3],['s3',4],['s4',5],['u',10]].map(([k,c])=>[a(k),c]));
 assert.deepEqual([byId(H).tier,byId(H).role,byId(H).name,byId(H).workingKitApproved,byId(H).playable,byId(H).reviewPlayable,byId(H).identity],['Standard','Damage','Trial 01',false,false,true,'protocol']);
 assert.throws(()=>createBattle({heroIds:[H]}));
 assert.throws(()=>createBattle({heroIds:[H,H],candidateIds:[H]}));
 for(const ids of [[H,'protocol','grit'],['protocol',H,'grit']]){
  assert(!validSquad(ids));assert(!validTrainingSquad(ids));assert.throws(()=>createBattle({heroIds:ids,candidateIds:[H]}));assert.throws(()=>createReviewBattle(ids));assert.throws(()=>trainingEncounter(ids));assert.deepEqual(recoverSelection(JSON.stringify({squad:ids})),DEFAULT_SQUAD);
 }
 assert(validSquad([H,'grit','kika']));assert(validTrainingSquad([H]));assert.equal(unit(createReviewBattle([H,'grit','kika']),H).name,'Trial 01');
});
test('Basic split 6+5, stable lowest-HP tie by slot, primary selected and no construct retarget; cool on commit',()=>{
 const s=large(fresh()),u=unit(s,H),t=unit(s,'striker1'),x=unit(s,'bulwark'),y=unit(s,'striker2');u.status.heat=3;x.hp=y.hp=100;
 const plan=(go(s,H,3),preview(s,a('b'),t.id));
 assert.equal(plan.effects[0].heatAfter,0);assert.deepEqual(plan.effects.slice(1).map(v=>[v.targetId,v.damage,v.mode]),[[t.id,6,'area'],[x.id,5,'area']]);
 assert(candidatePlan(s,a('b'),t.id).lines.some(l=>l.includes('Heat 3→0/3')));
 const r=perform(s,a('b'),t.id);assert(r.ok);assert.equal(u.energy,4);assert.equal(held1Heat(u),0);assert.deepEqual(impacts(r.events),[[t.id,6,'area'],[x.id,5,'area']]);
 const wall={id:'test-wall',kind:'wall',team:'enemy',hp:20,maxHp:20,status:{},expires:99};s.deployables.push(wall);
 const e=act(s,H,a('b'),wall.id,3);assert.deepEqual(impacts(e),[[wall.id,6,'projectile']]);assert.equal(wall.hp,14);
});
test('Solo basic and Hunter use focused projectile 8/13; area split attacks ignore regular projectile defense',()=>{
 const s=solo(large(fresh()),'striker1'),t=unit(s,'striker1'),u=unit(s,H);
 assert.deepEqual(impacts(act(s,H,a('b'),t.id,3)),[[t.id,8,'projectile']]);
 assert.deepEqual(impacts(act(s,H,a('s1'),t.id,2)),[[t.id,13,'projectile']]);assert.equal(held1Heat(u),1);
 const f=large(fresh()),foe=unit(f,'striker1'),other=unit(f,'bulwark');other.hp=100;foe.status.evade=1;
 f.deployables.push({id:'guard-test',kind:'guard',ownerId:other.id,targetId:foe.id,team:'enemy',hp:25,maxHp:25,charges:3,status:{},expires:99});
 const e=act(f,H,a('s1'),foe.id,2);assert.equal(foe.hp,500);assert(!foe.status.evade);assert.equal(e.find(v=>v.type==='evaded').source,'volley');assert.deepEqual(impacts(e),[[other.id,9,'area']]);assert.equal(f.deployables[0].charges,3);
});
test('Heat 2 Vent 29 vs Hunter 10+9 then mandatory basic; illegal use refuses EN/status/RNG mutation',()=>{
 const f=large(fresh()),u=unit(f,H),t=unit(f,'striker1');u.status.heat=2;go(f,H,10);
 assert.equal(preview(f,a('s4'),t.id).effects[1].damage,29);assert.equal(preview(f,a('s1'),t.id).effects[0].heatAfter,3);
 assert.deepEqual(impacts(perform(f,a('s4'),t.id).events),[[t.id,29,'projectile']]);assert.equal(held1Heat(u),0);assert.equal(u.energy,5);
 go(f,H,10);denied(f,a('s4'),t.id);assert.match(candidateDisabledReason(f,u.actions[4]),/requires/);
 u.status.heat=2;act(f,H,a('s1'),t.id,2);assert.equal(held1Heat(u),3);
 go(f,H,10);assert.deepEqual(u.actions.filter(x=>legalTargets(f,x.id).length).map(x=>x.id),[a('b')]);for(const k of ['s1','s2','s3','s4','u'])denied(f,a(k),['s3','u'].includes(k)?H:t.id);
 assert.match(candidateDisabledReason(f,u.actions[3]),/overheated/i);
 assert(!canPass(f));assert(statusMarks(u).some(x=>x[1].includes('forced cooling')));
 u.status.ordinarySeal={actionId:a('s4'),expiresAt:u.turns+1};u.status.fatigue=1;
 assert(legalTargets(f,a('b')).includes(t.id));assert(!cleanseTaggedNegatives(f,unit(f,'kika'),u).some(x=>x.key==='heat'));assert.equal(held1Heat(u),3);
 perform(f,a('b'),t.id);assert.equal(held1Heat(u),0);
});
test('Breach Array snapshot distinguishes personal shield, no overflow, temporary shields are not stripped',()=>{
 const s=large(fresh()),t=unit(s,'striker1'),u=unit(s,H);t.shield=8;t.status.firebreakShield={hp:6,sourceId:'fixture',expiresAt:99};
 go(s,H,3);const p=preview(s,a('s2'),t.id);assert.equal(p.effects[1].damage,15);assert.equal(p.effects[1].stripPersonalShield,14);
 const e=perform(s,a('s2'),t.id).events;assert.equal(t.shield,0);assert.equal(t.hp,491);assert.equal(held1Heat(u),1);assert.equal(e.find(v=>v.type==='shield-only-impact').amount,8);
 t.status.firebreakShield={hp:6,sourceId:'fixture',expiresAt:99};
 go(s,H,3);assert.equal(preview(s,a('s2'),t.id).effects[1].damage,19);const r=perform(s,a('s2'),t.id);assert.equal(t.hp,478);assert(!r.events.some(x=>x.type==='shield-only-impact'));assert.equal(held1Heat(u),2);
});
test('Grid one charge wins before persistent guard; native three pellets remain independent, not a whole action block',()=>{
 const s=large(fresh([H,'rig','grit'])),u=unit(s,H),g=unit(s,'grit'),attacker=unit(s,'rig');attacker.team='enemy';
 // Deliberately synthetic guard fixture: the two Protocol frames cannot actually deploy together.
 const drone={id:'synthetic-guard',name:'Guard fixture',kind:'guard',team:'hero',ownerId:g.id,targetId:g.id,hp:25,maxHp:25,charges:3,status:{},expires:99};s.deployables.push(drone);
 go(s,H,4);const p=preview(s,a('s3'),H);assert.equal(p.effects[0].heatAfter,1);assert.equal(p.effects[1].gridCharges,1);assert.equal(p.effects[1].expiresAt,u.turns+1);
 act(s,H,a('s3'),H,4);assert.equal(u.status.siegeGrid.charges,1);assert.equal(u.energy,0);
 const e=act(s,'rig','pulse-cannon',g.id,3);assert.equal(e.filter(x=>x.type==='pulse').length,3);assert.equal(e.filter(x=>x.type==='siege-grid-block').length,1);assert.equal(e.filter(x=>x.type==='intercept'&&x.actorId===drone.id).length,2);assert.equal(drone.charges,1);assert(!u.status.siegeGrid);assert.equal(g.hp,500);
 const f=large(fresh([H,'rig','grit'])),r=unit(f,'rig'),g2=unit(f,'grit');r.team='enemy';
 act(f,H,a('s3'),H,4);const x=act(f,'rig','pulse-cannon',g2.id,3);
 assert.equal(x.filter(y=>y.type==='siege-grid-block').length,1);assert.equal(g2.hp,494);
});
test('Grid does not catch melee, area, friendly effects or construct hits, expires at next owner activation',()=>{
 const s=large(fresh([H,'rig','grit'])),u=unit(s,H),g=unit(s,'grit'),rig=unit(s,'rig');rig.team='enemy';
 act(s,H,a('s3'),H,4);u.status.siegeGrid.expiresAt=u.turns+1;
 act(s,'striker1','strike',g.id,3);assert(u.status.siegeGrid);assert.equal(g.hp,495);
 rig.status.lastModule='defense';go(s,'rig',4);const two=perform(s,'breach-cannon',H,g.id);assert(two.ok);assert(u.status.siegeGrid);assert(!two.events.some(e=>e.type==='siege-grid-block'));
 const ally=large(fresh());act(ally,H,a('s3'),H,4);act(ally,'kika','bias',H,2);assert(unit(ally,H).status.siegeGrid);
 const d={id:'synthetic-wall',kind:'wall',team:'hero',hp:20,maxHp:20,status:{},expires:99};s.deployables.push(d);
 act(s,'rig','pulse-cannon',d.id,3);assert(u.status.siegeGrid);assert.equal(d.hp,11);
 // Actual round advance on clean 1v1: no projectile available; expires before second activation starts.
 let f=createEncounterBattle(trainingEncounter([H],[{id:'striker1',archetype:'striker'}]));
 while(f.activeId!==H)assert(enemyTurn(f).ok);
 const caster=unit(f,H);
 caster.energy=4;assert(perform(f,a('s3'),H).ok);assert(caster.status.siegeGrid);
 assert(enemyTurn(f).ok);assert.equal(f.activeId,H);assert(!caster.status.siegeGrid);assert.equal(held1Heat(caster),1);
});
test('Total Protocol announces three waves, exact 63 across three 21 each, solo remains A and first volley personal evade only',()=>{
 const s=large(fresh()),u=unit(s,H),t=unit(s,'striker1'),x=unit(s,'bulwark'),y=unit(s,'striker2');unit(s,'mender').hp=0;
 go(s,H,10);const p=preview(s,a('u'),H);assert(p.legal);assert.deepEqual(p.effects.slice(1).map(x=>x.volleyWaves),[[7,7,7],[7,7,7],[7,7,7]]);assert.equal(p.effects[0].heatAfter,3);assert(candidatePlan(s,a('u'),H).lines.some(x=>x.includes('Three area waves')));
 const e=perform(s,a('u'),H).events;assert.equal(e.find(x=>x.type==='area').waves,3);assert.equal(e.filter(x=>x.type==='volley-wave').length,3);assert.equal(e.filter(x=>x.type==='impact').reduce((n,x)=>n+x.amount,0),63);assert([t,x,y].every(v=>v.hp===479));assert.equal(u.energy,0);assert.equal(held1Heat(u),3);
 const f=solo(large(fresh()),'striker1'),v=unit(f,'striker1');const soloEvents=act(f,H,a('u'),H,10);assert.equal(v.hp,479);assert.deepEqual(impacts(soloEvents),Array.from({length:3},()=>[v.id,7,'area']));
 v.status.evade=1;unit(f,H).status.heat=0;const ev=act(f,H,a('u'),H,10);assert.equal(v.hp,465);assert.equal(ev.filter(x=>x.type==='evaded').length,1);assert.equal(ev.filter(x=>x.type==='impact').length,2);
});
test('Death between waves cannot redistribute or hit new target; terminal KO ends remaining waves',()=>{
 const s=large(fresh()),t=unit(s,'striker1'),x=unit(s,'bulwark'),y=unit(s,'striker2');t.hp=8;x.hp=5;unit(s,'mender').hp=0;
 const e=act(s,H,a('u'),H,10);assert.deepEqual(impacts(e),[[t.id,7,'area'],[x.id,5,'area'],[y.id,7,'area'],[t.id,1,'area'],[y.id,7,'area'],[y.id,7,'area']]);assert.equal(y.hp,479);
 assert.deepEqual(e.filter(x=>x.type==='volley-wave').map(x=>x.targetIds),[[t.id,x.id,y.id],[t.id,y.id],[y.id]]);
 const f=solo(large(fresh()),'striker1'),v=unit(f,'striker1');v.hp=2;const ev=act(f,H,a('u'),H,10);assert.equal(f.outcome,'victory');assert.equal(ev.filter(x=>x.type==='volley-wave').length,1);assert.equal(ev.filter(x=>x.type==='impact').length,1);
});
test('Heat, grid, stale status and forced pass behavior: reset/KO and no heat benefit on pass',()=>{
 const f=large(fresh()),u=unit(f,H),t=unit(f,'striker1');u.status.heat=2;act(f,H,a('s3'),H,4);u.status.stun=1;go(f,H,10);assert(canPass(f));assert(perform(f,'pass',H).ok);assert.equal(held1Heat(u),3);
 u.hp=1;act(f,t.id,'power',H,4);assert.equal(u.hp,0);assert(!u.status.siegeGrid);assert.equal(held1Heat(u),0);
 const n=unit(fresh(),H);assert.equal(held1Heat(n),0);assert(!n.status.siegeGrid);
});
test('Light adds at most one follow-up to the split basic, never a native wave or construct',()=>{
 const f=large(fresh()),u=unit(f,H),t=unit(f,'striker1');u.status.light=1;
 const e=act(f,H,a('b'),t.id,3);assert.equal(e.filter(x=>x.type==='impact'&&x.followUp).length,1);assert.equal(e.find(x=>x.type==='impact'&&x.followUp).amount,3);
 u.status.light=1;const e2=act(f,H,a('u'),H,10);assert(!e2.some(x=>x.followUp));
});

test('Forced direct target excludes construct while split volley stays area; personal evade is consumed only on first eligible volley',()=>{
 const f=large(fresh()),u=unit(f,H),t=unit(f,'striker1'),other=unit(f,'bulwark');u.status.taunt=t.id;
 const wall={id:'hostile-wall',kind:'wall',team:'enemy',hp:20,maxHp:20,status:{},expires:99};f.deployables.push(wall);
 go(f,H,10);assert(legalTargets(f,a('s1')).includes(other.id));assert(!legalTargets(f,a('b')).includes(wall.id));assert.deepEqual(legalTargets(f,a('s2')),[t.id]);
 solo(f,t.id);go(f,H,10);assert.deepEqual(legalTargets(f,a('b')),[t.id]);assert.deepEqual(legalTargets(f,a('s1')),[t.id]);
});
test('Grid packet priority: Screen receives before Grid; blocked projectile leaves shields intact',()=>{
 const f=large(fresh([H,'rig','bastion'])),u=unit(f,H),b=unit(f,'bastion'),r=unit(f,'rig');r.team='enemy';
 act(f,H,a('s3'),H,4);act(f,'bastion','screen','bastion',4);const screen=f.deployables.find(x=>x.kind==='bastion-screen');assert(screen);
 const e=act(f,'rig','pulse-cannon',H,3);assert.equal(screen.hp,51);assert(u.status.siegeGrid);assert(!e.some(x=>x.type==='siege-grid-block'));
 const target=unit(f,'striker1'),enemy=unit(f,'bulwark');target.shield=14;enemy.status.siegeGrid={charges:1,expiresAt:99};u.status.heat=0;const blocked=act(f,H,a('s2'),target.id,3);assert.equal(target.shield,14);assert.equal(target.hp,500);assert(blocked.some(x=>x.type==='siege-grid-block'));assert(!blocked.some(x=>x.type==='shield-only-impact'));
});
