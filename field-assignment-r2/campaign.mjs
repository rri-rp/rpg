// Chapter One review flow. The encounter engine is deliberately separate.
// Personnel authorization, gameplay implementation and art readiness are distinct.
import {personnel} from './personnel.mjs';
import {levels} from './levels.mjs';
export const DEFAULT_SQUAD=['kika','grit','protocol'];
export const SQUAD_SIZE=3; // existing Level One engineering fixture, not final campaign team size
export {personnel,levels};
export const byId=id=>personnel.find(p=>p.id===id);
export function validSquad(ids){return Array.isArray(ids)&&ids.length===SQUAD_SIZE&&new Set(ids).size===SQUAD_SIZE&&ids.every(id=>byId(id)?.playable===true)}
export function toggleSquad(ids,id){if(!byId(id)?.playable)return ids.slice();if(ids.includes(id))return ids.filter(x=>x!==id);return ids.length<SQUAD_SIZE?[...ids,id]:ids.slice();}
export function canLaunch(level,ids){return level===1&&validSquad(ids)}
export function recoverSelection(raw){try{const ids=JSON.parse(raw)?.squad;return validSquad(ids)?ids:DEFAULT_SQUAD.slice()}catch{return DEFAULT_SQUAD.slice()}}
