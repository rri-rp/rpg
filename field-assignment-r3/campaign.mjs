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
export function canLaunch(level,ids){return level===1&&validSquad(ids)}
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
