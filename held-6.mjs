// #25 isolated held slot; private identities and HR/asset approval deliberately excluded.
import {applyTaggedNegative,pendingDamageTick,delayDamageTick,hasFollowUpOpportunity,ordinaryPowerLocked} from './candidate-status.mjs';
const id='held-6';
const action=(slot,name,cost,target,description,extra={})=>({id:id+'-'+slot,name,cost,target,description,...extra});
export const held6Seed=Object.freeze([id,'Held slot 6','hero',66,7]);
export const held6Actions=Object.freeze([
 action('b','Cold Pulse',0,'hostile','5 projectile damage; frost living unit on contact.',{d:5,mode:'projectile'}),
 action('s1','Bind',2,'foe','Consume frost; deny movement powers next activation.'),
 action('s2','Ice Jam',3,'foe','Cancel next flagged follow-up, not a native packet.'),
 action('s3','Preserve',4,'ally','Defer one pending damaging status tick by one activation.'),
 action('s4','Cold Front',5,'self','5 area damage to all enemy personnel; frost survivors.',{d:5,mode:'area'}),
 action('u','Zero Hour',10,'self','Once per battle, snapshot living enemy personnel; each skips one scheduled action.',{ultimate:true})
]);
const foe=(s,u)=>s.units.filter(v=>v.hp>0&&v.team!==u.team).sort((a,b)=>(a.slot??0)-(b.slot??0));
const emit=(s,type,actor,target,more={})=>s.events.push({type,actorId:actor?.id,targetId:target?.id,...more});
const spent=(s,u)=>s.candidateUltimateSpent?.includes(u.id);
const freezeAllowed=s=>s.candidatePolicy?.zeroHour!==false;
const movementPowers=t=>t.actions.filter(a=>a.cost>0&&a.movement).map(a=>a.id);
const frostBlockers=t=>!t.status.frost;
const bindReason=(s,t)=>frostBlockers(t)?'Requires frost.':!movementPowers(t).length?'Target has no movement-tagged power.':movementPowers(t).every(a=>ordinaryPowerLocked(s,t,a))?'All movement powers are already sealed.':t.status.movementLock||t.status.borrow?'Movement powers already denied through next activation.':t.status.stun||t.status.zeroHourSkip?'Target already must skip its next action.':t.status.clinch?'Target already cannot use specials.':null;
const iceJamReason=t=>t.status.stun||t.status.zeroHourSkip?'Target already must skip its next action.':t.status.iceJam?'An existing Ice Jam already covers the next follow-up.':!hasFollowUpOpportunity(t)?'No flagged follow-up source; native packets do not qualify.':null;
const preserveReason=(s,t)=>!pendingDamageTick(s,t)?'No eligible pending damaging tick, or this tick was already deferred.':null;
export function held6TargetAllowed(s,u,a,t){
 if(u.id!==id)return true;
 switch(a.id){
  case id+'-b':return true;
  case id+'-s1':return !bindReason(s,t);
  case id+'-s2':return !iceJamReason(t);
  case id+'-s3':return !preserveReason(s,t);
  case id+'-s4':return foe(s,u).length>0;
  case id+'-u':return freezeAllowed(s)&&!spent(s,u)&&foe(s,u).some(v=>!v.status.zeroHourSkip);
  default:return false;
 }
}
function frost(s,u,target){
 if(!target?.hp||target.kind)return false;
 return applyTaggedNegative(s,u,target,'frost',()=>{
  target.status.frost={sourceId:u.id,expiresAt:target.turns+2,removable:true};
  emit(s,'frost',u,target,{expiresAt:target.status.frost.expiresAt});
 });
}
export function executeHeld6(s,u,t,a,before,{damage,getContinuationTarget=(_original,last)=>last?.target,routeContext=false}){
 switch(a.id){
  case id+'-b':{
   const result=damage(s,u,t,5,'projectile');
   // Contact is determined by the resolver: shield hit qualifies; full intercept/evasion does not.
   if(result?.contact)frost(s,u,result.target);
   const echoTarget=getContinuationTarget(t,result);
   if(before.light&&u.hp&&echoTarget?.hp&&!echoTarget.kind&&result.contact)damage(s,u,echoTarget,2,'echo',{followUp:true,noRoute:true,noCounter:!routeContext,routeContinuation:true});
   break;
  }
  case id+'-s1':{
   delete t.status.frost;emit(s,'frost-spent',u,t);
   applyTaggedNegative(s,u,t,'movement-lock',()=>{
    t.status.movementLock={sourceId:u.id,expiresAt:t.turns+1,actionIds:movementPowers(t)};
    emit(s,'bind',u,t,{expiresAt:t.status.movementLock.expiresAt,actionIds:t.status.movementLock.actionIds});
   });break;
  }
  case id+'-s2':{
   t.status.iceJam={sourceId:u.id,expiresAt:t.turns+1};
   emit(s,'ice-jam',u,t,{expiresAt:t.status.iceJam.expiresAt});break;
  }
  case id+'-s3':delayDamageTick(s,u,t);break;
  case id+'-s4':{
   const targets=foe(s,u);
   emit(s,'area',u,u,{targetIds:targets.map(v=>v.id),damage:5});
   for(const v of targets){if(!u.hp||!foe(s,u).length)break;if(!v.hp)continue;const result=damage(s,u,v,5,'area',{singleTarget:false,noRoute:true,noCounter:true});if(result?.contact)frost(s,u,result.target);}
   break;
  }
  case id+'-u':{
   (s.candidateUltimateSpent??=[]).push(u.id);
   const targets=foe(s,u);emit(s,'zero-hour',u,u,{targetIds:targets.map(v=>v.id),oncePerBattle:true});
   for(const v of targets){
    // Separate snapshot token; no removable status or generic ward path. Existing stun
    // overlaps on the same scheduled activation, never queues a second turn loss.
    if(v.status.zeroHourSkip){emit(s,'skip-overlap-existing',u,v,{castRound:s.round});continue;}
    v.status.zeroHourSkip={sourceId:u.id,castRound:s.round};
    emit(s,'skip-scheduled',u,v,{nextRound:s.done.includes(v.id)?s.round+1:s.round,overlapStun:!!v.status.stun});
   }
   break;
  }
 }
}
export function held6Preview(s,u,t,a){
 switch(a.id){
  case id+'-b':return {effects:[{targetId:t.id,damage:5,mode:'projectile',frostOnContact:!t.kind,expiresAt:t.turns+2,blockedByInsulate:!!t.status.insulate}],disabledReason:'No living hostile target.'};
  case id+'-s1':return {effects:[{targetId:t.id,consumeFrost:true,movementPowers:movementPowers(t),expiresAt:t.turns+1,blockedByInsulate:!!t.status.insulate}],disabledReason:bindReason(s,t)};
  case id+'-s2':return {effects:[{targetId:t.id,followUpsOnly:true,expiresAt:t.turns+1}],disabledReason:iceJamReason(t)};
  case id+'-s3':{
   const tick=pendingDamageTick(s,t);
   return {effects:tick?[{targetId:t.id,status:tick.key,remaining:tick.effect.remaining,amount:tick.effect.amount,nextAt:tick.effect.nextAt,deferredTo:Math.max(t.turns,tick.effect.nextAt)+1}]:[],disabledReason:preserveReason(s,t)};
  }
  case id+'-s4':return {effects:foe(s,u).map(v=>({targetId:v.id,damage:5,mode:'area',frostOnContact:true,expiresAt:v.turns+2,blockedByInsulate:!!v.status.insulate})),disabledReason:'No living foe.'};
  case id+'-u':return {effects:foe(s,u).map(v=>({targetId:v.id,skipRound:s.done.includes(v.id)?s.round+1:s.round,overlapStun:!!v.status.stun,wardBypass:true,alreadyScheduled:!!v.status.zeroHourSkip})),disabledReason:!freezeAllowed(s)?s.candidatePolicy?.zeroHourReason??'Encounter script cannot tolerate skips.':spent(s,u)?'Zero Hour already used this battle.':'No eligible living foe.'};
 }
 return {effects:[],disabledReason:'Unknown candidate action.'};
}
