import {validateEncounter,trainingEncounter} from './encounter.mjs';
import {engagement,MARKS} from './presentation.mjs';

export function fourByFour(heroIds=['grit','protocol','kika','rig']) {
  if (heroIds.length!==4) throw Error('Four allies required');
  return trainingEncounter(heroIds,Array.from({length:4},(_,i)=>({id:'striker'+(i+1),archetype:'striker'})));
}

// Percent of stage. Positions belong to an encounter, never to the live-unit list.
export function formationFor(raw) {
  const spec=validateEncounter(raw);
  const rows={hero:spec.heroIds,enemy:spec.opponents.map(o=>o.id)};
  const slots=new Map();
  for (const [team,ids] of Object.entries(rows)) {
    ids.forEach((id,slot)=>{
      const hero=team==='hero';
      const legacy=hero?[8.8,23.6,37.5][slot]:MARKS[id];
      const center=hero?25:75;
      const x=spec.mode==='campaign'?legacy:center+(slot-(ids.length-1)/2)*12;
      slots.set(id,Object.freeze({id,team,slot,x,bottom:20.3}));
    });
  }
  function position(id) {
    if (!slots.has(id)) throw Error('Unknown actor');
    return slots.get(id);
  }
  function body(state,id) {
    const home=position(id);
    const link=id==='grit'?engagement(state):null;
    if (!link) return {...home,link:null};
    const target=position(link.target);
    const wide=spec.opponents[target.slot].archetype==='bulwark';
    return {...home,x:target.x-(wide?12:9.3),bottom:17.5,link};
  }
  function neighbors(state,id) {
    const {team,slot}=position(id);
    return [slot-1,slot+1].map(i=>rows[team][i])
      .filter(key=>key && state.units.some(u=>u.id===key&&u.team===team&&u.hp>0));
  }
  function touch(id,width) {
    const x=position(id).x*width/100;
    if (!Number.isFinite(x)||width<500) throw Error('Stage too narrow');
    return {left:x-22,right:x+22};
  }
  return {position,body,neighbors,touch};
}
