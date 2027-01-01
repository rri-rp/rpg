import {held2Seed,held2Actions,restriction,executeHeld2,candidateRoute,bracePacket,held2End,held2KO} from './held-2.mjs';
import {held1Seed,held1Actions,held1ActorAllowed,held1TargetAllowed,held1IsSplit,executeHeld1,held1Preview,held1TurnStart,held1KO,held1Intercept} from './held-1.mjs';
import {held14Seed,held14Actions,held14TargetAllowed,held14Secondaries,executeHeld14,held14Preview,held14TurnEnd,held14KO} from './held-14.mjs';
import {validateRules,practiceCost,practicePass,checkObjective} from './training-rules.mjs';
import {held15Seed,held15Actions,held15TargetAllowed,executeHeld15,held15Preview,held15TurnEnd,held15KO} from './held-15.mjs';
import {held5Seed,held5Actions,held5TargetAllowed,executeHeld5,held5Preview,held5Counter,held5TurnStart,held5TurnEnd,held5KO} from './held-5.mjs';
import {held6Seed,held6Actions,held6TargetAllowed,executeHeld6,held6Preview} from './held-6.mjs';
import {held10Seed,held10Actions,held10TargetAllowed,held10PassAllowed,executeHeld10,held10Preview} from './held-10.mjs';
import {applyTaggedNegative,ordinaryPowerLocked,candidateTurnEnd,candidateKO,isOrdinaryPower,candidateCancelFollowup,resolveDamageTicks,consumeZeroHourSkip} from './candidate-status.mjs';
import {applyInitiativeModifier,cleanseNegativeInitiative,clearInitiativeModifier} from './combat-initiative.mjs';
import {readyKits,readySeed,readyInit,readyActorAllowed,readyTargetAllowed,readyRoute,readyMitigate,readyStabilize,readyShieldOnly,readyAfterDamage,readyEndEncounter,readyOnRetire,readyOnKO,readyControlBlocked,readyActionDamage,readyOnSkip,readyAction,readyTurnStart,readyTurnEnd,readyRoundEnd,readyRoundStart} from './ready-kits.mjs';
import {RIG_FIXTURE,rigActions,moduleForecast,initRig,startRigTurn,endRigTurn,resetRig} from './rig.mjs';
const A=(id,name,cost,target,description,extras={})=>({id,name,cost,target,description,...extras});
const hit=(id,n,c,d,mode='melee',movement=false)=>A(id,n,c,'hostile',n,{d,mode,movement});
const guard=(id,n,c,t)=>A(id,n,c,t,'Reduce next hit',{effect:'guard'});
const kits={
'held-10':held10Actions,
'held-6':held6Actions,
'held-5':held5Actions,
'held-15':held15Actions,
'held-14':held14Actions,
'held-1':held1Actions,
'held-2':held2Actions,
...readyKits,
rig:rigActions,
kika:[hit('impulse','Impulse',0,6,'projectile'),A('bias','Bias',2,'unit','Light ally or Drag foe'),guard('inertia','Inertia',3,'ally'),A('borrow','Borrowed Motion',4,'foe','Lock movement powers'),A('current','Current',5,'self','Raise allied initiative next round'),A('open','Open Flow',8,'self','Shift initiative and restore allied health')],
grit:[hit('combination','Combination',0,5),A('square','Square Up',2,'foe','Redirect next direct offense to Grit'),{...hit('clinch','Clinch',3,4),target:'foe'}, {...hit('pursuit','Pursuit',3,5,'melee',true),target:'foe'}, {...hit('overthrow','Overthrow',4,7),target:'foe'},A('redline','Redline',8,'self','Discount powers, then fatigue')],
protocol:[hit('pulse','Utility Pulse',0,6,'projectile'),A('disruptor','Disruptor Drone',3,'foe','Disable one ordinary power'),A('patch','Patch Drone',3,'ally','Heal after ally activates'),A('guard','Guard Drone',4,'ally','Intercept projectiles'),A('service','Field Service',2,'drone','Repair and extend a drone'),A('override','Emergency Override',8,'other','Recover and cleanse ally')],
striker:[hit('strike','Strike',0,5),hit('rush','Rush',2,7,'melee',true),hit('power','Power Strike',4,9)],
bulwark:[hit('bash','Bash',0,4),guard('brace','Brace',2,'self'),guard('intercept','Intercept',3,'other')],
mender:[hit('mender-pulse','Pulse',0,4,'projectile'),A('repair','Repair',3,'ally','Restore allied health'),guard('reinforce','Reinforce',2,'ally')]
};
const seed=[['kika','Kika','hero',62,12],['striker1','Striker 1','enemy',34,11,'striker'],['grit','Grit','hero',87,10],['bulwark','Bulwark','enemy',55,8],['protocol','Protocol Support','hero',70,9],['striker2','Striker 2','enemy',34,7,'striker'],['mender','Mender','enemy',28,6]];
const find=(s,id)=>s.units.find(u=>u.id===id)||s.deployables.find(u=>u.id===id);
const E=(s,type,a,t,more={})=>s.events.push({type,actorId:a?.id,targetId:t?.id,...more});
// Transient per-action routing state in a staged interceptor encounter. Existing
// noncandidate behavior and exact replays are unchanged. No context persists on save/restart.
const routingContexts=new WeakMap();
const activeRouting=s=>routingContexts.get(s);
const startRouting=(s,u)=>{if(s.units.some(v=>['held-5','held-2'].includes(v.id)&&s.candidateIds?.includes(v.id)))routingContexts.set(s,{actorId:u.id,route:null,guardHPHit:false});};
const getContinuationTarget=(s,original,last)=>activeRouting(s)?.route?.originalId===original.id?original:last?.target;
const flushCandidateCounter=(s,damage)=>{
 const ctx=activeRouting(s);if(!ctx)return;
 routingContexts.delete(s);
 if(ctx.route?.kind==='held-5'&&ctx.guardHPHit){
  const owner=find(s,ctx.route.targetId),attacker=find(s,ctx.actorId);
  held5Counter(s,owner,attacker,damage);
 }
};
const cap=(x,max=10)=>Math.max(0,Math.min(max,x));
const live=s=>s.units.filter(u=>u.hp>0);
function nextRound(s){s.order=live(s).sort((a,b)=>(+(!!a.status.delay)-+(!!b.status.delay))||(b.initiative+(b.status.ini??0))-(a.initiative+(a.status.ini??0))||((a.slot??0)-(b.slot??0))).map(u=>u.id);for(const u of s.units){clearInitiativeModifier(u);delete u.status.delay;}s.done=[];}
const rigSeed=['rig','Rig','hero',RIG_FIXTURE.maxHp,RIG_FIXTURE.initiative];
export function createBattle({heroIds=['kika','grit','protocol'],checkmatePolicy=null,rngSeed=0x6d2b79f5,candidateIds=[],candidatePolicy=null,opponents=null,training=null}={}){
 const selected=new Set(heroIds);
 if(!Array.isArray(candidateIds)||new Set(candidateIds).size!==candidateIds.length||candidateIds.some(id=>!['held-10','held-6','held-5','held-15','held-14','held-1','held-2'].includes(id)))throw new Error('Unknown candidate fixture');
 if(selected.has('held-6')&&candidatePolicy?.zeroHour===false)throw new Error('Held slot 6 unavailable: '+(candidatePolicy.zeroHourReason??'encounter script cannot tolerate skips.'));
 const known=['kika','grit','protocol','rig',...readySeed.map(row=>row[0]),...candidateIds];
 if(!Array.isArray(heroIds)||!selected.size||heroIds.length!==selected.size||heroIds.some(id=>!known.includes(id)))throw new Error('Invalid or duplicate staged hero');
 if(selected.has('protocol')&&selected.has('held-1'))throw new Error('Duplicate personnel identity: Protocol frames are mutually exclusive.');
 // Existing Level One order and lineup unchanged when no options are supplied.
 const enemyRows=opponents===null?null:opponents.map((o,i)=>{
  const template=seed.find(row=>row[2]==='enemy'&&row[4]!==undefined&&(row[5]??row[0])===o.archetype);
  if(!template)throw new Error('Unknown opponent archetype');
  const count=opponents.filter(x=>x.archetype===o.archetype).length,ordinal=opponents.slice(0,i+1).filter(x=>x.archetype===o.archetype).length;
  return [o.id,o.archetype[0].toUpperCase()+o.archetype.slice(1)+(count>1?' '+ordinal:''),'enemy',template[3],template[4],o.archetype];
 });
 const lineup=[...seed.filter(row=>(row[2]==='enemy'&&enemyRows===null)||selected.has(row[0])),...(enemyRows??[]),...(selected.has('rig')?[rigSeed]:[]),...readySeed.filter(row=>selected.has(row[0])),...(selected.has('held-10')?[held10Seed]:[]),...(selected.has('held-6')?[held6Seed]:[]),...(selected.has('held-5')?[held5Seed]:[]),...(selected.has('held-15')?[held15Seed]:[]),...(selected.has('held-14')?[held14Seed]:[]),...(selected.has('held-1')?[held1Seed]:[]),...(selected.has('held-2')?[held2Seed]:[])];
 const s={units:lineup.map(([id,name,team,maxHp,initiative,kit])=>{
  const u={id,name,team,maxHp,hp:maxHp,initiative,energy:3,actions:kits[kit??id],status:{},turns:0};
  if(id==='rig')initRig(u);
  return u;
 }),deployables:[],round:1,activeId:null,outcome:null,events:[],serial:0,checkmatePolicy,disruptorRng:rngSeed>>>0};
 if(candidateIds.length){s.candidateIds=[...candidateIds];s.candidateStatusSerial=0;if(candidatePolicy)s.candidatePolicy={...candidatePolicy};for(const u of s.units){const list=u.team==='hero'?heroIds:seed.filter(row=>row[2]==='enemy').map(row=>row[0]);u.slot=list.indexOf(u.id);}}
 if(enemyRows!==null){for(const u of s.units){const list=u.team==='hero'?heroIds:enemyRows.map(row=>row[0]);u.slot=list.indexOf(u.id);if(u.team==='enemy')u.archetype=enemyRows.find(row=>row[0]===u.id)[5];}}
 if(training){
  if(!enemyRows)throw Error('Practice requires a training lineup');
  s.encounterMode='training';
  s.objectiveId=training.objectiveId;
  if(training.practice){
   validateRules(training.practice,s);
   s.practice=training.practice;
  }
 }
 readyInit(s); nextRound(s); advance(s);return s;
}
function retire(s,o){if(!s.deployables.includes(o))return;s.deployables=s.deployables.filter(x=>x!==o);readyOnRetire(s,o);E(s,'retire',find(s,o.ownerId),o);}
function finish(s){const l=live(s);s.outcome=!l.some(u=>u.team==='hero')?'defeat':!l.some(u=>u.team==='enemy')?'victory':null;if(s.outcome){s.activeId=null;readyEndEncounter(s,retire);};}
function advance(s){finish(s);if(s.outcome)return;let id=s.order.find(id=>!s.done.includes(id)&&find(s,id)?.hp>0);if(!id){readyRoundEnd(s,{heal});for(const d of [...s.deployables])if(d.expires<=s.round)retire(s,d);for(const u of live(s))if(u.status.protection?.expires<=s.round)delete u.status.protection;if(s.encounterMode==='training'){
 const outcome=checkObjective({mode:'training',objectiveId:s.objectiveId},s,s.round);
 if(outcome){s.outcome=outcome;s.activeId=null;readyEndEncounter(s,retire);for(const d of [...s.deployables])retire(s,d);return;}
}
s.round++;readyRoundStart(s);nextRound(s);id=s.order[0];}const u=find(s,id);s.activeId=id;if(u.id==='rig')startRigTurn(u,(...args)=>E(s,...args));if(u.turns++)u.energy=cap(u.energy+2);readyTurnStart(s,u,retire);held5TurnStart(s,u);if(u.id==='held-2')delete u.status.coverAlly;held1TurnStart(s,u);if(s.encounterMode==='training'&&s.practice?.energy==='full'&&u.team==='hero')u.energy=10;E(s,'turn',u,u);}
function unitActionCost(s,u,id,targetId){const a=u?.actions.find(a=>a.id===id);if(!a)return null;if(!a.cost)return 0;let c=a.cost;if(id==='overthrow'&&(targetId?find(s,targetId)?.status.clinch===u.id:live(s).some(x=>x.status.clinch===u.id)))c--;if(u.status.redline&&id!=='redline')c=Math.max(1,c-2);if(u.status.fatigue)c+=2;return c;}
export function actionCost(s,id,targetId){return unitActionCost(s,find(s,s.activeId),id,targetId);}
// Dedicated seeded stream: ordinary powers only; deployable IDs/creation order do not affect the draw.
const disruptorPowers=t=>t.actions.filter(isOrdinaryPower);
function pickDisruptor(s,eligible){s.disruptorRng=(Math.imul(s.disruptorRng??0x6d2b79f5,1664525)+1013904223)>>>0;return eligible[Math.floor(s.disruptorRng/4294967296*eligible.length)].id;}
const hardControlEligible=t=>!t.kind&&!t.status.controlWard&&!t.status.clinch&&!t.status.stun&&!t.status.zeroHourSkip&&!t.status.taunt&&!t.status.recover;
function removableImpairment(t){return !!(t.status.clinch||t.status.borrow||t.status.stun||t.status.taunt||t.status.delay||t.status.iniDebuff<0||(t.status.iniDebuff===undefined&&t.status.ini<0));}
export function legalTargets(s,id){
 const u=find(s,s.activeId),a=u?.actions.find(a=>a.id===id);
 if(!a||s.outcome||!readyActorAllowed(s,u,a)||!held1ActorAllowed(s,u,a)||u.energy<practiceCost(s,u,actionCost(s,id))||u.status.stun||u.status.zeroHourSkip||(u.status.clinch&&a.cost)||(u.status.borrow&&a.movement)||ordinaryPowerLocked(s,u,id)||(u.status.movementLock&&a.movement))return [];
 const possible=[...live(s),...s.deployables].filter(t=>{
  const ally=t.team===u.team,drone=!!t.kind;
  const yes=({unit:!drone,ally:ally&&!drone,other:ally&&!drone&&t!==u,foe:!ally&&!drone,hostile:!ally,self:t===u,drone:drone&&t.ownerId===u.id&&t.kind!=='disruptor'&&(t.hp<t.maxHp||!t.extended)})[a.target];
  if(!yes||restriction(s,u,a,t)||!held10TargetAllowed(s,u,a,t,(v,aid)=>unitActionCost(s,v,aid))||!held6TargetAllowed(s,u,a,t)||!held5TargetAllowed(s,u,a,t)||!held15TargetAllowed(s,u,a,t)||!held14TargetAllowed(s,u,a,t)||!held1TargetAllowed(s,u,a,t)||!readyTargetAllowed(s,u,a,t)||u.energy<practiceCost(s,u,actionCost(s,id,t.id)))return false;
  if(id==='pursuit'&&(u.status.pursuit||u.status.commitment))return false;
  if(!ally&&(u.status.pursuit||u.status.commitment)&&t.id!==(u.status.pursuit||u.status.commitment))return false;
  if(id==='borrow')return !t.status.borrow&&t.actions.some(x=>x.cost&&x.movement);
  if(id==='disruptor')return disruptorPowers(t).length>0&&!t.status.controlWard;
  if(['clinch','square'].includes(id))return hardControlEligible(t);
  if(id==='override')return t.hp<t.maxHp||!t.status.controlWard||removableImpairment(t)||s.deployables.some(d=>d.kind==='disruptor'&&d.targetId===t.id);
  if(id==='repair')return t.hp<t.maxHp;
  return true;
 });
 // A restraint/taunt only redirects legally targetable direct hostile actions.
 // Never remove legal support actions or create an empty action if Grit is not eligible.
 const forced=u.status.clinch||u.status.taunt;
 const primaryDirect=a.mode!=='area'&&(a.target==='foe'||a.target==='hostile'||a.target==='unit');
 if(forced&&u.id==='held-1'&&[u.id+'-b',u.id+'-s1'].includes(id)&&possible.some(t=>t.id===forced&&t.team!==u.team))return possible.filter(t=>t.id===forced||held1IsSplit(s,u,a,t)).map(t=>t.id);
 const multiBreach=id==='breach-cannon'&&moduleForecast(u,a)?.primed&&possible.filter(t=>t.team!==u.team).length>1;
 if(forced&&primaryDirect&&!multiBreach&&possible.some(t=>t.id===forced&&t.team!==u.team))return possible.filter(t=>t.team===u.team||t.id===forced).map(t=>t.id);
 return possible.map(t=>t.id);
}
export function rigForecast(s,actionId){const u=find(s,s.activeId);return u?.id==='rig'?moduleForecast(u,u.actions.find(a=>a.id===actionId)):null;}
export function legalSecondaryTargets(s,actionId,primaryId){
 if(actionId==='held-14-s1'&&legalTargets(s,actionId).includes(primaryId))return held14Secondaries(s,find(s,s.activeId),find(s,primaryId));
 if(actionId!=='breach-cannon'||!rigForecast(s,actionId)?.primed||!legalTargets(s,actionId).includes(primaryId))return [];
 return legalTargets(s,actionId).filter(id=>id!==primaryId);
}
function heal(s,a,t,n){const gain=Math.min(t.maxHp-t.hp,n);t.hp+=gain;E(s,'heal',a,t,{amount:gain});}
function applyInitiativePenalty(s,a,t,reason){if(!t.hp||t.kind||readyControlBlocked(s,a,t,'initiative-delay'))return;applyTaggedNegative(s,a,t,'scheduled-delay',()=>{applyInitiativeModifier(t,-2);E(s,'initiative-penalty',a,t,{amount:-2,round:s.round+1,reason});});}
function damage(s,a,t,n,mode,options={}){
 const {singleTarget=true,shieldOnly=0,constructBonus=0}=options;
 if(candidateCancelFollowup(s,a,t,{...options,amount:n,mode}))return {target:t,amount:0,evaded:false,contact:false,suppressed:true};
 const original=t;const hostile=a.team!==t.team,direct=hostile&&['melee','projectile','direct','echo','counter'].includes(mode);
 if(mode==='melee')E(s,'approach',a,t);
 if(mode==='projectile')E(s,'projectile',a,t);
 const ctx=activeRouting(s),routeEligible=ctx&&ctx.actorId===a.id&&direct&&singleTarget&&!original.kind&&!options.noCounter&&!options.noRoute;
 const continuation=ctx&&ctx.actorId===a.id&&direct&&singleTarget&&!options.noCounter&&options.routeContinuation;
 const prior=(routeEligible||continuation)&&ctx?.route?.originalId===original.id?ctx.route:null;
 const mitigationScale=options.mitigationScale??1;
 const adjustedRatio=ratio=>1-(1-ratio)*mitigationScale;
 const evaded=()=>{
  if(mode==='melee')E(s,'return',a,original);
  return {target:original,amount:0,evaded:true,contact:false};
 };
 if(options.volleyEvade&&t.status.evade){delete t.status.evade;E(s,'evaded',a,t,{source:'volley',packetId:options.packetId});return evaded();}
 if(prior){
  if(prior.evaded)return evaded();
  const receiver=find(s,prior.targetId);
  // Never re-route after the winner is gone. Return subsequent packets to the original.
  if(receiver?.hp){t=receiver;n=Math.ceil(n*(prior.kind==='held-2'?prior.ratio:adjustedRatio(prior.ratio)));}
 }else{
  // One evasion covers the entire attack/action (e.g. a three-pulse burst).
  const alreadyEvaded=s.events.some(e=>e.type==='evaded'&&e.actorId===a.id&&e.targetId===t.id);
  if(direct&&singleTarget&&(t.status.evade||alreadyEvaded)){
   if(!alreadyEvaded){delete t.status.evade;E(s,'evaded',a,t);}
   if(routeEligible)ctx.route={originalId:original.id,targetId:original.id,kind:'evade',ratio:1,evaded:true};
   return evaded();
  }
  const routed=readyRoute(s,a,t,n,mode,options);
  if(routed.evaded){
   if(routeEligible)ctx.route={originalId:original.id,targetId:original.id,kind:'evade',ratio:1,evaded:true};
   return evaded();
  }
  t=routed.target;n=routed.amount;
  if(routeEligible){
   let kind=t!==original?(t.kind?'screen':'bulwark'):'none',ratio=kind==='bulwark'?.55:1;
   if(kind==='none'&&n>0){
    const winner=candidateRoute(s,a,original);
    if(winner){
     t=winner.target;ratio=winner.ratio;kind=winner.kind;
     n=Math.ceil(n*ratio);
    }
   }
   ctx.route={originalId:original.id,targetId:t.id,kind,ratio,evaded:false};
  }
 }
 const trialRoute=(prior||routeEligible)&&ctx.route?.kind==='held-2';
 if(trialRoute){
  E(s,'routed-packet',a,t,{originalTargetId:original.id,amount:n});
 }
 if(n>0&&held1Intercept(s,a,t,mode,options))return {target:t,amount:0,evaded:false,contact:false,intercepted:true};
 if(mode==='projectile'&&!t.kind){
  const g=s.deployables.find(x=>x.kind==='guard'&&x.targetId===t.id);
  if(g){n=Math.max(0,n-10);E(s,'intercept',g,t);if(!--g.charges)retire(s,g);}
 }
 const contact=n>0;
 // Arc Cutter bonus targets personal shield only: never spills into HP.
 if(shieldOnly>0&&t.shield>0&&!readyShieldOnly(s,a,t,shieldOnly)){
  const lost=Math.min(t.shield,shieldOnly);t.shield-=lost;t.incomingDamage=true;E(s,'shield-only-impact',a,t,{amount:lost});
 }
 if(t.kind)n+=constructBonus;
 const preShield=t.shield??0,preHP=t.hp,preBorrowed=t.status.bastionShield?.hp??0,prePlate=t.status.plateGuard?.hp??0,preFirebreak=t.status.firebreakShield?.hp??0;
 n=bracePacket(s,a,t,n);
 n=readyMitigate(s,a,t,n,mode,retire,options);
 if(n>0&&t.status.plateGuard){
  const plate=t.status.plateGuard,absorbed=Math.min(n,plate.hp);plate.hp-=absorbed;n-=absorbed;t.incomingDamage=true;E(s,'plate-absorb',a,t,{amount:absorbed});
  if(!plate.hp){delete t.status.plateGuard;E(s,'plate-break',a,t);if(plate.primed&&direct)applyInitiativePenalty(s,t,a,'primed-plate-break');}
 }
 if(n>0&&t.shield>0&&!t.layers){const absorbed=Math.min(n,t.shield);t.shield-=absorbed;n-=absorbed;t.incomingDamage=true;E(s,'shield-absorb',a,t,{amount:absorbed});}
 n=readyStabilize(s,a,t,n,mode);
 const actual=Math.min(n,t.hp);t.hp-=actual;
 if(ctx?.route?.kind==='held-5'&&ctx.route.targetId===t.id&&t.hp>0&&actual>0&&direct&&singleTarget&&!options.noCounter)ctx.guardHPHit=true;
 if(actual&&t.maxShield!==undefined)t.incomingDamage=true;
 E(s,'impact',a,t,{amount:actual,...(trialRoute?{originalTargetId:original.id}:{}),...(options.packetId?{packetId:options.packetId,followUp:!!options.followUp,mode,originalTargetId:original.id}:{})});
 if(!t.hp){
  E(s,'ko',a,t);resetRig(t);candidateKO(s,t);held5KO(s,t);held15KO(s,t);held14KO(s,t);held1KO(s,t);held2KO(s,t);
  for(const d of [...s.deployables])if(d===t||d.targetId===t.id||d.ownerId===t.id)retire(s,d);
  readyOnKO(s,t,retire);
  if(t.id==='grit')for(const k of ['pursuit','commitment','rhythm','rhythmTarget','redline','fatigue'])delete t.status[k];
  for(const u of s.units){
   for(const k of ['pursuit','commitment','clinch','taunt'])if(u.status[k]===t.id)delete u.status[k];
   if(u.status.rhythmTarget===t.id){delete u.status.rhythmTarget;delete u.status.rhythm;}
  }
 }
 if(mode==='melee')E(s,'return',a,original);
 readyAfterDamage(s,a,t,actual,mode,damage,options);
 return {target:t,amount:Math.max(0,preHP-t.hp)+Math.max(0,preShield-(t.shield??0))+Math.max(0,preBorrowed-(t.status.bastionShield?.hp??0))+Math.max(0,prePlate-(t.status.plateGuard?.hp??0))+Math.max(0,preFirebreak-(t.status.firebreakShield?.hp??0)),hpDamage:actual,evaded:false,contact};
}
function executeRig(s,u,t,a,secondary,before){
 const forecast=moduleForecast(u,a),primed=!!forecast?.primed;
 if(forecast){u.status.lastModule=forecast.module;E(s,'module',u,t,{...forecast});}
 switch(a.id){
  case 'pulse-cannon':
   {let last=null;
   for(let i=0;i<3&&u.hp>0&&t.hp>0;i++){E(s,'pulse',u,t,{index:i+1});last=damage(s,u,t,3,'projectile');}
   // Light is half the ordinary 3×3 basic total, one follow-up not another burst.
   const echoTarget=getContinuationTarget(s,t,last);
   if(before.light&&u.hp&&t.hp&&echoTarget?.hp&&!last?.evaded)damage(s,u,echoTarget,Math.floor(9/2),'echo',{followUp:true,noRoute:true,noCounter:!activeRouting(s),routeContinuation:true});}
   break;
  case 'breach-cannon':
   {const result=damage(s,u,t,primed?32:24,'projectile',{singleTarget:!secondary});
   if(primed&&result?.target?.hp&&!result.evaded)applyInitiativePenalty(s,u,result.target,'primed-breach');}
   if(primed&&u.hp&&secondary?.hp)damage(s,u,secondary,16,'projectile',{singleTarget:false});
   break;
  case 'boost-step':
   damage(s,u,t,primed?12:4,'melee');if(u.hp){u.status.evade=1;E(s,'evade-ready',u,u);}break;
  case 'plate-guard':
   u.status.plateGuard={hp:40,primed,expiresAt:u.turns+2};E(s,'plate-ready',u,u,{amount:40,primed});break;
  case 'arc-cutter':
   damage(s,u,t,primed?16:12,'direct',{shieldOnly:primed?20:12,constructBonus:primed?20:12});break;
  case 'full-circuit':
   u.status.circuit=3;delete before.circuit;E(s,'circuit',u,u,{activations:3});break;
 }
 end(s,u,before);return {ok:true,events:s.events};
}
function drone(s,u,t,kind){for(const old of [...s.deployables])if(old.kind===kind&&old.ownerId===u.id)retire(s,old);const d={id:kind+'-'+(++s.serial),kind,name:kind+' drone',team:u.team,ownerId:u.id,targetId:t.id,maxHp:kind==='guard'?25:20,expires:s.round+2,status:{}};d.hp=d.maxHp;if(kind==='guard')d.charges=3;if(kind==='disruptor'){const eligible=disruptorPowers(t);applyTaggedNegative(s,u,t,'silence',()=>{d.lock=pickDisruptor(s,eligible);});}s.deployables.push(d);E(s,'deploy',u,d,{assignedTo:t.id});}
function end(s,u,before){flushCandidateCounter(s,damage);resolveDamageTicks(s,u,damage);for(const d of [...s.deployables])if(d.targetId===u.id){if(d.kind==='patch'&&u.hp)heal(s,d,u,8);if(d.kind==='disruptor')retire(s,d);}if(before.regen&&u.hp){heal(s,u,u,Math.ceil(u.maxHp*.05));if(!--u.status.regen)delete u.status.regen;}for(const k of ['stun','clinch','taunt','borrow','pursuit','commitment','light','controlWard'])if(before[k]&&u.status[k]===before[k])delete u.status[k];if(before.stun||before.clinch||before.zeroHourSkip)u.status.recover=1;else delete u.status.recover;if(u.hp&&before.redline&&!--u.status.redline){delete u.status.redline;u.status.fatigue=1;}if(before.fatigue)delete u.status.fatigue;if(u.id==='rig'&&u.hp)endRigTurn(u,before,(...args)=>E(s,...args));readyTurnEnd(s,u,{damage});candidateTurnEnd(s,u);held5TurnEnd(s,u);held2End(s,u);held15TurnEnd(s,u);held14TurnEnd(s,u);s.done.push(u.id);advance(s);}
export function canPass(s){const u=find(s,s.activeId);return !!u&&!s.outcome&&!!(practicePass(s,u)||u.status.stun||u.status.zeroHourSkip||u.status.clinch||held10PassAllowed(s,u)||u.actions.every(a=>legalTargets(s,a.id).length===0));}
export function perform(s,id,targetId,secondaryId){const u=find(s,s.activeId),t=find(s,targetId);if(!u||s.outcome)return {ok:false,events:[]};const a=u.actions.find(x=>x.id===id),skip=id==='pass'&&canPass(s);if(!skip&&(!a||!legalTargets(s,id).includes(targetId)))return {ok:false,events:[]};const secondaryOptions=legalSecondaryTargets(s,id,targetId);if(secondaryOptions.length?!secondaryOptions.includes(secondaryId):secondaryId!=null)return {ok:false,events:[]};const secondary=find(s,secondaryId);s.events=[];const before={...u.status};if(skip){consumeZeroHourSkip(s,u);readyOnSkip(s,u);E(s,'pass',u,u);end(s,u,before);return {ok:true,events:s.events};}const cost=actionCost(s,id,t.id);u.energy=cap(u.energy-practiceCost(s,u,cost)+((!a.cost&&!a.noBasicRefund)||id==='borrow'?1:0));E(s,'action',u,t,{actionId:id});startRouting(s,u);if(u.id==='held-2'){executeHeld2(s,u,t,a,before,damage);end(s,u,before);return {ok:true,events:s.events};}if(u.id==='held-1'){executeHeld1(s,u,t,a,before,{damage,getContinuationTarget:(original,last)=>getContinuationTarget(s,original,last),routeContext:!!activeRouting(s)});end(s,u,before);return {ok:true,events:s.events};}if(u.id==='held-14'){executeHeld14(s,u,t,a,before,{damage,secondary,getContinuationTarget:(original,last)=>getContinuationTarget(s,original,last),routeContext:!!activeRouting(s)});end(s,u,before);return {ok:true,events:s.events};}if(u.id==='held-15'){executeHeld15(s,u,t,a,before,{damage});end(s,u,before);return {ok:true,events:s.events};}if(u.id==='held-5'){executeHeld5(s,u,t,a,before,{damage});end(s,u,before);return {ok:true,events:s.events};}if(u.id==='held-10'){executeHeld10(s,u,t,a,(v,aid)=>unitActionCost(s,v,aid));end(s,u,before);return {ok:true,events:s.events};}if(u.id==='held-6'){executeHeld6(s,u,t,a,before,{damage,getContinuationTarget:(original,last)=>getContinuationTarget(s,original,last),routeContext:!!activeRouting(s)});end(s,u,before);return {ok:true,events:s.events};}if(u.id==='rig')return executeRig(s,u,t,a,secondary,before);let n=readyActionDamage(s,u,a,t);
const rhythmTrack=u.id==='grit'&&t.team!==u.team;
if(rhythmTrack&&u.status.rhythmTarget!==t.id){u.status.rhythm=0;if(t.kind)delete u.status.rhythmTarget;else u.status.rhythmTarget=t.id;}
const uppercut=id==='combination'&&u.status.rhythm===3;
if(uppercut){n=7;u.status.rhythm=0;E(s,'uppercut',u,t);}
const damageResult=n?damage(s,u,t,n,a.mode):null;
const actualTarget=damageResult?.target??t;
if(rhythmTrack&&u.hp&&damageResult?.amount>0&&!damageResult.evaded&&actualTarget.hp&&!actualTarget.kind&&!uppercut){
 if(u.status.rhythmTarget!==actualTarget.id){u.status.rhythm=0;u.status.rhythmTarget=actualTarget.id;}
 u.status.rhythm=cap((u.status.rhythm??0)+(id==='pursuit'?2:1),3);
}
if(uppercut&&u.hp&&damageResult?.amount>0&&actualTarget.hp&&hardControlEligible(actualTarget)&&!readyControlBlocked(s,u,actualTarget,'stun')){applyTaggedNegative(s,u,actualTarget,'stun',()=>{actualTarget.status.stun=1;readyOnSkip(s,actualTarget);});}
const lightTarget=getContinuationTarget(s,t,damageResult)??actualTarget;
if(n&&!a.cost&&before.light&&u.hp&&lightTarget.hp&&!damageResult?.evaded)damage(s,u,lightTarget,Math.max(1,Math.floor(a.d/2)),'echo',{followUp:true,noRoute:true,noCounter:!activeRouting(s),routeContinuation:true});
if(a.effect&&t.hp&&!t.status.protection)t.status.protection={expires:s.round+1};
readyAction(s,u,t,a,damageResult,{heal,damage,retire});
if(u.hp&&t.hp&&!damageResult?.evaded)switch(id){case'bias':if(t.team===u.team)t.status.light=1;else if(!readyControlBlocked(s,u,t,'initiative-delay'))applyTaggedNegative(s,u,t,'scheduled-delay',()=>applyInitiativeModifier(t,-3));break;
case'borrow':applyTaggedNegative(s,u,t,'movement-lock',()=>{t.status.borrow=1;});break;case'current':case'open':for(const v of live(s)){if(v.team===u.team){applyInitiativeModifier(v,3);if(id==='open')v.status.regen=2;}else if(id==='open'&&!readyControlBlocked(s,u,v,'initiative-delay'))applyTaggedNegative(s,u,v,'scheduled-delay',()=>applyInitiativeModifier(v,-3));}break;
case'square':applyTaggedNegative(s,u,t,'taunt',()=>{t.status.taunt=u.id;});break;case'clinch':if(actualTarget.hp&&hardControlEligible(actualTarget)){applyTaggedNegative(s,u,actualTarget,'movement-lock',()=>{actualTarget.status.clinch=u.id;readyOnSkip(s,actualTarget);u.status.commitment=actualTarget.id;delete before.commitment;});}break;case'pursuit':if(!t.hp)break;u.status.pursuit=t.id;delete before.pursuit;break;
case'overthrow':if(t.status.clinch===u.id)delete t.status.clinch;for(const k of ['commitment','pursuit'])if(u.status[k]===t.id)delete u.status[k];if(actualTarget===t&&t.status.thrownRound!==s.round&&!readyControlBlocked(s,u,t,'initiative-delay')){t.status.thrownRound=s.round;const pending=s.order.filter(i=>!s.done.includes(i)&&find(s,i)?.hp>0);if(!s.done.includes(t.id)){if(pending.at(-1)!==t.id){applyTaggedNegative(s,u,t,'scheduled-delay',()=>{s.order=[...s.order.filter(i=>i!==t.id),t.id];E(s,'queue-delay',u,t,{round:s.round});});}}else if(!t.status.delay){applyTaggedNegative(s,u,t,'scheduled-delay',()=>{t.status.delay=1;E(s,'queue-delay',u,t,{round:s.round+1});});}}break;case'redline':u.status.redline=3;delete before.redline;break;
case'patch':case'guard':case'disruptor':drone(s,u,t,id);break;case'service':heal(s,u,t,12);if(!t.extended){t.expires++;t.extended=true;}break;
case'override':heal(s,u,t,30);{const holder=find(s,t.status.clinch);if(holder?.status.commitment===t.id)delete holder.status.commitment;}for(const k of ['stun','borrow','clinch','taunt','delay'])delete t.status[k];cleanseNegativeInitiative(t);for(const d of [...s.deployables])if(d.kind==='disruptor'&&d.targetId===t.id)retire(s,d);t.status.controlWard=1;break;case'repair':heal(s,u,t,Math.ceil(t.maxHp*.15));break;}
end(s,u,before);return {ok:true,events:s.events};}
export function enemyTurn(s){const u=find(s,s.activeId);if(u?.team!=='enemy')return {ok:false,events:[]};const options=[];for(const a of u.actions)for(const id of legalTargets(s,a.id)){const t=find(s,id);let rank=a.d??0;if(a.id==='repair')rank=t.maxHp-t.hp>=8?10:0;if(a.effect)rank=t.hp/t.maxHp<.55&&!t.status.protection?8:0;if(a.d){rank+=(t.hp<=a.d?5:0)+(t.kind==='patch'?2:0)-(t.hp/t.maxHp)*.2;}options.push({a,id,rank});}options.sort((a,b)=>b.rank-a.rank);const best=options[0];return best?perform(s,best.a.id,best.id):perform(s,'pass');}


