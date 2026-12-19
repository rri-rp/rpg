import {createBattle,legalTargets,perform,enemyTurn,actionCost} from './engine.mjs';
import {ROOT,ART,MARKS,HEIGHTS,FX,iconPath,fxPath,allAssets,sceneryPaths,unitArt,statusMarks,visualPosition,gritPose,poseArt,engagement} from './presentation.mjs';
const $=s=>document.querySelector(s),stage=$('#stage'),actors=$('#actors'),fx=$('#fx');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let state,selected=null,busy=false,epoch=0,speed=1;
const wait=ms=>new Promise(r=>setTimeout(r,reduce.matches?Math.min(20,ms):ms/speed));
const n=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!=null)x.textContent=text;return x};
const img=(src,cls='',alt='')=>{const x=n('img',cls);x.src=src;x.alt=alt;x.draggable=false;return x};
const unit=id=>state.units.find(x=>x.id===id)||state.deployables.find(x=>x.id===id);
const living=()=>state.units.filter(x=>x.hp>0);
function unitNode(id){return Array.from(actors.children).find(x=>x.dataset.id===id)}
function cap(t){$('#detail').textContent=t}
function allowed(){return selected&&!busy?legalTargets(state,selected):[]}
function actualAction(id){return unit(state.activeId)?.actions.find(a=>a.id===id)}
function costLabel(a){const opts=legalTargets(state,a.id),costs=[...new Set(opts.map(id=>actionCost(state,a.id,id)))].sort((a,b)=>a-b),v=costs[0]??actionCost(state,a.id);return costs.length>1?v+'–'+costs.at(-1):v===0?'0':v}
function describe(a){
 const grit={combination:'Build Rhythm with hits; at 3 against this opponent, Combination becomes Uppercut.',square:'Redirect the target’s next direct offense to Grit.',clinch:'Restrain the target through its next activation; stay engaged.',pursuit:'Close in and commit to this opponent through Grit’s next activation. Build 2 Rhythm on hit.',overthrow:'Release engagement and delay the opponent’s action. Lower cost while holding them.',redline:'Discount powers for 3 activations, then fatigue.'};
 return grit[a.id]||a.description;
}
function setPose(el,pose){
 if(el?.dataset.id!=='grit')return;
 el.dataset.pose=pose;el.querySelector('.sprite').src=poseArt(pose);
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
 b.dataset.id=u.id;const pos=visualPosition(state,u.id);putActor(b,pos);if(pos.link)b.classList.add('engaged');b.style.setProperty('--height',HEIGHTS[u.id]/390*100+'%');b.setAttribute('aria-label',u.name+', '+u.hp+' of '+u.maxHp+' HP');b.addEventListener('click',()=>choose(u.id));
 const info=n('span','unit-info'),hp=n('span','hp-num',String(u.hp)),bar=n('span','hpbar'),fill=n('i');fill.style.width=(100*u.hp/u.maxHp)+'%';bar.append(fill);info.append(hp,bar);addStatus(info,u);
 b.append(info,img(unitArt(u),'sprite'),n('i','shadow'));
 if(u.id==='grit'){setPose(b,gritPose(state));if(pos.link){const label=n('span','engagement-label',pos.link.restrained?'CLINCH':'ENGAGED');b.append(label)}}

 if(state.activeId===u.id||targets.includes(u.id)){b.append(img(ROOT+'ui/'+(targets.includes(u.id)?'target-ring':'active-ring')+'.svg','ground-ring'));b.append(n('span','unit-name',u.name))}
 const persistent=n('span','persist');
 if(u.status.protection)persistent.append(img(fxPath('damping-ring'),'persist-ring'));
 if(u.status.borrow)persistent.append(img(fxPath('constriction-bands'),'persist-band'));
 if(u.status.clinch)persistent.append(img(fxPath('grapple-lock'),'persist-lock'));
 b.append(persistent);return b;
}
function droneNode(d,index,targets){
 const owner=unit(d.targetId)||unit(d.ownerId),x=MARKS[owner.id]??34;
 const b=n('button','drone '+(targets.includes(d.id)?'legal':''));
 b.dataset.id=d.id;b.style.setProperty('--x',(x+(index%2?5:-5))+'%');b.style.setProperty('--lift',(index%2?42:47)+'%');
 b.setAttribute('aria-label',d.name+', '+d.hp+' of '+d.maxHp+' HP');b.addEventListener('click',()=>choose(d.id));
 b.append(img(fxPath(d.kind==='patch'?'heal-sparkle':d.kind==='guard'?'shield-pulse':'deploy-ring'),'drone-symbol'),n('span','drone-hp',d.hp+' HP'));return b;
}
function render(){
 const current=unit(state.activeId),targets=allowed(),playing=current?.team==='hero'&&!state.outcome;
 $('#turn').textContent=state.outcome?'MATCH COMPLETE':'ROUND '+state.round;
 $('#ribbon').replaceChildren();for(const id of state.order){const u=unit(id);if(!u)continue;const b=n('button','chip '+u.team+(id===state.activeId?' active':'')+(state.done.includes(id)||!u.hp?' spent':''));b.style.backgroundImage='url("'+ROOT+'ui/turn-chip.svg")';b.title=u.name+' · '+u.hp+'/'+u.maxHp+' HP';b.setAttribute('aria-label',u.name+(id===state.activeId?', active':'')+', '+u.hp+' of '+u.maxHp+' HP');b.addEventListener('click',()=>choose(id));if(targets.includes(id))b.classList.add('legal');b.append(img(unitArt(u),'chip-art'),n('span','chip-label',u.name.split(' ')[0]));const mark=statusMarks(u).find(([k])=>k.startsWith('chevron'));if(mark)b.append(img(fxPath(mark[0]),'chip-status',mark[1]));$('#ribbon').append(b)}
 actors.replaceChildren();for(const u of state.units)actors.append(makeActor(u,targets));for(const [i,d] of state.deployables.entries())if(d.hp)actors.append(droneNode(d,i,targets));
 $('#constructs').replaceChildren();for(const d of state.deployables.filter(x=>x.hp)){const b=n('button','construct '+(targets.includes(d.id)?'legal':''));b.dataset.construct=d.id;b.append(img(fxPath(d.kind==='patch'?'heal-sparkle':d.kind==='guard'?'shield-pulse':'deploy-ring'),'construct-icon'),n('span','',d.name+' · '+d.hp));b.addEventListener('click',()=>choose(d.id));$('#constructs').append(b)}
 $('#actor-name').textContent=current?.name||'Match complete';const action=actualAction(selected);
 cap(action? action.name+' — '+describe(action)+(targets.length?' · choose target':''):playing?(current.id==='grit'?'Rhythm '+(current.status.rhythm||0)+'/3'+(engagement(state)?' · Engaged with '+unit(engagement(state).target).name:' · Choose an action'):'Choose an action.'):state.outcome?'':current?.name+' is acting.');
 $('#actions').replaceChildren();$('#energy').replaceChildren();if(playing){
 if(current.actions.every(a=>!legalTargets(state,a.id).length)&&!busy){const b=n('button','action pass','Continue');b.onclick=()=>commit('pass',current.id);$('#actions').append(b)}
 else for(const a of current.actions){const b=n('button','action');b.dataset.action=a.id;b.append(img(iconPath(a.id),'action-icon'),n('span','cost',costLabel(a)));b.title=a.name+' · '+describe(a);b.setAttribute('aria-label',a.name+', '+costLabel(a)+' energy');b.setAttribute('aria-pressed',String(selected===a.id));b.disabled=busy||!legalTargets(state,a.id).length;b.onclick=()=>{selected=selected===a.id?null:a.id;render()};$('#actions').append(b)}
 const cost=selected?Math.min(current.energy,...legalTargets(state,selected).map(id=>actionCost(state,selected,id))):0;
 for(let i=0;i<10;i++)$('#energy').append(n('i',i<current.energy?(selected&&i>=current.energy-cost?'spend':'filled'):''));
 $('#energy').setAttribute('aria-label',current.energy+' out of 10 energy');$('#energy-text').textContent=current.energy+' / 10 EN';
 }else{$('#energy-text').textContent='';for(let i=0;i<6;i++)$('#actions').append(n('span','action empty'))}
 $('#end').hidden=!state.outcome;if(state.outcome){const b=n('button','','Play again');b.onclick=restart;$('#end').replaceChildren(n('strong','',state.outcome),b)}
}
function anchor(id,at='chest'){const el=unitNode(id),s=stage.getBoundingClientRect(),r=el?.querySelector('.sprite,.drone-symbol')?.getBoundingClientRect()||el?.getBoundingClientRect();if(!r)return {x:s.width/2,y:s.height*.55};return{x:r.left-s.left+r.width*(at==='palm'?.75:.5),y:r.top-s.top+r.height*(at==='feet'?.95:at==='head'?.1:.45)}}
function sprite(key,p,size=82,cls=''){const el=img(fxPath(key),'fx-sprite '+cls);el.dataset.fx=key;el.style.cssText='left:'+p.x+'px;top:'+p.y+'px;width:'+size+'px;height:'+size+'px';fx.append(el);return el}
async function burst(key,id,size=80,ms=190){const el=sprite(key,anchor(id),size);if(!reduce.matches)el.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.4)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.35},{opacity:0,transform:'translate(-50%,-50%) scale(1.2)'}],{duration:ms/speed,fill:'forwards'});await wait(ms);el.remove()}
async function travel(key,from,to,ms=220){const a=anchor(from,'palm'),b=anchor(to),el=sprite(key,a,62);if(!reduce.matches)el.animate([{left:a.x+'px',top:a.y+'px',opacity:.65},{left:b.x+'px',top:b.y+'px',opacity:1}],{duration:ms/speed,fill:'forwards',easing:'ease-in'});await wait(ms);el.remove()}
function cue(id,label){
 const p=anchor(id,'head'),el=n('b','combat-cue',label);el.style.left=p.x+'px';el.style.top=(p.y+15)+'px';fx.append(el);setTimeout(()=>el.remove(),800/speed);
}
function pop(id,text,heal=false){const p=anchor(id),b=n('b','number'+(heal?' heal':''),String(text));b.style.left=p.x+'px';b.style.top=p.y+'px';fx.append(b);setTimeout(()=>b.remove(),reduce.matches?40:570/speed)}
function paintHP(id,hp){const el=unitNode(id),u=unit(id);if(!el||!u)return;const num=el.querySelector('.hp-num,.drone-hp');if(num)num.textContent=el.classList.contains('drone')?hp+' HP':String(hp);const fill=el.querySelector('.hpbar i');if(fill)fill.style.width=(100*hp/u.maxHp)+'%'}
async function field(key,ids,ms=260){const s=stage.getBoundingClientRect(),xx=ids.map(id=>anchor(id).x);if(!xx.length)return;const l=Math.min(...xx),r=Math.max(...xx),el=sprite(key,{x:(l+r)/2,y:s.height*.58},Math.max(90,r-l+65),'field');el.style.height=s.height*.44+'px';if(!reduce.matches)el.animate([{opacity:0,transform:'translate(-50%,-50%) scaleX(.1)'},{opacity:.7,transform:'translate(-50%,-50%) scaleX(1)',offset:.5},{opacity:0}],{duration:ms/speed,fill:'forwards'});await wait(ms);el.remove()}
const snapshot=()=>Object.fromEntries([...state.units,...state.deployables].map(u=>[u.id,{hp:u.hp,status:structuredClone(u.status),team:u.team}]));
async function play(events,before,run){
 const command=events.find(e=>e.type==='action'),actor=command?.actorId,target=command?.targetId,action=command?.actionId;
 const alive=()=>run===epoch;
 if(!command&&events.some(e=>e.type==='pass')){cap('Action restricted — turn passes.');await wait(140);return}
 if(!command)return;
 const uppercut=events.some(e=>e.type==='uppercut');cap((unit(actor)?.name??'Unit')+' — '+(unit(actor)?.actions.find(a=>a.id===action)?.name??action));
 // Status effects are drawn from action + authoritative before/after state;
 // the current engine does not emit distinct per-status events.
 const cast=async(key,to=target)=>{const el=unitNode(actor)?.querySelector('.sprite');if(el&&!reduce.matches)el.animate([{scale:'1 1'},{scale:'1.025 .975'},{scale:'1 1'}],{duration:240/speed});await burst('motion-swirl',actor,66,120);if(actor!==to)await travel(key,actor,to,185);await burst(key,to,95,220)};
 if(['bias','inertia','borrow'].includes(action)){const key=action==='bias'?(unit(target)?.team===unit(actor)?.team?'chevron-light':'chevron-drag'):action==='inertia'?'damping-ring':'constriction-bands';await cast(key)}
 if(!alive())return;
 if(action==='current'||action==='open'){
  const ids=living().filter(u=>action==='open'||u.team===unit(actor)?.team).map(u=>u.id);
  await burst('motion-swirl',actor,75,150);await field(action==='open'?'open-field':'flow-wave',ids,350);
  await Promise.all(ids.map(id=>burst(unit(id).team===unit(actor).team?'chevron-light':'chevron-drag',id,55,180)));
 }
 if(['square','redline','brace','reinforce','intercept'].includes(action))await cast(action==='square'?'grapple-lock':action==='redline'?'open-field':action==='brace'?'damping-ring':'shield-pulse');
 let moved=null;
 for(const event of events){
  if(!alive())return;const e=event,id=e.targetId;
  if(e.type==='approach'){
   const el=unitNode(e.actorId),a=anchor(e.actorId,'feet'),b=anchor(id,'feet');
   if(el){
    const tgt=unitNode(id),tpos=tgt?.classList.contains('actor')?actorPos(tgt):{x:b.x/stage.clientWidth*100,bottom:(1-b.y/stage.clientHeight)*100};
    const direction=tpos.x>actorPos(el).x?1:-1;
    const gap=id==='bulwark'?12:e.actorId==='grit'?9.3:7.5;
    const pos={x:tpos.x-gap*direction,bottom:tpos.bottom-2};
    if(e.actorId==='grit')setPose(el,'stance');
    if(action==='rush'||action==='pursuit'){const streak=sprite('speed-lines',a,Math.max(60,stage.clientHeight*.18));if(!reduce.matches)streak.animate([{left:a.x+'px',opacity:.9},{left:b.x+'px',opacity:0}],{duration:230/speed,fill:'forwards'});setTimeout(()=>streak.remove(),235/speed)}
    await moveActor(el,pos,240);moved=el;
   }
  }else if(e.type==='projectile'){await travel('pulse-ripple',e.actorId,id,action==='impulse'?230:185)}
  else if(e.type==='impact'){
   const p=before[id],amount=e.amount??0;
   if(p){p.hp=Math.max(0,p.hp-amount);paintHP(id,p.hp)}
   if(before[id]?.status?.protection&&!unit(id)?.status?.protection)void burst('damping-ring',id,98,190);
   if(actor==='grit'&&moved){setPose(moved,action==='clinch'?'clinch':action==='pursuit'?'stance':'punch');}
   pop(id,amount);const el=unitNode(id)?.querySelector('.sprite');if(el&&!reduce.matches){const dir=unit(id)?.team==='enemy'?1:-1;el.animate([{filter:'brightness(1.7)',translate:(dir*8)+'px '+(uppercut||action==='overthrow'?'-13px':'0px')},{filter:'brightness(1)',translate:'0 0'}],{duration:270/speed,easing:'ease-out'});}
   if(uppercut)cue(id,unit(id)?.status.stun?'UPPERCUT · STUNNED':'UPPERCUT');
   if(action==='overthrow'&&unit(id)?.status.thrownRound===state.round&&before[id]?.status?.thrownRound!==state.round)cue(id,'TURN DELAYED');
   if(action==='pursuit'&&engagement(state)?.target===id)cue(id,'ENGAGED');
   if(action==='clinch'&&unit(id)?.status.clinch===actor)cue(id,'RESTRAINED');
   await burst(action==='impulse'?'pulse-ripple':'impact-burst',id,action==='power'||action==='overthrow'?115:80,220);
   if(action==='clinch')await burst('grapple-lock',id,98,175);
  }else if(e.type==='heal'){const p=before[id],u=unit(id);if(p&&u){p.hp=Math.min(u.maxHp,p.hp+(e.amount??0));paintHP(id,p.hp)}if(e.amount)pop(id,'+'+e.amount,true);await burst('heal-sparkle',id,92,180)}
  else if(e.type==='intercept'){await burst('shield-pulse',id,100,200)}
  else if(e.type==='deploy'){await burst('deploy-ring',e.assignedTo??id,94,220);const d=unit(id);if(d&&!unitNode(id))actors.append(droneNode(d,state.deployables.indexOf(d),[]))}
  else if(e.type==='retire'){const el=unitNode(id);if(el?.classList.contains('drone'))el.remove()}
  else if(e.type==='return'&&moved){
   if(actor==='grit')setPose(moved,gritPose(state));
   await moveActor(moved,visualPosition(state,actor),220);moved=null;
  }
  else if(e.type==='ko'){unitNode(id)?.classList.add('down')}
 }
 if(moved){await moveActor(moved,visualPosition(state,actor),220)}
 if(!alive())return;
 // Engagement can expire during any activation (including a KO or an allied cleanse).
 const g=unitNode('grit');if(g&&unit('grit')?.hp){
   const pos=visualPosition(state,'grit');setPose(g,gritPose(state));g.classList.toggle('engaged',!!pos.link);
   await moveActor(g,pos,230);
 }
 if(action==='square'&&unit(target)?.status.taunt===actor)cue(target,'TAUNTED');

 if(!events.some(e=>['impact','projectile','heal','deploy','intercept'].includes(e.type))&&!['bias','inertia','borrow','current','open','square','redline','brace','reinforce','intercept'].includes(action))await burst('motion-swirl',target,65,140);
 if(run===epoch){await wait(150);for(const e of fx.children)if(!e.classList.contains("combat-cue")&&!e.classList.contains("number"))e.remove()}
}
async function cycle(run){
 while(run===epoch&&!state.outcome&&unit(state.activeId)?.team==='enemy'){
  busy=true;render();await wait(110);if(run!==epoch)return;
  const id=state.activeId,before=snapshot(),r=enemyTurn(state);await play(r.events,before,run);
  if(!r.ok||state.activeId===id&&!state.outcome)break;
 }
 if(run===epoch){busy=false;render()}
}
async function commit(action,id){
 const run=epoch,before=snapshot();busy=true;selected=null;render();const r=perform(state,action,id);
 if(r.ok)await play(r.events,before,run);
 if(run===epoch){busy=false;render();if(r.ok)await cycle(run);else cap('Action unavailable. Choose another.')}
}
function choose(id){if(busy)return;if(!selected){const u=unit(id);if(u){const marks=statusMarks(u).map(x=>x[1]);cap(u.name+' · '+u.hp+'/'+u.maxHp+' HP'+(u.energy!=null?' · '+u.energy+' EN':'')+(marks.length?' · '+marks.join(', '):''));}return;}if(!allowed().includes(id)){cap('Choose a highlighted target.');return}void commit(selected,id)}
function restart(){epoch++;state=createBattle();selected=null;busy=false;fx.replaceChildren();render();void cycle(epoch)}
$('#reset').onclick=restart;$('#speed').onclick=()=>{speed=speed===1?2:1;$('#speed').textContent=speed+'×'};stage.onclick=e=>{if(e.target===stage||e.target.closest('.scenery')){selected=null;render()}};
async function preload(path){for(let i=0;i<2;i++){try{await new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=no;i.src=path});return true}catch{}}return false}
async function start(){let done=0,failed=0;await Promise.all(allAssets.map(async p=>{if(!await preload(p))failed++;done++;$('#load-fill').style.width=(100*done/allAssets.length)+'%';$('#load-text').textContent=done+' / '+allAssets.length+' assets'}));$('#loading').hidden=true;$('#app').setAttribute('aria-busy','false');restart();if(failed)cap(failed+' visual asset(s) unavailable — review mode.')}
$('.scenery').replaceChildren(...sceneryPaths.map(path=>img(path)));
void start();
