// Reproducible evidence, explicit staging fixtures; no valuation or balance approval.
import {createBattle,previewCandidateAction,legalTargets,perform,enemyTurn,canRetreat,retreat} from './engine.mjs';
import {timingTrial} from './held-6-timing.mjs';
const H='held-6',D='held-10',id=s=>H+'-'+s,unit=(s,i)=>s.units.find(x=>x.id===i)||s.deployables.find(x=>x.id===i);
const fresh=(heroIds=[D,H,'grit'])=>createBattle({heroIds,candidateIds:heroIds.includes(D)?[D,H]:[H],rngSeed:1312});
const snapshot=s=>({round:s.round,activeId:s.activeId,order:[...s.order],done:[...s.done],outcome:s.outcome,ultimateSpent:s.candidateUltimateSpent??[],units:s.units.map(x=>({id:x.id,slot:x.slot,hp:x.hp,energy:x.energy,turns:x.turns,shield:x.shield,externalEnergyGranted:x.externalEnergyGranted,status:structuredClone(x.status)})),deployables:structuredClone(s.deployables)});
const cases=[];
function setup(s,actor=H,energy=10){s.activeId=actor;unit(s,actor).energy=energy;s.events=[];return s;}
function runCase(label,s,action,target){
 const before=snapshot(s),preview=previewCandidateAction(s,action,target),serialized=JSON.stringify(s),r=perform(s,action,target);
 if(!r.ok&&JSON.stringify(s)!==serialized)throw Error('Invalid action mutated state');
 if(preview.legal!==r.ok)throw Error('Preview and commit disagree '+label);
 cases.push({label,before,preview,action,target,ok:r.ok,events:structuredClone(r.events),after:snapshot(s)});
 return r;
}
let s=setup(fresh(),H,3);runCase('B Cold Pulse: ordinary damage, +1 EN and frost on contact',s,id('b'),'striker1');
s=setup(fresh(),H,3);unit(s,'striker1').shield=20;unit(s,'striker1').maxShield=20;runCase('B Cold Pulse: frost on shield only',s,id('b'),'striker1');
s=setup(fresh(),H,2);runCase('S1 disabled: no frost; atomic rejection',s,id('s1'),'striker1');
s=setup(fresh(),H,2);unit(s,'striker1').status.frost={sourceId:H,expiresAt:2};runCase('S1 Bind: consume frost and lock Rush',s,id('s1'),'striker1');
s=setup(fresh(),H,3);runCase('S2 disabled: native attack only',s,id('s2'),'striker1');
s=setup(fresh([H,'grit','rig']),H,3);const rig=unit(s,'rig');rig.team='enemy';rig.status.light=1;
runCase('S2 Ice Jam: eligible existing Light follow-up',s,id('s2'),'rig');
setup(s,'rig',3);const pulseBefore=snapshot(s),pulse=perform(s,'pulse-cannon','grit');
if(!pulse.ok)throw Error('Native multihit fixture rejected');
cases.push({label:'Native three-pulse attack executes; separately flagged Light echo canceled',before:pulseBefore,events:pulse.events,after:snapshot(s)});
s=setup(fresh(),H,4);runCase('S3 disabled: no pending damaging status tick',s,id('s3'),'grit');
s=setup(fresh(),H,4);const g=unit(s,'grit');g.status.burn={scheduledTick:true,sourceId:'striker1',amount:9,remaining:2,nextAt:g.turns+1};runCase('S3 Preserve: explicit tick-only fixture; one activation delay, no decrement',s,id('s3'),'grit');
setup(s,H,4);runCase('S3 same tick cannot be deferred twice',s,id('s3'),'grit');
s=setup(fresh(),H,5);unit(s,'striker1').hp=4;unit(s,'striker2').status.evade=1;runCase('S4 Cold Front: area damage, KO and frost survivors',s,id('s4'),H);
s=fresh();while(s.activeId!==H){const u=unit(s,s.activeId),a=u.id===D?D+'-b':u.actions[0].id,t=u.id===D?H:u.team==='hero'?'bulwark':'grit';if(!perform(s,a,t).ok)throw Error('Failed midround lead-in');}
unit(s,H).energy=10;unit(s,'striker2').status.stun=1;unit(s,'striker1').status.insulate={expiresAt:99};runCase('U Zero Hour: exact living snapshot and overlap; existing ward bypass',s,id('u'),H);
setup(s,H,10);runCase('U once-per-battle disabled despite full energy',s,id('u'),H);
s=setup(fresh(),H,10);const h=unit(s,H);h.hp=1;h.status.burn={scheduledTick:true,sourceId:'striker1',amount:2,remaining:1,nextAt:h.turns};runCase('U caster KO on own scheduled tick; target tokens persist',s,id('u'),H);
const another=unit(s,'striker1');another.hp=1;setup(s,'grit',3);const koBefore=snapshot(s),ko=perform(s,'combination',another.id);if(!ko.ok)throw Error('Target KO fixture rejected');
cases.push({label:'KO consumes scheduled target token; fresh reset clears identity-spend state',before:koBefore,events:ko.events,after:snapshot(s),reset:snapshot(fresh())});
const timing=[timingTrial(),timingTrial({gifts:1}),timingTrial({gifts:2}),timingTrial({gifts:2,bind:true})];
s=fresh();const trace=[];while(!s.outcome&&s.round<=30&&trace.length<250){
 const u=unit(s,s.activeId),before=snapshot(s);let a,t,p=null,r;
 if(canRetreat(s)){a='retreat';r=retreat(s,{confirm:true});}
 else if(u.team==='enemy'){r=enemyTurn(s);const command=r.events.find(e=>e.type==='action');a=command?.actionId??'pass';t=command?.targetId??u.id;}
 else {
  const ids=u.id===D?[D+'-u',D+'-b',D+'-s1',D+'-s4',D+'-s2']:u.id===H?[id('u'),id('b'),id('s1'),id('s4')]:['combination','overthrow','pursuit','clinch','square','redline'];
  a=ids.find(key=>legalTargets(s,key).length)??'pass';
  t=a===D+'-b'&&legalTargets(s,a).includes(H)?H:a!=='pass'?legalTargets(s,a)[0]:u.id;
  if([H,D].includes(u.id)&&a!=='pass')p=previewCandidateAction(s,a,t);
  r=perform(s,a,t);
 }
 if(!r.ok)throw Error('Actual encounter rejected '+JSON.stringify({round:s.round,a,t,actor:u.id}));
 trace.push({round:before.round,actor:u.id,action:a,target:t,preview:p,before,events:structuredClone(r.events),after:snapshot(s)});
}
if(!s.outcome)throw Error('Encounter exceeded watchdog');
console.log(JSON.stringify({base:'9232e40b4fa47c22ac6391996cc86086ffe1c026',issue:25,seed:1312,scope:'held-6 and held-10 explicit opt-in, no HR change',isolatedCases:cases,timingFixture:{note:'Explicit 500 HP all units preserves natural schedule while avoiding early KO. Rush is intended for Striker 1; legal fallback Strike if Bind denies. Round/activation counts, turn starts, donations and U recorded; not final balance.',trials:timing},encounter:{policy:'Unmodified enemy AI. Candidate prioritizes U then basic, battery prioritizes U then B to candidate if legal, Grit first legal listed action. Actual candidate 3v4 HP/EN not oversized timing fixture.',outcome:s.outcome,rounds:s.round,actions:trace.length,trace}},null,2));
