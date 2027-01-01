import {validateEncounter,createEncounterBattle} from './encounter.mjs';
import {actionCost,legalTargets,legalSecondaryTargets,perform,enemyTurn,canPass} from './engine.mjs';
const prefix='outliers-lab-v1/';
const actor=s=>s.units.find(u=>u.id===s.activeId);
const snapshot=s=>structuredClone([...s.units,...s.deployables].map(
  ({id,hp,shield,energy,status})=>({id,hp,shield,energy,status})));
import {practiceCost} from './training-rules.mjs';
export {practiceCost,practicePass} from './training-rules.mjs';
export function createLab(raw,options=raw.rules?.practice??{energy:'normal',enemy:'normal',units:{}}) {
  const spec=validateEncounter({...raw,rules:{practice:options}});
  if (spec.mode!=='training') throw Error('Training only');
  const rules=structuredClone(options);
  let state,prior,busy=false,inputs;
  function idle(){if(busy) throw Error('Animation pending')}
  function restart(){
    idle();
    state=createEncounterBattle(spec);
    prior=null;
    inputs=[];
  }
  restart();
  function restore(){
    idle();
    if (!prior) throw Error('No previous input');
    state=prior;
    prior=null;
    inputs.pop();
  }
  function inspect(action) {
    const u=actor(state);
    if (!u) throw Error('Finished');
    const targets=legalTargets(state,action);
    const cost=actionCost(state,action);
    const support=u.actions.find(a=>a.id===action)?.target==='other';
    const alone=!state.units.some(v=>v.team===u.team&&v.id!==u.id&&v.hp>0);
    const siegeReason=u.id==='held-1'&&u.status.heat===3&&cost>0?'Overheated (3/3). Use Basic to cool, or pass only when forced.':u.id==='held-1'&&action==='held-1-s4'&&!u.status.heat?'Vent requires 1–2 heat.':null;
    return {cost,targets,reason:targets.length?null:siegeReason??((support||action==='held-2-u')&&alone?'Add a helper ally.':
      u.energy<practiceCost(state,u,cost)?'Insufficient EN.':'No legal target or action restricted.')};
  }
  async function step(input={},animate=()=>{}) {
    idle();
    const u=actor(state);
    if (!u) throw Error('Finished');
    const before=structuredClone(state);
    let {action,target,secondary}=input;
    let result,reason=null;
    if (u.team==='enemy') {
      action=target=secondary=undefined;
      if (rules.enemy==='normal') result=enemyTurn(state);
      else {
        const basic=u.actions[0];
        if (rules.enemy==='basic'&&basic.cost===0) {
          action=basic.id;
          target=legalTargets(state,action)[0];
          if (target) secondary=legalSecondaryTargets(state,action,target)[0];
        }
        if (!target) {
          reason=rules.enemy==='basic'?'Basic unavailable, pass.':'Dummy pass.';
          action='pass';target=u.id;
          if (!canPass(state)) throw Error('Training pass hook required');
        }
      }
    } else if (!action) throw Error('Choose an action');
    const cost=action? actionCost(before,action,target):null;
    if (!result) result=perform(state,action,target,secondary);
    if (!result.ok) {
      state=before;
      return {ok:false,cost,reason:inspect(action).reason??'Invalid target or secondary.'};
    }
    prior=before;
    inputs.push({actor:u.id,action,target,secondary});
    const report={ok:true,cost,reason,before:snapshot(before),after:snapshot(state),
      events:structuredClone(result.events)};
    busy=true;
    try { await animate(report); } finally { busy=false; }
    return report;
  }
  const setup=()=>({version:1,spec});
  function save(storage,name) {
    if (typeof name!=='string'||!name.trim()||name.length>60) throw Error('Invalid preset name');
    storage.setItem(prefix+name,JSON.stringify(setup()));
  }
  return {step,restart,restore,inspect,save,get canRestore(){return !!prior},get state(){return structuredClone(state)},
    reproduce:build=>JSON.stringify({build,...setup(),inputs},null,2)};
}
export function loadLab(storage,name) {
  const preset=JSON.parse(storage.getItem(prefix+name));
  if (preset?.version!==1||!preset.spec?.rules?.practice) throw Error('Missing or obsolete preset');
  return createLab(preset.spec);
}
