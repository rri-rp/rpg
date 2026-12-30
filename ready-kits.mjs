import {held14Absorb} from './held-14.mjs';
import {applyTaggedNegative} from './candidate-status.mjs';
import {applyInitiativeModifier} from './combat-initiative.mjs';
// Staging fixtures only. Dec 17 working kits, NOT final balance / art / release.
// Numeric HP and initiative for sequencing are provisional; Rook HP inherited from draft;
// documented mechanics are fixed-position projections, no geometry or free movement.
const action=(id,name,cost,target,description,extras={})=>({id,name,cost,target,description,...extras});
const direct=(id,name,cost,d,mode='melee',target='hostile',desc=name)=>action(id,name,cost,target,desc,{d,mode});
export const readyKits={
 rook:[
  direct('spatial-bolt','Spatial Bolt',0,6,'projectile','hostile','Light hostile projectile.'),
  action('reserve','Reserve',3,'self','One persistent medical station. Restores 2 HP per round or 4 when attended.'),
  action('castle','Castle',3,'other','Restore 10 HP and evade the next direct attack until the recipient finishes its next activation.'),
  action('triage','Triage',4,'ally','Restore 18 HP and reduce incoming damage 20% through recipient next activation.'),
  action('stabilize','Stabilize',5,'other','Prevent the next direct lethal enemy hit through recipient next activation; leave 1 HP.'),
  action('checkmate','Checkmate',10,'self','Return eligible allies at the start of the following round. Requires approved encounter return policy.')
 ],
 tensile:[
  direct('elastic-chain','Elastic Chain',0,7,'melee','hostile','Successive basics: 7, 8, 12. Other actions or hard control reset.'),
  action('harden','Harden',2,'self','30% mitigation through own next activation. Strengthens Smash.'),
  direct('smash','Smash',4,28,'melee','foe','28 damage (32 hardened) and next-round initiative −2.'),
  action('tensile-bulwark','Bulwark',4,'other','Redirect two hostile direct hits on the chosen ally to Tensile, reducing intercepted damage 45%. Ends at next own activation.'),
  action('rebound','Rebound',3,'self','Counter the first surviving direct damaging hit for 12.'),
  action('full-tension','Full Tension',10,'self','Build charges from Chain, Smash and interceptions; discharge after two subsequent activations.')
 ],
 bastion:[
  direct('shield-ram','Shield Ram',0,6,'melee','hostile','6 damage; no shield-layer cost.'),
  action('lend','Lend',2,'other','Commit a full layer for 20 temporary ally shield through their next two activations.'),
  action('interpose','Interpose',3,'other','15 temporary ally shield plus one stun or initiative-delay block through their next activation.'),
  action('screen','Screen',4,'self','Commit a layer to one independent 60 HP panel that blocks hostile ranged direct attacks.'),
  action('reconstruct','Reconstruct',4,'self','Restore up to two uncommitted damaged or depleted layers.'),
  action('full-coverage','Full Coverage',10,'self','Commit all full layers to a team pool of 25 per layer. 30% direct/area mitigation while pool remains; only basic available.')
 ]
};
export const readySeed=[
 ['rook','Rook','hero',95,8],
 ['tensile','Tensile','hero',135,7],
 ['bastion','Bastion','hero',115,6]
];
const find=(s,id)=>s.units.find(u=>u.id===id)||s.deployables.find(d=>d.id===id);
const living=u=>u&&u.hp>0;
const units=s=>s.units.filter(living);
const team=(s,u)=>units(s).filter(v=>v.team===u.team);
const isDirect=mode=>['melee','projectile','echo','counter','direct'].includes(mode);
const isHostile=(a,t)=>a&&a.team!==t.team;
const expiresAt=(t,turns=1)=>t.turns+turns;
const event=(s,type,a,t,extra={})=>s.events.push({type,actorId:a?.id,targetId:t?.id,...extra});
const ownStation=(s,u)=>s.deployables.find(d=>d.ownerId===u.id&&d.kind==='medical-station');
const ownScreen=(s,u)=>s.deployables.find(d=>d.ownerId===u.id&&d.kind==='bastion-screen');
const owner=(s,e)=>find(s,e?.ownerId);
const layers=u=>u.layers||[];
const freeLayers=u=>layers(u).filter(l=>!l.effect&&l.hp===20);
const repairLayers=u=>layers(u).filter(l=>!l.effect&&l.hp<20);
const syncLayers=u=>{if(u.layers)u.shield=layers(u).reduce((n,l)=>n+l.hp,0)};
const release=(s,ownerId,layerIds)=>{
 const u=find(s,ownerId);
 for(const l of layers(u||{}))if(layerIds.includes(l.id)){l.effect=null;l.hp=0;}
 if(u)syncLayers(u);
};
const commit=(u,ls,effect)=>{for(const l of ls){l.hp=0;l.effect=effect;}syncLayers(u);return ls.map(l=>l.id)};
const removeShield=(s,t)=>{
 const sh=t.status.bastionShield;
 if(!sh)return;
 if(sh.layerIds?.length)release(s,sh.ownerId,sh.layerIds);
 delete t.status.bastionShield;
};
const releaseCoverage=(s,u)=>{
 const c=u.status.coverage;if(!c)return;
 release(s,u.id,c.layerIds);delete u.status.coverage;
};
const addCharge=(s,u,n)=>{
 if(!u.status.tension)return;
 u.status.tension.charge=Math.min(4,u.status.tension.charge+n);
 event(s,'tension-charge',u,u,{amount:u.status.tension.charge});
};
function presentConstruct(s,u,kind,hp,data={}){
 const id=kind+'-'+(++s.serial),d={id,kind,name:kind==='medical-station'?'Reserve Medical Station':'Bastion Screen',team:u.team,ownerId:u.id,targetId:u.id,maxHp:hp,hp,status:{},...data};
 s.deployables.push(d);event(s,'deploy',u,d,{assignedTo:u.id});return d;
}
export function readyInit(s){
 for(const u of s.units)if(u.id==='bastion'){u.layers=Array.from({length:4},(_,id)=>({id,hp:20,effect:null}));u.shield=80;u.maxShield=80;u.personalDamaged=false;}
}
export function readyActorAllowed(s,u,a){
 if(u.status.coverage&&a.cost)return false;
 if(u.id==='bastion'){
  if(['lend','screen','full-coverage'].includes(a.id)&&!freeLayers(u).length)return false;
  if(a.id==='screen'&&ownScreen(s,u))return false; // one panel, no ambiguous replacement
  if(a.id==='reconstruct'&&!repairLayers(u).length)return false;
 }
 if(a.id==='reserve'&&u.status.checkmate)return false;
 if(a.id==='checkmate'&&(!s.checkmatePolicy||s.checkmatePolicy!=='single-return-fixture'||u.status.checkmate))return false;
 if(a.id==='full-tension'&&u.status.tension)return false;
 return true;
}
export function readyTargetAllowed(s,u,a,t){
 if(a.id==='lend')return !t.status.bastionShield||(!t.status.bastionShield.layerIds?.length&&t.status.bastionShield.hp<20);
 if(a.id==='stabilize')return !t.status.stabilize||t.status.stabilize.ownerId===u.id;
 return true;
}
// Select first redirect/interceptor, then mitigation and pools. One redirection only:
// no routing chain into another panel/Bulwark. Existing Protocol guard can still absorb
// eligible projectile on actual recipient, but construct-direct hits bypass it.
export function readyRoute(s,a,t,n,mode,options={}){
 const directHit=!options.noRoute&&options.singleTarget!==false&&isHostile(a,t)&&isDirect(mode)&&!t.kind&&n>0;
 if(!directHit)return {target:t,amount:n,evaded:false};
 if(t.status.castle&&living(owner(s,t.status.castle))){
  delete t.status.castle;event(s,'evaded',a,t,{amount:n,source:'castle'});
  return {target:t,amount:0,evaded:true};
 }
 if(mode==='projectile'){
  const d=s.deployables.find(d=>d.team===t.team&&d.kind==='bastion-screen'&&d.hp>0);
  if(d){event(s,'intercept',d,t);return {target:d,amount:n,evaded:false};}
 }
 const guard=units(s).find(u=>u.team===t.team&&u.status.tensileGuard?.targetId===t.id&&u.status.tensileGuard.charges>0);
 if(guard&&guard!==t){if(!--guard.status.tensileGuard.charges)delete guard.status.tensileGuard;
  addCharge(s,guard,1);event(s,'intercept',guard,t,{amount:n});
  return {target:guard,amount:Math.ceil(n*.55),evaded:false};
 }
 return {target:t,amount:n,evaded:false};
}
export function readyShieldOnly(s,a,t,n){
 if(!t.layers||n<=0)return false;
 let loss=0;for(const l of layers(t))if(!l.effect&&l.hp>0&&n>0){const spend=Math.min(l.hp,n);l.hp-=spend;n-=spend;loss+=spend;}
 if(loss){t.personalDamaged=true;t.incomingDamage=true;syncLayers(t);event(s,'shield-only-impact',a,t,{amount:loss});}
 return true;
}
export function readyMitigate(s,a,t,n,mode,retire,{mitigationScale=1}={}){
 if(n<=0||t.kind)return n;
 const hostile=isHostile(a,t),eligible=hostile&&(isDirect(mode)||mode==='area');
 const factor=Math.max(t.status.harden?.ownerId===t.id ? .3 : 0,t.status.triage?.ownerId&&living(owner(s,t.status.triage)) ? .2 : 0,n>0&&t.status.protection ? .5 : 0);
 if(n>0&&t.status.protection)delete t.status.protection;
 if(factor>0)n=Math.ceil(n*(1-factor*mitigationScale));
 const bastion=eligible&&units(s).find(u=>u.team===t.team&&u.status.coverage?.hp>0);
 if(bastion){
  const c=bastion.status.coverage;n=Math.ceil(n*(1-.3*mitigationScale));
  const spend=Math.min(n,c.hp);c.hp-=spend;n-=spend;
  event(s,'shield',bastion,t,{amount:spend,pool:'coverage'});
  if(!c.hp)releaseCoverage(s,bastion);
 }
 const sh=t.status.bastionShield;
 if(sh&&n>0){
  const spend=Math.min(n,sh.hp);sh.hp-=spend;n-=spend;
  event(s,'shield',owner(s,sh),t,{amount:spend,pool:'borrowed'});
  if(!sh.hp)removeShield(s,t);
 }
 n=held14Absorb(s,a,t,n);
 if(t.layers&&n>0){
  let lost=0;
  for(const l of layers(t))if(!l.effect&&l.hp>0&&n>0){
   const spend=Math.min(l.hp,n);l.hp-=spend;n-=spend;
   if(spend){t.personalDamaged=true;lost+=spend;}
  }
  syncLayers(t);if(lost)event(s,'shield-absorb',a,t,{amount:lost});
 }
 // Mark personal HP damage after actual HP loss, not before lethal-hit prevention.
 return n;
}
export function readyStabilize(s,a,t,n,mode){
 const st=t.status.stabilize;
 if(n>=t.hp&&st&&living(owner(s,st))&&isHostile(a,t)&&isDirect(mode)){
  n=Math.max(0,t.hp-1);delete t.status.stabilize;event(s,'stabilize',owner(s,st),t,{amount:1});
 }
 return n;
}
export function readyAfterDamage(s,a,t,amount,mode,damage,opts={}){
 if(t.layers&&amount>0)t.personalDamaged=true;
 if(!t.hp)return;
 if(t.status.rebound&&amount>0&&isDirect(mode)&&isHostile(a,t)&&living(a)&&!opts.noCounter){
  delete t.status.rebound;event(s,'counter',t,a,{amount:12});
  damage(s,t,a,12,'counter',{noRoute:true,noCounter:true});
 }
}
export function readyEndEncounter(s,retire){
 // Reserve lifetime explicitly ends with the encounter. Retirement also cancels
 // any test-only Checkmate pending returns, so a terminal result cannot be undone.
 for(const d of [...s.deployables])if(d.kind==='medical-station')retire(s,d);
}
export function readyOnRetire(s,d){
 if(d.kind==='bastion-screen'&&d.layerIds)release(s,d.ownerId,d.layerIds);
 if(d.kind==='medical-station'){
  const u=find(s,d.ownerId);
  if(u?.status.checkmate?.stationId===d.id){delete u.status.checkmate;event(s,'checkmate-cancel',u,d);}
 }
}
export function readyOnKO(s,t,retire){
 if(t.kind)return;
 if(t.id==='tensile')for(const k of ['harden','tensileGuard','rebound','tension','elasticChain'])delete t.status[k];
 if(t.id==='bastion')releaseCoverage(s,t);
 removeShield(s,t);
 for(const u of s.units){
  if(u.status.bastionShield?.ownerId===t.id)removeShield(s,u);
  for(const k of ['castle','triage','stabilize','interposeWard'])if(u.status[k]?.ownerId===t.id)delete u.status[k];
  if(u.status.tensileGuard?.targetId===t.id)delete u.status.tensileGuard;
 }
 for(const k of ['castle','triage','stabilize','interposeWard'])delete t.status[k];
 for(const u of team(s,t)){
  const c=u.status.checkmate;
  if(c&&s.round<=c.until&&u.id!==t.id&&!c.used.includes(t.id)&&!c.pending.includes(t.id))c.pending.push(t.id);
 }
 delete t.status.checkmate;
}
export function readyControlBlocked(s,actor,t,effect){
 const p=t.status.interposeWard;
 if(!p||!isHostile(actor,t)||!['stun','initiative-delay'].includes(effect)||!living(owner(s,p)))return false;
 delete t.status.interposeWard;event(s,'control-block',owner(s,p),t,{effect});return true;
}
export function readyActionDamage(s,u,a,t){
 if(u.id==='tensile'){
  if(a.id==='elastic-chain'){
   const step=u.status.elasticChain??0;
   u.status.elasticChain=(step+1)%3;
   return [7,8,12][step];
  }
  delete u.status.elasticChain;
  if(a.id==='smash')return u.status.harden?32:28;
 }
 return a.d;
}
export function readyOnSkip(s,u){
 if(u.id==='tensile')delete u.status.elasticChain;
}
function grantShield(s,u,t,hp,turns,layerIds=[]){
 const existing=t.status.bastionShield;
 if(existing&&existing.hp>=hp)return;
 if(existing)removeShield(s,t);
 t.status.bastionShield={ownerId:u.id,hp,expiresAt:expiresAt(t,turns),layerIds};
 event(s,'shield',u,t,{amount:hp,pool:'borrowed'});
}
export function readyAction(s,u,t,a,damageResult,helpers){
 const {heal,damage,retire}=helpers;
 switch(a.id){
  case'reserve':{const d=ownStation(s,u);if(d)retire(s,d);presentConstruct(s,u,'medical-station',35);break;}
  case'castle':heal(s,u,t,10);if(!t.status.castle)t.status.castle={ownerId:u.id,expiresAt:expiresAt(t)};break;
  case'triage':heal(s,u,t,18);t.status.triage={ownerId:u.id,expiresAt:expiresAt(t)};break;
  case'stabilize':for(const v of team(s,u))if(v.status.stabilize?.ownerId===u.id)delete v.status.stabilize;t.status.stabilize={ownerId:u.id,expiresAt:expiresAt(t)};break;
  case'checkmate':{const station=ownStation(s,u)||presentConstruct(s,u,'medical-station',35);u.status.checkmate={stationId:station.id,until:s.round+1,pending:s.units.filter(v=>v.team===u.team&&v.id!==u.id&&!v.hp).map(v=>v.id),used:[]};break;}
  case'elastic-chain':if(damageResult?.amount>0)addCharge(s,u,1);break;
  case'harden':delete u.status.tensileGuard;u.status.harden={ownerId:u.id,expiresAt:expiresAt(u)};break;
  case'smash':if(damageResult?.amount>0){addCharge(s,u,2);const recipient=damageResult.target;if(living(recipient)&&!recipient.kind&&!readyControlBlocked(s,u,recipient,'initiative-delay'))applyTaggedNegative(s,u,recipient,'scheduled-delay',()=>applyInitiativeModifier(recipient,-2));}break;
  case'tensile-bulwark':delete u.status.harden;u.status.tensileGuard={targetId:t.id,charges:2,expiresAt:expiresAt(u)};break;
  case'rebound':u.status.rebound={expiresAt:expiresAt(u)};break;
  case'full-tension':u.status.tension={charge:0,dischargeAt:expiresAt(u,2)};break;
  case'lend':{const ids=commit(u,[freeLayers(u)[0]],'lend:'+t.id);grantShield(s,u,t,20,2,ids);break;}
  case'interpose':grantShield(s,u,t,15,1);t.status.interposeWard={ownerId:u.id,expiresAt:expiresAt(t)};break;
  case'screen':{const ids=commit(u,[freeLayers(u)[0]],'screen');presentConstruct(s,u,'bastion-screen',60,{layerIds:ids,expiresAt:expiresAt(u,2)});break;}
  case'reconstruct':{let restored=0;for(const l of repairLayers(u).slice(0,2)){restored+=20-l.hp;l.hp=20;}syncLayers(u);event(s,'shield',u,u,{amount:restored,pool:'personal'});break;}
  case'full-coverage':{const ids=commit(u,freeLayers(u),'coverage');u.status.coverage={hp:ids.length*25,layerIds:ids,expiresAt:expiresAt(u,2)};break;}
 }
}
export function readyTurnStart(s,u,retire){
 if(u.status.tensileGuard?.expiresAt<=u.turns)delete u.status.tensileGuard;
 if(u.status.rebound?.expiresAt<=u.turns)delete u.status.rebound;
 if(u.id==='bastion'){
  if(u.turns>1&&!u.personalDamaged){
   const l=repairLayers(u)[0];if(l){const restored=20-l.hp;l.hp=20;syncLayers(u);event(s,'shield',u,u,{amount:restored,pool:'personal'});}
  }
  const d=ownScreen(s,u);if(d?.expiresAt<=u.turns)retire(s,d);
  if(u.status.coverage?.expiresAt<=u.turns)releaseCoverage(s,u);
  u.personalDamaged=false;
 }
}
export function readyTurnEnd(s,u,helpers){
 for(const k of ['castle','triage','stabilize','interposeWard','harden'])if(u.status[k]?.expiresAt<=u.turns)delete u.status[k];
 if(u.status.bastionShield?.expiresAt<=u.turns)removeShield(s,u);
 if(u.id==='tensile'&&u.status.tension?.dischargeAt<=u.turns){
  const charge=u.status.tension.charge;delete u.status.tension;event(s,'tension-release',u,u,{amount:charge});
  for(const t of units(s).filter(v=>v.team!==u.team)){if(!living(u))break;helpers.damage(s,u,t,10+5*charge,'area',{noCounter:true});}
 }
}
export function readyRoundEnd(s,helpers){
 for(const u of units(s))if(u.id==='rook'){
  const d=ownStation(s,u);if(!d)continue;
  const attended=!u.status.stun&&!u.status.clinch;
  for(const v of team(s,u))helpers.heal(s,d,v,attended?4:2);
 }
}
export function readyRoundStart(s){
 for(const u of units(s))if(u.status.checkmate){
  const c=u.status.checkmate;
  if(!s.deployables.some(d=>d.id===c.stationId&&d.hp)){delete u.status.checkmate;continue;}
  for(const id of c.pending.splice(0)){
   const v=find(s,id);if(!v||living(v)||v.id===u.id||v.team!==u.team||c.used.includes(id))continue;
   v.hp=Math.ceil(v.maxHp*.5);v.status={};c.used.push(id);
   if(v.layers){for(const l of v.layers){l.hp=0;l.effect=null;}syncLayers(v);}
   else if(v.shield!=null)v.shield=0;
   event(s,'checkmate-return',u,v,{amount:v.hp});
  }
  if(s.round>c.until)delete u.status.checkmate;
 }
}
