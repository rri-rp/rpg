import {createBattle,legalTargets,legalSecondaryTargets,perform,enemyTurn} from './engine.mjs';
const s=createBattle({rngSeed:1312}),trace=[];
while(!s.outcome&&s.round<=30&&trace.length<250){
 const u=s.units.find(x=>x.id===s.activeId), before={round:s.round,id:u.id,energy:u.energy,hp:u.hp,order:[...s.order]}; let r,action=null,target=null,secondary;
 if(u.team==='enemy'){r=enemyTurn(s);let e=r.events.find(x=>x.type==='action');action=e?.actionId??'pass';target=e?.targetId;}
 else{let opts=u.actions.map(a=>({a,ts:legalTargets(s,a.id)})).filter(x=>x.ts.length);const pick=opts.filter(x=>x.a.d!=null).sort((a,b)=>b.a.d-a.a.d)[0]??opts[0];
   if(pick){action=pick.a.id;target=pick.ts[0];secondary=legalSecondaryTargets(s,action,target)[0];r=perform(s,action,target,secondary)}else{action='pass';r=perform(s,'pass',u.id)}
 }
 if(!r.ok)throw Error('Rejected replay action '+JSON.stringify({before,action,target}));
 trace.push({before,action,target,secondary,events:r.events,after:{round:s.round,activeId:s.activeId,units:s.units.map(x=>({id:x.id,hp:x.hp,energy:x.energy,shield:x.shield,status:x.status})),constructs:s.deployables}});
}
if(!s.outcome)throw Error('Replay failed to reach outcome');
console.log(JSON.stringify({source:'cf0ee922f6f3cc27e26b54d73abea17baa6445b5',seed:1312,squad:['kika','grit','protocol'],policy:'first legal highest base damage, not balance evidence',outcome:s.outcome,round:s.round,actions:trace.length,trace},null,2));
