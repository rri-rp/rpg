// #20 shared candidate contract, isolated from approval/HR state. No private identity data.
import {cleanseNegativeInitiative} from './combat-initiative.mjs';
export const REMOVABLE_NEGATIVES=Object.freeze(['stun','taunt','movement-lock','scheduled-delay','burn','frost','pin','silence','bleed']);
const find=(s,id)=>s.units.find(x=>x.id===id)||s.deployables.find(x=>x.id===id);
const emit=(s,type,actor,target,more={})=>s.events.push({type,actorId:actor?.id,targetId:target?.id,...more});
export function externalGrantCapacity(u){return !u?.hp?0:Math.max(0,Math.min(10-u.energy,2-(u.externalEnergyGranted??0)));}
export function grantExternalEnergy(s,source,target,requested){
 if(!source?.hp||source.id===target?.id||source.team!==target?.team)return 0;
 const amount=Math.max(0,Math.min(requested,externalGrantCapacity(target)));
 if(amount){target.energy+=amount;target.externalEnergyGranted=(target.externalEnergyGranted??0)+amount;emit(s,'energy-grant',source,target,{amount,requested,energy:target.energy,intervalTotal:target.externalEnergyGranted});}
 return amount;
}
export function grantPreview(target,requested,costFor){
 const grant=Math.min(requested,externalGrantCapacity(target)),natural=target.turns>0?2:0;
 const unaided=Math.min(10,target.energy+natural),nextStart=Math.min(10,target.energy+grant+natural);
 return {grant,energyNow:target.energy,energyAfterGrant:target.energy+grant,naturalRecovery:natural,nextStart,nextStartWithoutGrant:unaided,newlyAffordable:target.actions.filter(a=>{const cost=costFor(target,a.id);return cost!=null&&cost>unaided&&cost<=nextStart;}).map(a=>a.id)};
}
export function removableNegatives(s,target){
 if(!target?.hp)return [];
 const st=target.status,found=[];
 for(const [key,tag] of [['stun','stun'],['taunt','taunt'],['borrow','movement-lock'],['movementLock','movement-lock'],['pin','pin'],['burn','burn'],['frost','frost'],['bleed','bleed'],['silence','silence'],['ordinarySeal','silence'],['delay','scheduled-delay']])if(st[key])found.push({key,tag});
 if(st.iniDebuff<0||(st.iniDebuff===undefined&&st.ini<0))found.push({key:'initiativeDebuff',tag:'scheduled-delay'});
 for(const d of s.deployables)if(d.kind==='disruptor'&&d.targetId===target.id&&d.hp>0&&d.lock)found.push({key:'disruptorLock',tag:'silence',sourceId:d.id});
 // Clinch, pursuit, commitment, fatigue, heat, encounter scripts and shields are deliberately excluded.
 return found;
}
export function cleanseTaggedNegatives(s,source,target){
 const found=removableNegatives(s,target);
 for(const item of found){
  if(item.key==='initiativeDebuff')cleanseNegativeInitiative(target);
  else if(item.key==='disruptorLock'){const drone=find(s,item.sourceId);if(drone?.lock){drone.lock=null;drone.lockCleansed=true;}}
  else delete target.status[item.key];
 }
 if(found.length)emit(s,'cleanse',source,target,{removed:found});
 return found;
}
export function applyTaggedNegative(s,source,target,tag,apply,{bypassWard=false}={}){
 if(!target?.hp||!REMOVABLE_NEGATIVES.includes(tag))return false;
 if(target.status.insulate&&!bypassWard){
  delete target.status.insulate;emit(s,'insulate-block',source,target,{tag});return false;
 }
 apply();return true;
}
export function applyInsulate(s,source,target){
 const state={sourceId:source.id,expiresAt:target.turns+2,dispellable:true,appliedAt:(s.candidateStatusSerial=(s.candidateStatusSerial??0)+1)};
 target.status.insulate=state;emit(s,'ward',source,target,{ward:'insulate',expiresAt:state.expiresAt});
}
// Priority tiers from #21. Generic boons must be explicitly tagged as dispellable.
// Never inspect or dismantle personal/temporary shields, deployed constructs, heat or fatigue.
export function firstDispellableBoon(t){
 const st=t.status;
 for(const key of ['evade','castle'])if(st[key])return {key,tag:'evasion'};
 if(st.protection)return {key:'protection',tag:'ordinary-protection'};
 if(st.regen)return {key:'regen',tag:'regeneration'};
 const tagged=(Array.isArray(st.taggedBoons)?st.taggedBoons:[])
  .filter(x=>x?.dispellable&&x.id&&x.kind!=='shield'&&x.kind!=='construct'&&x.kind!=='script')
  .map((x,i)=>({key:'taggedBoons',tag:x.id,appliedAt:x.appliedAt??i,id:x.id}));
 if(st.insulate?.dispellable)tagged.push({key:'insulate',tag:'insulate',appliedAt:st.insulate.appliedAt??0});
 tagged.sort((a,b)=>a.appliedAt-b.appliedAt);
 return tagged[0]??null;
}
export function stripOneBoon(s,source,target){
 const boon=firstDispellableBoon(target);if(!boon)return null;
 if(boon.key==='taggedBoons'){const i=target.status.taggedBoons.findIndex(x=>x.id===boon.id&&x.dispellable);if(i>=0)target.status.taggedBoons.splice(i,1);}
 else delete target.status[boon.key];
 emit(s,'boon-stripped',source,target,{boon:boon.tag});return boon;
}
export function isOrdinaryPower(a){return !!(a&&a.cost>0&&(a.cost<8||a.ultimate===false)&&!a.ultimate&&!a.id?.endsWith('-u')&&!a.passive&&!a.lockImmune&&!a.scenarioCritical);}
export function ordinaryPowerLocked(s,u,id){return u.status.ordinarySeal?.actionId===id||u.status.silence?.actionId===id||(u.status.silence===true&&isOrdinaryPower(u.actions.find(a=>a.id===id)))||s.deployables.some(d=>d.kind==='disruptor'&&d.targetId===u.id&&d.hp>0&&d.lock===id);}
export function highestAffordableOrdinaryPower(s,t,costFor){
 return t.actions.map((a,i)=>({a,i,cost:costFor(t,a.id)}))
  .filter(x=>isOrdinaryPower(x.a)&&!ordinaryPowerLocked(s,t,x.a.id)&&x.cost!=null&&x.cost<=t.energy)
  .sort((a,b)=>b.cost-a.cost||a.i-b.i)[0]?.a??null;
}
export function pendingInterruptibleChannel(t){return t.status.channel?.interruptible===true&&t.status.channel.pending===true?t.status.channel:null;}
export function deadAirChoice(s,t,costFor){
 const channel=pendingInterruptibleChannel(t);if(channel)return {kind:'channel',actionId:channel.actionId??null};
 const power=highestAffordableOrdinaryPower(s,t,costFor);return power?{kind:'seal',actionId:power.id}:null;
}
export function applyDeadAir(s,source,target,choice){
 if(choice.kind==='channel'){delete target.status.channel;emit(s,'channel-cancel',source,target,{actionId:choice.actionId});return;}
 applyTaggedNegative(s,source,target,'silence',()=>{target.status.ordinarySeal={actionId:choice.actionId,sourceId:source.id,expiresAt:target.turns+1};emit(s,'seal',source,target,{actionId:choice.actionId,expiresAt:target.turns+1});});
}
export function candidateTurnEnd(s,u){
 if(u.externalEnergyGranted!==undefined)delete u.externalEnergyGranted;
 for(const key of ['insulate','ordinarySeal','frost','movementLock','iceJam'])if(u.status[key]?.expiresAt<=u.turns)delete u.status[key];
}
export function candidateKO(s,u){
 if(u.status.zeroHourSkip)emit(s,'skip-cancel-ko',find(s,u.status.zeroHourSkip.sourceId),u,{castRound:u.status.zeroHourSkip.castRound});
 if(u.externalEnergyGranted!==undefined)delete u.externalEnergyGranted;
 for(const key of ['insulate','ordinarySeal','channel','frost','movementLock','iceJam','zeroHourSkip','burn','bleed'])delete u.status[key];
}

