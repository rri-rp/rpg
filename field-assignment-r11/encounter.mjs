import {validateRules} from './training-rules.mjs';
// #45: immutable setup boundary, shared by Campaign and Training. No storage here.
import {DEFAULT_SQUAD,byId,isReviewPlayable,validSquad,createReviewBattle} from './campaign.mjs';
import {STAGED_REVIEW_IDS} from './personnel.mjs';
import {createBattle} from './engine.mjs';
export const DEFAULT_SEED=0x6d2b79f5;
export const SCENE_ID='training-facility',OBJECTIVE_ID='elimination';
export const CAMPAIGN_OPPONENTS=Object.freeze([
 {id:'striker1',archetype:'striker'},{id:'bulwark',archetype:'bulwark'},
 {id:'striker2',archetype:'striker'},{id:'mender',archetype:'mender'}
].map(Object.freeze));
const exactKeys=(value,keys)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>keys.includes(k))&&keys.every(k=>Object.hasOwn(value,k));
const archetypes=['striker','bulwark','mender'];
const fail=reason=>{throw new Error('Invalid encounter: '+reason)};
export function validTrainingSquad(ids){
 return Array.isArray(ids)&&ids.length>=1&&ids.length<=4&&ids.every(isReviewPlayable)&&new Set(ids.map(id=>byId(id).identity)).size===ids.length;
}
export function validateEncounter(spec){
 if(!exactKeys(spec,['version','mode','levelId','sceneId','objectiveId','heroIds','opponents','seed','rules'])||spec.version!==1)fail('setup format');
 if(!['training','campaign'].includes(spec.mode))fail('mode');
 if(spec.sceneId!==SCENE_ID||(spec.objectiveId!==OBJECTIVE_ID&&!(spec.mode==='training'&&spec.objectiveId==='survive-three')))fail('scene/objective is not installed');
 if(!Number.isInteger(spec.seed)||spec.seed<0||spec.seed>0xffffffff)fail('seed');
 if(!exactKeys(spec.rules,[])&&!(spec.mode==='training'&&exactKeys(spec.rules,['practice'])))fail('invalid rules');
 if(!validTrainingSquad(spec.heroIds))fail('unavailable, duplicate identity or squad size');
 if(!Array.isArray(spec.opponents)||spec.opponents.length<1||spec.opponents.length>4)fail('opponent count');
 const opponentIds=new Set();
 for(const o of spec.opponents){
  if(!exactKeys(o,['id','archetype'])||!archetypes.includes(o.archetype)||typeof o.id!=='string'||!new RegExp('^'+o.archetype+'[1-4]?$').test(o.id)||opponentIds.has(o.id))fail('opponent instance ID or archetype');
  opponentIds.add(o.id);
 }
 if(spec.mode==='campaign'){
  if(spec.levelId!==1||!validSquad(spec.heroIds)||spec.seed!==DEFAULT_SEED||JSON.stringify(spec.opponents.map(({id,archetype})=>({id,archetype})))!==JSON.stringify(CAMPAIGN_OPPONENTS))fail('campaign fixture mismatch');
 }else if(spec.levelId!==null)fail('practice cannot specify campaign level');
 const rules={};
 if(Object.hasOwn(spec.rules,'practice')){
  const practice=structuredClone(spec.rules.practice);
  validateRules(practice,trainingState(spec));
  for(const row of Object.values(practice.units))Object.freeze(row);
  Object.freeze(practice.units);
  rules.practice=Object.freeze(practice);
 }
 return Object.freeze({...spec,heroIds:Object.freeze([...spec.heroIds]),opponents:Object.freeze(spec.opponents.map(o=>Object.freeze({...o}))),rules:Object.freeze(rules)});
}
export function campaignEncounter(heroIds=DEFAULT_SQUAD,levelId=1){return validateEncounter({version:1,mode:'campaign',levelId,sceneId:SCENE_ID,objectiveId:OBJECTIVE_ID,heroIds,opponents:CAMPAIGN_OPPONENTS,seed:DEFAULT_SEED,rules:{}})}
export function trainingEncounter(heroIds=['kika'],opponents=[{id:'striker1',archetype:'striker'}]){return validateEncounter({version:1,mode:'training',levelId:null,sceneId:SCENE_ID,objectiveId:OBJECTIVE_ID,heroIds,opponents,seed:DEFAULT_SEED,rules:{}})}
export function createEncounterBattle(raw){
 const spec=validateEncounter(raw);
 if(spec.mode==='campaign')return createReviewBattle(spec.heroIds);
 return trainingState(spec,spec.rules.practice);
}
function trainingState(spec,practice){
 const s=createBattle({heroIds:spec.heroIds,candidateIds:spec.heroIds.filter(id=>STAGED_REVIEW_IDS.includes(id)),rngSeed:spec.seed,opponents:spec.opponents,training:{objectiveId:spec.objectiveId,practice}});
 s.heroSlots=[...spec.heroIds];s.enemySlots=spec.opponents.map(o=>o.id);s.encounterMode='training';
 for(const u of s.units)if(u.team==='hero'&&byId(u.id)?.readiness==='staged')u.name=byId(u.id).name;
 return s;
}
// A new run/restart invalidates old callbacks. One terminal event, one writer.
export function createRunGate(){
 let active=null,next=0;
 return Object.freeze({
  begin(raw){const spec=validateEncounter(raw);active=Object.freeze({spec,runId:++next});return active},
  restart(){return active?this.begin(active.spec):null},
  leave(){active=null},
  get active(){return active},
  consume(result){
   if(!active||!result||result.runId!==active.runId||result.mode!==active.spec.mode||result.levelId!==active.spec.levelId||!['victory','defeat'].includes(result.outcome))return null;
   const done=active;active=Object.freeze({...done,consumed:true});
   return done.consumed?null:{spec:done.spec,outcome:result.outcome,koHeroIds:(Array.isArray(result.koHeroIds)?result.koHeroIds:[]).filter(id=>done.spec.heroIds.includes(id))};
  }
 });
}
