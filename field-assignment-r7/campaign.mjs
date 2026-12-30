// Chapter One review flow. The encounter engine is deliberately separate.
// Personnel authorization, gameplay implementation and art readiness are distinct.
import {personnel,STAGED_REVIEW_IDS} from './personnel.mjs';
import {createBattle} from './engine.mjs';
import {levels} from './levels.mjs';
export const DEFAULT_SQUAD=['kika','grit','protocol'];
export const SQUAD_SIZE=3; // existing Level One engineering fixture, not final campaign team size
export {personnel,levels};
export const byId=id=>personnel.find(p=>p.id===id);
export const isReviewPlayable=id=>byId(id)?.reviewPlayable===true;
export function validSquad(ids){return Array.isArray(ids)&&ids.length===SQUAD_SIZE&&ids.every(isReviewPlayable)&&new Set(ids).size===SQUAD_SIZE&&new Set(ids.map(id=>byId(id).identity)).size===SQUAD_SIZE}
export function toggleSquad(ids,id){if(!isReviewPlayable(id))return ids.slice();if(ids.includes(id))return ids.filter(x=>x!==id);return ids.length<SQUAD_SIZE&&!ids.some(x=>byId(x)?.identity===byId(id).identity)?[...ids,id]:ids.slice();}
// A level needs both progression eligibility and an implemented encounter.
// Unlock logic is generic; the only present encounter is the existing L01 fixture.
export const IMPLEMENTED_LEVELS=Object.freeze([1]);
export const PROGRESS_KEY='outliers-campaign-progress-v1';
export const emptyProgress=()=>({version:1,cleared:[],lastResult:null});
export function normalizeProgress(value,implemented=IMPLEMENTED_LEVELS){
 if(!value||value.version!==1||!Array.isArray(value.cleared))return emptyProgress();
 const reported=new Set(value.cleared.filter(Number.isInteger)),cleared=[];
 for(const l of levels){if(!implemented.includes(l.id)||!reported.has(l.id)||(l.id>1&&!cleared.includes(l.id-1)))break;cleared.push(l.id);}
 const r=value.lastResult,eligible=r&&Number.isInteger(r.level)&&levels.some(l=>l.id===r.level)&&implemented.includes(r.level)&&(r.level===1||cleared.includes(r.level-1));
 const lastResult=eligible&&['victory','defeat'].includes(r.outcome)&&(r.outcome!=='victory'||cleared.includes(r.level))?{level:r.level,outcome:r.outcome}:null;
 return {version:1,cleared,lastResult};
}
export function recoverProgress(raw){try{return normalizeProgress(JSON.parse(raw))}catch{return emptyProgress()}}
export function levelState(level,progress=emptyProgress(),implemented=IMPLEMENTED_LEVELS){
 if(!Number.isInteger(level)||!levels.some(l=>l.id===level))return 'locked';
 const p=normalizeProgress(progress,implemented);
 if(!implemented.includes(level))return 'locked';
 if(p.cleared.includes(level))return 'cleared';
 return level===1||p.cleared.includes(level-1)?'available':'locked';
}
export function recordLevelOutcome(progress,level,outcome,implemented=IMPLEMENTED_LEVELS){
 const p=normalizeProgress(progress,implemented);
 if(!['victory','defeat'].includes(outcome)||levelState(level,p,implemented)==='locked')return p;
 return {...p,cleared:outcome==='victory'&&!p.cleared.includes(level)?[...p.cleared,level]:p.cleared,lastResult:{level,outcome}};
}
export function canLaunch(level,ids,progress=emptyProgress()){return levelState(level,progress)!=='locked'&&validSquad(ids)}
export function recoverSelection(raw){try{const ids=JSON.parse(raw)?.squad;return validSquad(ids)?ids:DEFAULT_SQUAD.slice()}catch{return DEFAULT_SQUAD.slice()}}

// The same path serves the HR launch and every restart; only selected,
// explicitly authorized review candidates can opt into the combat engine.
export function reviewBattleOptions(ids=DEFAULT_SQUAD){
 if(!validSquad(ids))throw new Error('Invalid review squad');
 return {heroIds:ids.slice(),candidateIds:ids.filter(id=>STAGED_REVIEW_IDS.includes(id))};
}
export function createReviewBattle(ids=DEFAULT_SQUAD){
 const opts=reviewBattleOptions(ids),s=createBattle(opts);
 s.heroSlots=opts.heroIds.slice();
 for(const u of s.units)if(u.team==='hero'&&byId(u.id)?.readiness==='staged')u.name=byId(u.id).name;
 return s;
}
