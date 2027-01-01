import {spendHeld5Cover} from './held-5.mjs';
import {applyTaggedNegative} from './candidate-status.mjs';

const id='held-2';
export const held2Seed=[id,'Trial 02','hero',132,6];
const action=(key,name,cost,target,description,extra={})=>({id:id+'-'+key,name,cost,target,description,...extra});
export const held2Actions=[
 action('b','Piston',0,'hostile','7 melee damage. Gain up to 1 EN.',{d:7,mode:'melee'}),
 action('s1','Challenge',2,'foe','Force the next direct attack onto you through the foe’s next activation. Area and self actions remain legal.'),
 action('s2','Cover',3,'other','Take one full direct attack for this ally until your next start. Replaces Last Line.'),
 action('s3','Brace',4,'self','Subtract 16 from the first packet of 10+ through your next two activations.'),
 action('s4','Cable Fist',5,'foe','18 direct damage. Contact frees one teammate from the recipient’s clinch or pursuit.',{d:18,mode:'direct'}),
 action('u','Last Line',10,'self','Replace Cover. Take 75% rounded up of each living foe’s first direct attack on a teammate through its next activation.',{ultimate:true})
];
const owner=s=>s.units.find(v=>v.id===id&&v.hp);
const allies=(s,u)=>s.units.filter(v=>v.hp&&v.team===u.team&&v!==u);
const emit=(s,type,u,t,data={})=>s.events.push({type,actorId:u.id,targetId:t.id,...data});
export function restriction(s,u,a,t){
 if(u.id!==id)return;
 if(a.id===id+'-s1'&&['commitment','pursuit','clinch','taunt','stun','zeroHourSkip','controlWard','recover'].some(k=>t.status[k]))
  return 'Target has a conflicting commitment, control effect, ward or recovery.';
 if((a.id===id+'-u'||a.id===id+'-s2')&&!allies(s,u).length)return 'Requires a living teammate.';
 if(a.id===id+'-s2'&&t===u)return 'Select another ally.';
}
export function executeHeld2(s,u,t,a,before,damage){
 const st=u.status;
 switch(a.id){
  case 'held-2-s1':
   applyTaggedNegative(s,u,t,'taunt',()=>{t.status.taunt=id;emit(s,'challenge',u,t);});break;
  case 'held-2-s2':
   delete st.lastLine;st.coverAlly=t.id;emit(s,'cover',u,t);break;
  case 'held-2-s3':
   st.braceThrough=u.turns+2;emit(s,'brace-ready',u,u,{through:st.braceThrough});break;
  case 'held-2-u':
   delete st.coverAlly;st.lastLine=s.units.filter(v=>v.hp&&v.team!==u.team).map(v=>v.id);
   emit(s,'last-line',u,u,{foes:[...st.lastLine]});break;
  case 'held-2-b':{
   const hit=damage(s,u,t,7,'melee');
   if(before.light&&hit.contact&&!hit.target.kind&&!t.kind&&u.hp&&t.hp&&!hit.evaded)damage(s,u,t,3,'echo',{followUp:true,noRoute:true,routeContinuation:true});
   break;
  }
  case 'held-2-s4':{
   const {target:r,contact}=damage(s,u,t,18,'direct');
   if(!contact||r.kind||!r.hp)break;
   const ally=allies(s,u).find(v=>v.status.clinch===r.id||r.status.pursuit===v.id);
   if(!ally)break;
   if(ally.status.clinch===r.id)delete ally.status.clinch;
   for(const k of ['pursuit','commitment'])if(r.status[k]===ally.id)delete r.status[k];
   emit(s,'release',u,ally,{holder:r.id});break;
  }
 }
}
function expire(v,foe){
 if(!v?.status.lastLine?.includes(foe.id))return;
 v.status.lastLine=v.status.lastLine.filter(x=>x!==foe.id);
 if(!v.status.lastLine.length)delete v.status.lastLine;
}
// Called only after evasion, Screen and Bulwark decline. Resolve lazily so
// losing interceptors never spend a charge. No tether kit is enabled here.
export function candidateRoute(s,a,t,tryTether){
 const guard=spendHeld5Cover(s,t);
 if(guard)return {target:guard,ratio:.75,kind:'held-5'};
 return spendHeld2(s,a,t)??tryTether?.(s,a,t);
}
function spendHeld2(s,a,t){
 const v=owner(s);
 if(!v||t===v||t.team!==v.team)return;
 const full=v.status.coverAlly===t.id;
 if(!full&&!v.status.lastLine?.includes(a.id))return;
 if(full)delete v.status.coverAlly;
 else expire(v,a);
 const ratio=full?1:.75;
 emit(s,'trial-02-intercept',v,t,{attacker:a.id,ratio});
 return {target:v,ratio,kind:id};
}
export function bracePacket(s,a,t,n){
 if(t.id!==id||!t.status.braceThrough||n<10)return n;
 delete t.status.braceThrough;
 emit(s,'brace-absorb',a,t,{amount:Math.min(16,n)});
 return Math.max(0,n-16);
}
export function held2End(s,u){
 expire(owner(s),u);
 if(u.id===id&&u.status.braceThrough<=u.turns)delete u.status.braceThrough;
}
export function held2KO(s,t){
 const v=owner(s);
 expire(v,t);
 if(v?.status.coverAlly===t.id)delete v.status.coverAlly;
 if(t.status.taunt===id)delete t.status.taunt;
 if(t.id===id)for(const k of ['braceThrough','coverAlly','lastLine'])delete t.status[k];
}
