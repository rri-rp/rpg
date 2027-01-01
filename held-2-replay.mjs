// Fixed decision fixtures. Each trace starts with a fresh battle.
import {createBattle,perform,previewCandidateAction} from './engine.mjs';
const id='held-2';
const traces=[];
for(const [key,target] of [['b','striker1'],['s1','striker1'],['s2','grit'],['s3',id],['s4','striker1'],['u',id]]){
 const s=createBattle({heroIds:[id,'grit','kika'],candidateIds:[id],rngSeed:2727});
 const unit=x=>s.units.find(v=>v.id===x);
 s.activeId=id;
 unit(id).energy=key==='b'?3:10;
 if(key==='s4'){unit('grit').status.clinch='striker1';unit('striker1').status.commitment='grit';}
 const action=id+'-'+key,preview=previewCandidateAction(s,action,target);
 const result=perform(s,action,target);
 if(!result.ok||!preview.legal)throw Error(action);
 traces.push({action,target,cost:preview.cost,changes:preview.resolution.changed,events:result.events});
}
console.log(JSON.stringify(traces,null,2));