// Follow-up resolution is explicitly tagged by call site, not inferred from damage mode.
// Existing Light is currently the only production source. Native multihit attacks do not qualify.
export function hasFollowUpOpportunity(u){
 return !!(u?.hp&&((!u.status.injurySuppressed&&u.actions.some(a=>a.followUp===true))||
 (u.status.light&&u.actions.some(a=>a.cost===0&&a.d>0&&!a.noBasicRefund))));
}
export function candidateCancelFollowup(s,source,target,packet={}){
 // Reusable #22 and future resolver hook. The caller must explicitly declare a
 // bonus packet; no inference from a native multihit, attack mode or ultimate.
 if(packet.followUp!==true)return false;
 const key=source?.status.iceJam?'iceJam':source?.status.firebreak?'firebreak':null;
 if(!key)return false;
 const jam=source.status[key];delete source.status[key];
 emit(s,'follow-up-cancel',find(s,jam.sourceId),source,{
  intendedTargetId:target?.id,sourceAction:key==='iceJam'?'ice-jam':'firebreak',
  actionId:packet.actionId??s.events.find(e=>e.type==='action'&&e.actorId===source.id)?.actionId??null,
  ...(packet.packetId?{packetId:packet.packetId}:{}),amount:packet.amount??null
 });return true;
}
// Generic pending damaging tick contract for future sources. No damage is created by
// Preserve or guessed from old burn/bleed marker objects. A source must explicitly
// provide the scheduled flag, positive amount/count and next affected activation.
const damagingTicks=(s,u)=>['burn','bleed'].flatMap(key=>{
 const effect=u.status[key];
 return effect?.scheduledTick===true&&Number.isInteger(effect.remaining)&&effect.remaining>0&&
 Number.isFinite(effect.amount)&&effect.amount>0&&Number.isInteger(effect.nextAt)&&
 !!find(s,effect.sourceId)?[{key,effect}]:[];
}).sort((a,b)=>a.effect.nextAt-b.effect.nextAt||a.key.localeCompare(b.key));
export function pendingDamageTick(s,u){
 // Preserve defers the next eligible tick only, not a separately marked source.
 const next=damagingTicks(s,u)[0];
 return next&&!next.effect.deferred?next:null;
}
export function delayDamageTick(s,source,target){
 const tick=pendingDamageTick(s,target);
 if(!tick)return false;
 tick.effect.deferred=true;
 tick.effect.nextAt=Math.max(target.turns,tick.effect.nextAt)+1;
 emit(s,'tick-deferred',source,target,{status:tick.key,remaining:tick.effect.remaining,nextAt:tick.effect.nextAt});
 return true;
}
export function resolveDamageTicks(s,u,damage){
 for(const {key,effect} of damagingTicks(s,u)){
  if(!u.hp||!s.units.some(v=>v.hp&&v.team==='hero')||!s.units.some(v=>v.hp&&v.team==='enemy'))break;
  if(effect.nextAt>u.turns)continue;
  const source=find(s,effect.sourceId);
  if(!source)continue;
  emit(s,'damage-tick',source,u,{status:key,amount:effect.amount,remainingBefore:effect.remaining});
  // Bookkeeping first so KO cleanup cannot resurrect the tick. No preserved count
  // loss until the scheduled packet resolves. Old marker-only statuses never tick.
  effect.remaining--;effect.deferred=false;effect.nextAt=u.turns+1;
  if(!effect.remaining)delete u.status[key];
  damage(s,source,u,effect.amount,'tick',{singleTarget:false,noRoute:true,noCounter:true});
 }
}
export function consumeZeroHourSkip(s,u){
 if(!u.status.zeroHourSkip)return false;
 const token=u.status.zeroHourSkip;delete u.status.zeroHourSkip;
 emit(s,'zero-hour-skip',find(s,token.sourceId),u,{overlapStun:!!u.status.stun,castRound:token.castRound});
 return true;
}
