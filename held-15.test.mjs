import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,legalTargets,previewCandidateAction,perform,enemyTurn} from './engine.mjs';
import {candidatePlan} from './candidate-review.mjs';
import {statusMarks} from './presentation.mjs';
import {createReviewBattle} from './campaign.mjs';
import {held15Charges} from './held-15.mjs';
const H='held-15',a=slot=>H+'-'+slot;
const get=(s,id)=>s.units.find(u=>u.id===id);
const fresh=(heroes=[H,'grit','kika'])=>createBattle({heroIds:heroes,candidateIds:[H],rngSeed:1312});
const big=u=>(u.hp=u.maxHp=500,u);
function go(s,id,en=10){s.activeId=id;get(s,id).energy=en;s.events=[];}
function doAct(s,id,key,target,en=10){go(s,id,en);const r=perform(s,key,target);assert.ok(r.ok,id+' '+key+' '+target);return r.events;}
function preview(s,key,t){const b=JSON.stringify(s);const p=previewCandidateAction(s,key,t);assert.equal(JSON.stringify(s),b);return p;}
test('explicit opt-in, neutral 86 HP/10 init, six exact costs, Standard selectable review only',()=>{
 assert.throws(()=>createBattle({heroIds:[H]}));assert.throws(()=>createBattle({heroIds:[H,H],candidateIds:[H]}));
 const s=fresh(),u=get(s,H);assert.deepEqual([u.hp,u.initiative,u.name],[86,10,'Held slot 15']);
 assert.deepEqual(u.actions.map(x=>[x.id,x.cost]),[['b',0],['s1',2],['s2',3],['s3',4],['s4',5],['u',10]].map(([k,n])=>[a(k),n]));
 assert.equal(get(createReviewBattle([H,'grit','kika']),H).name,'Trial 15');
 assert.equal(createBattle().units.length,7);
});
test('Probe contact including shield and cap, no charge on evasion or constructs, single Light echo',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1'));t.shield=20;u.status.light=1;
 let e=doAct(s,H,a('b'),t.id,3);assert.equal(u.energy,4);assert.equal(t.hp,500);assert.equal(t.shield,8);assert.equal(held15Charges(u),1);assert.equal(e.filter(x=>x.type==='impact').length,2);
 t.status.evade=1;doAct(s,H,a('b'),t.id,3);assert.equal(held15Charges(u),1);
 doAct(s,H,a('b'),t.id,3);doAct(s,H,a('b'),t.id,3);doAct(s,H,a('b'),t.id,3);assert.equal(held15Charges(u),3);
 const d={id:'construct',kind:'barrier',name:'Fixture',team:'enemy',hp:30,maxHp:30,ownerId:'mender',targetId:t.id,status:{},expires:99};
 const f=fresh(),owner=get(f,H);f.deployables.push(d);doAct(f,H,a('b'),d.id,3);assert.equal(d.hp,22);assert.equal(held15Charges(owner),0);
});
test('offense prediction public before actor commits; shield-blocked attack correct +2; non-damaging repair wrong +0',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1')),friend=get(s,'grit'),m=big(get(s,'mender'));
 friend.shield=90;
 let e=doAct(s,H,a('s1'),t.id,10);assert.equal(t.hp,488);assert.equal(u.energy,8);assert.deepEqual(u.status.predictionRead,{targetId:t.id,kind:'offense'});assert.equal(t.status.predictedBy.kind,'offense');assert.ok(statusMarks(t).some(x=>x[1]==='Predicted offense'));assert(e.some(x=>x.type==='prediction-set'));
 const hp=friend.hp;e=doAct(s,t.id,'strike',friend.id,3);assert.equal(friend.hp,hp);assert.equal(held15Charges(u),2);assert(!u.status.predictionRead);assert(!t.status.predictedBy);assert(e.some(x=>x.type==='prediction-resolved'&&x.correct));
 doAct(s,H,a('s1'),m.id,10);e=doAct(s,m.id,'repair',t.id,3);assert.equal(held15Charges(u),2);assert(e.some(x=>x.type==='prediction-resolved'&&!x.correct&&x.actual==='utility'));
});
test('Call Bluff correct strips ordinary protection only, wrong preserves it',()=>{
 let s=fresh(),u=get(s,H),t=big(get(s,'mender'));t.status.regen=2;t.shield=20;
 doAct(s,H,a('s2'),t.id,10);assert.equal(u.energy,7);
 const e=doAct(s,t.id,'reinforce',t.id,3);assert.equal(held15Charges(u),2);assert.equal(t.status.protection,undefined);assert.equal(t.status.regen,1);assert.equal(t.shield,6);assert(e.some(x=>x.type==='boon-stripped'&&x.boon==='ordinary-protection'));
 s=fresh();u=get(s,H);t=big(get(s,'mender'));doAct(s,H,a('s2'),t.id,10);t.status.protection={expires:99};doAct(s,t.id,'mender-pulse','grit',3);assert.equal(held15Charges(u),0);assert(t.status.protection);
});
test('Missed hostile attack still counts as offense; frozen pass voids, no charge',()=>{
 let s=fresh(),u=get(s,H),t=big(get(s,'striker1'));doAct(s,H,a('s1'),t.id,10);get(s,'grit').status.evade=1;
 let e=doAct(s,t.id,'strike','grit',3);assert(e.some(x=>x.type==='evaded'));assert.equal(held15Charges(u),2);
 doAct(s,H,a('s1'),t.id,10);t.status.zeroHourSkip={sourceId:'held-6',castRound:1};go(s,t.id,3);const r=perform(s,'pass',t.id);assert(r.ok);assert.equal(held15Charges(u),2);assert(!u.status.predictionRead);assert(r.events.some(x=>x.type==='prediction-clear'&&x.reason==='void'));
});
test('Switchback requires read and another target, preserves old prediction; solo damage 18 clears',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1')),other=big(get(s,'striker2'));go(s,H,4);
 let before=JSON.stringify(s);assert(!preview(s,a('s3'),other.id).legal);assert(!perform(s,a('s3'),other.id).ok);assert.equal(JSON.stringify(s),before);
 doAct(s,H,a('s1'),t.id,10);go(s,H,10);assert(!legalTargets(s,a('s3')).includes(t.id));assert(legalTargets(s,a('s3')).includes(other.id));
 const p=preview(s,a('s3'),other.id);assert.equal(p.effects[0].keepRead,t.id);
 doAct(s,H,a('s3'),other.id,10);assert.equal(other.hp,478);assert.equal(held15Charges(u),1);assert.equal(u.energy,6);assert.equal(u.status.predictionRead.targetId,t.id);
 for(const v of s.units.filter(v=>v.team==='enemy'&&v!==t))v.hp=0;
 doAct(s,H,a('s3'),t.id,10);assert.equal(t.hp,470);assert(!u.status.predictionRead);assert.equal(held15Charges(u),1);
});
test('Probe + success yields Break Point 34/spend, miss still spends; zero charges disabled atomic',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1'));go(s,H,10);const before=JSON.stringify(s);assert.match(preview(s,a('s4'),t.id).disabledReason,/charge/i);assert(!perform(s,a('s4'),t.id).ok);assert.equal(JSON.stringify(s),before);
 doAct(s,H,a('b'),t.id,3);doAct(s,H,a('s1'),t.id,10);doAct(s,t.id,'strike','grit',3);assert.equal(held15Charges(u),3);
 go(s,H,10);const p=preview(s,a('s4'),t.id);assert.equal(p.effects[0].damage,34);const hp=t.hp;assert(perform(s,a('s4'),t.id).ok);assert.equal(t.hp,hp-34);assert.equal(held15Charges(u),0);assert.equal(u.energy,5);
 u.status.predictionCharges=2;t.status.evade=1;doAct(s,H,a('s4'),t.id,10);assert.equal(t.hp,hp-34);assert.equal(held15Charges(u),0);
});
test('Double Down exact 41 without read, 47 same target, 41 versus different foe; consumes on commit',()=>{
 for(const mark of [null,'striker1','striker2']){
  const s=fresh(),u=get(s,H),t=big(get(s,'striker1'));big(get(s,'striker2'));
  if(mark)doAct(s,H,a('s1'),mark,10);u.status.predictionCharges=3;
  const hp=t.hp;go(s,H,10);const p=preview(s,a('u'),t.id);assert.equal(p.effects[0].damage,mark===t.id?47:41);assert(candidatePlan(s,a('u'),t.id).lines.some(x=>x.includes('Spend 3 charges')));
  assert(perform(s,a('u'),t.id).ok);assert.equal(hp-t.hp,mark===t.id?47:41);assert.equal(u.energy,0);assert.equal(held15Charges(u),0);assert(!u.status.predictionRead);assert(s.units.every(v=>!v.status.predictedBy));
 }
});
test('KO and read replacement remove both endpoints, reset clears charges and target marks',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1')),other=big(get(s,'striker2'));
 doAct(s,H,a('s1'),t.id,10);doAct(s,H,a('s2'),other.id,10);assert(!t.status.predictedBy);assert(other.status.predictedBy);
 other.hp=1;doAct(s,'grit','combination',other.id,3);assert(!u.status.predictionRead);assert(!other.status.predictedBy);assert.equal(held15Charges(u),0);
 doAct(s,H,a('s1'),t.id,10);u.status.predictionCharges=3;u.hp=1;doAct(s,t.id,'strike',u.id,3);assert(!t.status.predictedBy);assert.equal(held15Charges(u),0);
 assert(fresh().units.every(v=>!v.status.predictedBy&&!v.status.predictionRead&&!v.status.predictionCharges));
});
test('ticks/counters alone do not resolve another unit’s pending wager; mixed actual AI follows commitment not future roll',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1')),m=big(get(s,'mender'));t.hp=400;
 doAct(s,H,a('s1'),m.id,10);go(s,t.id,3);assert(enemyTurn(s).ok);assert.equal(u.status.predictionRead.targetId,m.id);
 go(s,m.id,10);let e=enemyTurn(s);assert(e.ok);assert(e.events.some(x=>x.type==='prediction-resolved'&&x.actual==='utility'&&!x.correct));assert.equal(held15Charges(u),0);
 doAct(s,H,a('s1'),t.id,10);go(s,t.id,10);e=enemyTurn(s);assert(e.ok);assert(e.events.some(x=>x.type==='prediction-resolved'&&x.actual==='offense'&&x.correct));assert.equal(held15Charges(u),2);
});
