import {validateEncounter,createEncounterBattle} from './encounter.mjs';
import {actionCost,legalTargets,legalSecondaryTargets,perform,enemyTurn,canPass} from './engine.mjs';

const prefix='outliers-lab-v1/';
const actor=s=>s.units.find(u=>u.id===s.activeId);
const snapshot=s=>structuredClone([...s.units,...s.deployables].map(
  ({id,hp,shield,energy,status})=>({id,hp,shield,energy,status})));
const plain=o=>o && typeof o==='object' && Object.getPrototypeOf(o)===Object.prototype;
function validateRules(rules,state) {
  if (!plain(rules)||Object.keys(rules).some(k=>!['energy','enemy','units'].includes(k))||
      !['normal','full','unlimited'].includes(rules.energy)||
      !['normal','dummy','basic'].includes(rules.enemy)||!plain(rules.units)) throw Error('Invalid lab rules');
  for (const [id,row] of Object.entries(rules.units)) {
    const unit=state.units.find(u=>u.id===id);
    if (!unit||!plain(row)||Object.keys(row).some(k=>!['hp','energy'].includes(k))||
        !Number.isInteger(row.hp)||row.hp<1||row.hp>unit.maxHp||
        !Number.isInteger(row.energy)||row.energy<0||row.energy>10) throw Error('Invalid resources for '+id);
    Object.assign(unit,row);
  }
}

// Engine integration points. These policies never alter an ordinary encounter.
export const practiceCost=(state,unit,cost)=>
  state.encounterMode==='training' && state.practice?.energy==='unlimited' && unit.team==='hero'?0:cost;
export const practicePass=(state,unit)=>
  state.encounterMode==='training' && ['dummy','basic'].includes(state.practice?.enemy) && unit.team==='enemy';

export function createLab(raw,options={energy:'normal',enemy:'normal',units:{}}) {
  const spec=validateEncounter(raw);
  if (spec.mode!=='training') throw Error('Training only');
  const rules=structuredClone(options);
  let state,prior,busy=false,inputs;
  function activation() {
    const u=actor(state);
    if (u?.team==='hero' && rules.energy==='full') u.energy=10;
  }
  function idle(){if(busy) throw Error('Animation pending')}
  function restart(){
    idle();
    state=createEncounterBattle(spec);
    validateRules(rules,state);
    state.practice={energy:rules.energy,enemy:rules.enemy};
    prior=null;
    inputs=[];
    activation();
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
    return {cost,targets,reason:targets.length?null:support&&alone?'Add a helper ally.':
      u.energy<practiceCost(state,u,cost)?'Insufficient EN.':'No legal target or action restricted.'};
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
    activation();
    const report={ok:true,cost,reason,before:snapshot(before),after:snapshot(state),
      events:structuredClone(result.events)};
    busy=true;
    try { await animate(report); } finally { busy=false; }
    return report;
  }
  const setup=()=>({version:1,spec,rules:structuredClone(rules)});
  function save(storage,name) {
    if (typeof name!=='string'||!name.trim()||name.length>60) throw Error('Invalid preset name');
    storage.setItem(prefix+name,JSON.stringify(setup()));
  }
  return {step,restart,restore,inspect,save,get state(){return structuredClone(state)},
    reproduce:build=>JSON.stringify({build,...setup(),inputs},null,2)};
}
export function loadLab(storage,name) {
  const preset=JSON.parse(storage.getItem(prefix+name));
  if (preset?.version!==1||!preset.rules) throw Error('Missing or obsolete preset');
  return createLab(preset.spec,preset.rules);
}
