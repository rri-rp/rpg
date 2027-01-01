import test from 'node:test';
import assert from 'node:assert/strict';
import {personnel,STAGED_REVIEW_IDS} from './personnel.mjs';
import {DEFAULT_SQUAD,validSquad,canLaunch,recoverSelection,createReviewBattle,reviewBattleOptions} from './campaign.mjs';
import {replaceSquadSlot} from './shell.mjs';
import {legalTargets,legalSecondaryTargets,perform,enemyTurn,canPass,canRetreat,retreat} from './engine.mjs';
import {candidatePlan,candidateDisabledReason} from './candidate-review.mjs';
import {unitArt,statusMarks,visualPosition} from './presentation.mjs';
import {readFileSync} from 'node:fs';

const staged=personnel.filter(p=>p.readiness==='staged');
const actor=(s,id)=>s.units.find(u=>u.id===id);
test('all 23 forms are Standard; exactly 7 working, 7 staged review-selectable, 9 held; no final art or names promoted',()=>{
 assert.equal(personnel.length,23);
 assert.ok(personnel.every(p=>p.tier==='Standard'));
 assert.equal(personnel.filter(p=>p.workingKitApproved&&p.playable).length,7);
 assert.equal(staged.length,7);
 assert.equal(personnel.filter(p=>p.reviewPlayable).length,14);
 assert.equal(personnel.filter(p=>!p.reviewPlayable).length,9);
 assert.deepEqual(staged.map(p=>p.name),['Trial 01','Trial 02','Trial 05','Trial 06','Trial 10','Trial 14','Trial 15']);
 assert.ok(staged.every(p=>!p.workingKitApproved&&!p.playable&&p.abilities.length===6));
 assert.deepEqual(new Set(STAGED_REVIEW_IDS),new Set(['held-1','held-2','held-5','held-6','held-10','held-14','held-15']));
 const text=readFileSync(new URL('./personnel.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(text, /"name": "(?:DAQ|Crash|Zero|Fuse|Ember)"/i);
});
test('HR swaps each tested candidate, persists ordered lineup, rejects all 9 untested plus shared Protocol form and duplicates',()=>{
 for(const id of STAGED_REVIEW_IDS){
  const slot=id==='held-1'?2:0;
  const squad=replaceSquadSlot(DEFAULT_SQUAD,slot,id); assert.equal(squad[slot],id);
  assert.ok(canLaunch(1,squad));assert.ok(!canLaunch(2,squad));
  assert.deepEqual(recoverSelection(JSON.stringify({squad})),squad);
  assert.deepEqual(reviewBattleOptions(squad),{heroIds:squad,candidateIds:[id]});
  assert.deepEqual(replaceSquadSlot(squad,1,id),squad);
 }
 for(const p of personnel.filter(p=>!p.reviewPlayable))assert.deepEqual(replaceSquadSlot(DEFAULT_SQUAD,1,p.id),DEFAULT_SQUAD);
 assert.equal(validSquad(['protocol','held-1','kika']),false);assert.equal(validSquad(['held-1','protocol','kika']),false);
 assert.deepEqual(recoverSelection(JSON.stringify({squad:['held-1','protocol','kika']})),DEFAULT_SQUAD);
 assert.deepEqual(recoverSelection(JSON.stringify({squad:['protocol','held-1','kika']})),DEFAULT_SQUAD);
 assert.throws(()=>createReviewBattle(['protocol','held-1','kika']));
 assert.deepEqual(recoverSelection(JSON.stringify({squad:['held-13','held-6','held-5']})),DEFAULT_SQUAD);
});
test('actual launch and restart use same review factory with selected slots, full HP, 3 EN and no stale battle state',()=>{
 const squad=['held-10','held-6','held-5'];
 const s=createReviewBattle(squad);
 assert.deepEqual(s.candidateIds,squad);assert.deepEqual(s.heroSlots,squad);
 assert.equal(s.activeId,'held-10');
 assert.equal(actor(s,'held-10').name,'Trial 10');
 assert.equal(actor(s,'held-6').hp,66);assert.equal(actor(s,'held-5').hp,100);
 const preview=candidatePlan(s,'held-10-b','held-6');assert.ok(preview.legal);assert.ok(preview.lines.some(x=>x.includes('+1 EN')));assert.ok(preview.lines.some(x=>x.includes('Enough EN for Preserve')&&x.includes('target requirements still apply')));
 assert.ok(perform(s,'held-10-b','held-6').ok);
 assert.equal(actor(s,'held-6').energy,4);
 const restarted=createReviewBattle(squad);
 assert.equal(restarted.round,1);assert.ok(restarted.units.every(u=>u.energy===3&&u.hp===u.maxHp));
 assert.equal(restarted.candidateUltimateSpent,undefined);
 assert.ok(!restarted.units.some(u=>u.externalEnergyGranted||u.status.frost||u.status.openGuard));
 const defaultRun=createReviewBattle();
 assert.equal(defaultRun.candidateIds,undefined);
 assert.deepEqual(defaultRun.heroSlots,DEFAULT_SQUAD);
 assert.deepEqual(defaultRun.units.filter(u=>u.team==='hero').map(u=>u.id),DEFAULT_SQUAD);
});
test('candidate preview and disabled reason use actual engine; pass/retreat available only by engine authority',()=>{
 const s=createReviewBattle(['held-10','held-6','held-5']);
 const a=actor(s,'held-10').actions.find(a=>a.id==='held-10-s1');
 assert.match(candidateDisabledReason(s,a),/No removable|energy|control/i);
 const cache=JSON.stringify(s);const p=candidatePlan(s,'held-10-b','held-10');assert.equal(p.legal,false);assert.equal(JSON.stringify(s),cache);
 const friend=actor(s,'held-5');friend.energy=10;actor(s,'held-6').energy=10;assert.ok(canPass(s));
 assert.ok(perform(s,'pass','held-10').ok);
 assert.equal(actor(s,'held-10').energy,3);
 const last=createReviewBattle(['held-10','held-5','held-6']);actor(last,'held-5').hp=actor(last,'held-6').hp=0;
 assert.ok(canRetreat(last));assert.equal(retreat(last).ok,false);assert.ok(retreat(last,{confirm:true}).ok);assert.equal(last.outcome,'defeat');
});
test('new units render distinct labelled development silhouettes and status labels',()=>{
 const s=createReviewBattle(['held-5','held-6','held-10']);
 const images=s.heroSlots.map(id=>decodeURIComponent(unitArt(actor(s,id))));
 assert.equal(new Set(images).size,3);assert.ok(images.every(x=>x.includes('TEMP ART')));
 const labels=statusMarks({status:{frost:{expiresAt:3},iceJam:{expiresAt:2},zeroHourSkip:{},insulate:{expiresAt:2},ordinarySeal:{actionId:'a'},openGuard:{},injurySuppressed:{expiresAt:2}},actions:[{id:'a',name:'Example'}]}).map(x=>x[1]);
 for(const term of ['Frost','Ice Jam','Zero Hour','Insulate','Sealed: Example','Open Guard','Injury output'])assert.ok(labels.some(x=>x.includes(term)),term);
});
test('actual game factory: all 352 review squad combinations launch and execute deterministic combat with 30-round watchdog',()=>{
 const pool=personnel.filter(p=>p.reviewPlayable).map(p=>p.id);let count=0,wins=0,losses=0,stalls=0,actions=0;const reachedWatchdog=[];
 for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++)for(let k=j+1;k<pool.length;k++){
  const ids=[pool[i],pool[j],pool[k]];if(!validSquad(ids))continue;const s=createReviewBattle(ids);count++;
  assert.equal(s.units.length,7);assert.deepEqual(s.heroSlots,ids);
  assert.equal(new Set(ids.map(id=>visualPosition(s,id).x)).size,3);
  let turns=0;
  while(!s.outcome&&s.round<=30&&turns++<300){
   const u=actor(s,s.activeId);let r;
   if(u.team==='enemy')r=enemyTurn(s);
   else if(canRetreat(s))r=retreat(s,{confirm:true});
   else {const choices=u.actions.map(a=>({a,ts:legalTargets(s,a.id)})).filter(x=>x.ts.length);const offensive=choices.filter(x=>x.a.d!=null).sort((a,b)=>b.a.d-a.a.d)[0];const v=offensive??choices[0];r=v?perform(s,v.a.id,v.ts[0],legalSecondaryTargets(s,v.a.id,v.ts[0])[0]):perform(s,'pass',u.id);}
   assert.ok(r.ok,ids+' / '+s.activeId);
   for(const a of [...s.units,...s.deployables])assert.ok(Number.isFinite(a.hp)&&a.hp>=0&&a.hp<=a.maxHp);
  }
  actions+=turns;if(s.outcome==='victory')wins++;else if(s.outcome==='defeat')losses++;else {stalls++;reachedWatchdog.push({ids,round:s.round,living:s.units.filter(u=>u.hp).map(u=>[u.id,u.hp])});}
 }
 assert.equal(count,352);assert.equal(wins+losses+stalls,352);console.log('Review squad matrix:',{count,wins,losses,stalls,actions});console.log('Watchdog squads:',JSON.stringify(reachedWatchdog)); 
});
