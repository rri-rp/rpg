import {personnel, levels, DEFAULT_SQUAD, SQUAD_SIZE, byId, isReviewPlayable, validSquad, canLaunch, recoverSelection, PROGRESS_KEY, emptyProgress, recoverProgress, levelState, recordLevelOutcome} from './campaign.mjs';
import {campaignEncounter,trainingEncounter,createRunGate} from './encounter.mjs';
import {hasReviewArt,standingArt} from './review-art.mjs';
import {visuals} from './visual-pack.mjs';
import {installLab} from './lab-controls.mjs';
const $=id=>document.getElementById(id);
const FRAME='outliers-review-personnel-v1';
const artIds=new Set(standingArt);
const artHeight={kika:.87,grit:1,protocol:.95};
const runs=createRunGate();
let trainingHero='kika';
let root, app, squad=DEFAULT_SQUAD.slice(), filter='Ready', query='', slot=0, focused=DEFAULT_SQUAD[0], selectedLevel=null, activeLevel=null, progress=emptyProgress(), lastOutcome=null;
const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!=null)x.textContent=text;return x};
const btn=(text,fn,cls='command-button')=>{const x=el('button',cls,text);x.type='button';x.onclick=fn;return x};
const asset=p=>typeof window.__asset==='function'?window.__asset(p):p;


// Pure transaction: the active three-person engineering fixture remains valid.
// Preview and cancel never mutate the squad; a duplicate or held candidate cannot be committed.
export function replaceSquadSlot(ids,index,candidateId){
 if(!validSquad(ids)||!Number.isInteger(index)||index<0||index>=SQUAD_SIZE||!isReviewPlayable(candidateId))return ids.slice();
 if(ids.includes(candidateId)&&ids[index]!==candidateId)return ids.slice();
 let next=ids.slice();next[index]=candidateId;
 return validSquad(next)?next:ids.slice();
}
function page(name){root.dataset.current=name;for(const x of root.querySelectorAll('[data-screen]'))x.hidden=x.dataset.screen!==name;for(const x of root.querySelectorAll('[data-view]')){if(x.dataset.view===name)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')}root.scrollTop=0;}
function persist(){try{if(validSquad(squad))localStorage.setItem(FRAME,JSON.stringify({squad}))}catch{}}
function persistProgress(){try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(progress))}catch{}}
const levelNumber=id=>String(id).padStart(2,'0');
function picture(p,cls){const box=el('div',cls);const pending=el('div','art-pending','ART PENDING');box.append(pending);const path=p?visuals.resolve(p.id,'portrait').src:null;if(path){const image=el('img','standing-art');image.alt='';image.draggable=false;image.decoding='async';image.onload=()=>box.classList.add('art-loaded');image.onerror=()=>{image.hidden=true;box.classList.remove('art-loaded')};image.src=path;box.append(image);
 visuals.warm([p.id],{scene:false}).then(()=>{if(image.isConnected)image.src=asset(visuals.resolve(p.id,'portrait').src)})}return box}
