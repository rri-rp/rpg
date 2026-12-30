import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,legalTargets,previewCandidateAction,perform,enemyTurn,canPass,canRetreat,retreat} from './engine.mjs';
import {candidateCancelFollowup,grantExternalEnergy} from './candidate-status.mjs';
import {timingTrial} from './held-6-timing.mjs';
import {personnel} from './personnel.mjs';
const H='held-6',D='held-10',aid=slot=>H+'-'+slot;
const get=(s,id)=>s.units.find(u=>u.id===id)||s.deployables.find(d=>d.id===id);
const fresh=(heroIds=[H,'grit','kika'],opts={})=>createBattle({heroIds,candidateIds:heroIds.includes(D)?[H,D]:[H],rngSeed:1312,...opts});
function go(s,id,energy=10){s.activeId=id;get(s,id).energy=energy;s.events=[];}
function act(s,id,a,t,energy=10){go(s,id,energy);const r=perform(s,a,t);assert(r.ok,id+' '+a+' '+t);return r.events;}
function fail(s,a,t){const before=JSON.stringify(s),p=previewCandidateAction(s,a,t);assert(!p.legal);assert(p.disabledReason);assert(!perform(s,a,t).ok);assert.equal(JSON.stringify(s),before);return p;}
function preview(s,a,t){const before=JSON.stringify(s);const p=previewCandidateAction(s,a,t);assert(p.legal,p.disabledReason);assert.equal(JSON.stringify(s),before);return p;}
function construct(s,{kind='guard',targetId='striker1',hp=25,ownerId='mender',team='enemy'}={}){const d={id:'fixture-'+kind,kind,targetId,ownerId,team,hp,maxHp:hp,charges:3,status:{},expires:99};s.deployables.push(d);return d;}
test('Held-6 neutral 66 HP/7 initiative, exact IDs/costs, explicit opt-in, no HR approval or default change, incompatible script gated',()=>{
 assert.throws(()=>createBattle({heroIds:[H,'grit','kika']}));
 assert.throws(()=>createBattle({heroIds:[H,H],candidateIds:[H]}));
 assert.throws(()=>createBattle({heroIds:[H],candidateIds:[H,'held-15']}));
 assert.throws(()=>fresh([H],{candidatePolicy:{zeroHour:false,zeroHourReason:'scripted transition'}}),/scripted transition/);
 assert.equal(createBattle().units.length,7);
 assert.equal(personnel.find(p=>p.id===H).workingKitApproved,false);
 const s=fresh(),h=get(s,H);
 assert.deepEqual([h.name,h.hp,h.initiative],['Held slot 6',66,7]);
 assert.deepEqual(h.actions.map(a=>[a.id,a.cost]),[['b',0],['s1',2],['s2',3],['s3',4],['s4',5],['u',10]].map(([x,c])=>[aid(x),c]));
});
test('Cold Pulse damages 5, refunds one, frost lasts two subsequent target activations; preview resolution exact and pure',()=>{
 const s=fresh(),t=get(s,'striker1');go(s,H,3);const p=preview(s,aid('b'),t.id);const hp=t.hp;
 const e=perform(s,aid('b'),t.id);assert(e.ok);assert.equal(t.hp,hp-5);assert.equal(get(s,H).energy,4);
 assert.deepEqual(e.events.filter(x=>x.type!=='turn'),p.resolution.events);assert(t.status.frost);
 const next=t.turns+2;assert.equal(t.status.frost.expiresAt,next);
 t.turns=next-1;act(s,t.id,'strike','grit',3);assert(t.status.frost);
 t.turns=next;act(s,t.id,'strike','grit',3);assert(!t.status.frost);
});
test('Cold Pulse frost on personal shield hit, but not full projectile Guard, evade, or constructs',()=>{
 for(const which of ['shield','guard','evade','construct']){
  const s=fresh(),t=get(s,'striker1');let target=t.id;
  if(which==='shield'){t.maxShield=t.shield=20;}
  if(which==='guard')construct(s);
  if(which==='evade')t.status.evade=1;
  if(which==='construct')target=construct(s,{kind:'fixture'}).id;
  const hp=t.hp;act(s,H,aid('b'),target,3);
  assert.equal(t.hp,hp);
  if(which==='shield'){assert.equal(t.shield,15);assert(t.status.frost);}
  else assert(!t.status.frost);
  if(which==='construct'){assert.equal(get(s,target).hp,20);assert(!get(s,target).status.frost);}
 }
});
test('Frost follows actual physical recipient, never original redirected ally or full Screen interceptor',()=>{
 for(const screen of [false,true]){
  const s=fresh([H,'tensile','bastion']);const original=get(s,'striker1'),guard=get(s,screen?'bastion':'tensile');guard.team='enemy';
  if(screen)construct(s,{kind:'bastion-screen',ownerId:guard.id,targetId:guard.id});
  else guard.status.tensileGuard={targetId:original.id,charges:2,expiresAt:99};
  act(s,H,aid('b'),original.id,3);assert(!original.status.frost);
  if(screen){assert(!guard.status.frost);assert(!s.deployables[0].status.frost);}
  else assert(guard.status.frost);
 }
});
test('Bind requires frost and movement-tagged special, consumes frost and blocks movement only through next activation',()=>{
 const s=fresh(),t=get(s,'striker1');go(s,H,2);fail(s,aid('s1'),t.id);
 act(s,H,aid('b'),t.id,3);act(s,H,aid('b'),'bulwark',3);go(s,H,2);fail(s,aid('s1'),'bulwark');
 const p=preview(s,aid('s1'),t.id);assert.deepEqual(p.effects[0].movementPowers,['rush']);
 const r=perform(s,aid('s1'),t.id);assert(r.ok);assert.equal(get(s,H).energy,0);assert(!t.status.frost);assert(t.status.movementLock);
 go(s,t.id,10);assert.deepEqual(legalTargets(s,'rush'),[]);assert(legalTargets(s,'strike').includes('grit'));assert(legalTargets(s,'power').includes('grit'));
 t.turns=t.status.movementLock.expiresAt;assert(perform(s,'strike','grit').ok);assert(!t.status.movementLock);
 go(s,t.id,10);assert(legalTargets(s,'rush').length);
});
test('Ordinary frost/Bind honor Insulate; Reset cleanses tagged frost/movement lock, not enemy-cycle token',()=>{
 const s=fresh([D,H,'grit']),t=get(s,'striker1');
 t.status.insulate={expiresAt:99};const ev=act(s,H,aid('b'),t.id,3);assert.equal(t.hp,29);assert(!t.status.frost);assert(ev.some(e=>e.type==='insulate-block'));
 act(s,H,aid('b'),t.id,3);t.status.insulate={expiresAt:99};act(s,H,aid('s1'),t.id,2);assert(!t.status.frost);assert(!t.status.movementLock);assert(!t.status.insulate);
 const g=get(s,'grit');g.status.frost={sourceId:H,expiresAt:99};g.status.movementLock={sourceId:H,expiresAt:99};g.status.zeroHourSkip={sourceId:H,castRound:1};
 act(s,D,D+'-s1','grit',2);assert(!g.status.frost);assert(!g.status.movementLock);assert(g.status.zeroHourSkip);
});
test('Ice Jam rejects no eligible flagged opportunity; one surviving native hit and canceled Light echo; expires after next activation',()=>{
 const s=fresh(),t=get(s,'striker1'),g=get(s,'grit');go(s,H,3);fail(s,aid('s2'),t.id);
 t.status.light=1;act(s,H,aid('s2'),t.id,3);assert(t.status.iceJam);
 const hp=g.hp;const ev=act(s,t.id,'strike',g.id,3);assert.equal(g.hp,hp-5);assert(!t.status.iceJam);assert.equal(ev.filter(e=>e.type==='follow-up-cancel').length,1);
 assert.equal(ev.filter(e=>e.type==='impact').length,1);
 t.status.light=1;act(s,H,aid('s2'),t.id,3);t.status.stun=1;t.turns=t.status.iceJam.expiresAt;
 const pass=act(s,t.id,'pass',t.id,3);assert(pass.some(e=>e.type==='pass'));assert(!t.status.iceJam);
});
test('Ice Jam cancels flagged Light follow-up, never native Rig pulse packets; metadata reusable and only one consumed',()=>{
 const s=fresh([H,'rig','grit']),rig=get(s,'rig'),g=get(s,'grit');rig.team='enemy';rig.status.light=1;
 act(s,H,aid('s2'),'rig',3);const hp=g.hp;const ev=act(s,'rig','pulse-cannon','grit',3);
 assert.equal(g.hp,hp-9);assert.equal(ev.filter(e=>e.type==='pulse').length,3);
 assert.equal(ev.filter(e=>e.type==='impact').length,3);assert.equal(ev.filter(e=>e.type==='follow-up-cancel').length,1);
 rig.status.iceJam={sourceId:H,expiresAt:99};assert.equal(candidateCancelFollowup(s,rig,g,{followUp:false,packetId:'native'}),false);assert(rig.status.iceJam);
 assert(candidateCancelFollowup(s,rig,g,{followUp:true,packetId:'future-explicit-echo',actionId:'fixture',amount:7}));
 assert(!candidateCancelFollowup(s,rig,g,{followUp:true,packetId:'second'}));assert.equal(s.events.find(e=>e.packetId==='future-explicit-echo').amount,7);
});
test('Preserve uses explicit pending damaging tick only; defer once, keep count, damage before healing, next tick can defer',()=>{
 const s=fresh(),g=get(s,'grit');go(s,H,4);fail(s,aid('s3'),g.id);
 g.status.burn={remaining:2};fail(s,aid('s3'),g.id); // old marker is not a damaging source
 g.status.burn={scheduledTick:true,sourceId:'striker1',amount:9,remaining:2,nextAt:g.turns+1};
 const p=preview(s,aid('s3'),g.id);const intended=g.status.burn.nextAt;assert.equal(p.effects[0].deferredTo,intended+1);
 assert(perform(s,aid('s3'),g.id).ok);assert.equal(g.status.burn.remaining,2);assert.equal(g.status.burn.nextAt,intended+1);assert(g.status.burn.deferred);
 go(s,H,4);fail(s,aid('s3'),g.id);
 const hp=g.hp;g.turns=intended;let ev=act(s,g.id,'combination','bulwark',3);assert(!ev.some(e=>e.type==='damage-tick'));assert.equal(g.hp,hp);assert.equal(g.status.burn.remaining,2);
 g.turns=intended+1;g.status.regen=1;ev=act(s,g.id,'combination','bulwark',3);
 assert(ev.findIndex(e=>e.type==='damage-tick')<ev.findIndex(e=>e.type==='heal'&&e.targetId===g.id));
 assert.equal(g.hp,hp-9+Math.ceil(g.maxHp*.05));assert.equal(g.status.burn.remaining,1);assert(!g.status.burn.deferred);
 act(s,H,aid('s3'),g.id,4);assert.equal(g.status.burn.remaining,1);assert(g.status.burn.deferred);
});
test('Cold Front area includes all living foes, excludes constructs, frost survivors only, never evaded as single-target',()=>{
 const s=fresh(),d=construct(s,{kind:'fixture'});get(s,'striker1').hp=4;get(s,'striker2').status.evade=1;
 go(s,H,5);const p=preview(s,aid('s4'),H);assert.equal(p.effects.length,4);assert(p.effects.every(x=>x.mode==='area'));
 const ev=perform(s,aid('s4'),H).events;assert.equal(ev.filter(x=>x.type==='impact').length,4);
 assert.equal(get(s,'striker1').hp,0);assert(!get(s,'striker1').status.frost);
 for(const id of ['striker2','bulwark','mender'])assert(get(s,id).status.frost);
 assert.equal(d.hp,25);assert(get(s,'striker2').status.evade);
 const solo=fresh();for(const u of solo.units.filter(u=>u.team==='enemy'&&u.id!=='striker1'))u.hp=0;get(solo,'striker1').status.evade=1;act(solo,H,aid('s4'),H,5);assert.equal(get(solo,'striker1').hp,29);
});
test('Zero Hour mid-round snapshot, ward/recovery bypass, consumes exactly once incl overlapping stun, later spawn not skipped',()=>{
 const s=fresh([H,'grit','bastion']);
 // Advance ordinary real activations before held-6 first turn.
 while(s.activeId!==H){const u=get(s,s.activeId),a=u.actions[0].id,t=u.team==='hero'?'bulwark':'grit';assert(perform(s,a,t).ok);}
 const acted=get(s,'striker1'),pending=get(s,'striker2');assert(s.done.includes(acted.id));assert(!s.done.includes(pending.id));
 acted.status.controlWard=1;acted.status.insulate={expiresAt:99};acted.status.recover=1;pending.status.stun=1;
 get(s,H).energy=10;const p=preview(s,aid('u'),H);assert.equal(p.effects.find(x=>x.targetId===acted.id).skipRound,s.round+1);assert.equal(p.effects.find(x=>x.targetId===pending.id).skipRound,s.round);
 const first=perform(s,aid('u'),H);assert(first.ok);assert(s.candidateUltimateSpent.includes(H));assert.equal(first.events.filter(e=>e.type==='skip-scheduled').length,4);
 assert(acted.status.controlWard&&acted.status.insulate&&acted.status.recover);assert(pending.status.stun&&pending.status.zeroHourSkip);
 const spawn={...structuredClone(pending),id:'summoned-1',name:'Fixture summoned unit',slot:4,status:{},turns:0,energy:3,hp:34,maxHp:34};s.units.push(spawn);
 const skips=[],normal=[];let n=0;
 while(n++<30&&!s.outcome){
  const u=get(s,s.activeId),round=s.round;
  if(u.id===H){go(s,H,10);const p=fail(s,aid('u'),H);assert.match(p.disabledReason,/already used/);assert(perform(s,aid('b'),'bulwark').ok);}
  else{
   const a=u.actions[0].id,t=u.team==='hero'?'bulwark':'grit',available=legalTargets(s,a).includes(t);
   const r=perform(s,available?a:'pass',available?t:u.id);assert(r.ok);
   if(available)normal.push({id:u.id,round});
   for(const e of r.events)if(e.type==='zero-hour-skip')skips.push({id:e.targetId,round,overlapStun:e.overlapStun});
  }
  if(skips.length===4&&normal.some(x=>x.id==='summoned-1')&&normal.some(x=>x.id===pending.id&&x.round>1))break;
 }
 assert.equal(skips.length,4);assert.equal(new Set(skips.map(x=>x.id)).size,4);
 assert.equal(skips.find(x=>x.id===acted.id).round,2);assert.equal(skips.find(x=>x.id===pending.id).round,1);assert(skips.find(x=>x.id===pending.id).overlapStun);
 assert(!skips.some(x=>x.id===spawn.id));assert(normal.some(x=>x.id===spawn.id));assert(normal.some(x=>x.id===pending.id&&x.round===2));
 assert(!s.units.some(u=>u.status.zeroHourSkip));
});
test('Zero Hour skips still run start energy, end damaging tick and healing; recovery prevents stacking ordinary hard stun',()=>{
 const s=fresh(),t=get(s,'striker1');t.turns=2;t.energy=3;t.status.burn={scheduledTick:true,sourceId:'grit',amount:5,remaining:2,nextAt:3};t.status.regen=1;
 act(s,H,aid('u'),H,10);
 // Set controlled last preceding slot to advance naturally into target.
 const other='grit';s.activeId=other;s.done=s.order.filter(id=>id!==other&&id!==t.id);
 assert(perform(s,'combination','bulwark').ok);assert.equal(s.activeId,t.id);assert.equal(t.turns,3);assert.equal(t.energy,5);
 const e=perform(s,'pass',t.id);assert(e.ok);assert(e.events.some(x=>x.type==='zero-hour-skip'));assert(e.events.some(x=>x.type==='damage-tick'));assert(e.events.some(x=>x.type==='heal'&&x.targetId===t.id));assert.equal(t.energy,5);assert.equal(t.status.burn.remaining,1);assert.equal(t.status.recover,1);
 go(s,'grit',10);assert(!legalTargets(s,'clinch').includes(t.id));
});
test('Zero Hour token survives caster KO via scheduled damage; target KO consumes its token, reset clears once-spend',()=>{
 const s=fresh(),h=get(s,H),t=get(s,'striker1');h.hp=1;h.status.burn={scheduledTick:true,sourceId:t.id,amount:2,remaining:1,nextAt:h.turns};
 const ev=act(s,H,aid('u'),H,10);assert.equal(h.hp,0);assert(ev.some(x=>x.type==='ko'&&x.targetId===H));assert(s.units.filter(x=>x.team==='enemy').every(x=>x.status.zeroHourSkip));
 t.hp=1;const kill=act(s,'grit','combination',t.id,3);assert.equal(t.hp,0);assert(!t.status.zeroHourSkip);assert(kill.some(e=>e.type==='skip-cancel-ko'));
 const another=get(s,'mender');assert(another.status.zeroHourSkip);
 const p=act(s,another.id,'pass',another.id,3);assert(p.some(e=>e.type==='zero-hour-skip'));assert(!another.status.zeroHourSkip);
 assert(s.candidateUltimateSpent.includes(H));
 // Unit revival simulation cannot erase the independent identity spend ledger.
 h.hp=33;h.status={};go(s,H,10);fail(s,aid('u'),H);
 const reset=fresh();assert(!reset.candidateUltimateSpent?.length);assert(!reset.units.some(u=>u.status.zeroHourSkip));
});
test('Scheduled timing unaided 3/6/9/10 and one battery gift 4/7/10; two gifts and Bind 4/8/8, no turn-two U',()=>{
 const solo=timingTrial(),battery=timingTrial({gifts:1}),spender=timingTrial({gifts:2,bind:true});
 assert.deepEqual(solo.starts.slice(0,4),[3,6,9,10]);assert.equal(solo.castRound,4);
 assert.deepEqual(battery.starts.slice(0,3),[4,7,10]);assert.equal(battery.castRound,3);
 assert.deepEqual(spender.starts.slice(0,3),[4,8,8]);assert.equal(spender.castRound,4);
 assert.equal(spender.rushBlocked.length,1);assert.equal(solo.rushBlocked.length,0);assert.equal(battery.rushBlocked.length,0);
 for(const trial of [solo,battery,spender]){assert(trial.nextMeaningfulEnemyAction);assert.equal(trial.skipped.length,4);assert.equal(new Set(trial.skipped.map(x=>x.id)).size,4);}
});
test('Deterministic legal mixed held-6 and held-10 + Grit encounter terminates without watchdog or double-skip',()=>{
 const s=fresh([D,H,'grit']);let actions=0;
 while(!s.outcome&&s.round<=30&&actions++<250){
  const u=get(s,s.activeId);let r;
  if(canRetreat(s))r=retreat(s,{confirm:true});
  else if(u.team==='enemy')r=enemyTurn(s);
  else{
   const ids=u.id===D?[D+'-u',D+'-b',D+'-s1',D+'-s4',D+'-s2']:u.id===H?[aid('u'),aid('b'),aid('s1'),aid('s4')]:['combination','overthrow','pursuit','clinch','square','redline'];
   const a=ids.find(id=>legalTargets(s,id).length);
   const target=a===D+'-b'&&legalTargets(s,a).includes(H)?H:a?legalTargets(s,a)[0]:u.id;
   r=perform(s,a??'pass',target);
  }
  assert(r.ok,JSON.stringify({round:s.round,actor:u.id}));
 }
 assert(s.outcome);assert(s.round<=30);
});
test('New damaging basic against construct is base value only even under Light; preview snapshots do not alias live status',()=>{
 const s=fresh();const d=construct(s,{kind:'fixture'}),h=get(s,H);h.status.light=1;go(s,H,3);
 const p=preview(s,aid('b'),d.id);
 const changed=p.resolution.changed.find(x=>x.id===H);
 if(changed?.status)changed.status.before.light=99;
 assert.equal(h.status.light,1);
 const r=perform(s,aid('b'),d.id);assert(r.ok);
 assert.equal(d.hp,20);assert.equal(r.events.filter(e=>e.type==='impact').length,1);assert(!d.status.frost);
});
test('Bind does not spend frost or energy on already-sealed movement or target pending skip',()=>{
 const s=fresh(),t=get(s,'striker1');act(s,H,aid('b'),t.id,3);
 go(s,H,2);t.status.ordinarySeal={actionId:'rush',expiresAt:99};fail(s,aid('s1'),t.id);
 delete t.status.ordinarySeal;t.status.zeroHourSkip={sourceId:H,castRound:1};fail(s,aid('s1'),t.id);
 assert(t.status.frost);assert.equal(get(s,H).energy,2);
});
test('Existing pending snapshot overlaps without duplicate skip scheduling; matched battery comparison isolates Bind cost',()=>{
 const s=fresh(),t=get(s,'striker1');t.status.zeroHourSkip={sourceId:'fixture',castRound:1};
 const ev=act(s,H,aid('u'),H,10);assert.equal(ev.filter(e=>e.type==='skip-scheduled').length,3);assert(ev.some(e=>e.type==='skip-overlap-existing'&&e.targetId===t.id));
 const conserve=timingTrial({gifts:2}),spend=timingTrial({gifts:2,bind:true});
 assert.equal(conserve.castRound,3);assert.equal(spend.castRound,4);
 assert.equal(conserve.rushBlocked.length,0);assert.equal(spend.rushBlocked.length,1);
 assert.equal(conserve.nextMeaningfulEnemyAction.round,4);assert.equal(spend.nextMeaningfulEnemyAction.round,5);
});
