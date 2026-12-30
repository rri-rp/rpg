import {validateEncounter,createEncounterBattle,SCENE_ID,OBJECTIVE_ID} from './encounter.mjs';
import {sceneryPaths} from './presentation.mjs';

const survival='survive-three';
export const facility={
  id:SCENE_ID,brief:'Training facility',sizes:[1,2,3,4],
  requiredObjects:[],art:sceneryPaths,objectives:[OBJECTIVE_ID,survival],
  gameplayId:SCENE_ID
};
export const objectives={
  [OBJECTIVE_ID]:{brief:'Eliminate all opponents.',rounds:null},
  [survival]:{brief:'Keep one ally alive for three complete rounds.',rounds:3}
};

// Only the engine's post-tick boundary supplies completedRounds.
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

// Additional definitions may reuse the installed facility gameplay.
export function sceneCatalog({scenes=[facility],installed=sceneryPaths,objects=[]}={}) {
  const registry=new Map(scenes.map(s=>[s.id,structuredClone(s)]));
  if (registry.size!==scenes.length) throw Error('Duplicate scene');
  function previewScene(spec) {
    const scene=registry.get(spec?.sceneId);
    if (!scene || scene.gameplayId!==SCENE_ID) return {reason:'Missing gameplay data'};
    if (!scene.art.length||scene.art.some(path=>!installed.includes(path))) return {reason:'Missing scene art'};
    if (scene.requiredObjects.some(id=>!objects.includes(id))) return {reason:'Missing required object'};
    if (!scene.objectives.includes(spec.objectiveId)||!Object.hasOwn(objectives,spec.objectiveId)||
        (spec.mode==='campaign'&&(scene.id!==SCENE_ID||spec.objectiveId!==OBJECTIVE_ID)))
      return {reason:'Unsupported scene or objective'};
    if (![spec.heroIds?.length,spec.opponents?.length].every(n=>scene.sizes.includes(n)))
      return {reason:'Unsupported team size'};
    try {
      const base=validateEncounter({...spec,sceneId:scene.gameplayId,objectiveId:OBJECTIVE_ID});
      return {reason:null,brief:scene.brief,goal:objectives[spec.objectiveId].brief,
        art:[...scene.art],controlledSide:'hero',base};
    } catch(error) { return {reason:error.message}; }
  }
  function rehearse(spec) {
    const preview=previewScene(spec);
    if (preview.reason||spec.mode!=='training') throw Error(preview.reason||'Training only');
    const state=createEncounterBattle(preview.base);
    const objective={mode:spec.mode,objectiveId:spec.objectiveId};
    let closed=false;
    return {state,exit(){closed=true},check(completedRounds){
      if (closed) return null;
      const outcome=checkObjective(objective,state,completedRounds);
      if (outcome) closed=true;
      return outcome;
    }};
  }
  return {previewScene,rehearse};
}

// Future proposals only. Protection needs a target object and loses on its KO.
// Joint Trials needs a fixed 4v4 roster and loses on friendly wipe.
// Endurance needs wave transitions with carryover and loses on friendly wipe.
