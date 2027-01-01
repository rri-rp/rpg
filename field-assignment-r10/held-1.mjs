// #26 provisional neutral mechanics fixture. No private art or roster mapping.
const id='held-1';
const action=(slot,name,cost,target,description,extra={})=>({id:id+'-'+slot,name,cost,target,description,...extra});
export const held1Seed=Object.freeze([id,'Held slot 1','hero',104,6]);
export const held1Actions=Object.freeze([
 action('b','Twin Autocannons',0,'hostile','Area 6 primary and 5 lowest-HP other foe; solo projectile 8. Clears heat.',{d:6,mode:'area'}),
 action('s1','Hunter Pair',2,'foe','Area 10 primary and 9 lowest-HP other foe; solo projectile 13. Adds 1 heat.',{d:10,mode:'area'}),
 action('s2','Breach Array',3,'foe','Strip up to 14 personal shield then projectile 15, or 19 if no personal shield at commit. Adds 1 heat.',{d:15,mode:'projectile'}),
 action('s3','Grid',4,'self','Negate next hostile single-target projectile packet against an ally until your next activation. Adds 1 heat.'),
 action('s4','Vent',5,'foe','Requires 1–2 heat. Projectile 17 + 6 per heat, then clear heat.',{d:17,mode:'projectile'}),
 action('u','Total Protocol',10,'self','Three area waves of 7 per living foe; no redistribution. Sets heat to 3.',{d:21,mode:'area',ultimate:true})
]);
const alive=u=>u?.hp>0;
const foes=(s,u)=>s.units.filter(v=>alive(v)&&v.team!==u.team).sort((a,b)=>(a.slot??0)-(b.slot??0));
const secondary=(s,u,t)=>foes(s,u).filter(v=>v!==t).sort((a,b)=>a.hp-b.hp||(a.slot??0)-(b.slot??0))[0];
export const held1Heat=u=>u.status.heat??0;
const emit=(s,type,a,t,extra={})=>s.events.push({type,actorId:a?.id,targetId:t?.id,...extra});
const terminal=s=>!s.units.some(v=>v.hp&&v.team==='hero')||!s.units.some(v=>v.hp&&v.team==='enemy');
export function held1ActorAllowed(s,u,a){
 if(u.id!==id)return true;
 const heat=held1Heat(u);
 if(heat===3&&a.cost>0)return false;
 if(a.id===id+'-s4')return heat===1||heat===2;
 if(a.id===id+'-s3')return !u.status.siegeGrid;
 return true;
}
export function held1TargetAllowed(s,u,a,t){
 if(u.id!==id)return true;
 if(a.id===id+'-u')return foes(s,u).length>0;
 return true;
}
export function held1IsSplit(s,u,a,t){
 return u.id===id&&[id+'-b',id+'-s1'].includes(a.id)&&!t?.kind&&foes(s,u).length>1;
}
function setHeat(s,u,value){
 const before=held1Heat(u);
 if(value===0)delete u.status.heat;else u.status.heat=value;
 if(before!==value)emit(s,'heat-change',u,u,{before,heat:value});
}
export function held1TurnStart(s,u){
 if(u.id!==id||!u.status.siegeGrid)return;
 delete u.status.siegeGrid;emit(s,'grid-expire',u,u);
}
export function held1KO(s,u){if(u.id===id){delete u.status.heat;delete u.status.siegeGrid;}}
export function held1Intercept(s,a,t,mode,options){
 if(mode!=='projectile'||options.singleTarget===false||t.kind||a.team===t.team)return false;
 const owner=s.units.find(v=>alive(v)&&v.team===t.team&&v.status.siegeGrid);
 if(!owner)return false;
 delete owner.status.siegeGrid;
 emit(s,'siege-grid-block',owner,t,{attackerId:a.id,packetId:options.packetId??null,charges:0});
 return true;
}
const areaOpts={singleTarget:false,noRoute:true,noCounter:true,volleyEvade:true};
export function executeHeld1(s,u,t,a,before,{damage,getContinuationTarget,routeContext}){
 const heat=held1Heat(u);
 if([id+'-s1',id+'-s2',id+'-s3'].includes(a.id))setHeat(s,u,heat+1);
 if([id+'-b',id+'-s4'].includes(a.id))setHeat(s,u,0);
 if(a.id===id+'-u')setHeat(s,u,3);
 switch(a.id){
  case id+'-b':
  case id+'-s1': {
   const basic=a.id===id+'-b';
   const other=held1IsSplit(s,u,a,t)?secondary(s,u,t):null;
   const mode=other?'area':'projectile';
   const amount=t.kind?6:other?(basic?6:10):(basic?8:13);
   if(other)emit(s,'area',u,u,{targetIds:[t.id,other.id]});
   const r=damage(s,u,t,amount,mode,{...(other?areaOpts:{}),packetId:'volley-primary'});
   if(other&&alive(other)&&alive(u)&&!terminal(s))damage(s,u,other,basic?5:9,'area',{...areaOpts,packetId:'volley-secondary'});
   const target=getContinuationTarget?.(t,r)??r.target;
   if(basic&&before.light&&!t.kind&&!target?.kind&&alive(t)&&alive(target)&&alive(u)&&r.contact&&!terminal(s)){
    const bonus=Math.max(1,Math.floor(amount/2));
    damage(s,u,target,bonus,other?'area':'echo',{...(other?{singleTarget:false,noRoute:true,noCounter:true}:{noRoute:true,noCounter:!routeContext,routeContinuation:true}),followUp:true,packetId:'light'});
   }
   break;
  }
  case id+'-s2': {
   const shielded=(t.shield??0)>0;
   damage(s,u,t,shielded?15:19,'projectile',{shieldOnly:14,packetId:'breach'});
   break;
  }
  case id+'-s3':
   u.status.siegeGrid={charges:1,expiresAt:u.turns+1};
   emit(s,'siege-grid',u,u,{charges:1,expiresAt:u.turns+1});break;
  case id+'-s4':
   damage(s,u,t,17+6*heat,'projectile',{packetId:'vent'});break;
  case id+'-u': {
   // Snapshot personnel only. Surviving units in subsequent waves retain original slot.
   const targets=foes(s,u);
   emit(s,'area',u,u,{targetIds:targets.map(v=>v.id),waves:3});
   for(let wave=1;wave<=3&&!terminal(s)&&alive(u);wave++){
    emit(s,'volley-wave',u,u,{wave,targetIds:targets.filter(alive).map(v=>v.id)});
    for(const v of targets){
     if(terminal(s)||!alive(u))break;
     if(alive(v))damage(s,u,v,7,'area',{...areaOpts,packetId:'total-wave-'+wave});
    }
   }
   break;
  }
 }
}
export function held1Preview(s,u,t,a){
 const heat=held1Heat(u),targetIds=foes(s,u).map(v=>v.id);
 const forecast=a.id===id+'-u'?3:[id+'-b',id+'-s4'].includes(a.id)?0:Math.min(3,heat+1);
 let effects=[{targetId:u.id,heatBefore:heat,heatAfter:forecast}];
 let disabledReason=heat===3&&a.cost?'Overheated (3/3). Use Basic to cool, or pass only when forced.':'Choose a living eligible target.';
 switch(a.id){
  case id+'-b':
  case id+'-s1':{
   const basic=a.id===id+'-b',other=held1IsSplit(s,u,a,t)?secondary(s,u,t):null,damage=t.kind?6:other?(basic?6:10):(basic?8:13);
   effects.push({targetId:t.id,damage,mode:other?'area':'projectile',light:!t.kind&&basic&&u.status.light?Math.floor(damage/2):0});
   if(other)effects.push({targetId:other.id,damage:basic?5:9,mode:'area'});
   break;
  }
  case id+'-s2':effects.push({targetId:t.id,stripPersonalShield:14,damage:t.shield>0?15:19,mode:'projectile'});break;
  case id+'-s3':
   effects.push({targetId:u.id,gridCharges:1,gridAllies:s.units.filter(v=>alive(v)&&v.team===u.team).map(v=>v.id),expiresAt:u.turns+1});
   if(u.status.siegeGrid&&heat!==3)disabledReason='Grid already armed.';
   break;
  case id+'-s4':
   effects.push({targetId:t.id,damage:17+6*heat,mode:'projectile'});
   if(heat===0)disabledReason='Vent requires 1–2 heat.';
   break;
  case id+'-u':effects.push(...targetIds.map(targetId=>({targetId,volleyWaves:[7,7,7],mode:'area'})));break;
 }
 return {effects,disabledReason};
}
