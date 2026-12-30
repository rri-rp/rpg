// Deterministic #22 fixtures and actual 3v4 candidate encounter. No HR/art/release approval.
import {createBattle,previewCandidateAction,legalTargets,perform,enemyTurn,canRetreat,retreat} from './engine.mjs';
import {held5InjuryStage} from './held-5.mjs';
const H='held-5',F='held-6',D='held-10',id=s=>H+'-'+s,unit=(s,i)=>s.units.find(u=>u.id===i)||s.deployables.find(u=>u.id===i);
const fresh=(heroIds=[H,F,'grit'])=>createBattle({heroIds,candidateIds:[H,...(heroIds.includes(F)?[F]:[]),...(heroIds.includes(D)?[D]:[])],rngSeed:1312});
const snapshot=s=>({round:s.round,activeId:s.activeId,order:[...s.order],done:[...s.done],outcome:s.outcome,units:s.units.map(x=>({id:x.id,slot:x.slot,hp:x.hp,maxHp:x.maxHp,injuryStage:x.id===H?held5InjuryStage(x):undefined,energy:x.energy,turns:x.turns,shield:x.shield,layers:x.layers,externalEnergyGranted:x.externalEnergyGranted,status:structuredClone(x.status)})),deployables:structuredClone(s.deployables)});
const cases=[];
function setup(s,actor=H,energy=10){s.activeId=actor;unit(s,actor).energy=energy;s.events=[];return s;}
function big(u,hp=200){u.hp=u.maxHp=hp;return u;}
function record(label,s,action,target,{candidate=true}={}){
 const before=snapshot(s),p=candidate?previewCandidateAction(s,action,target):null,serialized=JSON.stringify(s),r=perform(s,action,target);
 if(!r.ok&&JSON.stringify(s)!==serialized)throw Error('Invalid action mutated state');
 if(p&&p.legal!==r.ok)throw Error('Preview and commit disagree '+label);
 cases.push({label,before,preview:p,action,target,ok:r.ok,events:structuredClone(r.events),after:snapshot(s)});
 return r;
}
for(const hp of [76,75,50,25]){
 const s=setup(fresh(),H,3);unit(s,H).hp=hp;big(unit(s,'striker1'));record('B raw injury fixture HP '+hp,s,id('b'),'striker1');
}
const healTiming=[];
for(const timing of ['immediate-before-commit','delayed-after-action']){
 const s=setup(fresh(),H,3),u=unit(s,H),v=big(unit(s,'striker1'));u.hp=25;
 if(timing.startsWith('immediate'))u.hp+=1;
 const before=snapshot(s),p=previewCandidateAction(s,id('b'),v.id),r=perform(s,id('b'),v.id);
 if(!r.ok)throw Error('Healing timing surrogate rejected');
 if(timing.startsWith('delayed'))u.hp+=1;
 healTiming.push({timing,note:'Explicit +1 HP timing surrogate; held-16 not implemented.',before,preview:p,events:r.events,rawDamage:200-v.hp,stageAfter:held5InjuryStage(u),hpAfter:u.hp,after:snapshot(s)});
}
let s=setup(fresh(),H,3);unit(s,H).hp=25;unit(s,H).status.light=1;big(unit(s,'striker1'));record('B distinct Light, no echo of echo',s,id('b'),'striker1');
s=setup(fresh(),H,3);unit(s,H).hp=25;unit(s,H).status.iceJam={sourceId:F,expiresAt:99};big(unit(s,'striker1'));record('B one explicitly flagged echo canceled; native punches remain',s,id('b'),'striker1');
s=setup(fresh(),H,2);unit(s,H).hp=75;const held=unit(s,'grit'),holder=big(unit(s,'striker1'));held.status.clinch=holder.id;holder.status.commitment=held.id;record('S1 Head On frees both paired endpoints; self-commitment',s,id('s1'),holder.id);
setup(s,H,2);record('S1 conflicting target blocked without cost',s,id('s1'),'striker2');
s=setup(fresh(),H,3);unit(s,H).hp=50;big(unit(s,'striker1'));big(unit(s,'striker2'),20);big(unit(s,'mender'),20);record('S2 Crossfire primary area then deterministic lowest-HP slot tie',s,id('s2'),'striker1');
s=setup(fresh(),H,3);unit(s,H).hp=50;for(const v of s.units.filter(v=>v.team==='enemy'))v.hp=v.id==='striker1'?100:0;unit(s,'striker1').maxHp=100;record('S2 solo target remains area with E(8) replacement',s,id('s2'),'striker1');
s=setup(fresh(),H,3);unit(s,H).hp=60;record('S3 Open Guard before incoming attack',s,id('s3'),'grit');
const t=unit(s,'striker1');t.actions=t.actions.map((x,i)=>i===0?{...x,d:16}:x);t.status.regen=1;setup(s,t.id,3);record('S3 16 raw intercepted: 60 to 48, counter 11 before recipient regen',s,'strike','grit',{candidate:false});
s=setup(fresh(),H,3);unit(s,H).hp=10;record('S3 lethal cover fixture',s,id('s3'),'grit');const lethal=unit(s,'striker1');lethal.actions=lethal.actions.map((x,i)=>i===0?{...x,d:16}:x);setup(s,lethal.id,3);record('S3 lethal incoming attack, zero counter',s,'strike','grit',{candidate:false});
s=setup(fresh(),H,3);unit(s,H).hp=60;unit(s,H).shield=20;unit(s,H).maxShield=20;record('S3 shield-only cover fixture',s,id('s3'),'grit');const shielded=unit(s,'striker1');shielded.actions=shielded.actions.map((x,i)=>i===0?{...x,d:16}:x);setup(s,shielded.id,3);record('S3 shield-only intercepted damage, no HP loss/no counter/stage increase',s,'strike','grit',{candidate:false});
s=setup(fresh(),H,5);unit(s,H).hp=25;const shield=big(unit(s,'striker1'));shield.shield=20;shield.maxShield=20;record('S4 strip 12 personal shield, then ordinary 17 plus delayed 21',s,id('s4'),shield.id);
s=setup(fresh([H,'tensile','grit']),H,5);unit(s,H).hp=50;const hardened=big(unit(s,'tensile'));hardened.team='enemy';hardened.status.harden={ownerId:hardened.id,expiresAt:99};record('S4 lasting Harden reduction 30% native, 15% delayed',s,id('s4'),hardened.id);
s=setup(fresh(),H,10);unit(s,H).hp=25;for(const v of s.units.filter(v=>v.team==='enemy'))big(v,55);const wipe=record('U charged diagnostic wipe: four enemies each 55, no response possible',s,id('u'),H);
const wipeReview={outcome:s.outcome,remainingFoes:s.units.filter(v=>v.team==='enemy'&&v.hp>0).length,activeAfter:s.activeId,packets:wipe.events.filter(e=>e.type==='impact'&&e.actorId===H).map(e=>e.amount),warning:'Charged artificial HP fixture proves wipe potential; no claim of ordinary timing or balance approval.'};
s=setup(fresh(),H,10);unit(s,H).hp=25;for(const v of s.units.filter(v=>v.team==='enemy'))v.hp=v.id==='striker1'?100:0;unit(s,'striker1').maxHp=100;record('U solo foe takes exactly 55; suppression active; no echo',s,id('u'),H);
setup(s,H,3);record('B under suppression becomes stage-zero 8 damage',s,id('b'),'striker1');
const reset=snapshot(fresh());
s=fresh();const trace=[];
while(!s.outcome&&s.round<=30&&trace.length<250){
 const u=unit(s,s.activeId),before=snapshot(s);let action,target,p=null,r;
 if(canRetreat(s)){action='retreat';r=retreat(s,{confirm:true});}
 else if(u.team==='enemy'){r=enemyTurn(s);const e=r.events.find(e=>e.type==='action');action=e?.actionId??'pass';target=e?.targetId??u.id;}
 else{
  const choices=u.id===H?[id('u'),id('s4'),id('s2'),id('s1'),id('b')]:u.id===F?[F+'-u',F+'-b',F+'-s1',F+'-s4']:['combination','overthrow','pursuit','clinch','square','redline'];
  action=choices.find(a=>legalTargets(s,a).length)??'pass';
  target=action==='pass'?u.id:legalTargets(s,action)[0];
  if([H,F].includes(u.id)&&action!=='pass')p=previewCandidateAction(s,action,target);
  r=perform(s,action,target);
 }
 if(!r.ok)throw Error('Encounter action rejected '+JSON.stringify({round:s.round,actor:u.id,action,target}));
 trace.push({round:before.round,actor:u.id,action,target,preview:p,before,events:structuredClone(r.events),after:snapshot(s)});
}
if(!s.outcome)throw Error('Encounter exceeded watchdog');
console.log(JSON.stringify({base:'9ce85b589d7b499f8afb2a61406c880f1be719a9',issue:22,seed:1312,scope:'neutral isolated held-5 plus held-6, no HR unlock',isolatedCases:cases,healTimingSurrogate:healTiming,wipeReview,reset,encounter:{policy:'Unchanged enemy AI, candidate priority U/S4/S2/S1/B; held-6 U/B/S1/S4, Grit first available listed ability. Actual 3v4 fixture stats; isolated diagnostics separate.',outcome:s.outcome,rounds:s.round,actions:trace.length,trace}},null,2));
