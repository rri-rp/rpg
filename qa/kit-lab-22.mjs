// Diagnostic harness for the real combat engine; not a separate game or production menu.
import * as game from './engine.mjs';
const $=id=>document.getElementById(id), node=(t,txt)=>{let e=document.createElement(t);if(txt!=null)e.textContent=txt;return e};
const opts={heroIds:['held-5','tensile','bastion'],candidateIds:['held-5'],rngSeed:1312};
let s,selected=null,primary=null,log=[],busy=false;
function describe(u){return Object.entries(u.status||{}).map(([k,v])=>k+':'+(typeof v==='object'?JSON.stringify(v):v)).join(' · ');}
function previewText(p){
 if(p?.resolution?.events){const events=p.resolution.events.filter(e=>['impact','shield-absorb','shield-only-impact','intercept','counter','ko','echo','stage','pass'].includes(e.type));const names=id=>s.units.find(x=>x.id===id)?.name??id;return events.map(e=>e.type+' '+names(e.actorId)+' → '+names(e.targetId)+(e.amount!=null?' '+e.amount:'')).join(' | ') || (p.effects??[]).map(e=>Object.entries(e).map(([k,v])=>k+': '+JSON.stringify(v)).join(' · ')).join(' | ');}
 return (p?.effects??[]).map(e=>{if(e.energy){const g=e.energy;return '+ '+g.grant+' EN · '+g.energyNow+' → '+g.energyAfterGrant+' · next start '+g.nextStart+(g.newlyAffordable?.length?' · enables '+g.newlyAffordable.map(id=>s.units.find(x=>x.id===e.targetId)?.actions.find(a=>a.id===id)?.name??id).join(', '):'')}if(e.cleanse)return 'Remove '+(e.cleanse.map(x=>x.tag??x).join(', ')||'no effects');if(e.ward)return 'Ward '+e.ward+' until activation '+e.expiresAt;if(e.boon)return 'Strip '+e.boon.tag;if(e.deadAir)return e.deadAir.kind+' '+e.deadAir.actionId;if(e.skipRound!=null)return (s.units.find(x=>x.id===e.targetId)?.name??e.targetId)+' skips round '+e.skipRound;if(e.freeze)return 'Freeze next activation';return Object.entries(e).filter(([k])=>k!=='targetId').map(([k,v])=>k+': '+JSON.stringify(v)).join(' · ')}).join(' | ')}
function writeEvents(events){log.push(...events);$('events').textContent=log.slice(-24).map(x=>JSON.stringify(x)).join('\n');$('events').scrollTop=$('events').scrollHeight;}
function button(text,fn,disabled=false){const b=node('button',text);b.disabled=disabled;b.addEventListener('click',fn);return b;}
const actor=()=>s.units.find(x=>x.id===s.activeId);
function render(){
 const u=actor();$('turn').textContent=s.outcome?'Outcome: '+s.outcome:'Round '+s.round+' | '+(u?.name??u?.id)+' | '+(u?.energy??0)+' EN';
 const a=u?.actions.find(x=>x.id===selected);
 const legal=selected?(primary?game.legalSecondaryTargets(s,selected,primary):game.legalTargets(s,selected)):[];
 $('prompt').textContent=s.outcome?'Fixture complete.':busy?'Enemy is acting.':selected?((a?.name??selected)+' — tap '+(primary?'second':'highlighted')+' target'):'Select an available action.';
 $('units').replaceChildren();for(const x of [...s.units,...s.deployables]){
  const b=button(x.name??x.id,()=>{if(legal.includes(x.id)){if(primary){run(selected,primary,x.id);return;}if(game.legalSecondaryTargets(s,selected,x.id).length){primary=x.id;render();return;}run(selected,x.id);}},!legal.includes(x.id));
  b.disabled=false;b.className='unit '+(legal.includes(x.id)?'legal ':'')+(x.id===s.activeId?'active':'');b.setAttribute('aria-disabled',String(!legal.includes(x.id)));
  b.append(node('div',x.hp+'/'+x.maxHp+' HP'+(x.energy!=null?' · '+x.energy+'/10 EN':'')),node('small',describe(x)));if(legal.includes(x.id)&&typeof game.previewCandidateAction==='function'&&selected?.startsWith('held-')){const p=game.previewCandidateAction(s,selected,x.id);const note=node('small',previewText(p));note.style.display='block';note.style.color='#ffd1a8';b.append(note);}$('units').append(b);
 }
 $('actions').replaceChildren();$('retreat').replaceChildren();
 if(s.outcome||busy||u?.team!=='hero')return;
 for(const a of u.actions){const targets=game.legalTargets(s,a.id);const cost=game.actionCost(s,a.id);let why='';if(!targets.length){if(cost>u.energy)why='Not enough EN';else if(typeof game.previewCandidateAction==='function'&&u.id.startsWith('held-')){const candidates=a.target==='self'?[u]:s.units.filter(x=>x.hp&&(a.target==='other'?x.team===u.team&&x!==u:a.target==='ally'?x.team===u.team:a.target==='foe'||a.target==='hostile'?x.team!==u.team:true));why=game.previewCandidateAction(s,a.id,candidates[0]?.id)?.disabledReason??'No eligible target';}else why='No eligible target';}const b=button(a.name+' · '+cost+' EN'+(targets.length?'':' · '+why),()=>{selected=selected===a.id?null:a.id;primary=null;render()},!targets.length);if(a.id===selected)b.classList.add('selected');$('actions').append(b)}
 if((typeof game.canPass==='function'&&game.canPass(s))||u.actions.every(a=>game.legalTargets(s,a.id).length===0))$('actions').append(button('Pass (no legal action)',()=>run('pass',u.id)));
 if(typeof game.canRetreat==='function'&&game.canRetreat(s))$('retreat').append(button('Retreat · confirm defeat',()=>{if(confirm('Confirm retreat?')){const r=game.retreat(s,{confirm:true});writeEvents(r?.events??s.events);render()}}))
}
async function cycle(){if(busy)return;busy=true;while(!s.outcome&&actor()?.team==='enemy'){const r=game.enemyTurn(s);if(!r.ok)break;writeEvents(r.events);render();await new Promise(res=>setTimeout(res,120))}busy=false;render()}
function run(a,target,second){const r=game.perform(s,a,target,second);if(!r.ok){$('prompt').textContent='Rejected without spending';return;}selected=null;primary=null;writeEvents(r.events);render();cycle();}
function reset(fixture='normal'){s=game.createBattle(opts);const h=s.units.find(u=>u.id==='held-5');if(fixture!=='normal')h.hp=25;if(fixture==='charged')h.energy=10;selected=primary=null;log=[];if(fixture!=='normal')writeEvents([{type:'test-fixture',description:'Held-5 starts at 25 HP'+(fixture==='charged'?' and 10 EN':'')+' solely to inspect injury scaling. Other turns proceed normally.'}]);writeEvents(s.events);render();cycle();}
$('reset').onclick=()=>reset();$('charge').onclick=()=>reset('charged');$('injured').onclick=()=>reset('injured');reset();
