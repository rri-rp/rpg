// #23 staged neutral form. Prediction is public, resolved only by a committed action.
const id='held-15';
const action=(slot,name,cost,target,description,extra={})=>({id:id+'-'+slot,name,cost,target,description,...extra});
export const held15Seed=Object.freeze([id,'Held slot 15','hero',86,10]);
export const held15Actions=Object.freeze([
 action('b','Probe',0,'hostile','Melee 8. Gain one charge on contact; constructs receive base damage only.',{d:8,mode:'melee'}),
 action('s1','Call Attack',2,'foe','Direct 12; predict offense on the living foe struck. A correct read adds two charges.',{d:12,mode:'direct'}),
 action('s2','Call Bluff',3,'foe','Direct 14; predict utility. Correct read adds two charges and removes ordinary protection.',{d:14,mode:'direct'}),
 action('s3','Switchback',4,'foe','Requires a live read. Direct 22 against another foe and one charge on contact; keep the read. Solo: direct 18, clear read.',{d:22,mode:'direct'}),
 action('s4','Break Point',5,'foe','Melee 16 plus 6 per charge. Spend all charges on commit, even on a miss.',{d:16,mode:'melee'}),
 action('u','Double Down',10,'foe','Direct 26 plus 5 per charge, plus 6 if the read is on this foe. Clear read and charges.',{d:26,mode:'direct',ultimate:true})
]);
const find=(s,id)=>s.units.find(u=>u.id===id);
const foes=(s,u)=>s.units.filter(v=>v.hp&&v.team!==u.team);
const emit=(s,type,a,t,more={})=>s.events.push({type,actorId:a?.id,targetId:t?.id,...more});
export const held15Charges=u=>u.status.predictionCharges??0;
function charge(s,u,n,reason){
 if(!u.hp)return;
 const old=held15Charges(u),next=Math.min(3,old+n);
 if(next)u.status.predictionCharges=next;else delete u.status.predictionCharges;
 emit(s,n<0?'prediction-spent':'prediction-charge',u,u,{before:old,after:next,amount:next-old,requested:n,reason});
}
function clearRead(s,u,reason){
 const read=u.status.predictionRead;
 if(!read)return null;
 const target=find(s,read.targetId);
 if(target?.status.predictedBy?.ownerId===u.id)delete target.status.predictedBy;
 delete u.status.predictionRead;
 emit(s,'prediction-clear',u,target,{prediction:read.kind,reason});
 return read;
}
function liveRead(s,u){
 const r=u.status.predictionRead,t=find(s,r?.targetId);
 return t?.hp&&t.team!==u.team?r:null;
}
function placeRead(s,u,t,kind){
 if(!u.hp||!t?.hp||t.kind||t.team===u.team)return;
 u.status.predictionRead={targetId:t.id,kind};
 t.status.predictedBy={ownerId:u.id,kind};
 emit(s,'prediction-set',u,t,{prediction:kind});
}
export function held15TargetAllowed(s,u,a,t){
 if(u.id!==id)return true;
 if(a.id===id+'-s3'){
  const read=liveRead(s,u);
  return !!read&&(foes(s,u).length===1?t.id===read.targetId:t.id!==read.targetId);
 }
 return a.id!==id+'-s4'||held15Charges(u)>0;
}
export function executeHeld15(s,u,t,a,before,{damage}){
 const c=held15Charges(u),read=liveRead(s,u),slot=a.id.slice(id.length+1);
 let amount=a.d;
 if(slot==='s1'||slot==='s2')clearRead(s,u,'replace');
 if(slot==='s3'&&foes(s,u).length===1){amount=18;clearRead(s,u,'solo-switchback');}
 if(slot==='s4'){amount=16+6*c;charge(s,u,-c,'break-point');}
 if(slot==='u'){amount=26+5*c+(read?.targetId===t.id?6:0);charge(s,u,-c,'double-down');clearRead(s,u,'double-down');}
 const hit=damage(s,u,t,amount,a.mode,{packetId:a.id});
 // No special effects attach to constructs; one basic Light echo is allowed.
 const contact=hit.contact&&hit.target===t&&!t.kind;
 if(slot==='b'&&contact)charge(s,u,1,'probe');
 if(slot==='s3'&&amount===22&&contact)charge(s,u,1,'switchback');
 if((slot==='s1'||slot==='s2')&&hit.contact&&hit.target?.hp&&!hit.target.kind)placeRead(s,u,hit.target,slot==='s1'?'offense':'utility');
 if(slot==='b'&&before.light&&u.hp&&contact&&t.hp&&foes(s,u).length)damage(s,u,t,4,'echo',{followUp:true,noRoute:true,routeContinuation:true,packetId:'light'});
}
// Classify commitment from the actual canonical definition, not whether it hits.
// Delayed effects/counters/ticks never create a new action event.
export function held15TurnEnd(s,actor){
 const marker=actor.status.predictedBy;
 if(!marker)return;
 const owner=find(s,marker.ownerId),read=owner&&liveRead(s,owner);
 if(!owner?.hp||read?.targetId!==actor.id){delete actor.status.predictedBy;return;}
 const committed=s.events.find(e=>e.type==='action'&&e.actorId===actor.id);
 const a=committed&&actor.actions.find(x=>x.id===committed.actionId);
 if(!actor.hp||!a||s.events.some(e=>e.type==='action-cancel'&&e.actorId===actor.id)){
  clearRead(s,owner,'void');return;
 }
 const kind=(a.d>0||a.hostileDamage===true)?'offense':'utility';
 const correct=kind===read.kind;
 emit(s,'prediction-resolved',owner,actor,{prediction:read.kind,actual:kind,correct,actionId:a.id});
 clearRead(s,owner,correct?'correct':'wrong');
 if(correct){
  charge(s,owner,2,'correct-read');
  if(kind==='utility'&&actor.status.protection){
   delete actor.status.protection;
   emit(s,'boon-stripped',owner,actor,{boon:'ordinary-protection'});
  }
 }
}
export function held15KO(s,u){
 if(u.status.predictionRead)clearRead(s,u,'owner-ko');
 delete u.status.predictionCharges;
 const marker=u.status.predictedBy,owner=find(s,marker?.ownerId);
 if(owner?.status.predictionRead?.targetId===u.id)clearRead(s,owner,'target-ko');
 delete u.status.predictedBy;
}
export function held15Preview(s,u,t,a){
 const c=held15Charges(u),r=liveRead(s,u),slot=a.id.slice(id.length+1);
 const p={targetId:t.id,mode:a.mode,damage:a.d,charges:c};
 let disabledReason='Choose a living eligible foe.';
 if(slot==='b'){
  p.gainCharge=t.kind?0:1;p.light=!t.kind&&u.status.light?4:0;
 }else if(['s1','s2'].includes(slot)){
  p.predict=slot==='s1'?'offense':'utility';p.rewardCharges=2;p.stripProtection=slot==='s2';p.replaceRead=!!r;
 }else if(slot==='s3'){
  if(!r)disabledReason='Requires a live prediction.';
  else if(foes(s,u).length===1){p.damage=18;p.clearRead=true;}
  else {p.gainCharge=1;p.keepRead=r.targetId;disabledReason='Choose a different living foe than the predicted opponent.';}
 }else if(slot==='s4'){
  p.damage=16+6*c;p.spendCharges=c;disabledReason=c?'Choose a living foe.':'Requires at least one stored charge.';
 }else if(slot==='u'){
  p.damage=26+5*c+(r?.targetId===t.id?6:0);p.spendCharges=c;p.clearRead=!!r;p.cashRead=r?.targetId===t.id;
 }
 return {effects:[p],disabledReason};
}
