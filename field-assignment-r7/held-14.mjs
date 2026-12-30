// #24 staged neutral form. Flame resources use the shared removable scheduled burn.
import {applyTaggedNegative} from './candidate-status.mjs';
const id='held-14';
const action=(slot,name,cost,target,description,extra={})=>({id:id+'-'+slot,name,cost,target,description,...extra});
export const held14Seed=Object.freeze([id,'Held slot 14','hero',78,11]);
export const held14Actions=Object.freeze([
 action('b','Pilot Light',0,'hostile','Projectile 6; ignite living foe on contact (two 4-damage activation ticks).',{d:6,mode:'projectile'}),
 action('s1','Fan',2,'foe','Choose a burning foe and adjacent living unlit foe. Area 6 to both, ignite the neighbor.',{d:6,mode:'area'}),
 action('s2','Firebreak',3,'foe','Consume flame; cancel one enemy follow-up through its next activation. Shield lowest HP fraction ally for 4 per remaining tick.'),
 action('s3','Flashover',4,'foe','Consume flame: direct 12 + 4 per remaining tick immediately.',{d:12,mode:'direct'}),
 action('s4','Backburn',5,'foe','Relight a still-spent foe; extend all other eligible flames once. Or choose an extendable burning foe.'),
 action('u','Green Watch',10,'self','Area 14 to all foes; +4 once to each already burning. Ignite survivors.',{d:14,mode:'area',ultimate:true})
]);
const foes=(s,u)=>s.units.filter(v=>v.hp&&v.team!==u.team).sort((a,b)=>(a.slot??0)-(b.slot??0));
const allies=(s,u)=>s.units.filter(v=>v.hp&&v.team===u.team);
const emit=(s,type,a,t,more={})=>s.events.push({type,actorId:a?.id,targetId:t?.id,...more});
const burning=(u,t)=>t?.status.burn?.sourceId===u.id&&t.status.burn.scheduledTick&&t.status.burn.remaining>0?t.status.burn:null;
const spent=(u,t)=>t?.status.flameSpent?.sourceId===u.id&&t.status.flameSpent.expiresAt>=u.turns&&!burning(u,t);
const extendable=(u,t)=>!!burning(u,t)&&!burning(u,t).extended&&burning(u,t).remaining<3;
const lowest=(s,u)=>allies(s,u).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||(a.slot??0)-(b.slot??0))[0];
const terminal=s=>!s.units.some(v=>v.hp&&v.team==='hero')||!s.units.some(v=>v.hp&&v.team==='enemy');
export function held14Secondaries(s,u,t){
 if(u?.id!==id||!t?.hp||!burning(u,t))return [];
 return foes(s,u).filter(v=>v!==t&&Math.abs(v.slot-t.slot)===1&&!v.status.burn).map(v=>v.id);
}
export function held14TargetAllowed(s,u,a,t){
 if(u.id!==id)return true;
 if(a.id===id+'-s1')return held14Secondaries(s,u,t).length>0;
 if(a.id===id+'-s2'||a.id===id+'-s3')return !!burning(u,t);
 if(a.id===id+'-s4')return foes(s,u).some(v=>spent(u,v))?!!spent(u,t):extendable(u,t);
 if(a.id===id+'-u')return foes(s,u).length>0;
 return true;
}
function ignite(s,u,t){
 if(!u.hp||!t?.hp||t.kind||t.team===u.team)return false;
 const prior=burning(u,t);
 return applyTaggedNegative(s,u,t,'burn',()=>{
  t.status.burn={sourceId:u.id,scheduledTick:true,amount:4,remaining:2,nextAt:prior?.nextAt??(t.turns+1),extended:!!prior?.extended,deferred:!!prior?.deferred};
  if(t.status.flameSpent?.sourceId===u.id)delete t.status.flameSpent;
  emit(s,'flame-ignite',u,t,{remaining:2,extended:!!prior?.extended,nextAt:t.status.burn.nextAt});
 });
}
function consume(s,u,t){
 const n=burning(u,t).remaining;delete t.status.burn;
 t.status.flameSpent={sourceId:u.id,expiresAt:u.turns+1};
 emit(s,'flame-consume',u,t,{remaining:n,spentExpiresAt:u.turns+1});
 return n;
}
function shield(s,u,t,n){
 t.status.firebreakShield={sourceId:u.id,hp:n,expiresAt:t.turns+1};
 emit(s,'firebreak-shield',u,t,{amount:n,expiresAt:t.turns+1});
}
export function held14Absorb(s,a,t,n){
 const sh=t.status.firebreakShield;
 if(!sh||n<=0)return n;
 const amount=Math.min(n,sh.hp);sh.hp-=amount;t.incomingDamage=true;
 emit(s,'shield',s.units.find(v=>v.id===sh.sourceId),t,{amount,pool:'firebreak'});
 if(!sh.hp)delete t.status.firebreakShield;
 return n-amount;
}
export function executeHeld14(s,u,t,a,before,{damage,secondary,getContinuationTarget,routeContext}){
 switch(a.id){
  case id+'-b':{
   const r=damage(s,u,t,6,'projectile',{packetId:'pilot-light'});
   if(r.contact&&r.target?.hp&&!r.target.kind)ignite(s,u,r.target);
   const target=getContinuationTarget?.(t,r)??r.target;
   if(before.light&&u.hp&&t.hp&&target?.hp&&!t.kind&&!target.kind&&r.contact&&!terminal(s))damage(s,u,target,3,'echo',{followUp:true,noRoute:true,noCounter:!routeContext,routeContinuation:true,packetId:'light'});
   break;
  }
  case id+'-s1':
   emit(s,'area',u,u,{targetIds:[t.id,secondary.id],secondaryId:secondary.id});
   damage(s,u,t,6,'area',{singleTarget:false,noRoute:true,noCounter:true,packetId:'fan-primary'});
   if(u.hp&&secondary.hp&&!terminal(s)){
    const r=damage(s,u,secondary,6,'area',{singleTarget:false,noRoute:true,noCounter:true,packetId:'fan-neighbor'});
    if(r.contact&&secondary.hp)ignite(s,u,secondary);
   }
   break;
  case id+'-s2':{
   const n=consume(s,u,t),ally=lowest(s,u);
   // Follow-up lock is voluntary conversion, not hard control, and affects one tagged bonus packet.
   t.status.firebreak={sourceId:u.id,expiresAt:t.turns+1};
   emit(s,'firebreak-lock',u,t,{expiresAt:t.turns+1});
   shield(s,u,ally,4*n);break;
  }
  case id+'-s3':{
   const n=consume(s,u,t);
   damage(s,u,t,12+4*n,'direct',{packetId:'flashover'});break;
  }
  case id+'-s4':{
   const relit=!!spent(u,t);
   if(relit){ignite(s,u,t);}
   for(const v of foes(s,u)){
    if(v===t&&relit||!extendable(u,v))continue;
    const flame=burning(u,v);flame.remaining++;flame.extended=true;
    emit(s,'flame-extend',u,v,{remaining:flame.remaining,extended:true,nextAt:flame.nextAt});
   }
   break;
  }
  case id+'-u':{
   const targets=foes(s,u).map(v=>({v,lit:!!burning(u,v)}));
   emit(s,'area',u,u,{targetIds:targets.map(x=>x.v.id)});
   for(const {v,lit} of targets){if(!u.hp||terminal(s))break;if(!v.hp)continue;
    const r=damage(s,u,v,14+(lit?4:0),'area',{singleTarget:false,noRoute:true,noCounter:true,packetId:'green-watch'});
    if(r.contact&&v.hp)ignite(s,u,v);
   }
   break;
  }
 }
}
export function held14TurnEnd(s,u){
 if(u.status.firebreak?.expiresAt<=u.turns)delete u.status.firebreak;
 if(u.status.firebreakShield?.expiresAt<=u.turns)delete u.status.firebreakShield;
 if(u.id===id)for(const v of s.units)if(v.status.flameSpent?.sourceId===id&&v.status.flameSpent.expiresAt<=u.turns)delete v.status.flameSpent;
}
export function held14KO(s,u){
 for(const key of ['firebreak','firebreakShield','flameSpent'])delete u.status[key];
 if(u.id===id)for(const v of s.units)for(const key of ['burn','firebreak','firebreakShield','flameSpent'])if(v.status[key]?.sourceId===id)delete v.status[key];
}
export function held14Preview(s,u,t,a,secondary){
 const f=burning(u,t),n=f?.remaining??0;
 let effects=[],disabledReason='Choose a living eligible foe.';
 switch(a.id){
  case id+'-b':effects=[{targetId:t.id,damage:6,mode:'projectile',igniteOnContact:!t.kind,light:!t.kind&&u.status.light?3:0}];break;
  case id+'-s1':
   disabledReason='Requires a burning foe and a living adjacent unlit foe; gaps cannot be crossed.';
   effects=[{targetId:t.id,damage:6,mode:'area'},...(secondary?[{targetId:secondary.id,damage:6,mode:'area',igniteOnContact:true}]:[])];break;
  case id+'-s2':{
   const ally=lowest(s,u);disabledReason='Requires an active flame.';
   effects=[{targetId:t.id,consumeFlame:n,followUpsOnly:true,expiresAt:t.turns+1},{targetId:ally.id,firebreakShield:4*n,expiresAt:ally.turns+1}];break;
  }
  case id+'-s3':disabledReason='Requires an active flame.';effects=[{targetId:t.id,consumeFlame:n,damage:12+4*n,mode:'direct'}];break;
  case id+'-s4':{
   disabledReason='Requires a still-spent foe or an extendable active flame. Select spent first if one exists.';
   const relit=!!spent(u,t);effects=[...(relit?[{targetId:t.id,relight:true}]:[]),...foes(s,u).filter(v=>(v!==t||!relit)&&extendable(u,v)).map(v=>({targetId:v.id,extendFlame:burning(u,v).remaining+1}))];break;
  }
  case id+'-u':effects=foes(s,u).map(v=>({targetId:v.id,damage:14+(burning(u,v)?4:0),mode:'area',igniteOnContact:true}));break;
 }
 return {effects,disabledReason};
}
