import {personnel} from './personnel.mjs';
import {trainingEncounter,createEncounterBattle} from './encounter.mjs';
import {createLab,loadLab} from './ability-lab.mjs';
import {sceneCatalog} from './scene-catalog.mjs';
import {revision} from './revision.mjs';

const byId=id=>document.getElementById(id);
function button(label,id,click){
 const el=document.createElement('button');
 el.type='button';el.textContent=label;el.id=id;el.onclick=click;
 return el;
}
export function installLab(launch){
 const dialog=document.createElement('dialog');
 dialog.className='lab-dialog';
 dialog.innerHTML=`<form method="dialog"><button style="float:right">Close</button></form>
 <strong>Training facility · Ability lab</strong>
 <p>Choose slots in order. Add a helper for ally-only actions. Step each opponent manually.</p>
 <div class="lab-row"><label>Goal <select id="lab-goal"><option value="elimination">Elimination</option><option value="survive-three">Survive 3 rounds</option></select></label>
 <label>EN <select id="lab-en"><option>normal</option><option>full</option><option>unlimited</option></select></label>
 <label>Opponent <select id="lab-ai"><option>normal</option><option>dummy</option><option>basic</option></select></label>
 <button id="lab-four">4 vs 4</button></div>
 <div class="lab-teams"></div>
 <p id="lab-note" role="status"></p>
 <div class="lab-row"><input id="lab-name" placeholder="Preset name" maxlength="60" aria-label="Preset name"><button id="lab-save">Save</button><button id="lab-load">Load</button><button id="lab-start">Start lab</button></div>`;
 document.body.append(dialog);
 const note=byId('lab-note');
 const slots=[];
 for(const side of ['hero','enemy']){
  const group=document.createElement('div');
  group.innerHTML='<strong>'+ (side==='hero'?'Squad':'Commons')+' · HP / EN</strong>';
  dialog.querySelector('.lab-teams').append(group);
  for(let i=0;i<4;i++){
   const row=document.createElement('div');
   row.className='lab-row';
   row.innerHTML='<select></select><input type="number" min="1" placeholder="Max"><input type="number" min="0" max="10" placeholder="3">';
   const [select,hp,en]=row.children;
   select.id='lab-'+side+i;
   for(const [el,label] of [[select,'form'],[hp,'HP'],[en,'EN']])el.setAttribute('aria-label',side+' '+(i+1)+' '+label);
   select.add(new Option('Empty',''));
   if(side==='hero')for(const p of personnel.filter(p=>p.reviewPlayable))select.add(new Option(p.name,p.id));
   else for(const key of ['striker','bulwark','mender'])select.add(new Option(key,key));
   select.onchange=()=>{hp.value=en.value='';preview()};
   slots.push({select,hp,en,side});group.append(row);
  }
 }
 function fill(spec){
  const practice=spec.rules.practice??{energy:'normal',enemy:'normal',units:{}};
  byId('lab-goal').value=spec.objectiveId;
  byId('lab-en').value=practice.energy;byId('lab-ai').value=practice.enemy;
  slots.forEach(({select,hp,en},i)=>{
   const id=i<4?spec.heroIds[i]:spec.opponents[i-4]?.id;
   select.value=(i<4?id:spec.opponents[i-4]?.archetype)??'';
   hp.value=practice.units[id]?.hp??'';en.value=practice.units[id]?.energy??'';
  });
  preview();
 }
 function setup(){
  const chosen=slots.filter(x=>x.select.value);
  const heroes=chosen.filter(x=>x.side==='hero').map(x=>x.select.value);
  const opponents=chosen.filter(x=>x.side==='enemy').map(({select},i)=>({id:select.value+(i+1),archetype:select.value}));
  const spec={...trainingEncounter(heroes,opponents),objectiveId:byId('lab-goal').value};
  const initial=createEncounterBattle(spec),units={};
  const ids=[...heroes,...opponents.map(x=>x.id)];
  chosen.forEach(({hp,en},i)=>{
   const id=ids[i],u=initial.units.find(x=>x.id===id);
   hp.max=u.maxHp;hp.placeholder=u.maxHp;
   if(hp.value||en.value)units[id]={hp:hp.value?Number(hp.value):u.maxHp,energy:en.value?Number(en.value):3};
  });
  return {...spec,rules:{practice:{units,energy:byId('lab-en').value,enemy:byId('lab-ai').value}}};
 }
 function attempt(fn){try{fn()}catch(e){note.textContent=e.message}}
 function preview(){attempt(()=>{
  const preview=sceneCatalog().previewScene(setup());
  note.textContent=preview.reason??preview.goal;
 })}
 byId('lab-goal').onchange=preview;
 byId('lab-four').onclick=()=>fill(trainingEncounter(['grit','protocol','kika','rig'],Array.from({length:4},(_,i)=>({id:'striker'+(i+1),archetype:'striker'}))));
 byId('lab-start').onclick=()=>attempt(()=>{launch(setup());dialog.close()});
 byId('lab-save').onclick=()=>attempt(()=>{createLab(setup()).save(localStorage,byId('lab-name').value);note.textContent='Preset saved on this device.'});
 byId('lab-load').onclick=()=>attempt(()=>{const lab=loadLab(localStorage,byId('lab-name').value);fill(JSON.parse(lab.reproduce(revision)).spec)});
 let initialized=false;
 const open=button('Ability lab','lab-open',()=>{
  if(!initialized){fill(trainingEncounter([byId('training-hero').value]));initialized=true}
  dialog.showModal();
 });
 open.className='command-button secondary';
 byId('training-start').after(open);
}
export function labReport(lab,last){
 const d=document.createElement('dialog');
 d.className='lab-dialog';
 const pre=document.createElement('pre');
 const rows=last?.after.map(u=>{
  const old=last.before.find(x=>x.id===u.id);
  return u.id+'   HP '+old?.hp+' → '+u.hp+'   SH '+(old?.shield??0)+' → '+(u.shield??0)+'   EN '+old?.energy+' → '+u.energy+'   '+JSON.stringify(u.status);
 })??[];
 pre.textContent=[last?.reason,...rows,...(last?.events??[]).map(e=>[e.type,e.actorId,e.targetId,e.amount].join(' ')),lab.reproduce(revision)].join('\n');
 d.append(button('Close','lab-close',()=>d.close()),button('Copy reproduction','lab-copy',async e=>{
  try{await navigator.clipboard.writeText(lab.reproduce(revision));e.target.textContent='Copied'}catch{e.target.textContent='Select text below'}
 }),pre);
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
