const plain=o=>o && typeof o==='object' && Object.getPrototypeOf(o)===Object.prototype;
export function validateRules(rules,state) {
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

const survival='survive-three';
const objectives={elimination:{rounds:null},[survival]:{rounds:3}};
export function checkObjective(spec,state,completedRounds) {
  if (!Object.hasOwn(objectives,spec.objectiveId)||
      (spec.objectiveId===survival && spec.mode!=='training')||
      !Number.isSafeInteger(completedRounds)||completedRounds<0) throw Error('Invalid objective check');
  const alive=team=>state.units.some(u=>u.team===team&&u.hp>0);
  if (!alive('hero')) return 'defeat';
  if (!alive('enemy')) return 'victory';
  const limit=objectives[spec.objectiveId].rounds;
  return limit && completedRounds>=limit?'victory':null;
}

