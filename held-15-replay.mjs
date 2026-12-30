// #23 neutral deterministic action and real encounter traces.
import {createBattle,previewCandidateAction,legalTargets,perform,enemyTurn,canPass} from './engine.mjs';
import {held15Charges} from './held-15.mjs';
const H='held-15',a=k=>H+'-'+k,get=(s,id)=>s.units.find(x=>x.id===id),cases=[];
function fresh(){return createBattle({heroIds:[H,'grit','protocol'],candidateIds:[H],rngSeed:1312})}
const snapshot=s=>({round:s.round,activeId:s.activeId,order:s.order.slice(),done:s.done.slice(),outcome:s.outcome,units:s.units.map(u=>({id:u.id,hp:u.hp,energy:u.energy,turns:u.turns,shield:u.shield,status:structuredClone(u.status)})),deployables:structuredClone(s.deployables)});
function go(s,id,en){s.activeId=id;get(s,id).energy=en;s.events=[];return s}
function record(label,s,action,target,{fixture=true}={}){
 const before=snapshot(s),exact=JSON.stringify(s),preview=action.startsWith(H+'-')?previewCandidateAction(s,action,target):null,r=perform(s,action,target);
 if(!r.ok&&JSON.stringify(s)!==exact)throw Error('Invalid input mutated state: '+label);
 if(preview&&preview.legal!==r.ok)throw Error('Preview disagreement: '+label);
 cases.push({label,fixture,action,target,before,preview,ok:r.ok,events:structuredClone(r.events),after:snapshot(s)});
}
function large(s){for(const u of s.units)u.hp=u.maxHp=500;return s}
let s=large(fresh()),u=get(s,H),t=get(s,'striker1'),m=get(s,'mender'),g=get(s,'grit');
t.shield=20;record('Probe shield contact +1, basic refund',go(s,H,3),a('b'),t.id);
record('Call Attack direct 12; visible read',go(s,H,2),a('s1'),t.id);
g.shield=100;record('Protected committed attack grants +2',go(s,t.id,3),'strike',g.id);
record('Break Point 34, spends all',go(s,H,5),a('s4'),t.id);
record('Break Point no-charge denial',go(s,H,5),a('s4'),t.id);
record('Call Bluff utility wager',go(s,H,3),a('s2'),m.id);
record('Switchback different foe, read persists',go(s,H,4),a('s3'),t.id);
record('Reinforce matches utility, ordinary protection stripped',go(s,m.id,3),'reinforce',m.id);
record('Ultimate 41 without read',go(s,H,10),a('u'),t.id);
record('Call Attack second prediction',go(s,H,2),a('s1'),t.id);g.status.evade=1;
record('Missed offense still correct',go(s,t.id,3),'strike',g.id);
record('Probe cap 3',go(s,H,3),a('b'),t.id);
record('Call Attack same target cashout',go(s,H,2),a('s1'),t.id);
record('Double Down 47',go(s,H,10),a('u'),t.id);
record('Predict offense into mender repair',go(s,H,2),a('s1'),m.id);
record('Repair wrong outcome +0',go(s,m.id,3),'repair',t.id);
record('Predict offense into skip',go(s,H,2),a('s1'),t.id);t.status.zeroHourSkip={sourceId:'fixture',castRound:1};
record('Frozen turn voids',go(s,t.id,3),'pass',t.id);
record('Switchback denial without read',go(s,H,4),a('s3'),t.id);
record('Read before solo fallback',go(s,H,2),a('s1'),t.id);for(const v of s.units.filter(v=>v.team==='enemy'&&v!==t))v.hp=0;
record('Solo fallback 18 and no read',go(s,H,4),a('s3'),t.id);
const reset=snapshot(fresh());
s=fresh();const trace=[];
while(!s.outcome&&s.round<=30&&trace.length<250){
 const actor=get(s,s.activeId),before=snapshot(s);let r,action,target;
 if(actor.team==='enemy'){r=enemyTurn(s);const e=r.events.find(e=>e.type==='action');action=e?.actionId??'pass';target=e?.targetId??actor.id;}
 else {
  const list=actor.id===H?[a('u'),a('s4'),a('s1'),a('s2'),a('s3'),a('b')]:actor.id==='grit'?['combination','overthrow','clinch','pursuit','square','redline']:['pulse','patch','guard','disruptor','override','service'];
  action=list.find(k=>legalTargets(s,k).length)??(canPass(s)?'pass':null);
  if(!action)throw Error('No legal policy');
  const targets=legalTargets(s,action);target=targets.includes('mender')?'mender':targets[0]??actor.id;r=perform(s,action,target);
 }
 if(!r.ok)throw Error('Rejected encounter action');
 trace.push({actor:actor.id,action,target,before,events:structuredClone(r.events),after:snapshot(s)});
}
if(!s.outcome)throw Error('30-round watchdog');
console.log(JSON.stringify({issue:23,base:'7ed298b032d7f81e8f1378a897986ea425ff9585',seed:1312,scope:'Held slot 15 isolated fixtures (enlarged HP and explicit activations); separate actual 3v4 normal encounter',cases,reset,encounter:{policy:'Unmodified Commons AI, first legal priority U/S4/S1/S2/S3/B and Mender first target; fixed partners',outcome:s.outcome,round:s.round,actions:trace.length,reads:trace.flatMap(x=>x.events.filter(e=>e.type==='prediction-resolved')),trace}},null,2));
