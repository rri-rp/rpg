// Deterministic schedule/energy experiment. Explicitly oversized HP removes early
// KO from the timing measurement; ordinary enemy intents remain comparable.
import {createBattle,legalTargets,perform} from './engine.mjs';
const H='held-6',D='held-10';
const action=s=>H+'-'+s;
const unit=(s,id)=>s.units.find(u=>u.id===id);
export function timingTrial({gifts=0,bind=false,cast=true}={}){
 const heroIds=gifts?[D,H,'grit']:[H,'bastion','grit'];
 const s=createBattle({heroIds,candidateIds:gifts?[H,D]:[H],rngSeed:1312});
 for(const u of s.units)u.hp=u.maxHp=500;
 const starts=[],trace=[],rushBlocked=[],skipped=[],enemyAfterUltimate=[];
 let castRound=null,castIndex=null;
 for(let i=0;i<150&&!s.outcome&&s.round<=10;i++){
  const u=unit(s,s.activeId),round=s.round;
  let a,t;
  if(u.id===H){
   starts.push(u.energy);
   if(castRound!=null&&starts.length>4&&enemyAfterUltimate.length&&!s.units.some(v=>v.status.zeroHourSkip))break;
   if(cast&&u.energy>=10&&legalTargets(s,action('u')).length){a=action('u');t=H;castRound=round;castIndex=i;}
   else if(bind&&starts.length===2){a=action('s1');t='striker1';}
   else{a=action('b');t='striker1';}
  }else if(u.id===D){
   const chosen=u.turns<=gifts?H:'grit';a=D+'-b';t=chosen;
   if(!legalTargets(s,a).includes(t)){const other=legalTargets(s,a)[0];if(other)t=other;else{a='pass';t=u.id;}}
  }else if(u.team==='enemy'){
   if(u.id==='striker1'){
    // Compare the same intended eligible Rush with and without Bind.
    const available=legalTargets(s,'rush');
    if(!available.length&&u.status.movementLock&&u.energy>=2){rushBlocked.push({round,turn:u.turns,reason:'movementLock'});}
    a=available.length?'rush':'strike';t='grit';
   }else{a=u.actions[0].id;t='grit';}
  }else{
   a=u.actions[0].id;t='bulwark';
  }
  if(!legalTargets(s,a).includes(t)){a='pass';t=u.id;}
  const result=perform(s,a,t);
  if(!result.ok)throw new Error('Rejected timing action '+JSON.stringify({round,actor:u.id,a,t,energy:u.energy}));
  for(const ev of result.events)if(ev.type==='zero-hour-skip')skipped.push({round,id:ev.targetId,overlapStun:ev.overlapStun});
  if(castIndex!=null&&i>castIndex&&u.team==='enemy'&&a!=='pass')enemyAfterUltimate.push({round,id:u.id,activationsAfterCast:i-castIndex,action:a});
  trace.push({round,actor:u.id,activation:u.turns,action:a,target:t,energyAfter:u.energy,events:structuredClone(result.events)});
  if(!cast&&starts.length>=4)break;
  if(castRound!=null&&starts.length>=4&&enemyAfterUltimate.length&&!s.units.some(v=>v.status.zeroHourSkip))break;
 }
 return {gifts,bind,starts,castRound,castIndex,rushBlocked,skipped,nextMeaningfulEnemyAction:enemyAfterUltimate[0]??null,trace};
}
