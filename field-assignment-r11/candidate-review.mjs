// Presentation-only candidate review helpers. Never perform on the live state.
import {perform,legalTargets,previewCandidateAction,actionCost} from './engine.mjs';
const lookup=(state,id)=>[...state.units,...state.deployables].find(u=>u.id===id);
const name=(state,id)=>lookup(state,id)?.name??id;
const actionName=(state,targetId,id)=>lookup(state,targetId)?.actions?.find(a=>a.id===id)?.name??id;
export function candidateDisabledReason(state,action){
 if(legalTargets(state,action.id).length)return '';
 const actor=lookup(state,state.activeId);if(actor.id==='held-1'&&actor.status.heat===3&&action.cost>0)return 'Overheated (3/3). Use Basic to cool, or pass only when forced.';if(actor.energy<actionCost(state,action.id))return 'Not enough energy.';
 const targets=state.units.filter(u=>u.hp&&(action.target==='self'?u===actor:action.target==='other'?u.team===actor.team&&u!==actor:action.target==='ally'?u.team===actor.team:u.team!==actor.team));
 return targets.length?previewCandidateAction(state,action.id,targets[0].id).disabledReason??'No eligible target.':'No eligible target.';
}
export function candidatePlan(state,actionId,targetId,secondaryId){
 const p=previewCandidateAction(state,actionId,targetId,secondaryId);
 if(!p.legal)return {legal:false,reason:p.disabledReason,lines:[]};
 const lines=[];
 for(const e of p.effects){
  const parts=[];
  if(e.trial02&&actionId==='held-2-b')lines.push('Base '+e.trial02.replace('Gain ',name(state,state.activeId)+' gains '));
  else if(e.trial02)parts.push(e.trial02+(e.foes.length?' '+e.foes.map(id=>name(state,id)).join(', '):''));
  if(e.energy){const x=e.energy;parts.push('+'+x.grant+' EN ('+x.energyNow+'→'+x.energyAfterGrant+'); next '+x.nextStart);if(x.newlyAffordable?.length)parts.push('Enough EN for '+x.newlyAffordable.map(id=>actionName(state,e.targetId,id)).join(', ')+' (target requirements still apply)');}
  if(e.cleanse?.length)parts.push('Cleanse '+e.cleanse.map(x=>x.tag).join(', '));
  if(e.ward)parts.push('Insulate, through activation '+e.expiresAt);
  if(e.boon)parts.push('Strip '+e.boon.tag);
  if(e.deadAir)parts.push((e.deadAir.kind==='seal'?'Seal ':'Cancel ')+actionName(state,e.targetId,e.deadAir.actionId));
  if(e.heatBefore!=null)parts.push('Heat '+e.heatBefore+'→'+e.heatAfter+'/3'+(e.heatAfter===3?' · forced cooling next activation':''));
  if(e.gridCharges)parts.push('Grid: negate one hostile direct projectile packet (protects '+e.gridAllies.map(id=>name(state,id)).join(', ')+'), until own activation '+e.expiresAt);
  if(e.volleyWaves)parts.push('Three area waves '+e.volleyWaves.join('+')+'; stop on KO, never redistribute');
  if(e.charges!=null)parts.push('Stored charges '+e.charges+'/3');
  if(e.gainCharge)parts.push('+'+e.gainCharge+' charge on contact (max 3)');
  if(e.predict)parts.push('Predict '+e.predict+'; +'+e.rewardCharges+' charges if correct'+(e.stripProtection?'; strip ordinary protection':'')+(e.replaceRead?'; replace previous read':''));
  if(e.keepRead)parts.push('Keep prediction on '+name(state,e.keepRead));
  if(e.spendCharges!=null)parts.push('Spend '+e.spendCharges+' charges on commit');
  if(e.clearRead)parts.push('Clear prediction'+(e.cashRead?' (+6 damage)':''));
  if(e.igniteOnContact)parts.push('Ignite on contact: two 4-damage ticks');
  if(e.consumeFlame!=null)parts.push('Consume '+e.consumeFlame+' flame ticks; no subsequent tick');
  if(e.firebreakShield!=null)parts.push('Temporary shield '+e.firebreakShield+' through activation '+e.expiresAt);
  if(e.relight)parts.push('Relight spent flame: two ticks');
  if(e.extendFlame!=null)parts.push('Extend once to '+e.extendFlame+' ticks');
  if(e.stage!=null)parts.push('Injury tier '+e.stage);
  if(e.native!=null)parts.push('Native '+(Array.isArray(e.native)?e.native.join('+'):e.native)+' damage');
  if(e.echo!=null)parts.push('Echo '+(Array.isArray(e.echo)?e.echo.join('+'):e.echo));
  if(e.light)parts.push('Light +'+e.light);
  if(e.damage!=null)parts.push(e.damage+' '+e.mode+' damage');
  if(e.releaseAllyId)parts.push('Release '+name(state,e.releaseAllyId));
  if(e.commitThrough!=null)parts.push('Commit through activation '+e.commitThrough);
  if(e.cover!=null)parts.push('Cover '+Math.round(e.cover*100)+'% once; counter '+e.counter+' plus injury echo on surviving HP loss');
  if(e.stripPersonalShield!=null)parts.push('Strip '+e.stripPersonalShield+' personal shield');
  if(e.echoMitigationScale!=null)parts.push('Echo mitigation halved');
  if(e.suppressionExpiresAt!=null)parts.push('Suppress injury through activation '+e.suppressionExpiresAt);
  if(e.frostOnContact)parts.push('Frost on contact through activation '+e.expiresAt);
  if(e.consumeFrost)parts.push('Consume frost; block '+e.movementPowers.map(id=>actionName(state,e.targetId,id)).join(', ')+' through activation '+e.expiresAt);
  if(e.followUpsOnly)parts.push('Cancel one follow-up through activation '+e.expiresAt);
  if(e.deferredTo!=null)parts.push('Defer '+e.status+' tick '+e.amount+' to activation '+e.deferredTo+'; '+e.remaining+' remain');
  if(e.skipRound!=null)parts.push('Skip round '+e.skipRound+(e.overlapStun?' (overlaps stun)':''));
  if(e.blockedByInsulate)parts.push('Tagged effect blocked by Insulate');
  if(parts.length)lines.push(name(state,e.targetId)+': '+parts.join(' · '));
 }
 // Authoritative clone-resolved effects. Distinguish actual target from
 // original target, and HP loss from shield loss; selected attack is not committed.
 if(p.resolution){
  for(const event of p.resolution.events){
   if(event.type==='impact')lines.push(name(state,event.targetId)+': '+event.amount+(actionId==='held-2-b'?' HP lost on hit':' HP hit')+(event.followUp?' (follow-up)':'')+(event.originalTargetId&&event.originalTargetId!==event.targetId?' redirected from '+name(state,event.originalTargetId):''));
   if(actionId==='held-2-b'&&event.type==='heal'&&event.amount)lines.push(name(state,event.targetId)+' recovered '+event.amount+' HP');
   if(['release','brace-absorb','shield-absorb','shield-only-impact','guard-absorb','shield-damage','intercept','open-guard-intercept','evaded','follow-up-cancel','insulate-block','siege-grid-block'].includes(event.type))lines.push(name(state,event.targetId)+': '+event.type.replaceAll('-',' ')+(event.amount!=null?' '+event.amount:''));
  }
 }
 if(actionId==='held-2-b'&&p.resolution){
  const affected=new Set(p.resolution.events.filter(e=>e.type==='impact'||e.type==='heal').map(e=>e.targetId));
  for(const id of affected){
   const unit=lookup(state,id),change=p.resolution.changed.find(c=>c.id===id);
   if(!unit||change?.removed)continue;
   const hp=change?.hp?.after??unit.hp;
   lines.push(name(state,id)+' · This action '+unit.hp+' → '+hp+' HP (net '+(hp>unit.hp?'+':'')+(hp-unit.hp)+')');
  }
  lines.push('Later turns, including Repair, are separate.');
 }
 return {legal:true,cost:p.cost,lines};
}

// These two basics use direct target selection without a confirmation panel.
// Preview the selected action only. Do not advance the AI or reveal its choice.
export function basicRange(state,actionId,targetId){
 if(!['impulse','pulse'].includes(actionId))return '';
 const copy=structuredClone(state),before=lookup(state,targetId);
 const result=perform(copy,actionId,targetId);
 if(!result.ok||!before)return '';
 const after=lookup(copy,targetId);
 if(!after)return 'Removed';
 return before.hp+'→'+after.hp+' HP';
}
