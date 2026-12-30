// #24 neutral deterministic traces: isolated timing fixtures and untouched 3v4.
import {createBattle,previewCandidateAction,legalTargets,legalSecondaryTargets,perform,enemyTurn,canPass} from './engine.mjs';
import {cleanseTaggedNegatives} from './candidate-status.mjs';
const H='held-14',a=k=>H+'-'+k,get=(s,id)=>s.units.find(x=>x.id===id),cases=[];
function fresh(){return createBattle({heroIds:[H,'grit','protocol'],candidateIds:[H],rngSeed:1312})}
const snapshot=s=>({round:s.round,activeId:s.activeId,order:s.order.slice(),done:s.done.slice(),outcome:s.outcome,units:s.units.map(u=>({id:u.id,hp:u.hp,energy:u.energy,turns:u.turns,shield:u.shield,status:structuredClone(u.status)})),deployables:structuredClone(s.deployables)});
function go(s,id,en){s.activeId=id;get(s,id).energy=en;s.events=[];return s}
function record(label,s,action,target,secondary){
 const before=snapshot(s),exact=JSON.stringify(s),preview=action.startsWith(H+'-')?previewCandidateAction(s,action,target,secondary):null,r=perform(s,action,target,secondary);
 if(!r.ok&&JSON.stringify(s)!==exact)throw Error('Invalid action mutated state: '+label);
 if(preview&&preview.legal!==r.ok)throw Error('Preview disagreement: '+label);
 cases.push({label,action,target,secondary,before,preview,ok:r.ok,events:structuredClone(r.events),after:snapshot(s)});
}
function large(s){for(const u of s.units)u.hp=u.maxHp=500;return s}
let s=large(fresh()),u=get(s,H),t=get(s,'striker1'),n=get(s,'bulwark');u.turns=1;
t.shield=10;
record('Pilot Light shield contact + two ticks',go(s,H,3),a('b'),t.id);t.shield=0;
record('Fan illegal missing second target',go(s,H,2),a('s1'),t.id);
record('Fan explicitly select neighbor',go(s,H,2),a('s1'),t.id,n.id);
record('Flashover consume two ticks: 20',go(s,H,4),a('s3'),t.id);
record('Flashover denial after voluntary consume',go(s,H,4),a('s3'),t.id);
record('Backburn relight and extend adjacent flame',go(s,H,5),a('s4'),t.id);
record('Pilot Light refresh extended flame, preserve extension flag',go(s,H,3),a('b'),n.id);
record('Backburn extend-only',go(s,H,5),a('s4'),t.id);
record('Backburn denied when both flames already extended',go(s,H,5),a('s4'),t.id);
const g=get(s,'grit');g.hp=200;
record('Firebreak consumes 3: shield12',go(s,H,3),a('s2'),t.id);
t.status.light=1;record('One explicitly flagged bonus packet suppressed',go(s,t.id,3),'strike',g.id);
record('Green Watch one lit, other clean',go(s,H,10),a('u'),H);
const clean=get(s,'mender');cleanseTaggedNegatives(s,g,clean);
record('Cleanse prevents conversion',go(s,H,4),a('s3'),clean.id);
u.turns=2;record('Owner activation expires consumed marker',go(s,H,3),a('b'),n.id);
n.turns=n.status.burn.nextAt;record('Activation tick before regeneration',go(s,n.id,3),'bash',g.id);
const reset=snapshot(fresh());
s=fresh();const trace=[];
while(!s.outcome&&s.round<=30&&trace.length<250){
 const actor=get(s,s.activeId),before=snapshot(s);let r,action,target,secondary;
 if(actor.team==='enemy'){r=enemyTurn(s);const e=r.events.find(e=>e.type==='action');action=e?.actionId??'pass';target=e?.targetId??actor.id;}
 else {
  const list=actor.id===H?[a('u'),a('s3'),a('s1'),a('s2'),a('s4'),a('b')]:actor.id==='grit'?['combination','overthrow','clinch','pursuit','square','redline']:['pulse','patch','guard','disruptor','override','service'];
  action=list.find(k=>legalTargets(s,k).length)??(canPass(s)?'pass':null);
  if(!action)throw Error('No legal policy');
  const targets=legalTargets(s,action);target=targets.includes('mender')?'mender':targets[0]??actor.id;secondary=legalSecondaryTargets(s,action,target)[0];r=perform(s,action,target,secondary);
 }
 if(!r.ok)throw Error('Rejected encounter action');
 trace.push({actor:actor.id,action,target,secondary,before,events:structuredClone(r.events),after:snapshot(s)});
}
if(!s.outcome)throw Error('30-round watchdog');
console.log(JSON.stringify({issue:24,base:'4034ee5cbf63e353085474dc49608e7b3c19f757',seed:1312,scope:'Held slot 14 isolated explicit timing/HP fixtures and actual 3v4',cases,reset,encounter:{policy:'Unmodified Commons AI, first legal U/S3/S1/S2/S4/B and Mender first; fixed partners',outcome:s.outcome,round:s.round,actions:trace.length,trace}},null,2));
