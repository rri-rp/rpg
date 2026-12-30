import {personnel, levels, DEFAULT_SQUAD, SQUAD_SIZE, byId, isReviewPlayable, validSquad, canLaunch, recoverSelection} from './campaign.mjs';
import {hasReviewArt,standingArt} from './review-art.mjs';
import {developmentCandidateArt} from './presentation.mjs';
const $=id=>document.getElementById(id);
const FRAME='outliers-review-personnel-v1';
const artIds=new Set(standingArt);
const artHeight={kika:.87,grit:1,protocol:.95};
let root, app, squad=DEFAULT_SQUAD.slice(), filter='Ready', query='', slot=0, focused=DEFAULT_SQUAD[0], selectedLevel=1;
const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!=null)x.textContent=text;return x};
const btn=(text,fn,cls='command-button')=>{const x=el('button',cls,text);x.type='button';x.onclick=fn;return x};
const asset=p=>typeof window.__asset==='function'?window.__asset(p):p;
const standing=id=>artIds.has(id)?asset('./assets/personnel/'+id+'.webp'):null;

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
function picture(p,cls){const box=el('div',cls);const pending=el('div','art-pending','ART PENDING');box.append(pending);const path=standing(p?.id)??(p?.readiness==='staged'?developmentCandidateArt(p.id):null);if(path){const image=el('img','standing-art');image.alt='';image.draggable=false;image.decoding='async';image.onload=()=>box.classList.add('art-loaded');image.onerror=()=>{image.hidden=true;box.classList.remove('art-loaded')};image.src=path;box.append(image)}return box}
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
 $('deploy-button').disabled=!canLaunch(1,squad)||isPending();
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
  const assigned=squad.indexOf(p.id);const x=btn('',()=>candidateFocus(p.id),'candidate'+(p.id===focused?' focused':'')+(p.reviewPlayable?'':' held'));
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
function selectLevel(level){
 selectedLevel=level.id;const d=$('level-detail');d.replaceChildren(el('span','eyebrow',`LEVEL ${String(level.id).padStart(2,'0')} / ${level.phase||'CHAPTER ONE'}`),el('h2','',level.title),el('p','operation-status '+(level.id===1?'ready':'hold'),level.id===1?'PLAYABLE REVIEW':'PLANNING ONLY'),el('p','operation-objective',level.objective),el('p','muted',level.setting||''),el('p','muted',level.dependency||'Exact encounter and final visual approval pending.'));
 if(level.id===1){const launchBtn=btn('Assign personnel',()=>{openHR()},'command-button primary');d.append(launchBtn)}
 for(const x of $('level-list').querySelectorAll('button[data-level]'))x.setAttribute('aria-current',x.dataset.level===String(level.id)?'true':'false');
}
function renderLevels(){
 const wrap=$('level-list');wrap.replaceChildren();const phases=[...new Set(levels.map(l=>l.phase))];
 for(const phase of phases){const group=el('section','level-group');group.append(el('h3','',phase||'Chapter One'));const items=el('div','level-grid');for(const l of levels.filter(l=>l.phase===phase)){const b=btn('',()=>selectLevel(l),'level-row '+(l.id===1?'playable':''));b.dataset.level=String(l.id);b.append(el('strong','level-index',String(l.id).padStart(2,'0')),el('span','level-title',l.title),el('small','',l.id===1?'Review':'Plan'));items.append(b)}group.append(items);wrap.append(group)}
 if(levels.length)selectLevel(levels.find(l=>l.id===selectedLevel)??levels[0]);$('level-count').textContent=`${levels.length} PLANNED / 1 PLAYABLE`;
}
function openHR(){focused=squad[slot];filter='Ready';query='';$('person-filter').value=filter;$('person-search').value='';page('hr');renderHR()}
function launch(){if(!canLaunch(1,squad)||isPending())return;persist();root.hidden=true;app.hidden=false;window.dispatchEvent(new CustomEvent('outliers:launch',{detail:{heroIds:squad.slice()}}))}
export function goHome(){focused=squad[slot];app.hidden=true;root.hidden=false;page('home')}
export function initShell(){
 root=$('command');app=$('app');
 try{squad=recoverSelection(localStorage.getItem(FRAME))}catch{squad=DEFAULT_SQUAD.slice()}
 focused=squad[slot];
 root.style.setProperty('--facility',`url("${asset(hasReviewArt?'./assets/visual-refinement/facility.webp':'./assets/environments/training-facility/bg-mid.svg')}")`);
 $('title-lineup').onerror=()=>{$('title-lineup').hidden=true};if(artIds.has('title'))$('title-lineup').src=asset('./assets/personnel/title.webp');else $('title-lineup').hidden=true;
 for(const b of root.querySelectorAll('[data-view]'))b.onclick=()=>{if(b.dataset.view==='home')goHome();else if(b.dataset.view==='hr')openHR();else{focused=squad[slot];page('levels');renderLevels()}};
 $('start-button').onclick=openHR;$('continue-button').onclick=()=>{focused=squad[slot];launch()};$('deploy-button').onclick=launch;
 $('menu-back').onclick=()=>{window.dispatchEvent(new Event('outliers:leave'));goHome()};
 $('person-search').addEventListener('input',e=>{query=e.target.value;renderRoster()});$('person-filter').addEventListener('change',e=>{filter=e.target.value;renderRoster()});
 goHome();
}
