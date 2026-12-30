import {createReviewBattle} from './campaign.mjs';
import {legalTargets,legalSecondaryTargets,perform,enemyTurn,canRetreat,retreat} from './engine.mjs';
const cases=[['kika','rig','protocol'],['kika','rig','bastion'],['kika','protocol','rook'],['kika','rook','held-6'],['kika','bastion','grit'],['rig','protocol','bastion'],['protocol','rook','held-6'],['protocol','grit','held-6'],['bastion','held-6','held-10']];
const run=(ids,policy)=>{
 const s=createReviewBattle(ids);let actions=0;const milestones=[],actionsByUnit={},hpTrail=[];
 while(!s.outcome&&s.round<=120&&actions<1600){
  const u=s.units.find(x=>x.id===s.activeId);if(!u)throw Error('no active actor');let r;
  if(u.team==='enemy')r=enemyTurn(s);
  else if(canRetreat(s))r=retreat(s,{confirm:true});
  else {
   const choices=u.actions.map(a=>({a,ts:legalTargets(s,a.id)})).filter(x=>x.ts.length);
   const damage=choices.filter(x=>x.a.d!=null).sort((a,b)=>b.a.d-a.a.d);
   let v=damage[0]??choices[0],t=v?.ts[0];
   if(policy==='focus-mender'){
    // Don't try to infer a new game balance. Choose the same legal actions, but
    // focus healer while it lives, then the lowest-health enemy; conserve
    // a full-cycle freeze for when available. Note the target remains legal.
    const priority=s.units.filter(a=>a.hp&&a.team==='enemy').sort((a,b)=>(b.id==='mender')-(a.id==='mender')||a.hp-b.hp);
    const freeze=choices.find(x=>x.a.id==='held-6-u');
    const focused=priority.map(a=>({target:a.id,choice:damage.find(x=>x.ts.includes(a.id))})).find(x=>x.choice);
    if(freeze){v=freeze;t=v.ts[0]}
    else if(focused){v=focused.choice;t=focused.target}
   }
   r=v?perform(s,v.a.id,t,legalSecondaryTargets(s,v.a.id,t)[0]):perform(s,'pass',u.id);
  }
  if(!r.ok)throw Error('invalid legal action '+u.id);
  const committed=r.events.find(e=>e.type==='action');if(committed){actionsByUnit[u.id]??={};actionsByUnit[u.id][committed.actionId]=(actionsByUnit[u.id][committed.actionId]??0)+1}
  actions++;const prev=hpTrail.at(-1);if(!prev||prev.round!==s.round){const mark={round:s.round,units:s.units.filter(x=>x.hp).map(x=>[x.id,x.hp,x.energy])};hpTrail.push(mark);if([10,20,30,40,60,90,120].includes(s.round))milestones.push(mark);}
 }
 return {ids,policy,outcome:s.outcome??'watchdog',round:s.round,actions,remaining:s.units.filter(u=>u.hp).map(u=>[u.id,u.hp]),actionsByUnit,milestones};
};
console.log(JSON.stringify(cases.flatMap(ids=>['first-legal','focus-mender'].map(policy=>run(ids,policy))),null,2));
