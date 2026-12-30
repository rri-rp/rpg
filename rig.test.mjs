import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,legalTargets,legalSecondaryTargets,perform,rigForecast,actionCost,enemyTurn} from './engine.mjs';
const unit=(s,id)=>s.units.find(u=>u.id===id)||s.deployables.find(u=>u.id===id);
const rig=s=>unit(s,'rig');
const fresh=()=>createBattle({heroIds:['kika','rig','protocol']});
const go=(s,id,energy=10)=>{s.activeId=id;unit(s,id).energy=energy;s.events=[];};
const act=(s,who,id,target,second)=>{go(s,who);const r=perform(s,id,target,second);assert.ok(r.ok,who+' '+id+' '+target);return r.events;};
const normalTurn=(s)=>{const u=unit(s,s.activeId);if(u.team==='enemy')return enemyTurn(s);const action=u.actions[0];return perform(s,action.id,legalTargets(s,action.id)[0]);};
function enterRig(s,enemyTarget='kika'){
 for(let i=0;i<24&&s.activeId!=='rig'&&!s.outcome;i++){
  const a=unit(s,s.activeId);if(a.team==='hero')assert.ok(normalTurn(s).ok);
  else {
   const basic=a.actions[0],opts=legalTargets(s,basic.id);
   assert.ok(perform(s,basic.id,opts.includes(enemyTarget)?enemyTarget:opts[0]).ok);
  }
 }
 assert.equal(s.activeId,'rig');
}
test('Rig optional fixture, Level One unchanged; duplicate and unavailable IDs rejected',()=>{
 const base=createBattle();assert.equal(base.units.length,7);assert.ok(!base.units.some(u=>u.id==='rig'));
 const s=fresh(),u=rig(s);assert.equal(u.maxHp,110);assert.equal(u.shield,30);assert.equal(u.actions.length,6);
 assert.equal(new Set(u.actions.map(a=>a.id)).size,6);
 assert.throws(()=>createBattle({heroIds:['rig','rig']}));assert.throws(()=>createBattle({heroIds:['unknown']}));
});
test('Hot Swap first/same normal, alternate primes; basic preserves sequence; invalid action is atomic',()=>{
 const s=fresh(),t=unit(s,'bulwark');t.hp=t.maxHp=500;go(s,'rig');
 assert.equal(rigForecast(s,'breach-cannon').primed,false);
 act(s,'rig','breach-cannon',t.id);assert.equal(t.hp,476);assert.equal(rig(s).status.lastModule,'offense');
 go(s,'rig');assert.equal(rigForecast(s,'breach-cannon').primed,false);assert.equal(rigForecast(s,'arc-cutter').primed,true);
 const snapshot=JSON.stringify(s);assert.ok(!perform(s,'plate-guard','kika').ok);assert.equal(JSON.stringify(s),snapshot);
 act(s,'rig','pulse-cannon',t.id);assert.equal(t.hp,467);assert.equal(rig(s).status.lastModule,'offense');
 act(s,'rig','arc-cutter',t.id);assert.equal(t.hp,451);assert.equal(rig(s).status.lastModule,'engineering');
 act(s,'rig','arc-cutter',t.id);assert.equal(t.hp,439);
});
test('Pulse Cannon stops at KO without retargeting and emits individual events',()=>{
 const s=fresh(),a=unit(s,'striker1'),b=unit(s,'striker2');a.hp=4;
 const bHP=b.hp,ev=act(s,'rig','pulse-cannon',a.id);
 assert.equal(a.hp,0);assert.equal(b.hp,bHP);assert.equal(ev.filter(e=>e.type==='pulse').length,2);
 assert.deepEqual(ev.filter(e=>e.type==='impact').map(e=>[e.targetId,e.amount]),[[a.id,3],[a.id,1]]);
});
test('Primed Breach requires explicit distinct eligible secondary, preserves turn order and applies primary initiative',()=>{
 const s=fresh(),a=unit(s,'bulwark'),b=unit(s,'striker2');rig(s).status.lastModule='mobility';go(s,'rig');
 const snapshot=JSON.stringify(s);assert.ok(!perform(s,'breach-cannon',a.id,a.id).ok);assert.ok(!perform(s,'breach-cannon',a.id,'kika').ok);assert.ok(!perform(s,'breach-cannon',a.id).ok);assert.equal(JSON.stringify(s),snapshot);
 assert.ok(legalSecondaryTargets(s,'breach-cannon',a.id).includes(b.id));const order=s.order.slice();
 const ev=perform(s,'breach-cannon',a.id,b.id).events;
 assert.equal(a.hp,23);assert.equal(b.hp,18);assert.equal(a.status.ini,-2);assert.equal(b.status.ini,undefined);
 assert.equal(ev.filter(e=>e.type==='initiative-penalty').length,1);assert.deepEqual(s.order,order);
});
test('Primed Breach works with a sole eligible remaining enemy without a secondary',()=>{
 const s=fresh();for(const u of s.units.filter(x=>x.team==='enemy'&&x.id!=='bulwark'))u.hp=0;
 const a=unit(s,'bulwark');rig(s).status.lastModule='mobility';go(s,'rig');assert.deepEqual(legalSecondaryTargets(s,'breach-cannon',a.id),[]);
 assert.ok(perform(s,'breach-cannon',a.id).ok);assert.equal(a.hp,23);
});
test('Boost normal/Primed damage, position-neutral approach/return and one qualifying evasion',()=>{
 const s=fresh(),t=unit(s,'bulwark'),u=rig(s);
 let ev=act(s,'rig','boost-step',t.id);assert.equal(t.hp,51);assert.deepEqual(ev.filter(x=>['approach','return'].includes(x.type)).map(x=>x.type),['approach','return']);assert.equal(u.status.evade,1);
 u.status.lastModule='offense';ev=act(s,'rig','boost-step',t.id);assert.equal(t.hp,39);
 let shield=u.shield;ev=act(s,'striker1','strike',u.id);assert.equal(u.shield,shield);assert.ok(ev.some(e=>e.type==='evaded'));assert.equal(u.status.evade,undefined);
 act(s,'striker2','strike',u.id);assert.equal(u.shield,shield-5);
});
test('Boost does not evade splash; evasion expires at own next real activation',()=>{
 const s=fresh(),u=rig(s);enterRig(s);u.energy=10;assert.ok(perform(s,'boost-step','bulwark').ok);
 const enemy=unit(s,'striker1');enemy.actions=[{id:'fixture-splash',name:'Splash',target:'foe',cost:0,d:6,mode:'splash'}];
 act(s,enemy.id,'fixture-splash',u.id);assert.equal(u.shield,24);assert.equal(u.status.evade,1);
 // Test expiration via real sequence in a fresh state.
 const q=fresh();enterRig(q);rig(q).energy=10;assert.ok(perform(q,'boost-step','bulwark').ok);enterRig(q);assert.equal(rig(q).status.evade,undefined);
});
test('Plate absorbs ordinary damage before personal shield; natural expiry on second subsequent own start',()=>{
 const s=fresh();enterRig(s);const u=rig(s);u.energy=10;
 assert.ok(perform(s,'plate-guard','rig').ok);assert.equal(u.status.plateGuard.hp,40);
 act(s,'striker1','power','rig');assert.equal(u.status.plateGuard.hp,31);assert.equal(u.shield,30);
 // Separate natural turn sequence; no mutation of turn counter.
 const q=fresh();enterRig(q);const v=rig(q);v.energy=10;assert.ok(perform(q,'plate-guard','rig').ok);
 enterRig(q);assert.ok(v.status.plateGuard);assert.ok(perform(q,'pulse-cannon','bulwark').ok);
 enterRig(q);assert.equal(v.status.plateGuard,undefined);
});
test('Primed hostile direct break emits exactly one zero-damage interference; expiry never does',()=>{
 const s=fresh(),u=rig(s),a=unit(s,'striker1');u.status.lastModule='mobility';
 act(s,'rig','plate-guard','rig');assert.ok(u.status.plateGuard.primed);u.status.plateGuard.hp=3;
 const ev=act(s,a.id,'power','rig');assert.equal(u.status.plateGuard,undefined);assert.equal(u.shield,24);assert.equal(a.status.ini,-2);assert.equal(ev.filter(e=>e.reason==='primed-plate-break').length,1);
 assert.equal(act(s,a.id,'strike','rig').filter(e=>e.reason==='primed-plate-break').length,0);
 const q=fresh();enterRig(q);rig(q).status.lastModule='mobility';rig(q).energy=10;assert.ok(perform(q,'plate-guard','rig').ok);
 enterRig(q);assert.ok(perform(q,'pulse-cannon','bulwark').ok);enterRig(q);
 assert.equal(rig(q).status.plateGuard,undefined);assert.ok(q.units.every(x=>!x.status.ini));
});
test('Arc Cutter bonus shield-only and overflow discarded; ordinary damage hits remaining shield then HP',()=>{
 const s=fresh(),t=unit(s,'bulwark');t.maxHp=t.hp=100;t.maxShield=t.shield=5;
 let e=act(s,'rig','arc-cutter',t.id);assert.equal(t.shield,0);assert.equal(t.hp,88);assert.equal(e.find(v=>v.type==='shield-only-impact').amount,5);
 t.shield=30;rig(s).status.lastModule='offense';e=act(s,'rig','arc-cutter',t.id);
 assert.equal(t.shield,0);assert.equal(t.hp,82);assert.equal(e.find(v=>v.type==='shield-only-impact').amount,20);assert.equal(e.find(v=>v.type==='shield-absorb').amount,10);
});
test('Arc Cutter bonus targetable construct HP; independent retirement and no damage to assigned unit',()=>{
 const s=fresh(),t=unit(s,'bulwark');const d={id:'enemy-fixture',name:'Enemy test drone',team:'enemy',ownerId:t.id,targetId:t.id,maxHp:70,hp:70,kind:'guard',expires:99,status:{},charges:3};
 s.deployables.push(d);assert.equal(t.hp,55);
 act(s,'rig','arc-cutter',d.id);assert.equal(d.hp,46);
 rig(s).status.lastModule='offense';act(s,'rig','arc-cutter',d.id);assert.equal(d.hp,10);assert.equal(t.hp,55);
 act(s,'rig','arc-cutter',d.id);assert.ok(!s.deployables.includes(d));assert.equal(t.hp,55);
});
test('Full Circuit preserves module, primes next 3 own actions incl repeated, then 1 Overheat action tracks module',()=>{
 const s=fresh(),u=rig(s),a=unit(s,'bulwark');a.maxHp=a.hp=500;u.status.lastModule='engineering';
 act(s,'rig','full-circuit','rig');assert.equal(u.energy,2);assert.equal(u.status.lastModule,'engineering');assert.equal(u.status.circuit,3);
 for(let i=2;i>=0;i--){go(s,'rig');assert.equal(rigForecast(s,'arc-cutter').primed,true);assert.ok(perform(s,'arc-cutter',a.id).ok);assert.equal(u.status.circuit??0,i);}
 assert.equal(a.hp,452);assert.equal(u.status.overheat,1);
 go(s,'rig');assert.equal(rigForecast(s,'boost-step').primed,false);assert.ok(perform(s,'boost-step',a.id).ok);assert.equal(a.hp,448);assert.equal(u.status.lastModule,'mobility');assert.equal(u.status.overheat,undefined);
 go(s,'rig');assert.equal(rigForecast(s,'arc-cutter').primed,true);
});
test('Full Circuit refresh remains 3 future activations under existing recast policy, with no extra turns/energy',()=>{
 const s=fresh(),u=rig(s);go(s,'rig');assert.ok(perform(s,'full-circuit','rig').ok);assert.equal(u.energy,2);
 go(s,'rig');const done=s.done.length;assert.ok(perform(s,'full-circuit','rig').ok);assert.equal(u.status.circuit,3);assert.equal(u.energy,2);assert.equal(s.done.length,done+1);
});
test('Personal shield regenerates 6 at subsequent activation only after clean interval including guard absorption',()=>{
 const s=fresh();enterRig(s);const u=rig(s);u.shield=11;assert.ok(perform(s,'pulse-cannon','bulwark').ok);enterRig(s);assert.equal(u.shield,17);
 const q=fresh();enterRig(q);const v=rig(q);v.shield=10;v.energy=10;assert.ok(perform(q,'plate-guard','rig').ok);
 // Advance actual subsequent enemies, directing first strike onto the plate.
 let a=unit(q,q.activeId);while(a.team!=='enemy'){assert.ok(normalTurn(q).ok);a=unit(q,q.activeId);}
 const attack=a.actions[0];assert.ok(perform(q,attack.id,'rig').ok);assert.equal(v.incomingDamage,true);
 enterRig(q);assert.equal(v.shield,10);assert.equal(v.incomingDamage,false);
 assert.ok(perform(q,'pulse-cannon','bulwark').ok);enterRig(q);assert.equal(v.shield,16);
});
test('KO clears Rig module state and fresh battle resets shield and all state',()=>{
 const s=fresh(),u=rig(s);u.hp=1;u.shield=0;u.status.lastModule='engineering';u.status.circuit=2;u.status.overheat=1;
 act(s,'striker1','strike',u.id);assert.equal(u.hp,0);for(const key of ['lastModule','circuit','overheat','plateGuard','evade'])assert.equal(u.status[key],undefined);
 const f=rig(fresh());assert.equal(f.shield,30);assert.deepEqual(f.status,{});
});
test('A dodged direct attack does not silently apply its on-hit Clinch status',()=>{
 const s=createBattle({heroIds:['grit','rig','protocol']}),u=rig(s),g=unit(s,'grit');
 g.team='enemy';u.status.evade=1;
 const e=act(s,'grit','clinch','rig');assert.ok(e.some(x=>x.type==='evaded'));
 assert.equal(u.status.clinch,undefined);assert.equal(g.status.commitment,undefined);
});
test('Real turn-order loop with Rig fixture reaches terminal and preserves old encounter',()=>{
 const s=fresh();for(let i=0;i<200&&!s.outcome;i++){
  const a=unit(s,s.activeId);if(a.team==='enemy'){assert.ok(enemyTurn(s).ok);continue;}
  let chosen=false;for(const id of a.id==='rig'?['arc-cutter','boost-step','pulse-cannon']:a.id==='kika'?['impulse']:['pulse']){
   const opts=legalTargets(s,id).filter(t=>unit(s,t)?.team==='enemy');
   if(opts.length){const target=opts.sort((a,b)=>unit(s,a).hp-unit(s,b).hp)[0];assert.ok(perform(s,id,target).ok);chosen=true;break;}
  }
  assert.ok(chosen||perform(s,'pass').ok);
 }
 assert.ok(s.outcome);
});
