import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,perform,legalTargets,legalSecondaryTargets} from './engine.mjs';
import {applyInitiativeModifier} from './combat-initiative.mjs';
const get=(s,id)=>s.units.find(u=>u.id===id)||s.deployables.find(d=>d.id===id);
const go=(s,who,energy=10)=>{s.activeId=who;get(s,who).energy=energy;s.events=[]};
const act=(s,who,id,target,second)=>{go(s,who);const r=perform(s,id,target,second);assert.ok(r.ok,who+' '+id+' '+target);return r.events};
test('Kika Bias/Current keep strongest same polarity, opposing modifiers combine, no extra turn',()=>{
 const s=createBattle(),k=get(s,'kika'),t=get(s,'striker1');applyInitiativeModifier(k,-2);applyInitiativeModifier(t,2);
 const order=[...s.order];act(s,'kika','current','kika');assert.equal(k.status.ini,1);
 act(s,'kika','bias',t.id);assert.equal(t.status.ini,-1);
 act(s,'kika','bias',t.id);assert.equal(t.status.ini,-1);assert.deepEqual(s.order,order);
});
test('Kika Light on Rig Pulse Cannon is one half-total normal-basic follow-up (4 fixture damage)',()=>{
 const s=createBattle({heroIds:['kika','rig','protocol']}),r=get(s,'rig'),t=get(s,'bulwark');
 act(s,'kika','bias','rig');const ev=act(s,'rig','pulse-cannon',t.id);
 assert.equal(t.hp,55-13);assert.equal(ev.filter(x=>x.type==='pulse').length,3);
 assert.deepEqual(ev.filter(x=>x.type==='impact').map(x=>x.amount),[3,3,3,4]);assert.equal(r.status.light,undefined);
});
test('Kika Borrowed Motion rejects targets without movement specials and redundant casts without spend',()=>{
 const s=createBattle(),k=get(s,'kika');go(s,'kika');
 assert.ok(!legalTargets(s,'borrow').includes('mender'));const snap=JSON.stringify(s);assert.ok(!perform(s,'borrow','mender').ok);assert.equal(JSON.stringify(s),snap);
 act(s,'kika','borrow','striker1');assert.equal(k.energy,7);
 go(s,'kika');assert.ok(!legalTargets(s,'borrow').includes('striker1'));
 go(s,'striker1');assert.deepEqual(legalTargets(s,'rush'),[]);assert.ok(legalTargets(s,'strike').length);
});
test('Protocol dedicated seeded Disruptor stream ignores deployable serial, excludes scenario immune and ultimate',()=>{
 const s=createBattle({heroIds:['kika','rig','protocol'],rngSeed:123}),q=createBattle({heroIds:['kika','rig','protocol'],rngSeed:123});
 const t=get(s,'striker1'),v=get(q,'striker1');
 for(const x of [t,v])x.actions=[{id:'basic',name:'Basic',cost:0,target:'hostile'},{id:'a',name:'A',cost:2,target:'foe'},{id:'b',name:'B',cost:3,target:'foe'},{id:'immune',name:'Immune',cost:3,lockImmune:true,target:'foe'},{id:'special',name:'Special',cost:4,scenarioCritical:true,target:'foe'},{id:'ult',name:'Ultimate',cost:5,ultimate:true,target:'foe'}];
 act(q,'protocol','patch','rig');act(q,'protocol','guard','rig');
 act(s,'protocol','disruptor',t.id);act(q,'protocol','disruptor',v.id);
 const ds=s.deployables.find(d=>d.kind==='disruptor'),dq=q.deployables.find(d=>d.kind==='disruptor');
 assert.ok(['a','b'].includes(ds.lock));assert.equal(ds.lock,dq.lock);assert.equal(s.disruptorRng,q.disruptorRng);
 const before=s.disruptorRng;go(s,'striker1');assert.deepEqual(legalTargets(s,ds.lock),[]);
 act(s,'striker1','basic','rig');assert.ok(!s.deployables.some(d=>d.kind==='disruptor'));assert.equal(s.disruptorRng,before);
});
test('Protocol rejects Disruptor with only basic / immune powers atomically',()=>{
 const s=createBattle(),t=get(s,'striker1');t.actions=[{id:'basic',cost:0},{id:'scenario',cost:3,scenarioCritical:true}];go(s,'protocol');const snap=JSON.stringify(s);assert.ok(!perform(s,'disruptor',t.id).ok);assert.equal(JSON.stringify(s),snap);
});
test('Emergency Override clears negative initiative and hostile Clinch, preserves positive initiative and Pursuit',()=>{
 const s=createBattle({heroIds:['kika','grit','protocol','rig']}),k=get(s,'kika'),g=get(s,'grit');
 // Hostile Grit is a controlled isolated fixture to exercise ally rescue from his grip.
 g.team='enemy';g.status.commitment=k.id;k.status.clinch=g.id;applyInitiativeModifier(k,3);applyInitiativeModifier(k,-4);
 act(s,'protocol','override','kika');assert.equal(k.status.clinch,undefined);assert.equal(g.status.commitment,undefined);assert.equal(k.status.ini,3);assert.equal(k.status.iniDebuff,undefined);assert.equal(k.status.controlWard,1);
 g.team='hero';g.status.pursuit='striker1';act(s,'protocol','override','grit');assert.equal(g.status.pursuit,'striker1');
});
test('Square Up redirect uses legal recipient and does not remove mixed-support ally choice',()=>{
 const s=createBattle(),g=get(s,'grit'),t=get(s,'striker1');act(s,'grit','square','striker1');
 t.actions=[{id:'fixture',cost:2,target:'unit',name:'Mixed'},{id:'fake-borrow',cost:2,target:'foe',name:'Other'}];
 go(s,t.id);const opts=legalTargets(s,'fixture');assert.ok(opts.includes('grit'));assert.ok(opts.includes('bulwark'));assert.ok(!opts.includes('kika'));
 // Grit has no movement special in this fixture, so a taunted Borrowed Motion can choose eligible Rig instead.
 const q=createBattle({heroIds:['kika','grit','rig']});const target=get(q,'striker1');act(q,'grit','square',target.id);
 get(q,'grit').actions=get(q,'grit').actions.filter(a=>!a.movement);target.actions=[{id:'borrow',cost:4,target:'foe',name:'Borrowed Motion'}];
 go(q,target.id);assert.deepEqual(legalTargets(q,'borrow'),['rig']);
});
test('Fighting Rhythm counts successful personal shield damage, not inactive constructs',()=>{
 const s=createBattle({heroIds:['kika','grit','rig']}),g=get(s,'grit'),r=get(s,'rig');r.team='enemy';
 act(s,'grit','combination','rig');assert.equal(r.hp,110);assert.equal(r.shield,25);assert.equal(g.status.rhythm,1);
 const d={id:'fixture',kind:'guard',ownerId:'striker1',targetId:'striker1',maxHp:25,hp:25,team:'enemy',status:{},expires:99};s.deployables.push(d);
 act(s,'grit','combination',d.id);assert.equal(g.status.rhythm,0);assert.equal(g.status.rhythmTarget,undefined);
});
test('Grit redirected Uppercut never applies stun to untouched original actor',()=>{
 const s=createBattle({heroIds:['kika','grit','tensile']}),g=get(s,'grit'),t=get(s,'tensile'),b=get(s,'bulwark');
 t.team='enemy';act(s,'tensile','tensile-bulwark',b.id);
 g.status.rhythmTarget=b.id;g.status.rhythm=3;act(s,'grit','combination',b.id);
 assert.equal(b.hp,b.maxHp);assert.equal(b.status.stun,undefined);assert.equal(t.status.stun,1);assert.equal(g.status.rhythm,0);
});
test('Rig whose Boost attack triggers fatal counter does not gain evasion after KO',()=>{
 const s=createBattle({heroIds:['kika','rig','tensile']}),r=get(s,'rig'),t=get(s,'tensile');
 t.team='enemy';t.status.rebound={expiresAt:999};r.hp=1;r.shield=0;
 act(s,'rig','boost-step','tensile');assert.equal(r.hp,0);assert.equal(r.status.evade,undefined);assert.equal(r.status.lastModule,undefined);
});

test('No-legal-action fallback advances without spending energy; voluntary pass remains rejected',()=>{
 const s=createBattle(); const k=get(s,'kika');go(s,'kika',3);
 const original=JSON.stringify(s);assert.equal(perform(s,'pass','kika').ok,false);assert.equal(JSON.stringify(s),original);
 // Scenario-restricted fixture: no legal target or affordable action.
 k.actions=[{id:'fixture',name:'Restricted',cost:10,target:'self'}];const energy=k.energy;
 assert.equal(legalTargets(s,'fixture').length,0);
 const result=perform(s,'pass','kika');assert.equal(result.ok,true);assert.equal(k.energy,energy);assert.notEqual(s.activeId,k.id);
});
