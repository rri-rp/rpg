import {driveEnemyCycle,activation} from './enemy-cycle.mjs';
import {revision} from './revision.mjs';
import {formationFor} from './formation.mjs';
import {visuals,personnelAnchor} from './visual-pack.mjs';
import {createLab} from './ability-lab.mjs';
import {labReport} from './lab-controls.mjs';
let formation,lab,last,combatFault=null;
const position=(state,id)=>formation.body(state,id);
function imageFor(u,surface){
 if(u.team==='hero')return visuals.resolve(u.id,surface).src;
 const path=unitArt(u);
 return visuals.status(path)==='unavailable'?developmentCandidateArt(u.id):path;
}
import {legalTargets,perform,enemyTurn,actionCost,rigForecast,legalSecondaryTargets,canPass,canRetreat,retreat} from './engine.mjs';
import {initShell} from './shell.mjs';
import {validateEncounter,createEncounterBattle} from './encounter.mjs';
import {held5InjuryStage} from './held-5.mjs';
import {candidateDisabledReason,candidatePlan,basicRange} from './candidate-review.mjs';
import {packetRecipient,contactSlot,developmentCandidateArt,ROOT,ART,MARKS,HEIGHTS,FX,iconPath,fxPath,allAssets,sceneryPaths,unitArt,statusMarks,visualPosition,gritPose,poseArt,engagement,gritFollowUp} from './presentation.mjs';
const $=s=>document.querySelector(s),stage=$('#stage'),actors=$('#actors'),fx=$('#fx');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let state,selected=null,busy=false,epoch=0,speed=1,activeRun=null,resultAnnounced=false,primaryTarget=null,stagedTarget=null;
const pendingWaits=new Map();
const wait=ms=>new Promise(resolve=>{const id=setTimeout(()=>{pendingWaits.delete(id);resolve()},reduce.matches?Math.min(20,ms):ms/speed);pendingWaits.set(id,resolve)});
function invalidateRun(){epoch++;for(const [id,resolve] of pendingWaits){clearTimeout(id);resolve()}pendingWaits.clear();for(const a of stage.getAnimations({subtree:true}))a.cancel();fx.replaceChildren();}
const n=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!=null)x.textContent=text;return x};
const img=(src,cls='',alt='')=>{const x=n('img',cls);x.src=src;x.alt=alt;x.draggable=false;return x};
const unit=id=>state.units.find(x=>x.id===id)||state.deployables.find(x=>x.id===id);
const living=()=>state.units.filter(x=>x.hp>0);
function unitNode(id){return Array.from(actors.children).find(x=>x.dataset.id===id)}
function cap(t){$('#detail').textContent=t}
function allowed(){return selected&&!busy?(primaryTarget?legalSecondaryTargets(state,selected,primaryTarget):legalTargets(state,selected)):[]}
const stagedTurn=()=>state.candidateIds?.includes(state.activeId)===true;
function actualAction(id){return unit(state.activeId)?.actions.find(a=>a.id===id)}
function costLabel(a){const opts=legalTargets(state,a.id),costs=[...new Set(opts.map(id=>actionCost(state,a.id,id)))].sort((a,b)=>a-b),v=costs[0]??actionCost(state,a.id);return costs.length>1?v+'–'+costs.at(-1):v===0?'0':v}
function describe(a){
 if(['impulse','pulse'].includes(a.id))return 'Target HP after this action only';
 const grit={combination:'Build Rhythm with hits; at 3 against this opponent, Combination becomes Uppercut.',square:'Redirect the target’s next direct offense to Grit.',clinch:'Restrain the target through its next activation; stay engaged.',pursuit:'Close in and commit to this opponent through Grit’s next activation. Build 2 Rhythm on hit.',overthrow:'Release engagement and delay the opponent’s action. Lower cost while holding them.',redline:'Discount powers for 3 activations, then fatigue.'};
 return grit[a.id]||a.description;
}
function setPose(el,pose){
 if(el?.dataset.id!=='grit')return;
 el.dataset.pose=pose;el.querySelector('.sprite').src=pose==='idle'?visuals.resolve('grit').src:visuals.resolve('grit','poses',pose).src;
}
function putActor(el,pos){el.style.setProperty('--x',pos.x+'%');el.style.bottom=pos.bottom+'%';}
function actorPos(el){return {x:parseFloat(el.style.getPropertyValue('--x')),bottom:parseFloat(el.style.bottom)}}
async function moveActor(el,pos,ms=230){
 if(!el)return;
 const from=actorPos(el);
 if(Math.abs(from.x-pos.x)<.1&&Math.abs(from.bottom-pos.bottom)<.1||reduce.matches){putActor(el,pos);return}
 el.classList.add('moving');
 const motion=el.animate([{left:from.x+'%',bottom:from.bottom+'%'},{left:pos.x+'%',bottom:pos.bottom+'%'}],{duration:ms/speed,fill:'forwards',easing:'cubic-bezier(.25,.65,.4,1)'});
 await wait(ms);putActor(el,pos);motion.cancel();el.classList.remove('moving');
}
function addStatus(parent,u){const row=n('span','status-row');for(const [key,label] of statusMarks(u).slice(0,4)){const icon=img(fxPath(key),'status-icon',label);icon.title=label;row.append(icon)}parent.append(row)}
function makeActor(u,targets){
 const b=n('button','actor '+u.team+(state.activeId===u.id?' active':'')+(targets.includes(u.id)?' legal':'')+(!u.hp?' down':'')+(selected&&!targets.includes(u.id)?' illegal':''));
 b.dataset.id=u.id;const pos=position(state,u.id);putActor(b,pos);if(pos.link)b.classList.add('engaged');b.style.setProperty('--height',(HEIGHTS[u.id]??HEIGHTS[u.archetype==='striker'?'striker1':u.archetype]??184)/390*100+'%');b.setAttribute('aria-label',u.name+', '+u.hp+' of '+u.maxHp+' HP'+(u.maxShield!=null?', '+(u.shield??0)+' personal shield':'')+(u.status.bastionShield?', '+u.status.bastionShield.hp+' temporary shield':''));b.addEventListener('click',()=>choose(u.id));
 const info=n('span','unit-info'),hp=n('span','hp-num',String(u.hp)),bar=n('span','hpbar'),fill=n('i');fill.style.width=(100*u.hp/u.maxHp)+'%';bar.append(fill);info.append(hp,bar);if(u.maxShield!=null||u.status.bastionShield||u.status.firebreakShield){const shield=n('span','shield-label',String((u.shield??0)+(u.status.bastionShield?.hp??0)+(u.status.firebreakShield?.hp??0))+' SH');info.append(shield)}addStatus(info,u);
 b.append(info,img(imageFor(u,'standing'),'sprite'),n('i','shadow'));
 if(u.team==='hero'){
  const meta=visuals.record(u.id),sprite=b.querySelector('.sprite');
  sprite.style.transformOrigin=meta.pivot.map(x=>x*100+'%').join(' ');
  sprite.style.scale=(meta.facing==='left'?-meta.scale:meta.scale)+' '+meta.scale;
  sprite.style.translate=((.5-meta.pivot[0])*100)+'% '+((1-meta.pivot[1])*100)+'%';
 }
 if(u.id==='grit'){
  setPose(b,gritPose(state));
  if(pos.link)b.append(n('span','engagement-label',pos.link.holding?'CLINCH':'PURSUIT'));
  if(u.status.redline)b.classList.add('redline-active');
 }
 const link=engagement(state);
 if(link?.target===u.id&&link.holding){
  b.classList.add('held-target');
  b.append(n('span','held-tag',link.restrained?'BASIC ONLY':'HELD'));
 }

 if(state.activeId===u.id||targets.includes(u.id))b.append(img(ROOT+'ui/'+(targets.includes(u.id)?'target-ring':'active-ring')+'.svg','ground-ring'));
 if(state.activeId===u.id||targets.includes(u.id)||u.id.startsWith('held-'))b.append(n('span','unit-name',u.name));
 if(targets.includes(u.id)&&['impulse','pulse'].includes(selected)){
  const hpText=basicRange(state,selected,u.id);
  if(hpText)b.querySelector('.unit-name').append(n('span','target-hp',hpText));
 }
 const persistent=n('span','persist');
 if(u.status.predictedBy)b.append(n('span','engagement-label','READ · '+u.status.predictedBy.kind.toUpperCase()));
 if(u.status.protection)persistent.append(img(fxPath('damping-ring'),'persist-ring'));
 if(u.status.borrow)persistent.append(img(fxPath('constriction-bands'),'persist-band'));
 if(u.status.clinch)persistent.append(img(fxPath('grapple-lock'),'persist-lock'));
 b.append(persistent);return b;
}
function constructFx(d){return d.kind==='patch'||d.kind==='medical-station'?'heal-sparkle':d.kind==='guard'||d.kind==='bastion-screen'?'shield-pulse':'deploy-ring'}
function constructLabel(d){return d.kind==='medical-station'?'MED':d.kind==='bastion-screen'?'WALL':d.kind.toUpperCase()}
function droneNode(d,index,targets){
 const owner=unit(d.targetId)||unit(d.ownerId),x=owner?position(state,owner.id).x:34;
 const b=n('button','drone '+(targets.includes(d.id)?'legal':selected?'non-target':''));
 b.dataset.id=d.id;b.style.setProperty('--x',(x+(index%2?5:-5))+'%');b.style.setProperty('--lift',(index%2?42:47)+'%');
 b.setAttribute('aria-label',d.name+', '+d.hp+' of '+d.maxHp+' HP');b.addEventListener('click',()=>choose(d.id));
 b.append(img(fxPath(constructFx(d)),'drone-symbol'),n('span','drone-hp',constructLabel(d)+' · '+d.hp+' HP'));return b;
}
function showReadyStatus(row,u){
 const label=text=>row.append(n('span','rhythm-label',text));
 const strong=text=>row.append(n('strong','',text));
 if(u.id==='rook'){
  const reserve=state.deployables.find(d=>d.ownerId===u.id&&d.kind==='medical-station');
  const attended=!u.status.stun&&!u.status.clinch;
  label(reserve?'Reserve '+reserve.hp+'/'+reserve.maxHp+' HP':'Reserve offline');
  if(reserve)strong((attended?'4':'2')+' HP/round');
  if(u.status.checkmate)strong('Checkmate '+u.status.checkmate.pending.length+' pending');
  else if(!state.checkmatePolicy)strong('Checkmate held');
 }else if(u.id==='tensile'){
  label('Next Chain '+[7,8,12][u.status.elasticChain??0]);
  if(u.status.tension)strong('Tension '+u.status.tension.charge+'/4');
  if(u.status.harden)strong('Harden');
  if(u.status.tensileGuard)strong('Guard '+u.status.tensileGuard.charges);
  if(u.status.rebound)strong('Rebound');
 }else if(u.id==='bastion'){
  label('Layers');
  for(const [i,layer] of (u.layers??[]).entries()){
   const kind=layer.effect?.split(':')[0];
   const text=kind?({lend:'Lend',screen:'Screen',coverage:'Cover'}[kind]??'Out'):String(layer.hp);
   const item=n('strong','',text);item.title='Layer '+(i+1)+': '+(kind?'committed to '+kind:layer.hp+'/20 personal shield');row.append(item);
  }
  if(u.status.coverage)strong('Pool '+u.status.coverage.hp);
  if(u.status.bastionShield)strong('Temp '+u.status.bastionShield.hp);
 }
 row.setAttribute('aria-label',[...row.children].map(x=>x.title||x.textContent).join(', '));
}
const bar=n('div');bar.id='lab-bar';$('#app').append(bar);
function labControls(){
 bar.replaceChildren();
 if(!lab)return;
 const add=(label,fn,disabled=false)=>{
  const b=n('button','',label);b.disabled=busy||disabled;b.onclick=fn;bar.append(b);
 };
 if(unit(state.activeId)?.team==='enemy')add('Step enemy',()=>commit());
 add('Undo',()=>{
  invalidateRun();lab.restore();state=lab.state;last=null;
  selected=primaryTarget=stagedTarget=null;render();
 },!lab.canRestore);
 add('Trace',()=>labReport(lab,last));
}
function render(){
 labControls();
 const current=unit(state.activeId),targets=allowed(),playing=current?.team==='hero'&&!state.outcome;
 $('#turn').textContent=state.outcome?'MATCH COMPLETE':'ROUND '+state.round;
 $('#ribbon').replaceChildren();for(const id of state.order){const u=unit(id);if(!u)continue;const b=n('button','chip '+u.team+(id===state.activeId?' active':'')+(state.done.includes(id)||!u.hp?' spent':''));b.style.backgroundImage='url("'+ROOT+'ui/turn-chip.svg")';b.dataset.unit=u.id;b.title=u.name+' · '+u.hp+'/'+u.maxHp+' HP';b.setAttribute('aria-label',u.name+(id===state.activeId?', active':'')+', '+u.hp+' of '+u.maxHp+' HP');b.addEventListener('click',()=>choose(id));if(targets.includes(id))b.classList.add('legal');b.append(img(imageFor(u,'thumbnail'),'chip-art'),n('span','chip-label',u.id.startsWith('held-')?'T'+u.id.split('-')[1].padStart(2,'0'):u.team==='enemy'&&u.archetype?u.name.replace(/([A-Z])[a-z]+ /,'$1'):u.name.split(' ')[0]));const mark=statusMarks(u).find(([k])=>k.startsWith('chevron'));if(mark)b.append(img(fxPath(mark[0]),'chip-status',mark[1]));$('#ribbon').append(b)}
 actors.replaceChildren();for(const u of state.units)actors.append(makeActor(u,targets));for(const [i,d] of state.deployables.entries())if(d.hp)actors.append(droneNode(d,i,targets));
 $('#constructs').replaceChildren();for(const d of state.deployables.filter(x=>x.hp)){const b=n('button','construct '+(targets.includes(d.id)?'legal':''));b.dataset.construct=d.id;b.append(img(fxPath(constructFx(d)),'construct-icon'),n('span','',d.name+' · '+d.hp));b.addEventListener('click',()=>choose(d.id));$('#constructs').append(b)}
 $('#actor-name').textContent=current?.name||'Match complete';const action=actualAction(selected);
 cap(action? action.name+' — '+describe(action)+(rigForecast(state,action.id)?.primed?' · PRIMED':'')+(targets.length?(primaryTarget?' · choose a second target':' · choose target'):''):playing?(current.id==='grit'?'Rhythm '+(current.status.rhythm||0)+'/3'+(engagement(state)?' · Engaged with '+unit(engagement(state).target).name:' · Choose an action'):'Choose an action.'):state.outcome?'':current?.name+' is acting.');
 renderCandidatePreview();
 const rhythmRow=$('#grit-rhythm');rhythmRow.replaceChildren();rhythmRow.removeAttribute('aria-label');
 rhythmRow.hidden=!playing||!['grit','rook','tensile','bastion'].includes(current.id)&&!stagedTurn();let gritHud=gritFollowUp(state);
 if(!rhythmRow.hidden&&current.id==='grit'){
  const {rhythm,target,redline,fatigue}=gritHud;
  rhythmRow.setAttribute('aria-label','Fighting Rhythm '+rhythm+' of 3'+(target?' against '+unit(target)?.name:''));
  rhythmRow.append(n('span','rhythm-label','Rhythm'));
  for(let i=0;i<3;i++)rhythmRow.append(n('i',i<rhythm?'filled':''));
  if(rhythm===3)rhythmRow.append(n('strong','','Uppercut ready'));
  if(redline||fatigue)rhythmRow.append(n('strong',fatigue?'fatigue':'redline',fatigue?'Fatigue +2 EN':'Redline · '+redline));
 }else if(!rhythmRow.hidden){
  if(stagedTurn()){
   rhythmRow.append(n('span','rhythm-label','MECHANICS STAGED · STANDARD'));
   if(current.id==='held-2'&&current.status.braceThrough)rhythmRow.append(n('strong','','Brace through turn '+current.status.braceThrough));
   if(current.id==='held-2'&&current.status.lastLine)rhythmRow.append(n('strong','','Last Line · '+current.status.lastLine.map(id=>unit(id).name).join(', ')));
   if(current.id==='held-5')rhythmRow.append(n('strong','','Injury '+held5InjuryStage(current)+(current.status.injurySuppressed?' · suppressed':'')));
   if(current.id==='held-1')rhythmRow.append(n('strong','','Heat '+(current.status.heat??0)+'/3'+(current.status.heat===3?' · BASIC TO COOL':'')+(current.status.siegeGrid?' · GRID ARMED':'')));
   if(current.id==='held-14')rhythmRow.append(n('strong','','Flames '+state.units.filter(v=>v.hp&&v.status.burn?.sourceId===current.id).length+' · Spent '+state.units.filter(v=>v.hp&&v.status.flameSpent?.sourceId===current.id).length));
   if(current.id==='held-15')rhythmRow.append(n('strong','','Charges '+(current.status.predictionCharges??0)+'/3'+(current.status.predictionRead?' · '+current.status.predictionRead.kind.toUpperCase()+' on '+unit(current.status.predictionRead.targetId)?.name:'')));
   if(current.id==='held-6')rhythmRow.append(n('strong','',state.candidateUltimateSpent?.includes(current.id)?'Zero Hour spent':'Zero Hour available once'));
   if(current.externalEnergyGranted)rhythmRow.append(n('strong','','External EN '+current.externalEnergyGranted+'/2'));
  }else showReadyStatus(rhythmRow,current);
 }
 $('#actions').replaceChildren();$('#energy').replaceChildren();if(playing){
 if(!stagedTurn()&&current.actions.every(a=>!legalTargets(state,a.id).length)&&!busy){const b=n('button','action pass','Continue');b.onclick=()=>commit('pass',current.id);$('#actions').append(b)}
 else for(const a of current.actions){const b=n('button','action');b.dataset.action=a.id;const upgrade=a.id==='combination'&&gritHud.rhythm===3&&legalTargets(state,a.id).includes(gritHud.target);const name=upgrade?'Uppercut vs '+unit(gritHud.target).name:a.name;b.classList.toggle('upgrade',upgrade);b.append(img(upgrade?iconPath('uppercut'):visuals.resolve(current.id,'icons',a.id).src,'action-icon'),n('span','cost',costLabel(a)));if(!['kika','grit','protocol','striker1','striker2','bulwark','mender'].includes(current.id))b.append(n('span','action-short',a.name));const reason=lab?lab.inspect(a.id).reason:stagedTurn()?candidateDisabledReason(state,a):'';b.title=name+' · '+describe(a)+(reason?' · '+reason:'');b.setAttribute('aria-label',name+', '+costLabel(a)+' energy'+(reason?', unavailable: '+reason:''));if(reason)b.dataset.reason=reason;b.setAttribute('aria-pressed',String(selected===a.id));b.disabled=busy||!legalTargets(state,a.id).length;b.onclick=()=>{primaryTarget=null;stagedTarget=null;selected=selected===a.id?null:a.id;render()};$('#actions').append(b)}
 const cost=selected?Math.min(current.energy,...legalTargets(state,selected).map(id=>actionCost(state,selected,id))):0;
 for(let i=0;i<10;i++)$('#energy').append(n('i',i<current.energy?(selected&&i>=current.energy-cost?'spend':'filled'):''));
 $('#energy').setAttribute('aria-label',current.energy+' out of 10 energy');$('#energy-text').textContent=current.energy+' / 10 EN';
 }else{$('#energy-text').textContent='';for(let i=0;i<6;i++)$('#actions').append(n('span','action empty'))}
 if(combatFault&&!state.outcome){
  const {phase,before,committed}=combatFault;
  cap('Combat paused · '+phase+' · R'+before.round+' / '+(before.id??'—')+' / activation '+before.turn+'. '+(committed?'Action saved.':'No action committed.'));
  $('#actions').replaceChildren();$('#candidate-controls').replaceChildren();
  const resume=n('button','review-control',committed?'Resume battle':'Retry turn');resume.onclick=()=>{if(busy)return;combatFault=null;busy=false;render();void cycle(epoch)};$('#candidate-controls').append(resume);
  const details=n('button','review-control','Diagnostic');details.onclick=()=>cap('Revision '+revision.slice(0,8)+' · '+phase+' · '+combatFault.error+' · Last event: '+(combatFault.lastEvent??'none'));$('#candidate-controls').append(details);
  $('#candidate-preview').hidden=true;
 }
 $('#end').hidden=!state.outcome;if(state.outcome){
  if(!resultAnnounced&&activeRun){resultAnnounced=true;const {spec,runId}=activeRun;window.dispatchEvent(new CustomEvent('outliers:level-result',{detail:{runId,mode:spec.mode,levelId:spec.levelId,outcome:state.outcome,koHeroIds:state.units.filter(u=>u.team==='hero'&&!u.hp).map(u=>u.id)}}))}
  const b=n('button','',activeRun?.spec.mode==='training'?'Repeat practice':'Replay level');b.onclick=restart;const menu=n('button','',activeRun?.spec.mode==='training'?'Training setup':'Campaign');menu.onclick=()=>$('#menu-back').click();$('#end').replaceChildren(n('strong','',state.outcome),b,menu)
 }
}
function renderCandidatePreview(){
 const panel=$('#candidate-preview'),controls=$('#candidate-controls'),lines=$('#candidate-preview-lines');
 panel.hidden=true;controls.replaceChildren();lines.replaceChildren();
 const u=unit(state.activeId);
 if(!u||u.team!=='hero'||state.outcome||busy)return;
 if(stagedTurn()){
  const reasonButton=n('button','review-control','Kit status');reasonButton.onclick=()=>{
   lines.replaceChildren();for(const a of u.actions){const reason=lab?lab.inspect(a.id).reason:candidateDisabledReason(state,a);lines.append(n('p','',''+a.name+': '+(reason||'available')))}panel.hidden=false;$('#candidate-preview-title').textContent='Kit availability';$('#candidate-confirm').hidden=true;
  };controls.append(reasonButton);
 }
 if(canPass(state)&&(stagedTurn()||state.encounterMode==='training')){
  const pass=n('button','review-control','Pass');pass.onclick=()=>commit('pass',u.id);controls.append(pass);
 }
 if(canRetreat(state)){
  const retreatButton=n('button','review-control','Retreat');retreatButton.onclick=()=>{if(window.confirm('Retreat and end this battle as a defeat?')){invalidateRun();const r=retreat(state,{confirm:true});if(r.ok){selected=null;stagedTarget=null;primaryTarget=null;busy=false;render();}}};controls.append(retreatButton);
 }
 if(!stagedTurn()||!selected||!stagedTarget)return;
 const actualPrimary=primaryTarget??stagedTarget,actualSecondary=primaryTarget?stagedTarget:undefined;
 const p=candidatePlan(state,selected,actualPrimary,actualSecondary);
 panel.hidden=false;
 $('#candidate-preview-title').textContent=(actualAction(selected)?.name??'Ability')+' · '+(unit(actualPrimary)?.name??'Target')+(actualSecondary?' + '+unit(actualSecondary)?.name:'')+(p.legal?' · '+p.cost+' EN':'');
 if(p.legal)for(const line of p.lines)lines.append(n('p','',line));else lines.append(n('p','',p.reason??'Unavailable'));
 const confirm=$('#candidate-confirm');confirm.hidden=false;confirm.disabled=!p.legal;
 confirm.onclick=()=>{const id=actualPrimary,a=selected,secondary=actualSecondary;stagedTarget=null;if(id&&a&&candidatePlan(state,a,id,secondary).legal)void commit(a,id,secondary);else render()};
}
$('#candidate-cancel').onclick=()=>{stagedTarget=null;primaryTarget=null;render();$('#candidate-preview').hidden=true;$('#candidate-preview-lines').replaceChildren()};
function anchor(id,at='chest'){const el=unitNode(id),s=stage.getBoundingClientRect(),r=el?.querySelector('.sprite,.drone-symbol')?.getBoundingClientRect()||el?.getBoundingClientRect();if(!r)return {x:s.width/2,y:s.height*.55};const meta=personnelAnchor(visuals,state.units,id);
 const [x,y]=at==='head'?[.5,.1]:at==='feet'?meta?.pivot??[.5,.95]:at==='palm'?meta?.effect??[.25,.4]:meta?.contact??[.5,.45];
 return{x:r.left-s.left+r.width*(meta?.facing==='left'?1-x:x),y:r.top-s.top+r.height*y}}
