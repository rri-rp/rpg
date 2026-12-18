import {createBattle,legalTargets,perform,enemyTurn,actionCost} from './engine.mjs';
const $=s=>document.querySelector(s);
const layers={actors:$('#actors'),fx:$('#fx'),actions:$('#actions'),detail:$('#detail'),constructs:$('#constructs'),end:$('#end'),turn:$('#turn')};
const marks={kika:[13,10],grit:[25,5],protocol:[38,12],striker1:[59,9],bulwark:[70,12],striker2:[82,5],mender:[93,13]};
// Temporary display assets. Muse may replace these without changing engine.mjs.
const heroArt={kika:'kika',grit:'grit',protocol:'protocol-support'};
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let state,selected,busy,epoch=0;
const wait=ms=>new Promise(r=>setTimeout(r,reduce.matches?Math.min(45,ms):ms));
function node(el,cls,t){const n=document.createElement(el);if(cls)n.className=cls;if(t!=null)n.textContent=t;return n}
function common(u){
 const b=u.id==='bulwark',m=u.id==='mender',w=b?1.27:m?.83:1;
 const svg=node('img','sprite');svg.alt='';
 const torso=b?'M17 54L28 40H72L83 54L73 101H27Z':m?'M22 56Q50 35 78 56L70 101Q50 108 30 101Z':'M25 49H75L68 100H32Z';
 const fill=m?'#759b91':b?'#7e7686':'#8b6650';
 const shape=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 170"><g stroke="#121a20" stroke-width="4" stroke-linejoin="round" transform="translate(${50-50*w} ${m?25:0}) scale(${w} ${m?.85:1})"><path fill="#32414e" d="M32 95h36v29l12 34H61l-12-32-10 32H21l6-33z"/><path fill="${fill}" d="M28 48l-17 12-4 37 15 8 12-40m39-17 16 12 4 37-15 8-11-40"/><path fill="${fill}" d="${torso}"/><path fill="#e6a564" d="M30 62h35l-4 8H33z"/><path fill="#3a4b59" d="M36 20h29l9 13-8 16H38l-11-12z"/><path fill="${m?'#c2ffdb':'#ffe1a9'}" d="M32 31h34l-5 7H36z"/><path fill="#c2b3a1" d="M39 74h22v16H39z"/><path stroke="#e5a969" d="M13 80l9 3m64-3-9 3"/></g></svg>`;
 svg.src='data:image/svg+xml,'+encodeURIComponent(shape);return svg;
}
const units=()=>Array.isArray(state.units)?state.units:Object.values(state.units??{});
const constructs=()=>Array.isArray(state.deployables)?state.deployables:Object.values(state.deployables??{});
const find=id=>units().find(u=>u.id===id);
const hp=u=>Math.max(0,u.hp??0);
function targets(){return selected&&!busy?legalTargets(state,selected):[]}
function render(){
 const current=find(state.activeId), allowed=targets();
 layers.turn.textContent=state.outcome?'Match complete':`ROUND ${state.round} · ${current?.name??'Training'}`;
 layers.actors.replaceChildren();
 for(const u of units()){
  const b=node('button',`actor ${u.team}${u.id===state.activeId?' active':''}${allowed.includes(u.id)?' legal':''}${!hp(u)?' down':''}`);
  b.dataset.id=u.id;b.style.setProperty('--x',marks[u.id][0]+'%');b.style.setProperty('--y',marks[u.id][1]+'%');
  b.setAttribute('aria-label',`${u.name}, ${hp(u)} of ${u.maxHp} HP`);b.addEventListener('click',()=>choose(u.id));
  if(heroArt[u.id]){const img=node('img','sprite');img.src='./assets/'+heroArt[u.id]+'.webp';img.alt='';b.append(img)}else b.append(common(u));
  const p=node('span','plate',u.name);const h=node('span','bars');const bar=node('i');bar.style.width=(100*hp(u)/u.maxHp)+'%';h.append(bar);p.append(h,node('span','',`${hp(u)}/${u.maxHp} HP`));
  const status=Object.entries(u.status??{}).filter(([,v])=>v).map(([k])=>k.replace(/([A-Z])/g,' $1')).slice(0,2).join(' · ');
  if(status)p.append(node('small','statuses',status));
  b.append(p);layers.actors.append(b);
 }
 layers.constructs.replaceChildren();
 for(const d of constructs().filter(x=>hp(x)>0)){
  const b=node('button',allowed.includes(d.id)?'legal':'',`${d.name??d.kind??d.type??'Deployable'} · ${hp(d)} HP`);
  b.dataset.construct=d.id;b.addEventListener('click',()=>choose(d.id));layers.constructs.append(b);
 }
 const playing=current?.team==='hero'&&!state.outcome;const action=current?.actions?.find(a=>a.id===selected);
 layers.detail.textContent=action?`${action.description??action.name}${allowed.length?' · '+allowed.length+' valid target'+(allowed.length===1?'':'s'):''}`:playing?`${current.energy} / 10 ENERGY`:'';
 layers.actions.replaceChildren();
 if(playing&&current.actions.every(a=>!legalTargets(state,a.id).length)&&!busy){const b=node('button','','Continue turn');b.addEventListener('click',async()=>{const run=epoch;busy=true;render();const id=state.activeId;const r=perform(state,'pass');if(r.ok)await play(r.events,id,id,run);if(run===epoch){busy=false;render();if(r.ok)await cycle(run)}});layers.actions.append(b)}
 if(playing)for(const a of current.actions){
  const b=node('button','',a.name);const availableCosts=[...new Set(legalTargets(state,a.id).map(id=>actionCost(state,a.id,id)))].sort((x,y)=>x-y);const cost=availableCosts[0]??actionCost(state,a.id);b.append(node('b','',availableCosts.length>1?cost+'–'+availableCosts.at(-1)+' EN':cost?cost+' EN':'FREE'));
  b.setAttribute('aria-pressed',String(selected===a.id));b.disabled=busy||!legalTargets(state,a.id).length;
  b.addEventListener('click',()=>{selected=selected===a.id?null:a.id;render()});layers.actions.append(b);
 }
 layers.end.hidden=!state.outcome;
 if(state.outcome){const again=node('button','','Play again');again.addEventListener('click',restart);layers.end.replaceChildren(node('strong','',String(state.outcome)),again)}
}
function mark(id){const a=marks[id];return a?[a[0],67-a[1]]:[50,62]}
function pose(id){return layers.actors.querySelector('[data-id="'+id+'"] .sprite')}
function impact(id,t,from){
 const [x,y]=mark(id);const b=node('b','',t);b.style.left=x+'%';b.style.top=y+'%';layers.fx.append(b);
 if(from&&from!==id){const [ax,ay]=mark(from),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'line');for(const [k,v] of Object.entries({x1:ax+'%',y1:ay+'%',x2:x+'%',y2:y+'%',stroke:'#ffd56d','stroke-width':3,'stroke-dasharray':'9 4'}))line.setAttribute(k,v);svg.append(line);layers.fx.prepend(svg)}
 const s=pose(id);if(s&&!reduce.matches)s.animate([{translate:'-4px 0',filter:'brightness(1.7)'},{translate:'3px 0'},{translate:'0 0'}],{duration:220});
}
async function play(events,actor,target,run){
 const e=Array.isArray(events)?events:[];
 const action=e.find(v=>v.type==='action')?.actionId;
 const melee=e.some(v=>v.type==='approach');
 const sprint=action==='rush'||action==='pursuit';
 const s=pose(actor),t=pose(target);let dx=0,dy=0;
 if(melee&&s&&t&&!reduce.matches){
  const a=s.getBoundingClientRect(),b=t.getBoundingClientRect();dx=(b.left-a.left)*.82;dy=(b.bottom-a.bottom)*.82;
  const ms=sprint?205:155;
  s.animate([{transform:'translate(0,0)'},{transform:`translate(${dx*.18}px,${dy*.18}px) rotate(${sprint?(dx>0?10:-10):0}deg)`,offset:.25},{transform:`translate(${dx}px,${dy}px)`}],{duration:ms,fill:'forwards',easing:'cubic-bezier(.42,0,.78,1)'});await wait(ms)
 }
 if(run!==epoch)return;
 const actionCue={pursuit:'PURSUIT',clinch:'CLINCH',overthrow:'THROWN',rush:'RUSH'};
 const beats=e.filter(v=>/^(impact|heal|intercept|deploy|pass)$/.test(v.type));
 if(actionCue[action]) impact(target,actionCue[action],null);
 if(!beats.length&&!actionCue[action])impact(target,'ACT',actor);
 for(const hit of beats){
  if(run!==epoch)return;
  if(actionCue[action]||layers.fx.childElementCount){await wait(95);if(run!==epoch)return;layers.fx.replaceChildren()}
  const n=hit.amount??hit.value;
  impact(hit.assignedTo??hit.targetId??target,hit.type==='heal'?(n?'+'+n:'HEAL'):n!=null?String(n):hit.type.toUpperCase(),melee?null:hit.actorId??actor);
 }
 await wait(160);if(run!==epoch)return;
 if(melee&&s&&!reduce.matches){s.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],{duration:140,fill:'forwards'});await wait(140)}
 if(run===epoch)layers.fx.replaceChildren();
}
async function cycle(run){
 while(run===epoch&&!state.outcome&&find(state.activeId)?.team==='enemy'){
  busy=true;render();await wait(210);if(run!==epoch)return;
  const id=state.activeId;const result=enemyTurn(state);let events=result?.events??[];
  const to=events.find(e=>e.targetId)?.targetId;await play(events,id,to,run);
  if(state.activeId===id&&!state.outcome)break;
 }
 if(run===epoch){busy=false;render()}
}
async function choose(id){
 if(busy||!selected||!targets().includes(id))return;
 const action=selected,actor=state.activeId,run=epoch;busy=true;selected=null;render();
 const r=perform(state,action,id);
 if(r?.ok)await play(r.events,actor,id,run);
 if(run===epoch){busy=false;render();if(r?.ok)await cycle(run)}
}
function restart(){epoch++;state=createBattle();selected=null;busy=false;layers.fx.replaceChildren();render();void cycle(epoch)}
$('#reset').addEventListener('click',restart);restart();