export function previewCandidateAction(s,actionId,targetId,secondaryId){
 const u=find(s,s.activeId),t=find(s,targetId),a=u?.actions.find(a=>a.id===actionId);
 if(!['held-10','held-6','held-5','held-15','held-14','held-1','held-2'].includes(u?.id)||!a||!s.candidateIds?.includes(u.id))return {legal:false,disabledReason:'Candidate fixture not active.',effects:[]};
 if(!t||!t.hp)return {legal:false,disabledReason:'Choose a living eligible target.',effects:[],cost:actionCost(s,actionId)};
 const secondaryOptions=legalSecondaryTargets(s,actionId,targetId);
 const validSecondary=secondaryOptions.length?secondaryOptions.includes(secondaryId):secondaryId==null;
 const legal=legalTargets(s,actionId).includes(targetId)&&validSecondary,preview=u.id==='held-2'?{effects:[{targetId:t.id,trial02:a.cost?a.description:'7 melee damage. Gain '+Math.min(1,10-u.energy)+' EN.',foes:a.ultimate?live(s).filter(v=>v.team!==u.team).map(v=>v.id):[]}],disabledReason:restriction(s,u,a,t)??'Choose an eligible target within current commitments.'}:u.id==='held-1'?held1Preview(s,u,t,a):u.id==='held-14'?held14Preview(s,u,t,a,find(s,secondaryId)):u.id==='held-15'?held15Preview(s,u,t,a):u.id==='held-5'?held5Preview(s,u,t,a):u.id==='held-6'?held6Preview(s,u,t,a):held10Preview(s,u,t,a,(v,id)=>unitActionCost(s,v,id));
 const cost=actionCost(s,actionId,targetId);
 const result={legal,cost,actionId,targetId,effects:legal?preview.effects:[],disabledReason:legal?null:u.id==='held-1'&&u.status.heat===3&&a.cost>0?preview.disabledReason:u.energy<practiceCost(s,u,cost)?'Insufficient energy.':u.status.stun||u.status.zeroHourSkip||u.status.clinch?'Action restricted by control.':ordinaryPowerLocked(s,u,actionId)?'Power is sealed.':preview.disabledReason};
 if(!legal&&u.id==='held-5'&&u.energy>=practiceCost(s,u,cost)){
  if(u.status.commitment&&t.team!==u.team&&u.status.commitment!==t.id)result.disabledReason='Committed to '+u.status.commitment+' for this activation.';
  else if(a.movement&&(u.status.borrow||u.status.movementLock))result.disabledReason='Movement-tagged power restricted.';
 }
 if(!legal&&!validSecondary)result.disabledReason=secondaryOptions.length?'Choose an adjacent unlit second foe.':'This action accepts no second target.';
 if(legal&&['held-6','held-5','held-15','held-14','held-1','held-2'].includes(u.id)){
  const copy=structuredClone(s),r=perform(copy,actionId,targetId,secondaryId);
  const before=[...s.units,...s.deployables],after=[...copy.units,...copy.deployables];
  result.resolution={events:r.events.filter(e=>e.type!=='turn'),changed:before.flatMap(v=>{
   const w=after.find(x=>x.id===v.id);
   if(!w)return [{id:v.id,removed:true}];
   const change={};
   for(const key of ['hp','shield','energy','status'])if(JSON.stringify(v[key])!==JSON.stringify(w[key]))change[key]={before:structuredClone(v[key]??null),after:structuredClone(w[key]??null)};
   return Object.keys(change).length?[{id:v.id,...change}]:[];
  }),nextActorId:copy.activeId};
 }
 return result;
}
function hasPendingAlliedDamage(s){
 const allied=id=>s.units.some(u=>u.id===id&&u.team==='hero');
 if((s.pendingDamage??[]).some(x=>x.pending!==false&&(x.team==='hero'||allied(x.ownerId??x.sourceId))))return true;
 return s.units.some(u=>u.hp>0&&(u.team==='hero'&&(u.status.tension||(u.status.channel?.pendingDamage&&u.status.channel.pending!==false))||[u.status.burn,u.status.bleed].some(x=>x&&typeof x==='object'&&(x.team==='hero'||allied(x.ownerId??x.sourceId)))));
}
export function canRetreat(s){
 if(s.outcome)return false;
 if(s.encounterMode==='training')return true;
 if(!s.candidateIds?.includes('held-10'))return false;
 const allies=live(s).filter(u=>u.team==='hero');
 return !!allies.length&&allies.every(u=>!u.actions.some(a=>a.d>0))&&!hasPendingAlliedDamage(s);
}
export function retreat(s,{confirm=false}={}){
 if(!confirm||!canRetreat(s))return {ok:false,events:[]};
 s.events=[];s.outcome='defeat';s.activeId=null;E(s,'retreat',null,null,{confirmed:true});readyEndEncounter(s,retire);return {ok:true,events:s.events};
}
