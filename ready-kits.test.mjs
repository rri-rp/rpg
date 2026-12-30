import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,perform,legalTargets,enemyTurn} from './engine.mjs';
const get=(s,id)=>s.units.find(u=>u.id===id);
const battle=(heroIds=['rook','tensile','bastion'],opts={})=>createBattle({heroIds,...opts});
function act(s,id,action,target,energy=10){
 const u=get(s,id);s.activeId=id;u.energy=energy;s.done=s.order.filter(x=>x!==id);
 // Keep rounds from auto-advancing in isolated tests, with one next living actor.
 const keep=s.order.find(x=>x!==id&&get(s,x)?.hp);s.done=s.done.filter(x=>x!==keep);
 const r=perform(s,action,target);assert.equal(r.ok,true,id+' '+action);return r.events;
}
function attack(s,attacker,target,action='power',energy=10){return act(s,attacker,action,target,energy)}
function tick(s,id,action,target){const u=get(s,id);u.turns++;return act(s,id,action,target);}
const names=['rook','tensile','bastion'];
test('all three selectable, exactly six actions each; duplicate and unknown roster rejected; default unaffected',()=>{
 const s=battle();
 assert.deepEqual(s.units.filter(u=>u.team==='hero').map(u=>u.id),names);
 for(const u of s.units.filter(u=>u.team==='hero'))assert.equal(u.actions.length,6);
 assert.deepEqual(createBattle().units.filter(u=>u.team==='hero').map(u=>u.id),['kika','grit','protocol']);
 assert.throws(()=>battle(['rook','rook']));assert.throws(()=>battle(['zero']));
});
test('Reserve independently destructible and replaces one station; Rook cannot target enemies with ally tools',()=>{
 const s=battle();act(s,'rook','reserve','rook');
 let d=s.deployables[0];assert.equal(d.maxHp,35);
 act(s,'rook','reserve','rook');assert.equal(s.deployables.length,1);assert.notEqual(d.id,s.deployables[0].id);
 d=s.deployables[0];s.activeId='striker1';get(s,'striker1').energy=10;
 assert(legalTargets(s,'strike').includes(d.id));
 d.hp=4;attack(s,'striker1',d.id,'strike');assert.equal(s.deployables.length,0);
 s.activeId='rook';get(s,'rook').energy=10;
 assert(!legalTargets(s,'castle').includes('rook'));assert(!legalTargets(s,'triage').includes('striker1'));
});
test('Rook Castle untethered to station, one direct attack evaded, next lands',()=>{
 const s=battle();const target=get(s,'tensile');target.hp=80;
 act(s,'rook','castle','tensile');assert.equal(target.hp,90);assert(target.status.castle);
 attack(s,'striker1','tensile');assert.equal(target.hp,90);assert(!target.status.castle);
 attack(s,'striker1','tensile');assert.equal(target.hp,81);
});
test('Triage immediate healing, mitigation and expiry at recipient activation',()=>{
 const s=battle();const t=get(s,'tensile');t.hp=80;
 act(s,'rook','triage','tensile');assert.equal(t.hp,98);
 attack(s,'striker1','tensile');assert.equal(t.hp,90);
 tick(s,'tensile','elastic-chain','striker2');assert(!t.status.triage);
 attack(s,'striker1','tensile');assert.equal(t.hp,81);
});
test('Stabilize prevents direct lethal only, then consumed; no stack',()=>{
 const s=battle();const t=get(s,'tensile');t.hp=8;
 act(s,'rook','stabilize','tensile');attack(s,'striker1','tensile','strike');
 assert.equal(t.hp,3);assert(t.status.stabilize);
 attack(s,'striker1','tensile');assert.equal(t.hp,1);assert(!t.status.stabilize);
 attack(s,'striker1','tensile');assert.equal(t.hp,0);
});
test('Stabilize preserves shield-aware threshold and only one pending target; Checkmate held without encounter flag',()=>{
 const s=battle();const t=get(s,'bastion');t.hp=4;
 act(s,'rook','stabilize','bastion');attack(s,'striker1','bastion');
 assert.equal(t.hp,4);assert(t.status.stabilize);
 act(s,'rook','stabilize','tensile');assert(!t.status.stabilize);
 s.activeId='rook';get(s,'rook').energy=10;assert.deepEqual(legalTargets(s,'checkmate'),[]);
});
test('Reserve round heal uses 4 attended / 2 incapacitated, cleanup on owner KO',()=>{
 const s=battle();const t=get(s,'tensile');const r=get(s,'rook');
 act(s,'rook','reserve','rook');t.hp=20;r.status.stun=1;
 // Allow last enemy activation to turn round; Rook remains incapacitated at tick.
 s.activeId='mender';s.done=s.order.filter(x=>x!=='mender');get(s,'mender').energy=10;
 assert(perform(s,'mender-pulse','rook').ok);assert.equal(t.hp,22);
 delete r.status.stun;
 s.activeId='mender';s.done=s.order.filter(x=>x!=='mender');assert(perform(s,'mender-pulse','rook').ok);assert.equal(t.hp,26);
 r.hp=1;attack(s,'striker1','rook','strike');assert.equal(s.deployables.length,0);
});
test('Checkmate explicit isolated mode fixture only: existing KO returns at next round with half HP and no duplicate',()=>{
 const s=battle(names,{checkmatePolicy:'single-return-fixture'});const t=get(s,'tensile');t.hp=1;
 attack(s,'striker1','tensile','strike');assert.equal(t.hp,0);
 act(s,'rook','checkmate','rook');assert.equal(s.deployables[0].kind,'medical-station');
 assert.deepEqual(get(s,'rook').status.checkmate.pending,['tensile']);
 const original=t.energy;s.activeId='mender';s.done=s.order.filter(x=>x!=='mender');
 assert(perform(s,'mender-pulse','rook').ok);assert.equal(t.hp,68);
 assert.equal(t.energy,original);assert.equal(s.units.filter(x=>x.id===t.id).length,1);assert(s.order.includes(t.id));
});
test('Checkmate station destruction cancels pending return and station replacement remains blocked',()=>{
 const s=battle(names,{checkmatePolicy:'single-return-fixture'});const t=get(s,'tensile');t.hp=1;attack(s,'striker1','tensile','strike');
 act(s,'rook','checkmate','rook');const station=s.deployables[0];s.activeId='rook';get(s,'rook').energy=10;
 assert.deepEqual(legalTargets(s,'reserve'),[]);
 station.hp=1;attack(s,'striker1',station.id,'strike');assert(!get(s,'rook').status.checkmate);
 s.activeId='mender';s.done=s.order.filter(x=>x!=='mender');assert(perform(s,'mender-pulse','rook').ok);
 assert.equal(t.hp,0);
});
test('Elastic Chain 7/8/12 then reset, nonbasic resets',()=>{
 const s=battle();const t=get(s,'bulwark');
 for(const [expected,index] of [[7,0],[8,1],[12,2],[7,3]]){const before=t.hp;act(s,'tensile','elastic-chain','bulwark');assert.equal(before-t.hp,expected,index);}
 act(s,'tensile','harden','tensile');const before=t.hp;act(s,'tensile','elastic-chain','bulwark');assert.equal(before-t.hp,7);
});
test('Harden reduces hostile damage and boosts Smash; Bulwark replaces Harden',()=>{
 const s=battle();const u=get(s,'tensile'),t=get(s,'bulwark');
 act(s,'tensile','harden','tensile');const hp=u.hp;attack(s,'striker1','tensile');assert.equal(u.hp,hp-7);
 act(s,'tensile','smash','bulwark');assert.equal(t.hp,23);assert.equal(t.status.ini,-2);
 act(s,'tensile','tensile-bulwark','rook');assert(!u.status.harden);assert(u.status.tensileGuard);
});
test('Bulwark redirects exactly two direct hits, mitigates them, preserves recipient and charge',()=>{
 const s=battle();const u=get(s,'tensile'),r=get(s,'rook'),hp=r.hp,uhp=u.hp;
 act(s,'tensile','tensile-bulwark','rook');
 attack(s,'striker1','rook');assert.equal(r.hp,hp);assert.equal(u.hp,uhp-5);
 attack(s,'striker1','rook');assert.equal(u.hp,uhp-10);assert.equal(r.hp,hp);assert(!u.status.tensileGuard);
 attack(s,'striker1','rook');assert.equal(r.hp,hp-9);
});
test('Rebound counters once, only direct hit and surviving defender',()=>{
 const s=battle();const u=get(s,'tensile'),a=get(s,'striker1');act(s,'tensile','rebound','tensile');
 attack(s,'striker1','tensile');assert.equal(a.hp,22);assert(!u.status.rebound);
 attack(s,'striker1','tensile');assert.equal(a.hp,22);
 act(s,'tensile','rebound','tensile');u.hp=1;attack(s,'striker1','tensile');assert.equal(a.hp,22);
});
test('Full Tension discharges on second subsequent own activation, charged enemy-wide, no duplicate',()=>{
 const s=battle();const u=get(s,'tensile'),a=get(s,'striker1'),b=get(s,'bulwark');const before=b.hp;
 act(s,'tensile','full-tension','tensile');assert.equal(u.status.tension.charge,0);
 tick(s,'tensile','elastic-chain','striker1');assert.equal(u.status.tension.charge,1);
 tick(s,'tensile','smash','bulwark');assert(!u.status.tension);
 assert.equal(a.hp,2);assert.equal(b.hp,before-28-25);
});
test('Bastion four layers, partial absorption prevents committing depleted segment; Lend releases depleted layer on expiry',()=>{
 const s=battle();const u=get(s,'bastion'),r=get(s,'rook');
 attack(s,'striker1','bastion');assert.equal(u.shield,71);assert.equal(u.layers[0].hp,11);
 act(s,'bastion','lend','rook');assert.equal(u.shield,51);assert.equal(r.status.bastionShield.hp,20);assert.equal(u.layers[1].effect,'lend:rook');
 tick(s,'rook','spatial-bolt','striker1');assert(r.status.bastionShield);
 tick(s,'rook','spatial-bolt','striker1');assert(!r.status.bastionShield);assert.equal(u.layers[1].hp,0);assert.equal(u.layers[1].effect,null);
});
test('Interpose does not stack or refresh stronger Lend; Lend can replace weaker Interpose; control protection one use',()=>{
 const s=battle(['bastion','rook','kika']);const r=get(s,'rook'),b=get(s,'bastion');
 act(s,'bastion','lend','rook');const sh={...r.status.bastionShield};
 act(s,'bastion','interpose','rook');assert.deepEqual(r.status.bastionShield,sh);assert(r.status.interposeWard);
 // Enemy fixture action applies an initiative delay from the same legal engine path.
 const foe=get(s,'striker1');foe.actions.push({id:'bias',name:'Fixture bias',cost:2,target:'unit'});
 act(s,'striker1','bias','rook');assert(!r.status.interposeWard);assert.equal(r.status.ini,undefined);
 act(s,'striker1','bias','rook');assert.equal(r.status.ini,-3);
 act(s,'bastion','interpose','kika');assert.equal(get(s,'kika').status.bastionShield.hp,15);
 act(s,'bastion','lend','kika');assert.equal(get(s,'kika').status.bastionShield.hp,20);assert.equal(b.layers.filter(x=>x.effect).length,2);
});
test('Screen intercepts hostile projectile, whole hit absorbed on break, melee unaffected, releases layer depleted',()=>{
 const s=battle();const u=get(s,'bastion'),r=get(s,'rook');
 act(s,'bastion','screen','bastion');const d=s.deployables[0];assert.equal(d.hp,60);assert.equal(u.shield,60);
 const hp=r.hp;attack(s,'striker1','rook','strike');assert.equal(r.hp,hp-5);assert.equal(d.hp,60);
 attack(s,'mender','rook','mender-pulse');assert.equal(r.hp,hp-5);assert.equal(d.hp,56);
 d.hp=1;attack(s,'mender','rook','mender-pulse');assert.equal(s.deployables.length,0);assert.equal(r.hp,hp-5);assert.equal(u.layers[0].hp,0);assert.equal(u.layers[0].effect,null);
});
test('Reconstruct restores no more than two uncommitted layers, never HP and never committed',()=>{
 const s=battle();const b=get(s,'bastion');
 act(s,'bastion','lend','rook');b.layers[1].hp=2;b.layers[2].hp=1;b.layers[3].hp=0;b.shield=3;b.hp=50;
 act(s,'bastion','reconstruct','bastion');assert.equal(b.hp,50);assert.equal(b.shield,40);assert.equal(b.layers[0].effect,'lend:rook');
});
test('Full Coverage commits available layers only, limits actions, protects living allies, resets on depletion',()=>{
 const s=battle();const b=get(s,'bastion'),r=get(s,'rook'),t=get(s,'tensile');act(s,'bastion','lend','rook');act(s,'bastion','full-coverage','bastion');
 assert.equal(b.status.coverage.hp,75);assert.equal(b.shield,0);s.activeId='bastion';b.energy=10;
 assert.deepEqual(legalTargets(s,'reconstruct'),[]);assert(legalTargets(s,'shield-ram').length);
 const hp=t.hp;attack(s,'striker1','tensile');assert.equal(t.hp,hp);assert.equal(b.status.coverage.hp,68);
 b.status.coverage.hp=1;attack(s,'striker1','tensile');assert.equal(t.hp,hp-6);assert(!b.status.coverage);
 assert.equal(b.layers[0].effect,'lend:rook');assert(b.layers.slice(1).every(x=>x.hp===0&&x.effect===null));assert(r.status.bastionShield);
});
test('All three integrated into real turn order and enemy AI: encounter terminates',()=>{
 const s=battle();for(let i=0;i<300&&!s.outcome;i++){const u=get(s,s.activeId);if(u.team==='enemy'){assert(enemyTurn(s).ok);continue;}
 let choices=u.actions.flatMap(a=>legalTargets(s,a.id).map(id=>({a,id})));
 const pick=choices.find(c=>c.a.id==='full-tension')||choices.find(c=>c.a.cost===0&&get(s,c.id)?.team==='enemy')||choices[0];
 const r=pick?perform(s,pick.a.id,pick.id):perform(s,'pass');assert(r.ok);
 }assert(['victory','defeat'].includes(s.outcome));
});
test('Harden expires through end next own activation; Rebound and Bulwark expire at next start',()=>{
 const s=battle();const u=get(s,'tensile');
 act(s,'tensile','harden','tensile');tick(s,'tensile','elastic-chain','striker1');assert(!u.status.harden);
 act(s,'tensile','rebound','tensile');act(s,'tensile','tensile-bulwark','rook');
 // Advance to Tensile through actual engine invocation, not merely incrementing turns.
 const before=u.turns;const other=s.order.find(id=>get(s,id)?.hp&&id!=='tensile');
 s.activeId=other;s.done=s.order.filter(id=>id!=='tensile'&&id!==other);
 const a=get(s,other).actions.find(a=>a.cost===0),target=legalTargets(s,a.id)[0];
 assert(perform(s,a.id,target).ok);assert.equal(s.activeId,'tensile');assert.equal(u.turns,before+1);
 assert(!u.status.rebound);assert(!u.status.tensileGuard);
});
test('Reserve healing caps at max HP, does not revive defeated units',()=>{
 const s=battle();const t=get(s,'tensile'),b=get(s,'bastion');t.hp=t.maxHp-1;b.hp=0;
 act(s,'rook','reserve','rook');s.activeId='mender';s.done=s.order.filter(x=>x!=='mender');assert(perform(s,'mender-pulse','rook').ok);
 assert.equal(t.hp,t.maxHp);assert.equal(b.hp,0);
});
test('Checkmate fixture registers new KOs during the window without returning the same actor twice',()=>{
 const s=battle(names,{checkmatePolicy:'single-return-fixture'});const t=get(s,'tensile');
 act(s,'rook','checkmate','rook');t.hp=1;attack(s,'striker1','tensile','strike');assert.equal(t.hp,0);
 s.activeId='mender';s.done=s.order.filter(x=>x!=='mender');assert(perform(s,'mender-pulse','rook').ok);assert.equal(t.hp,68);
 t.hp=1;attack(s,'striker1','tensile','strike');assert.equal(t.hp,0);
 s.activeId='mender';s.done=s.order.filter(x=>x!=='mender');assert(perform(s,'mender-pulse','rook').ok);assert.equal(t.hp,0);
});
test('Bastion natural recharge is one layer after clean interval, suppressed when personally damaged',()=>{
 const s=battle();const b=get(s,'bastion');
 act(s,'bastion','lend','rook');act(s,'bastion','lend','tensile');
 tick(s,'rook','spatial-bolt','striker1');tick(s,'rook','spatial-bolt','striker1');
 tick(s,'tensile','elastic-chain','striker1');tick(s,'tensile','elastic-chain','striker2');
 // Ensure Bastion is already activated so this is subsequent and one eligible layer restores.
 b.turns=1;const next=(damage=false)=>{
  const other='mender';s.activeId=other;s.done=s.order.filter(id=>id!=='bastion'&&id!==other);
  assert(perform(s,'mender-pulse',damage?'bastion':'rook').ok);assert.equal(s.activeId,'bastion');
 };
 const pre=b.shield;next(true);assert.equal(b.shield,pre-4);
 next(false);assert.equal(b.shield,pre-4+20);
});
test('Screen and Coverage expire at second subsequent own start and free layers depleted',()=>{
 for(const ability of ['screen','full-coverage']){
  const s=battle();const b=get(s,'bastion');b.turns=1;act(s,'bastion',ability,'bastion');
  const next=()=>{
   s.activeId='mender';s.done=s.order.filter(id=>!['bastion','mender'].includes(id));assert(perform(s,'mender-pulse','rook').ok);assert.equal(s.activeId,'bastion');
  };
  next();assert(ability==='screen'?s.deployables.some(d=>d.kind==='bastion-screen'):b.status.coverage);
  next();assert(ability==='screen'?!s.deployables.some(d=>d.kind==='bastion-screen'):!b.status.coverage);
  assert(!b.layers.some(l=>l.effect));
  assert(b.layers.some(l=>l.hp===0));
 }
});
test('Reserve immediately retires on encounter victory, including test-only pending Checkmate',()=>{
 for(const fixture of [false,true]){
  const s=battle(names,{checkmatePolicy:fixture?'single-return-fixture':null});
  act(s,'rook',fixture?'checkmate':'reserve','rook');
  assert.equal(s.deployables[0].kind,'medical-station');
  for(const e of s.units.filter(u=>u.team==='enemy'))e.hp=e.id==='striker1'?1:0;
  const done=act(s,'rook','spatial-bolt','striker1');
  assert.equal(s.outcome,'victory');
  assert(!s.deployables.some(d=>d.kind==='medical-station'));assert(!get(s,'rook').status.checkmate);
  assert(done.some(e=>e.type==='retire'));
 }
});
test('A Stabilize-prevented 1 HP lethal strike does not suppress Bastion clean-interval layer recharge',()=>{
 const s=battle();const b=get(s,'bastion');b.hp=1;b.turns=1;
 b.layers.forEach(l=>l.hp=0);b.shield=0;b.personalDamaged=false;
 act(s,'rook','stabilize','bastion');
 // Run an actual hostile attack and then Bastion's next activation, not a fixture-only flag reset.
 s.activeId='striker1';get(s,'striker1').energy=10;s.done=s.order.filter(id=>id!=='striker1'&&id!=='bastion');
 const res=perform(s,'strike','bastion');
 assert(res.ok);assert.equal(b.hp,1);assert.equal(s.activeId,'bastion');
 assert.equal(b.shield,20);assert.equal(b.layers.filter(l=>l.hp===20).length,1);
});
test('Full Tension gains charges from Bulwark interceptions and caps at four, then releases once',()=>{
 const s=battle();const t=get(s,'tensile'),r=get(s,'rook');
 act(s,'tensile','full-tension','tensile');tick(s,'tensile','tensile-bulwark','rook');
 attack(s,'striker1','rook');attack(s,'striker2','rook');assert.equal(t.status.tension.charge,2);
 const before=get(s,'bulwark').hp;
 tick(s,'tensile','smash','bulwark');assert.equal(r.hp,r.maxHp);assert(!t.status.tension);
 assert.equal(get(s,'bulwark').hp,Math.max(0,before-28-30));
 assert.equal(s.events.filter(e=>e.type==='tension-release').length,1);
});
test('Layer restoration events report actual repaired amount, not nominal full layer capacity',()=>{
 const s=battle();const b=get(s,'bastion');
 b.layers[0].hp=11;b.layers[1].hp=18;b.shield=69;
 const ev=act(s,'bastion','reconstruct','bastion');
 assert.equal(b.shield,80);
 assert(ev.some(e=>e.type==='shield'&&e.actorId==='bastion'&&e.amount===11&&e.pool==='personal'));
 b.turns=1;b.layers[0].hp=19;b.shield=79;b.personalDamaged=false;
 s.activeId='mender';s.done=s.order.filter(id=>!['mender','bastion'].includes(id));
 const round=perform(s,'mender-pulse','rook');assert(round.ok);assert.equal(s.activeId,'bastion');
 assert(round.events.some(e=>e.type==='shield'&&e.actorId==='bastion'&&e.amount===1&&e.pool==='personal'));
});
