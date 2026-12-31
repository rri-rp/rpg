// #26 isolated decision evidence + real unmodified Commons AI encounter.
import {createBattle,previewCandidateAction,legalTargets,perform,enemyTurn,canPass} from './engine.mjs';
import {cleanseTaggedNegatives} from './candidate-status.mjs';
const H='held-1',a=k=>H+'-'+k,get=(s,id)=>s.units.find(x=>x.id===id),cases=[];
const fresh=(ids=[H,'grit','kika'])=>createBattle({heroIds:ids,candidateIds:[H],rngSeed:2626});
const large=(s)=>{for(const u of s.units)u.hp=u.maxHp=500;return s;};
const solo=(s,id)=>{for(const u of s.units)if(u.team==='enemy'&&u.id!==id)u.hp=0;return s;};
const snap=s=>({round:s.round,activeId:s.activeId,order:s.order.slice(),done:s.done.slice(),outcome:s.outcome,units:s.units.map(u=>({id:u.id,hp:u.hp,energy:u.energy,turns:u.turns,shield:u.shield,status:structuredClone(u.status)})),deployables:structuredClone(s.deployables)});
function go(s,id,en){s.activeId=id;get(s,id).energy=en;s.events=[];return s}
function record(label,s,action,target){
 const before=snap(s),bytes=JSON.stringify(s),preview=action.startsWith(H+'-')?previewCandidateAction(s,action,target):null,r=perform(s,action,target);
 if(!r.ok&&JSON.stringify(s)!==bytes)throw Error('Invalid action mutated state: '+label);
 if(preview&&preview.legal!==r.ok)throw Error('Preview disagreement: '+label);
 cases.push({label,action,target,before,preview,ok:r.ok,events:structuredClone(r.events),after:snap(s)});
}
let s=large(fresh()),u=get(s,H),t=get(s,'striker1'),x=get(s,'bulwark'),y=get(s,'striker2');
x.hp=y.hp=100;
record('Twin split tie by slot, add one EN',go(s,H,3),a('b'),t.id);
record('Hunter split, heat zero to one',go(s,H,2),a('s1'),t.id);
t.shield=12;
record('Breach Array shield snapshot, strip exactly twelve, base fifteen, heat one to two',go(s,H,3),a('s2'),t.id);
let heat2=structuredClone(s);
record('Vent at heat two, base 29 and heat cleared',go(s,H,5),a('s4'),t.id);
s=heat2;u=get(s,H);t=get(s,t.id);
record('Alternative Hunter at heat two, heat three',go(s,H,2),a('s1'),t.id);
record('Overheated Ultimate denied before energy/RNG',go(s,H,10),a('u'),H);
record('Overheated Vent denied',go(s,H,5),a('s4'),t.id);
cleanseTaggedNegatives(s,get(s,'kika'),u);t.status.evade=1;
record('Forced basic cools even on personal evade',go(s,H,3),a('b'),t.id);
s=large(fresh([H,'rig','grit']));u=get(s,H);const rig=get(s,'rig'),g=get(s,'grit');rig.team='enemy';
const drone={id:'synthetic-guard',kind:'guard',team:'hero',ownerId:g.id,targetId:g.id,hp:25,maxHp:25,charges:3,status:{},expires:99};s.deployables.push(drone);
record('Grid one party charge until owner',go(s,H,4),a('s3'),H);
record('Synthetic distinct Guard comparison; first Rig pulse Grid, next two Guard',go(s,rig.id,3),'pulse-cannon',g.id);
s=large(fresh());get(s,'mender').hp=0;
record('Three enemies, three waves, total 63',go(s,H,10),a('u'),H);
s=solo(large(fresh()),'striker1');
record('Solo Total Protocol 21 area',go(s,H,10),a('u'),H);
get(s,H).status.heat=0;get(s,'striker1').status.evade=1;
record('Solo U personal evade consumes first wave only',go(s,H,10),a('u'),H);
s=large(fresh());get(s,'mender').hp=0;get(s,'striker1').hp=8;get(s,'bulwark').hp=5;
record('Wave casualties never redistribute',go(s,H,10),a('u'),H);
s=solo(large(fresh()),'striker1');
record('Basic solo focused projectile 8',go(s,H,3),a('b'),'striker1');
record('Hunter solo projectile 13',go(s,H,2),a('s1'),'striker1');
get(s,H).hp=1;record('KO clears owned heat and grid',go(s,'striker1',4),'power',H);
const reset=snap(fresh());
s=fresh();const trace=[];
while(!s.outcome&&s.round<=30&&trace.length<250){
 const actor=get(s,s.activeId),before=snap(s);let r,action,target;
 if(actor.team==='enemy'){r=enemyTurn(s);const e=r.events.find(e=>e.type==='action');action=e?.actionId??'pass';target=e?.targetId??actor.id;}
 else{
  const list=actor.id===H?[a('u'),a('s4'),a('s2'),a('s1'),a('b')]:actor.id==='grit'?['overthrow','combination','clinch','pursuit','square','redline']:['impulse','bias','inertia','borrow','current','open'];
  action=list.find(k=>legalTargets(s,k).length)??(canPass(s)?'pass':null);if(!action)throw Error('No legal policy');
  const targets=legalTargets(s,action);target=targets.includes('mender')?'mender':targets[0]??actor.id;r=perform(s,action,target);
 }
 if(!r.ok)throw Error('Rejected encounter action');
 trace.push({actor:actor.id,action,target,before,events:structuredClone(r.events),after:snap(s)});
}
if(!s.outcome)throw Error('30-round watchdog');
console.log(JSON.stringify({issue:26,base:'32f8df01e5b5c5b5d05c5efb4e62e8089b8b7cd9',seed:2626,scope:'Neutral held-1 mechanics evidence. Synthetic fixture states explicitly labelled; actual 3v4 uses unmodified initial states and AI.',cases,reset,encounter:{policy:'Unmodified Commons AI; fixed allies; first legal preferred powers, Mender first',outcome:s.outcome,round:s.round,actions:trace.length,trace}},null,2));