function slotFocus(i){slot=i;focused=squad[i];renderHR();}
function candidateFocus(id){focused=id;renderHR();}
function isPending(){return focused!==squad[slot]}
function isEligible(p){return p?.reviewPlayable===true&&validSquad(squad.map((id,i)=>i===slot?p.id:id))}
function renderLineup(){
 const p=$('selected-personnel');p.replaceChildren();
 for(let i=0;i<SQUAD_SIZE;i++){
  const assigned=byId(squad[i]);const candidate=byId(focused);const preview=i===slot&&isPending()&&isEligible(candidate);const shown=preview?candidate:assigned;
  const x=btn('',()=>slotFocus(i),'standing-slot'+(i===slot?' selected':'')+(preview?' preview':''));
  x.setAttribute('aria-label',`Slot ${i+1}, ${assigned?.name||'Vacant'}${preview?', previewing '+shown.name:''}. Select to replace.`);
  x.setAttribute('aria-pressed',String(i===slot));x.dataset.slot=String(i+1);
  const photo=picture(shown,'stage-portrait');photo.style.setProperty('--figure-height',String(artHeight[shown?.id]??.92));
  const ground=el('div','ground-light');ground.setAttribute('aria-hidden','true');
  const label=el('div','figure-label');label.append(el('span','figure-index',String(i+1).padStart(2,'0')),el('strong','figure-name',shown?.name||'Vacant'),el('span','figure-role',preview?'PREVIEW — NOT ASSIGNED':shown?.tier+' · '+(shown?.role||'Role pending')));
  const change=el('span','swap-label',i===slot?'REPLACE':'SELECT');label.append(change);
  x.append(ground,photo,label);p.append(x);
 }
 $('squad-count').textContent=squad.length+' / '+SQUAD_SIZE;
 $('assignment-level').textContent=selectedLevel?'LEVEL '+levelNumber(selectedLevel)+' · TRAINING CELL':'PERSONNEL / ROSTER';
 $('deploy-label').textContent=selectedLevel?'Start level '+levelNumber(selectedLevel):'Choose level';
 $('deploy-button').disabled=isPending()||(selectedLevel!==null&&!canLaunch(selectedLevel,squad,progress));
 $('selection-note').textContent=isPending()?'Confirm or cancel your preview.':'Select a standing character, then choose a replacement below.';
}
function details(p){
 if(!p)p=byId(squad[slot]);
 const current=byId(squad[slot]);const d=$('person-detail');d.replaceChildren();
 const pending=isPending();const eligible=isEligible(p);
 const context=el('div','inspector-context');context.append(el('span','eyebrow',`SLOT ${String(slot+1).padStart(2,'0')}`),el('span','inspector-state'+(p.reviewPlayable?' active':' hold'),p.readiness==='staged'?'MECHANICS STAGED':p.reviewPlayable?'WORKING':'KIT HELD'));
 const heading=el('h2','inspector-name',p.name);const meta=el('div','inspector-meta',`${p.tier} / ${p.faction} / ${p.role||'Role pending'}`);
 const body=el('div','inspector-body');
 if(p.abilities?.length){const list=el('ul','kit-list');for(const a of p.abilities){const item=el('li','');item.append(el('b','',typeof a==='string'?a:a.name));if(typeof a==='object'&&a.cost!=null)item.append(el('span','',a.cost+' EN'));list.append(item)}body.append(list)}
 if(p.readiness==='staged'||!p.reviewPlayable){body.append(el('p','kit-hold',p.note||'This personnel form remains gated.'))}
 const bottom=el('div','inspector-controls');
 if(pending){
  const prompt=eligible?`Replace ${current.name} with ${p.name}?`:p.reviewPlayable?'Already assigned to another slot, or conflicting identity.':'Awaiting kit tests.';
  bottom.append(el('p','transaction-message',prompt));
  const controls=el('div','transaction-buttons');const confirm=btn('Confirm',()=>{squad=replaceSquadSlot(squad,slot,p.id);focused=squad[slot];persist();renderHR()},'command-button primary');confirm.disabled=!eligible;
  const cancel=btn('Cancel',()=>{focused=squad[slot];renderHR()},'command-button secondary');controls.append(cancel,confirm);bottom.append(controls);
 } else bottom.append(el('p','transaction-message','Assigned to this cell. Select any candidate below to preview a replacement.'));
 d.append(context,heading,meta,body,bottom);
}
function renderRoster(){
 const result=$('personnel-list');const scrollLeft=result.scrollLeft;result.replaceChildren();
 const match=p=>(filter==='All'||(filter==='Ready'?p.reviewPlayable:filter==='Held'?!p.reviewPlayable:p.faction===filter))&&p.name.toLowerCase().includes(query.toLowerCase());
 const candidates=personnel.filter(match);
 for(const p of candidates){
  const assigned=squad.indexOf(p.id);const x=btn('',()=>candidateFocus(p.id),'candidate'+(p.id===focused?' focused':'')+(p.reviewPlayable?'':' held'));x.dataset.form=p.id;
  x.setAttribute('aria-label',`${p.name}, ${p.role||'role pending'}, ${assigned>=0?'assigned to slot '+(assigned+1):p.readiness==='staged'?'mechanics staged, available':p.reviewPlayable?'working, available':'kit held'}`);
  x.setAttribute('aria-pressed',String(p.id===focused));
  const portrait=picture(p,'candidate-portrait');const info=el('span','candidate-info');info.append(el('strong','candidate-name',p.name),el('span','candidate-role',assigned>=0?`SLOT ${String(assigned+1).padStart(2,'0')}`:p.readiness==='staged'?'STAGED · '+p.role:p.reviewPlayable?p.role||'Ready':'HELD'));
  x.append(portrait,info);result.append(x);
 }
 if(!candidates.length)result.append(el('p','empty','No personnel match.'));
 result.scrollLeft=scrollLeft;
 $('personnel-totals').textContent=`${personnel.filter(p=>p.readiness==='working').length} WORKING + ${personnel.filter(p=>p.readiness==='staged').length} STAGED / ${personnel.length} STANDARD`;
}
function renderHR(){renderLineup();details(byId(focused));renderRoster()}
// Campaign selection and battle launch are separate, explicit transitions.
function selectLevel(id){
 if(levelState(id,progress)==='locked')return;
 selectedLevel=id;renderLevels();
}
function renderInspector(){
 const d=$('level-detail'),level=levels.find(l=>l.id===selectedLevel);
 if(!level){
  d.replaceChildren(el('span','eyebrow','CHAPTER ONE'),el('h2','','Select a level'),el('p','operation-status '+(progress.cleared.includes(1)?'cleared':'ready'),progress.cleared.includes(1)?'LEVEL 01 CLEARED · REPLAY AVAILABLE':'LEVEL 01 AVAILABLE'),el('p','operation-objective','Choose an available operation on the map. Assign your team before entering training.'),el('p','muted','Levels 02–30 remain locked until their encounters are implemented and the preceding level is cleared.'));
  if(lastOutcome)d.append(el('p','operation-result',lastOutcome==='victory'?'Last mission: cleared.':'Last mission: defeated. Try again.'));
  return;
 }
 const state=levelState(level.id,progress);
 d.replaceChildren(el('span','eyebrow','LEVEL '+levelNumber(level.id)+' / CHAPTER ONE'),el('h2','',level.title==='Training review'?'Training facility':level.title),el('p','operation-status '+(state==='cleared'?'cleared':'ready'),state==='cleared'?'CLEARED · REPLAY AVAILABLE':'AVAILABLE · PLAYABLE REVIEW'),el('p','operation-objective','Qualification training. Three personnel versus four Commons.'),el('p','muted','Select or confirm your team to begin. Other levels stay locked until their encounters are ready.'));
 if(lastOutcome)d.append(el('p','operation-result',lastOutcome==='victory'?'Last mission: victory.':'Last mission: defeat.'));
 const actions=el('div','campaign-actions');const startBtn=btn('Start level '+levelNumber(level.id),launch,'command-button primary');startBtn.disabled=!canLaunch(level.id,squad,progress);const assignBtn=btn('Assign personnel',openHR,'command-button secondary');actions.append(startBtn,assignBtn);d.append(actions);
}
function renderLevels(){
 const wrap=$('level-list');wrap.replaceChildren();
 const grid=el('div','campaign-grid');
 for(const level of levels){
  const state=levelState(level.id,progress),b=btn('',()=>selectLevel(level.id),'campaign-tile '+state+(selectedLevel===level.id?' selected':''));
  b.dataset.level=String(level.id);b.disabled=state==='locked';b.setAttribute('aria-label','Level '+levelNumber(level.id)+(level.id===1?' Training facility':'')+', '+state);b.setAttribute('aria-pressed',String(selectedLevel===level.id));
  const n=el('strong','campaign-number',levelNumber(level.id)),label=el('span','campaign-state',state==='cleared'?'CLEARED':state==='available'?'READY':'LOCKED');
  b.append(n,label);grid.append(b);
 }
 wrap.append(grid);
 $('level-count').textContent=progress.cleared.length+' / '+levels.length+' CLEARED';
 renderInspector();
}
function openLevels(reset=false){focused=squad[slot];if(reset)selectedLevel=null;app.hidden=true;root.hidden=false;page('levels');renderLevels()}
function openHR(){focused=squad[slot];filter='Ready';query='';$('person-filter').value=filter;$('person-search').value='';page('hr');renderHR()}
function dispatchRun(run){
 if(!run)return;
 activeLevel=run.spec.levelId;root.hidden=true;app.hidden=false;
 window.dispatchEvent(new CustomEvent('outliers:launch',{detail:run}));
}
function openTraining(){focused=squad[slot];app.hidden=true;root.hidden=false;page('training');
 const select=$('training-hero');select.replaceChildren();
 for(const p of personnel.filter(x=>x.reviewPlayable)) {const option=el('option','',p.name+' · '+p.role);option.value=p.id;select.append(option)}
 select.value=trainingHero;
 if(!select.value)select.value='kika';trainingHero=select.value;
}
function launchTraining(){try{const spec=trainingEncounter([trainingHero]);dispatchRun(runs.begin(spec))}catch(e){$('training-note').textContent=e.message}}
function launch(){
 if(selectedLevel===null){openLevels(true);return}
 if(!canLaunch(selectedLevel,squad,progress)||isPending())return;
 const spec=campaignEncounter(squad,selectedLevel);persist();dispatchRun(runs.begin(spec));
}
export function goHome(){runs.leave();focused=squad[slot];selectedLevel=null;activeLevel=null;app.hidden=true;root.hidden=false;page('home')}
export function initShell(){
 root=$('command');app=$('app');
 try{squad=recoverSelection(localStorage.getItem(FRAME));progress=recoverProgress(localStorage.getItem(PROGRESS_KEY))}catch{squad=DEFAULT_SQUAD.slice();progress=emptyProgress()}
 focused=squad[slot];lastOutcome=progress.lastResult?.outcome??null;
 root.style.setProperty('--facility',`url("${asset(hasReviewArt?'./assets/visual-refinement/facility.webp':'./assets/environments/training-facility/bg-mid.svg')}")`);
 $('title-lineup').onerror=()=>{$('title-lineup').hidden=true};if(artIds.has('title'))$('title-lineup').src=asset('./assets/personnel/title.webp');else $('title-lineup').hidden=true;
 for(const b of root.querySelectorAll('[data-view]'))b.onclick=()=>{if(b.dataset.view==='home')goHome();else if(b.dataset.view==='hr')openHR();else openLevels()};
 installLab(spec=>dispatchRun(runs.begin(spec)));
 $('training-button').onclick=openTraining;$('training-start').onclick=launchTraining;$('training-hero').onchange=e=>{trainingHero=e.target.value};
 $('start-button').onclick=openHR;$('continue-button').onclick=()=>openLevels(true);$('deploy-button').onclick=launch;
 $('menu-back').onclick=()=>{const mode=runs.active?.spec.mode;runs.leave();window.dispatchEvent(new Event('outliers:leave'));activeLevel=null;if(mode==='training')openTraining();else openLevels()};
 window.addEventListener('outliers:restart',()=>dispatchRun(runs.restart()));
 window.addEventListener('outliers:level-result',event=>{
  const r=runs.consume(event.detail);
  if(!r||r.spec.mode!=='campaign')return;
  lastOutcome=r.outcome;progress=recordLevelOutcome(progress,r.spec.levelId,r.outcome);persistProgress();
 });
 $('person-search').addEventListener('input',e=>{query=e.target.value;renderRoster()});$('person-filter').addEventListener('change',e=>{filter=e.target.value;renderRoster()});
 goHome();
}
