// #21 isolated held slot, no HR permission, no art, no private identity.
import {externalGrantCapacity,grantExternalEnergy,grantPreview,removableNegatives,cleanseTaggedNegatives,applyInsulate,firstDispellableBoon,stripOneBoon,deadAirChoice,applyDeadAir} from './candidate-status.mjs';
const id='held-10';
const action=(slot,name,cost,target,description,extra={})=>({id:id+'-'+slot,name,cost,target,description,...extra});
export const held10Seed=Object.freeze([id,'Held slot 10','hero',68,13]);
export const held10Actions=Object.freeze([
 action('b','Soundcheck',0,'other','Grant 1 EN to another ally, no refund.',{noBasicRefund:true}),
 action('s1','Reset',2,'ally','Cleanse tagged removable negatives only.'),
 action('s2','Insulate',3,'ally','Reject next tagged negative; expires after two recipient activations.'),
 action('s3','Distortion',4,'foe','Strip one dispellable boon, never shields or constructs.'),
 action('s4','Dead Air',5,'foe','Cancel pending interruptible channel; else seal most expensive affordable ordinary power.'),
 action('u','Live Broadcast',10,'self','Cleanse squad; other allies gain up to 2 EN.',{ultimate:true})
]);
const team=(s,u)=>s.units.filter(v=>v.hp>0&&v.team===u.team).sort((a,b)=>(a.slot??0)-(b.slot??0));
export function held10TargetAllowed(s,u,a,t,costFor){
 if(u.id!==id)return true;
 switch(a.id){
  case id+'-b':return !u.status.clinch&&t.id!==u.id&&externalGrantCapacity(t)>0;
  case id+'-s1':return removableNegatives(s,t).length>0;
  case id+'-s2':return !t.status.insulate||t.status.insulate.expiresAt<t.turns+2;
  case id+'-s3':return !!firstDispellableBoon(t);
  case id+'-s4':return !!deadAirChoice(s,t,costFor);
  case id+'-u':return team(s,u).some(v=>removableNegatives(s,v).length>0||(v.id!==u.id&&externalGrantCapacity(v)>0));
  default:return false;
 }
}
export function held10PassAllowed(s,u){return u.id===id&&(!!u.status.clinch||team(s,u).filter(v=>v.id!==u.id).every(v=>externalGrantCapacity(v)===0));}
export function executeHeld10(s,u,t,a,costFor){
 switch(a.id){
  case id+'-b':grantExternalEnergy(s,u,t,1);break;
  case id+'-s1':cleanseTaggedNegatives(s,u,t);break;
  case id+'-s2':applyInsulate(s,u,t);break;
  case id+'-s3':stripOneBoon(s,u,t);break;
  case id+'-s4':applyDeadAir(s,u,t,deadAirChoice(s,t,costFor));break;
  case id+'-u':for(const v of team(s,u))cleanseTaggedNegatives(s,u,v);for(const v of team(s,u))if(v.id!==u.id)grantExternalEnergy(s,u,v,2);break;
 }
}
export function held10Preview(s,u,t,a,costFor){
 switch(a.id){
  case id+'-b':return {effects:[{targetId:t.id,energy:grantPreview(t,1,costFor)}],disabledReason:'Recipient is self, capped, or has received the interval grant maximum.'};
  case id+'-s1':return {effects:[{targetId:t.id,cleanse:removableNegatives(s,t)}],disabledReason:'No removable tagged negatives.'};
  case id+'-s2':return {effects:[{targetId:t.id,ward:'insulate',expiresAt:t.turns+2}],disabledReason:'An equal or longer ward already covers the next two activations.'};
  case id+'-s3':return {effects:[{targetId:t.id,boon:firstDispellableBoon(t)}],disabledReason:'No dispellable boon; shields and constructs are excluded.'};
  case id+'-s4':return {effects:[{targetId:t.id,deadAir:deadAirChoice(s,t,costFor),blockedByInsulate:!!t.status.insulate}],disabledReason:'No interruptible pending channel or affordable unlocked ordinary power.'};
  case id+'-u':return {effects:team(s,u).map(v=>({targetId:v.id,cleanse:removableNegatives(s,v),...(v.id===u.id?{}:{energy:grantPreview(v,2,costFor)})})),disabledReason:'Squad has no removable tagged negatives or remaining grant capacity.'};
 }
 return {effects:[],disabledReason:'Unknown candidate action.'};
}
