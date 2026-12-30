// #22 isolated held slot. No private identity, HR unlock, final values or art.
const id='held-5';
const action=(slot,name,cost,target,description,extra={})=>({id:id+'-'+slot,name,cost,target,description,...extra});
export const held5Seed=Object.freeze([id,'Held slot 5','hero',100,8]);
export const held5Actions=Object.freeze([
 action('b','One-Two',0,'hostile','Two melee punches of 4; each can echo at current injury stage. Light adds one 4.',{d:8,mode:'melee',followUp:true}),
 action('s1','Head On',2,'foe','Move: 11 melee plus Echo. On contact release ally held by foe and commit to foe next own activation.',{d:11,mode:'melee',movement:true,followUp:true}),
 action('s2','Crossfire',3,'foe','Area 12 primary; 6 plus Echo on lowest HP other foe. Solo: Echo of 8 on primary.',{d:12,mode:'area',followUp:true}),
 action('s3','Open Guard',3,'other','Once until own next start: cover direct attack, take 75% damage; if survives HP loss counter 6 plus Echo.'),
 action('s4','Follow Through',5,'foe','Strip up to 12 personal shield only; melee 17 plus Echo. Halve percentage mitigation only on delayed packet.',{d:17,mode:'melee',followUp:true}),
 action('u','Cataclysm',10,'self','Area 24/32/42/55 at injury stage, then stage zero for next two own activations.',{d:24,mode:'area',ultimate:true})
]);
const unit=(s,id)=>s.units.find(u=>u.id===id)||s.deployables.find(u=>u.id===id);
const live=s=>s.units.filter(u=>u.hp>0);
const foes=(s,u)=>live(s).filter(v=>v.team!==u.team).sort((a,b)=>(a.slot??0)-(b.slot??0));
const emit=(s,type,actor,target,more={})=>s.events.push({type,actorId:actor?.id,targetId:target?.id,...more});
const alive=v=>v&&v.hp>0;
const terminal=s=>!live(s).some(u=>u.team==='hero')||!live(s).some(u=>u.team==='enemy');
export function held5InjuryStage(u){
 if(!u?.hp||u.status.injurySuppressed)return 0;
 const p=100*u.hp/u.maxHp;
 return p>75?0:p>50?1:p>25?2:3;
}
const echoValue=(n,stage)=>Math.ceil(n*[0,.35,.7,1.2][stage]);
const secondary=(s,u,t)=>foes(s,u).filter(v=>v.id!==t.id).sort((a,b)=>a.hp-b.hp||(a.slot??0)-(b.slot??0))[0]??null;
const linkedHeld=(s,u,t)=>live(s).find(v=>v.team===u.team&&v.id!==u.id&&v.status.clinch===t.id);
const coverOwner=(s,t)=>live(s).find(v=>v.id===id&&v.team===t.team&&v.id!==t.id&&v.status.openGuard?.targetId===t.id);
export function held5CoverCandidate(s,t){return coverOwner(s,t);}
export function spendHeld5Cover(s,t){
 const owner=coverOwner(s,t);if(!owner)return null;
 delete owner.status.openGuard;
 emit(s,'open-guard-intercept',owner,t,{ratio:.75});return owner;
}
function actualHeadContact(s,u,t){
 // Legal target preview uses the exact preceding route priority for melee.
 if(t.status.evade||(t.status.castle&&alive(unit(s,t.status.castle.ownerId))))return null;
 const guard=live(s).find(v=>v.team===t.team&&v.status.tensileGuard?.targetId===t.id&&v.status.tensileGuard.charges>0);
 return guard??coverOwner(s,t)??t;
}
function conflict(s,u,t){
 if(!t)return false;
 if((u.status.commitment&&u.status.commitment!==t.id)||(u.status.pursuit&&u.status.pursuit!==t.id))return true;
 if(t.status.clinch&&t.status.clinch!==u.id)return true;
 const held=linkedHeld(s,u,t);
 if(t.status.commitment&&t.status.commitment!==u.id&&t.status.commitment!==held?.id)return true;
 if(t.status.pursuit&&t.status.pursuit!==u.id&&t.status.pursuit!==held?.id)return true;
 return false;
}
function headReason(s,u,t){
 const forced=u.status.clinch||u.status.taunt;
 return (forced&&alive(unit(s,forced))&&forced!==t.id)||conflict(s,u,t)||conflict(s,u,actualHeadContact(s,u,t))?'Head On conflicts with an existing engagement or forced target.':null;
}
export function held5TargetAllowed(s,u,a,t){
 if(u.id!==id)return true;
 switch(a.id){
  case id+'-b':return true;
  case id+'-s1':return !headReason(s,u,t);
  case id+'-s2':return true;
  case id+'-s3':return !u.status.openGuard&&t.id!==u.id;
  case id+'-s4':return true;
  case id+'-u':return foes(s,u).length>0;
  default:return false;
 }
}
function clearMatchingEngagement(a,b){
 for(const [u,v] of [[a,b],[b,a]])for(const key of ['clinch','pursuit','commitment'])if(u.status[key]===v.id)delete u.status[key];
}
function contactCommit(s,u,t,before){
 if(!alive(u)||!alive(t)||t.kind||conflict(s,u,t))return;
 const held=linkedHeld(s,u,t);
 if(held){clearMatchingEngagement(t,held);emit(s,'engagement-release',u,held,{foeId:t.id});}
 u.status.commitment=t.id;delete before.commitment;
 emit(s,'head-on-commitment',u,t,{expiresAt:u.turns+1});
}
function echoPacket(s,u,t,n,stage,damage,extra={}){
 const amount=echoValue(n,stage);
 if(!amount||!u.hp||!t?.hp||t.kind||terminal(s))return null;
 return damage(s,u,t,amount,extra.mode??'echo',{...extra,followUp:true,noRoute:true,routeContinuation:extra.singleTarget!==false&&!extra.noContinuation,packetId:extra.packetId??'injury-echo',noCounter:extra.noCounter??false});
}
export function executeHeld5(s,u,t,a,before,{damage}){
 const stage=held5InjuryStage(u);
 emit(s,'injury-snapshot',u,u,{hp:u.hp,maxHp:u.maxHp,stage,ratio:[0,.35,.7,1.2][stage],suppressed:!!u.status.injurySuppressed});
 switch(a.id){
  case id+'-b':{
   let contacted=false;
   for(let i=1;i<=2&&u.hp&&t.hp&&!terminal(s);i++){
    const r=damage(s,u,t,4,'melee',{packetId:'punch-'+i});
    if(r.contact)contacted=true;
    if(!r.evaded&&r.contact&&t.hp)echoPacket(s,u,t,4,stage,damage,{packetId:'echo-'+i});
   }
   // Exactly one Light bonus, not another native basic or another injury echo.
   if(before.light&&contacted&&u.hp&&t.hp&&!t.kind&&!terminal(s))damage(s,u,t,4,'echo',{followUp:true,noRoute:true,routeContinuation:true,packetId:'light'});
   break;
  }
  case id+'-s1':{
   const r=damage(s,u,t,11,'melee',{packetId:'head-on'});
   if(r.contact&&r.target.hp&&!r.target.kind)contactCommit(s,u,r.target,before);
   if(r.contact&&t.hp)echoPacket(s,u,t,11,stage,damage,{packetId:'head-on-echo'});
   break;
  }
  case id+'-s2':{
   const other=secondary(s,u,t);
   emit(s,'area',u,u,{targetIds:[t.id,...(other?[other.id]:[])],secondaryId:other?.id??null});
   damage(s,u,t,12,'area',{singleTarget:false,noRoute:true,noCounter:true,packetId:'crossfire-primary'});
   if(other&&other.hp&&u.hp&&!terminal(s)){
    const r=damage(s,u,other,6,'area',{singleTarget:false,noRoute:true,noCounter:true,packetId:'crossfire-secondary'});
    if(r.contact&&other.hp)echoPacket(s,u,other,6,stage,damage,{mode:'area',singleTarget:false,noCounter:true,packetId:'crossfire-echo'});
   }else if(!other&&t.hp)echoPacket(s,u,t,8,stage,damage,{mode:'area',singleTarget:false,noCounter:true,packetId:'crossfire-solo-echo'});
   break;
  }
  case id+'-s3':u.status.openGuard={targetId:t.id,expiresAt:u.turns+1};emit(s,'open-guard',u,t,{expiresAt:u.turns+1,ratio:.75});break;
  case id+'-s4':{
   const r=damage(s,u,t,17,'melee',{shieldOnly:12,packetId:'follow-through'});
   if(r.contact&&t.hp)echoPacket(s,u,t,17,stage,damage,{packetId:'follow-through-echo',mitigationScale:.5});
   break;
  }
  case id+'-u':{
   const damageAmount=[24,32,42,55][stage],targets=foes(s,u);
   // Snapshot before suppression; ultimate itself gets no Echo multiplier.
   u.status.injurySuppressed={expiresAt:u.turns+2};emit(s,'cataclysm',u,u,{stage,damage:damageAmount,targetIds:targets.map(v=>v.id),suppressionExpiresAt:u.turns+2});
   for(const v of targets){if(!u.hp||terminal(s))break;if(v.hp)damage(s,u,v,damageAmount,'area',{singleTarget:false,noRoute:true,noCounter:true,packetId:'cataclysm'});}
   break;
  }
 }
}
export function held5Counter(s,owner,attacker,damage){
 if(!owner?.hp||!attacker?.hp||terminal(s))return;
 const stage=held5InjuryStage(owner);
 emit(s,'open-guard-counter',owner,attacker,{stage,hp:owner.hp,rawDamage:6+echoValue(6,stage)});
 const r=damage(s,owner,attacker,6,'counter',{noRoute:true,noCounter:true,packetId:'open-guard-counter'});
 if(r.contact&&attacker.hp)echoPacket(s,owner,attacker,6,stage,damage,{noContinuation:true,noCounter:true,packetId:'open-guard-counter-echo'});
}
export function held5Preview(s,u,t,a){
 const stage=held5InjuryStage(u);
 const b={stage,hp:u.hp,maxHp:u.maxHp};
 switch(a.id){
  case id+'-b':return {effects:[{targetId:t.id,...b,native:[4,4],echo:t.kind?[]:[echoValue(4,stage),echoValue(4,stage)],light:!t.kind&&u.status.light?4:0}],disabledReason:'Choose a living hostile.'};
  case id+'-s1':return {effects:[{targetId:t.id,...b,native:11,echo:echoValue(11,stage),releaseAllyId:linkedHeld(s,u,actualHeadContact(s,u,t)??t)?.id??null,commitThrough:u.turns+1}],disabledReason:headReason(s,u,t)??'Choose eligible foe.'};
  case id+'-s2':{const other=secondary(s,u,t);return {effects:other?[{...b,targetId:t.id,damage:12,mode:'area'},{targetId:other.id,damage:6,echo:echoValue(6,stage),mode:'area'}]:[{...b,targetId:t.id,damage:12,echo:echoValue(8,stage),mode:'area'}],disabledReason:'Choose living foe.'};}
  case id+'-s3':return {effects:[{targetId:t.id,cover:.75,expiresAt:u.turns+1,counter:6,reevaluateStage:true}],disabledReason:u.status.openGuard?'Open Guard already active.':'Choose another living ally.'};
  case id+'-s4':return {effects:[{...b,targetId:t.id,stripPersonalShield:Math.min(12,t.shield??0),native:17,echo:echoValue(17,stage),echoMitigationScale:.5}],disabledReason:'Choose a living enemy unit.'};
  case id+'-u':return {effects:foes(s,u).map(v=>({targetId:v.id,...b,damage:[24,32,42,55][stage],mode:'area',suppressionExpiresAt:u.turns+2})),disabledReason:'No living foes.'};
 }
 return {effects:[],disabledReason:'Unknown candidate action.'};
}
export function held5TurnStart(s,u){
 if(u.status.openGuard?.expiresAt<=u.turns)delete u.status.openGuard;
}
export function held5TurnEnd(s,u){
 if(u.status.injurySuppressed?.expiresAt<=u.turns)delete u.status.injurySuppressed;
}
export function held5KO(s,u){
 delete u.status.openGuard;delete u.status.injurySuppressed;if(u.id===id)delete u.status.commitment;
 for(const v of s.units)if(v.status.openGuard?.targetId===u.id)delete v.status.openGuard;
}