function sprite(key,p,size=82,cls=''){const el=img(fxPath(key),'fx-sprite '+cls);el.dataset.fx=key;el.style.cssText='left:'+p.x+'px;top:'+p.y+'px;width:'+size+'px;height:'+size+'px';fx.append(el);return el}
async function burst(key,id,size=80,ms=190){const el=sprite(key,anchor(id),size);if(!reduce.matches)el.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.4)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.35},{opacity:0,transform:'translate(-50%,-50%) scale(1.2)'}],{duration:ms/speed,fill:'forwards'});await wait(ms);el.remove()}
async function travel(key,from,to,ms=220){const a=anchor(from,'palm'),b=anchor(to),el=sprite(key,a,62);if(!reduce.matches)el.animate([{left:a.x+'px',top:a.y+'px',opacity:.65},{left:b.x+'px',top:b.y+'px',opacity:1}],{duration:ms/speed,fill:'forwards',easing:'ease-in'});await wait(ms);el.remove()}
function cue(id,label){
 const p=anchor(id,'head'),el=n('b','combat-cue',label);el.style.left=p.x+'px';el.style.top=(p.y+15)+'px';fx.append(el);setTimeout(()=>el.remove(),800/speed);
}
function pop(id,text,heal=false){const p=anchor(id),b=n('b','number'+(heal?' heal':''),String(text));b.style.left=p.x+'px';b.style.top=p.y+'px';fx.append(b);setTimeout(()=>b.remove(),reduce.matches?40:570/speed)}
function paintHP(id,hp){const el=unitNode(id),u=unit(id);if(!el||!u)return;const num=el.querySelector('.hp-num,.drone-hp');if(num)num.textContent=el.classList.contains('drone')?constructLabel(u)+' · '+hp+' HP':String(hp);const fill=el.querySelector('.hpbar i');if(fill)fill.style.width=(100*hp/u.maxHp)+'%'}
async function field(key,ids,ms=260){const s=stage.getBoundingClientRect(),xx=ids.map(id=>anchor(id).x);if(!xx.length)return;const l=Math.min(...xx),r=Math.max(...xx),el=sprite(key,{x:(l+r)/2,y:s.height*.58},Math.max(90,r-l+65),'field');el.style.height=s.height*.44+'px';if(!reduce.matches)el.animate([{opacity:0,transform:'translate(-50%,-50%) scaleX(.1)'},{opacity:.7,transform:'translate(-50%,-50%) scaleX(1)',offset:.5},{opacity:0}],{duration:ms/speed,fill:'forwards'});await wait(ms);el.remove()}
function actMotion(el,frames,ms){
 if(!el||reduce.matches)return;
 el.animate(frames,{duration:ms/speed,easing:'ease-out'});
}
function stageQueue(event){
 const chip=$('#ribbon [data-unit="'+event.targetId+'"]');
 if(!chip)return;
 if(event.round===state.round&&state.order.at(-1)===event.targetId){
  const x=chip.getBoundingClientRect().left;
  $('#ribbon').append(chip);
  const dx=x-chip.getBoundingClientRect().left;
  actMotion(chip,[{translate:dx+'px 0'},{translate:'0 0'}],330);
 }
 chip.classList.add('queue-delay');
 chip.title+=' · Acts last (round '+event.round+')';
 cue(event.targetId,event.round===state.round?'LAST THIS ROUND':'LAST · ROUND '+event.round);
}
const snapshot=()=>Object.fromEntries([...state.units,...state.deployables].map(u=>[u.id,{hp:u.hp,status:structuredClone(u.status),team:u.team}]));
async function play(events,before,run){
 const command=events.find(e=>e.type==='action'),actor=command?.actorId,target=command?.targetId,action=command?.actionId;
 const alive=()=>run===epoch;
 if(!command&&events.some(e=>e.type==='pass')){const z=events.find(e=>e.type==='zero-hour-skip');if(z){cue(z.targetId,'ZERO HOUR · SKIP');await burst('chevron-drag',z.targetId,84,220)}if(!alive())return;cap('Turn passes.');await wait(140);return}
 if(!command)return;
 const uppercut=events.some(e=>e.type==='uppercut'),wasHeld=!!before.grit?.status?.commitment;cap((unit(actor)?.name??'Unit')+' — '+(unit(actor)?.actions.find(a=>a.id===action)?.name??action));
 // Status effects are drawn from action + authoritative before/after state;
 // the current engine does not emit distinct per-status events.
 const cast=async(key,to=target)=>{const el=unitNode(actor)?.querySelector('.sprite');if(el&&!reduce.matches)el.animate([{scale:'1 1'},{scale:'1.025 .975'},{scale:'1 1'}],{duration:240/speed});await burst('motion-swirl',actor,66,120);if(!alive())return;if(actor!==to)await travel(key,actor,to,185);if(!alive())return;await burst(key,to,95,220)};
 if(['bias','inertia','borrow'].includes(action)){const key=action==='bias'?(unit(target)?.team===unit(actor)?.team?'chevron-light':'chevron-drag'):action==='inertia'?'damping-ring':'constriction-bands';await cast(key)}
 if(!alive())return;
 if(action==='current'||action==='open'){
  const ids=living().filter(u=>action==='open'||u.team===unit(actor)?.team).map(u=>u.id);
  await burst('motion-swirl',actor,75,150);if(!alive())return;await field(action==='open'?'open-field':'flow-wave',ids,350);if(!alive())return;
  await Promise.all(ids.map(id=>burst(unit(id).team===unit(actor).team?'chevron-light':'chevron-drag',id,55,180)));
 }
 if(!alive())return;
 if(action==='square'||action==='redline'){
  const g=unitNode(actor);setPose(g,engagement(state)?.holding?'clinch':'stance');
  actMotion(g?.querySelector('.sprite'),action==='square'?
   [{rotate:'0deg'},{rotate:'-6deg',translate:'-5px -2px'},{rotate:'0deg',translate:'0 0'}]:
   [{filter:'brightness(1)'},{filter:'brightness(1.65) drop-shadow(0 0 16px #f35235)'},{filter:'brightness(1)'}],420);
  if(action==='square'){await burst('grit-taunt',actor,86,210);if(!alive())return;cue(target,'TAUNTED · DIRECT ATTACKS');await burst('grit-taunt',target,83,240)}
  else {cue(actor,'REDLINE · 3 TURNS');await burst('grit-redline',actor,134,420)}
 }else if(['brace','reinforce','intercept'].includes(action))await cast(action==='brace'?'damping-ring':'shield-pulse');
 let moved=null;
 for(const [index,e] of events.entries()){
  if(!alive())return;
  const id=packetRecipient(events,index);
  if(e.type==='approach'){
   const el=unitNode(e.actorId),a=anchor(e.actorId,'feet'),b=anchor(id,'feet');
   if(el){
    const tgt=unitNode(id),tpos=tgt?.classList.contains('actor')?actorPos(tgt):{x:b.x/stage.clientWidth*100,bottom:(1-b.y/stage.clientHeight)*100};
    const direction=tpos.x>actorPos(el).x?1:-1;
    const gap=id==='bulwark'?12:e.actorId==='grit'?9.3:7.5;
    let pos={x:tpos.x-gap*direction,bottom:tpos.bottom-2};
    if(el.classList.contains('enemy')&&tgt?.classList.contains('actor')){
     const slot=node=>({...actorPos(node),width:100*node.offsetWidth/stage.clientWidth});
     const others=[...actors.querySelectorAll('.actor:not(.down)')].filter(node=>node!==el&&node!==tgt);
     pos=contactSlot(slot(el),slot(tgt),others.map(slot));
     cap(unit(actor).name+' · '+unit(actor).actions.find(a=>a.id===action)?.name+' → '+unit(id).name);
     tgt.classList.add('receiving');
     if(!pos){
      // A packed lane has no safe landing spot. Show the attack path instead.
      actMotion(el.querySelector('.sprite'),[{translate:'0 0'},{translate:direction*8+'px 0'},{translate:'0 0'}],230);
      await travel('speed-lines',e.actorId,id,240);
      continue;
     }
    }
    if(e.actorId==='grit')setPose(el,'stance');
    if(action==='rush'||action==='pursuit'){const streak=sprite('speed-lines',a,Math.max(60,stage.clientHeight*.18));if(!reduce.matches)streak.animate([{left:a.x+'px',opacity:.9},{left:b.x+'px',opacity:0}],{duration:230/speed,fill:'forwards'});setTimeout(()=>streak.remove(),235/speed)}
    await moveActor(el,pos,action==='pursuit'?160:240);moved=el;
    if(action==='overthrow'&&alive()){
     setPose(el,'clinch');const defender=unitNode(id);
     actMotion(defender?.querySelector('.sprite'),[{translate:'0 0',rotate:'0deg'},{translate:'-6px -13px',rotate:'-10deg'}],230);
     await burst('grapple-lock',id,83,215);
    }
   }
  }else if(e.type==='projectile'){await travel('pulse-ripple',e.actorId,id,action==='impulse'?230:185)}
  else if(e.type==='impact'){
   const p=before[id],amount=e.amount??0;
   if(p){p.hp=Math.max(0,p.hp-amount);paintHP(id,p.hp)}
   if(before[id]?.status?.protection&&!unit(id)?.status?.protection)void burst('damping-ring',id,98,190);
   if(actor==='grit'&&moved){setPose(moved,action==='clinch'?'clinch':action==='pursuit'?'stance':'punch');}
   pop(id,amount);const el=unitNode(id)?.querySelector('.sprite');const dir=unit(id)?.team==='enemy'?1:-1;
   if(uppercut)actMotion(moved?.querySelector('.sprite'),[{translate:'0 4px',rotate:'8deg'},{translate:'3px -16px',rotate:'-8deg'},{translate:'0 0',rotate:'0deg'}],290);
   if(action==='overthrow')actMotion(el,[{translate:'0 -8px',rotate:'-8deg'},{translate:dir*24+'px -25px',rotate:dir*25+'deg',offset:.4},{translate:dir*31+'px 8px',rotate:dir*48+'deg',offset:.72},{translate:'0 0',rotate:'0deg'}],475);
   else if(uppercut)actMotion(el,[{translate:'0 0'},{filter:'brightness(1.65)',translate:dir*8+'px -22px'},{translate:'0 0',filter:'brightness(1)'}],295);
   else if(action==='clinch')actMotion(el,[{rotate:'0deg'},{rotate:'-7deg',translate:'-5px 2px'},{rotate:'0deg',translate:'0 0'}],260);
   else actMotion(el,[{filter:'brightness(1.7)',translate:dir*8+'px 0'},{filter:'brightness(1)',translate:'0 0'}],270);
   if(uppercut)cue(id,unit(id)?.status.stun?'UPPERCUT · STUNNED':'UPPERCUT');
   if(action==='pursuit'&&engagement(state)?.target===id)cue(id,'ENGAGED');
   if(action==='clinch'&&unit(id)?.status.clinch===actor)cue(id,'RESTRAINED');
   await burst(uppercut?'grit-uppercut':action==='overthrow'?'grit-throw':action==='impulse'?'pulse-ripple':'impact-burst',id,action==='power'||action==='overthrow'?115:80,action==='overthrow'?430:220);
   if(alive()&&action==='clinch')await burst('grapple-lock',id,98,175);
  }else if(e.type==='queue-delay'){stageQueue(e);await wait(340)}
  else if(e.type==='heal'){const p=before[id],u=unit(id);if(p&&u){p.hp=Math.min(u.maxHp,p.hp+(e.amount??0));paintHP(id,p.hp)}if(e.amount)pop(id,'+'+e.amount,true);await burst('heal-sparkle',id,92,180)}
  else if(e.type==='evaded'){cue(id,'EVADED');await burst('speed-lines',id,80,200)}
  else if(['shield','shield-absorb','shield-damage','guard-absorb','plate-break','shield-regen','shield-only-impact','control-block'].includes(e.type)){cue(id,e.type.replaceAll('-',' ').toUpperCase());await burst('shield-pulse',id,88,160)}
  else if(['tension-charge','tension-release','stabilize','counter','checkmate-return'].includes(e.type)){cue(id,e.type.replaceAll('-',' ').toUpperCase());await burst(e.type==='counter'?'impact-burst':'open-field',id,70,170)}
  else if(e.type==='flame-ignite'||e.type==='flame-extend'){cue(id,'FLAME · '+e.remaining);await burst('impact-burst',id,74,160)}
  else if(e.type==='heat-change'){cue(id,'HEAT '+e.heat+'/3');await wait(120)}
  else if(e.type==='siege-grid'||e.type==='siege-grid-block'){cue(id,e.type==='siege-grid'?'GRID ARMED':'GRID BLOCK');await burst('shield-pulse',id,75,160)}
  else if(e.type==='volley-wave'){cue(id,'WAVE '+e.wave+'/3');await wait(150)}
  else if(e.type==='flame-consume'){cue(id,'FLAME SPENT');await burst('motion-swirl',id,74,160)}
  else if(e.type==='firebreak-shield'){cue(id,'SHIELD +'+e.amount);await burst('shield-pulse',id,80,160)}
  else if(e.type==='firebreak-lock'){cue(id,'FIREBREAK');await burst('constriction-bands',id,74,160)}
  else if(e.type==='prediction-set'){cue(id,'READ · '+e.prediction.toUpperCase());await burst('chevron-drag',id,74,170)}
  else if(e.type==='prediction-resolved'){cue(id,e.correct?'READ CORRECT':'READ WRONG');await burst(e.correct?'chevron-light':'chevron-drag',id,74,180)}
  else if(e.type==='prediction-charge'&&e.amount){cue(id,'+'+e.amount+' CHARGE');await burst('grit-redline',id,70,160)}
  else if(e.type==='prediction-spent'&&e.amount){cue(id,String(e.amount)+' CHARGE');await burst('grit-redline',id,70,160)}
  else if(e.type==='energy-grant'){cue(id,'+'+e.amount+' EN');await burst('chevron-light',id,74,165)}
  else if(['cleanse','ward','insulate-block','boon-stripped','seal','channel-cancel','frost','bind','ice-jam','tick-deferred','zero-hour','skip-scheduled','zero-hour-skip','cataclysm','open-guard','open-guard-counter','open-guard-intercept','head-on-commitment','engagement-release','follow-up-cancel'].includes(e.type)){
   const label=e.type==='cleanse'?'CLEANSE':e.type==='ward'?'INSULATE':e.type==='skip-scheduled'?'SKIP ROUND '+e.nextRound:e.type.replaceAll('-',' ').toUpperCase();
   cue(id,label);await burst(e.type==='cataclysm'?'grit-redline':['cleanse','ward','insulate-block','open-guard','open-guard-intercept'].includes(e.type)?'shield-pulse':['frost','zero-hour','skip-scheduled'].includes(e.type)?'pulse-ripple':'motion-swirl',id,76,150);
  }
  else if(e.type==='intercept'){await burst('shield-pulse',id,100,200)}
  else if(e.type==='deploy'){await burst('deploy-ring',e.assignedTo??id,94,220);if(!alive())return;const d=unit(id);if(d&&!unitNode(id))actors.append(droneNode(d,state.deployables.indexOf(d),[]))}
  else if(e.type==='retire'){const el=unitNode(id);if(el?.classList.contains('drone'))el.remove()}
  else if(e.type==='return'){
   actors.querySelectorAll('.receiving').forEach(node=>node.classList.remove('receiving'));
   if(!moved)continue;
   if(actor==='grit')setPose(moved,gritPose(state));
   await moveActor(moved,position(state,actor),220);moved=null;
  }
  else if(e.type==='ko'){unitNode(id)?.classList.add('down')}
 }
 if(!alive())return;if(moved){await moveActor(moved,position(state,actor),220)}
 if(!alive())return;
 // Engagement can expire during any activation (including a KO or an allied cleanse).
 const g=unitNode('grit');if(g&&unit('grit')?.hp){
   const pos=position(state,'grit');setPose(g,gritPose(state));g.classList.toggle('engaged',!!pos.link);
   await moveActor(g,pos,230);
 }
 if(!alive())return;
 if(wasHeld&&!engagement(state))cue('grit','RELEASED');
 if(before.grit?.status?.redline&&!before.grit.status.fatigue&&unit('grit')?.status.fatigue)cue('grit','FATIGUE · +2 EN');

 if(!events.some(e=>['impact','projectile','heal','deploy','intercept'].includes(e.type))&&!['bias','inertia','borrow','current','open','square','redline','brace','reinforce','intercept'].includes(action))await burst('motion-swirl',target,65,140);
 if(run===epoch){await wait(150);if(!alive())return;for(const e of fx.children)if(!e.classList.contains("combat-cue")&&!e.classList.contains("number"))e.remove()}
}
function reportCombatFault(fault){
 combatFault=fault;
 console.error('OUTLIERS combat diagnostic',JSON.stringify({revision,...fault}));
 // Dispose interrupted visual waits/animations; the committed engine state stays intact.
 invalidateRun();busy=false;selected=primaryTarget=stagedTarget=null;
 render();
}
async function cycle(run){
 if(lab||combatFault||run!==epoch)return;
 const alive=()=>run===epoch;
 await driveEnemyCycle({current:()=>state,alive,prepare:()=>{busy=true;render()},wait,snapshot,
  turn:enemyTurn,accept:next=>{state=next},play:(events,before)=>play(events,before,run),report:reportCombatFault});
 if(alive()){busy=false;render()}
}
async function commit(action,id,secondaryId){
 if(busy||combatFault)return;
 const run=epoch,before=snapshot(),prior=activation(state);busy=true;selected=null;primaryTarget=null;stagedTarget=null;render();
 let r;
 if(lab){
  const session=lab;
  r=await session.step({action,target:id,secondary:secondaryId});
  if(run!==epoch)return;
  state=session.state;last=r;
 }else r=perform(state,action,id,secondaryId);
 if(r.ok)try{await play(r.events,before,run)}catch(error){
  if(run===epoch){
   if(lab){invalidateRun();busy=false;render();cap('Animation interrupted. Action recorded; use Undo or continue.');}
   else reportCombatFault({phase:'playback',before:prior,after:activation(state),committed:true,lastEvent:state.events?.at(-1)?.type??null,error:String(error?.message??error)});
  }
  return;
 }
 if(run===epoch){busy=false;render();if(r.ok)await cycle(run);else cap('Action unavailable. Choose another.')}
}
function choose(id){if(busy||combatFault)return;if(!selected){const u=unit(id);if(u){const marks=statusMarks(u).map(x=>x[1]);cap(u.name+' · '+u.hp+'/'+u.maxHp+' HP'+(u.maxShield!=null?' · '+(u.shield??0)+' SH':'')+(u.status.bastionShield?' · '+u.status.bastionShield.hp+' temp SH':'')+(u.energy!=null?' · '+u.energy+' EN':'')+(marks.length?' · '+marks.join(', '):''));}return;}if(!allowed().includes(id)){cap('Choose a highlighted target.');return}if(stagedTurn()){if(!primaryTarget&&legalSecondaryTargets(state,selected,id).length){primaryTarget=id;stagedTarget=null;}else stagedTarget=id;render();return}if(primaryTarget){void commit(selected,primaryTarget,id);return}if(legalSecondaryTargets(state,selected,id).length){primaryTarget=id;render();return}void commit(selected,id)}
function restart(){if(activeRun)window.dispatchEvent(new Event('outliers:restart'))}
window.addEventListener('outliers:launch',async event=>{
 const {spec,runId}=event.detail??{};let next,validated;
 try{validated=validateEncounter(spec);if(!Number.isInteger(runId)||runId<1)return;next=createEncounterBattle(validated)}catch(e){console.warn(e.message);return}
 invalidateRun();
 const ticket=epoch;
 busy=true;activeRun=null;lab=null;last=null;combatFault=null;
 $('#loading').hidden=false;
 $('#load-text').textContent='Preparing selected team…';
 const enemyArt=next.units.filter(u=>u.team==='enemy').map(unitArt);
 const failed=await visuals.warm(validated.heroIds,{extras:enemyArt});
 if(ticket!==epoch)return;
 $('#loading').hidden=true;
 if(failed.length)console.warn('Unavailable visual files',failed);
 $('.scenery').replaceChildren(...sceneryPaths.filter(path=>!failed.includes(path)).map(path=>img(path)));
 formation=formationFor(validated);
 if(validated.rules.practice){lab=createLab(validated);next=lab.state}
 $('#app').toggleAttribute('data-practice',validated.mode==='training');
 activeRun={spec:validated,runId};resultAnnounced=false;state=next;selected=null;primaryTarget=null;stagedTarget=null;busy=false;render();void cycle(epoch)
});
window.addEventListener('outliers:leave',()=>{invalidateRun();$('#loading').hidden=true;lab=null;activeRun=null;combatFault=null;busy=false;selected=null;primaryTarget=null;stagedTarget=null});
$('#reset').onclick=restart;$('#speed').onclick=()=>{speed=speed===1?2:1;$('#speed').textContent=speed+'×'};stage.onclick=e=>{if(e.target===stage||e.target.closest('.scenery')){selected=null;primaryTarget=null;stagedTarget=null;render()}};
$('#loading').hidden=true;
$('#app').setAttribute('aria-busy','false');
initShell();
