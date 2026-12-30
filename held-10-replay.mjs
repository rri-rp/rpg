// Reproducible evidence; neither balance signoff nor HR release.
import {createBattle,previewCandidateAction,legalTargets,legalSecondaryTargets,perform,enemyTurn,canRetreat,retreat} from './engine.mjs';
const H='held-10',id=s=>H+'-'+s,unit=(s,i)=>s.units.find(x=>x.id===i);
const fresh=(heroIds=[H,'kika','grit'])=>createBattle({heroIds,candidateIds:[H],rngSeed:1312});
const snapshot=s=>({round:s.round,activeId:s.activeId,order:[...s.order],outcome:s.outcome,units:s.units.map(x=>({id:x.id,slot:x.slot,hp:x.hp,energy:x.energy,turns:x.turns,shield:x.shield,externalEnergyGranted:x.externalEnergyGranted,status:structuredClone(x.status)})),deployables:structuredClone(s.deployables)});
const cases=[];
function runCase(label,s,action,target){
 const before=snapshot(s),preview=previewCandidateAction(s,action,target),serialized=JSON.stringify(s),r=perform(s,action,target);
 if(!r.ok&&JSON.stringify(s)!==serialized)throw Error('Invalid action mutated state');
 if(preview.legal!==r.ok)throw Error('Preview and commit disagree '+label);
 cases.push({label,before,preview,action,target,ok:r.ok,events:structuredClone(r.events),after:snapshot(s)});
}
let s=fresh();unit(s,'kika').energy=9;unit(s,H).status.light=1;runCase('B grant at cap boundary; Light does not echo',s,id('b'),'kika');
s.activeId=H;runCase('B capped target rejected',s,id('b'),'kika');runCase('B self rejected',s,id('b'),H);
s=fresh();unit(s,H).energy=2;unit(s,'kika').status={borrow:1,frost:{remaining:2},bleed:{remaining:1},fatigue:1,commitment:'striker1'};runCase('S1 cleanse tagged negatives only',s,id('s1'),'kika');
s=fresh();runCase('S2 ward through second recipient activation',s,id('s2'),'grit');
s=fresh();unit(s,H).energy=4;unit(s,'bulwark').shield=30;unit(s,'bulwark').status.protection={expires:100};runCase('S3 strip protection, preserve personal shield',s,id('s3'),'bulwark');
s=fresh();unit(s,H).energy=5;unit(s,'striker1').status.channel={actionId:'power',pending:true,interruptible:true};runCase('S4 cancel pending channel',s,id('s4'),'striker1');
s=fresh();unit(s,H).energy=5;unit(s,'striker1').energy=4;runCase('S4 fallback affordable ordinary against Striker',s,id('s4'),'striker1');
s=fresh();unit(s,H).energy=10;unit(s,'kika').energy=9;unit(s,'grit').energy=7;unit(s,'grit').externalEnergyGranted=1;unit(s,'kika').status.borrow=1;runCase('U cleanse first, effective capped gifts only',s,id('u'),H);
s=fresh([H]);const retreatBefore=snapshot(s),unconfirmed=retreat(s),r=retreat(s,{confirm:true});cases.push({label:'Confirmed last-survivor retreat, no KO',before:retreatBefore,unconfirmed,events:r.events,after:snapshot(s),reset:snapshot(fresh([H]))});
s=fresh();unit(s,H).hp=1;unit(s,H).status.insulate={expiresAt:99};unit(s,H).status.ordinarySeal={actionId:id('s1'),expiresAt:99};unit(s,H).externalEnergyGranted=1;s.activeId='striker1';const koBefore=snapshot(s),ko=perform(s,'strike',H);if(!ko.ok)throw Error('KO fixture rejected');cases.push({label:'Candidate KO clears ward/seal/grant state',before:koBefore,events:ko.events,after:snapshot(s),reset:snapshot(fresh())});
s=fresh();const trace=[];
while(!s.outcome&&s.round<=30&&trace.length<250){
 const u=unit(s,s.activeId),before=snapshot(s);let action,target,secondary,preview=null,result;
 if(canRetreat(s)){action='retreat';result=retreat(s,{confirm:true});}
 else if(u.team==='enemy'){result=enemyTurn(s);const e=result.events.find(x=>x.type==='action');action=e?.actionId??'pass';target=e?.targetId;}
 else{
  const choices=u.actions.map(a=>({a,targets:legalTargets(s,a.id)})).filter(x=>x.targets.length);
  let pick;
  if(u.id===H){
   const priority=[id('u'),id('s1'),id('b'),id('s4'),id('s3'),id('s2')];
   pick=priority.map(key=>choices.find(x=>x.a.id===key)).find(Boolean);
  }else pick=choices.filter(x=>x.a.d!=null).sort((a,b)=>b.a.d-a.a.d)[0]??choices[0];
  action=pick?.a.id??'pass';target=pick?.targets[0]??u.id;
  if(u.id===H&&pick){if(action===id('b'))target=pick.targets.map(t=>previewCandidateAction(s,action,t)).sort((a,b)=>b.effects[0].energy.newlyAffordable.length-a.effects[0].energy.newlyAffordable.length)[0].targetId;preview=previewCandidateAction(s,action,target);}
  secondary=legalSecondaryTargets(s,action,target)[0];result=perform(s,action,target,secondary);
 }
 if(!result.ok)throw Error('Encounter replay rejected '+JSON.stringify({round:s.round,actor:u.id,action,target}));
 trace.push({round:before.round,actor:u.id,action,target,secondary,preview,before,events:structuredClone(result.events),after:snapshot(s)});
}
if(!s.outcome)throw Error('Encounter exceeded watchdog');
console.log(JSON.stringify({base:'cf0ee922f6f3cc27e26b54d73abea17baa6445b5',issue:21,seed:1312,fixture:'held-10 explicit opt in only',isolatedCases:cases,encounter:{policy:'Fixed squad; support priority U/cleanse/b/interrupt/dispel/ward; basic targets chosen by affordability breakpoint; existing allies strongest legal base damage; enemy AI unchanged; terminal retreat confirmed if needed.',outcome:s.outcome,rounds:s.round,actions:trace.length,trace}},null,2));
