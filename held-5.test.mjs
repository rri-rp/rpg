import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,legalTargets,previewCandidateAction,perform,enemyTurn,canRetreat,retreat} from './engine.mjs';
import {held5InjuryStage} from './held-5.mjs';
import {personnel} from './personnel.mjs';
const H='held-5',F='held-6',D='held-10',a=slot=>H+'-'+slot;
const get=(s,id)=>s.units.find(u=>u.id===id)||s.deployables.find(d=>d.id===id);
const fresh=(heroIds=[H,'grit','kika'])=>createBattle({heroIds,candidateIds:[H,...(heroIds.includes(F)?[F]:[]),...(heroIds.includes(D)?[D]:[])],rngSeed:1312});
const go=(s,id,en=10)=>{s.activeId=id;get(s,id).energy=en;s.events=[];};
function act(s,id,key,t,en=10){go(s,id,en);const r=perform(s,key,t);assert(r.ok,id+' '+key+' '+t);return r.events;}
function fail(s,key,t){const before=JSON.stringify(s),p=previewCandidateAction(s,key,t);assert(!p.legal);assert(p.disabledReason);assert(!perform(s,key,t).ok);assert.equal(JSON.stringify(s),before);return p;}
function preview(s,key,t){const before=JSON.stringify(s),p=previewCandidateAction(s,key,t);assert(p.legal,p.disabledReason);assert.equal(JSON.stringify(s),before);return p;}
function big(u,hp=200){u.hp=u.maxHp=hp;return u;}
const enemy=(s,id='striker1')=>get(s,id);
function damageFixture(s,foe,amount,mode='melee'){foe.actions=foe.actions.map((x,i)=>i===0?{...x,d:amount,mode}:x);}
function packets(e,id){return e.filter(x=>x.type==='impact'&&x.actorId===id);}
const loss=(before,u)=>before-u.hp;
test('Held-5 explicit gate, stable neutral stats and exact six actions, HR/default unchanged',()=>{
 assert.throws(()=>createBattle({heroIds:[H,'grit','kika']}));
 assert.throws(()=>createBattle({heroIds:[H,H],candidateIds:[H]}));
 assert.throws(()=>createBattle({heroIds:[H],candidateIds:[H,'held-13']}));
 const s=fresh(),h=get(s,H);
 assert.deepEqual([h.name,h.hp,h.initiative],['Held slot 5',100,8]);
 assert.deepEqual(h.actions.map(x=>[x.id,x.cost]),[['b',0],['s1',2],['s2',3],['s3',3],['s4',5],['u',10]].map(([k,c])=>[a(k),c]));
 assert.equal(personnel.find(p=>p.id===H).workingKitApproved,false);assert.equal(createBattle().units.length,7);
});
test('One-Two raw damage at 76/75/50/25 exact 8/12/14/18, event count, one basic refund, no extra actor',()=>{
 for(const [hp,stage,native,echo] of [[76,0,8,0],[75,1,8,4],[50,2,8,6],[25,3,8,10]]){
  const s=fresh(),h=get(s,H),t=big(enemy(s));h.hp=hp;go(s,H,3);assert.equal(held5InjuryStage(h),stage);
  const p=preview(s,a('b'),t.id);assert.equal(p.effects[0].stage,stage);
  const ev=perform(s,a('b'),t.id);assert(ev.ok);assert.equal(t.hp,200-native-echo);assert.equal(h.energy,4);
  const hits=packets(ev.events,H);assert.equal(hits.filter(e=>e.followUp===false).length,2);assert.equal(hits.filter(e=>e.followUp===true).length,echo?2:0);
  assert.deepEqual(ev.events.filter(e=>e.type!=='turn'),p.resolution.events);assert.equal(s.units.filter(u=>u.team==='hero').length,3);
 }
});
test('One-Two stage snapshot does not change mid-action from opponent Rebound; healing before commit reevaluates',()=>{
 const s=fresh([H,'tensile','grit']),h=get(s,H),t=big(get(s,'tensile'));t.team='enemy';t.status.rebound={expiresAt:99};h.hp=76;
 const e=act(s,H,a('b'),t.id,3);assert.equal(h.hp,64);assert.equal(t.hp,192);assert.equal(e.find(x=>x.type==='injury-snapshot').stage,0);
 const f=fresh(),u=get(f,H),v=big(enemy(f));u.hp=25;u.hp=Math.min(u.maxHp,u.hp+1);act(f,H,a('b'),v.id,3);assert.equal(v.hp,186);
});
test('Light adds one +4 native-basic bonus, no echo of bonus; constructs take two base punches only; no remainder after target KO',()=>{
 let s=fresh(),h=get(s,H),t=big(enemy(s));h.hp=25;h.status.light=1;
 let e=act(s,H,a('b'),t.id,3);assert.equal(t.hp,178);assert.equal(packets(e,H).length,5);assert.equal(packets(e,H).filter(p=>p.packetId==='light').length,1);
 s=fresh();h=get(s,H);h.hp=25;h.status.light=1;
 const d={id:'hostile-construct',name:'Fixture',kind:'barrier',ownerId:'mender',team:'enemy',targetId:'mender',hp:50,maxHp:50,status:{},expires:99};s.deployables.push(d);
 e=act(s,H,a('b'),d.id,3);assert.equal(d.hp,42);assert.equal(packets(e,H).length,2);
 s=fresh();h=get(s,H);h.hp=25;h.status.light=1;t=enemy(s);t.hp=1;e=act(s,H,a('b'),t.id,3);assert.equal(t.hp,0);assert.equal(packets(e,H).length,1);
});
test('Ice Jam suppresses exactly one labeled injury echo, native punches and second echo remain',()=>{
 const s=fresh([H,F,'grit']),h=get(s,H),g=get(s,'grit');h.team='enemy';h.hp=25;
 act(s,F,F+'-s2',H,3);assert(h.status.iceJam);
 const hp=g.hp,e=act(s,H,a('b'),g.id,3);
 assert.equal(g.hp,hp-13);assert.equal(e.filter(x=>x.type==='follow-up-cancel').length,1);
 assert.equal(packets(e,H).filter(x=>!x.followUp).length,2);assert.equal(packets(e,H).filter(x=>x.followUp).length,1);
});
test('Head On on contact frees both paired hold endpoints, commits self next own activation, no extra turn',()=>{
 const s=fresh(),h=get(s,H),g=get(s,'grit'),t=big(enemy(s));h.hp=75;
 t.status.commitment=g.id;g.status.clinch=t.id;
 go(s,H,2);const p=preview(s,a('s1'),t.id);assert.equal(p.effects[0].releaseAllyId,g.id);
 const e=perform(s,a('s1'),t.id);assert(e.ok);assert.equal(t.hp,185);assert.equal(h.energy,0);assert(!g.status.clinch);assert(!t.status.commitment);assert.equal(h.status.commitment,t.id);
 go(s,H,3);assert.deepEqual(legalTargets(s,a('b')),[t.id]);assert(perform(s,a('b'),t.id).ok);assert(!h.status.commitment);
});
test('Head On conflicting existing commitment or movement lock rejected atomically, no evaded contact commitment',()=>{
 const s=fresh(),h=get(s,H),t=big(enemy(s));t.status.pursuit='grit';go(s,H,2);fail(s,a('s1'),t.id);
 delete t.status.pursuit;h.status.movementLock={expiresAt:99};fail(s,a('s1'),t.id);
 delete h.status.movementLock;h.status.commitment='bulwark';fail(s,a('s1'),t.id);
 delete h.status.commitment;h.status.taunt=t.id;t.status.pursuit='grit';fail(s,a('s1'),'striker2');delete h.status.taunt;delete t.status.pursuit;t.status.evade=1;
 const r=perform(s,a('s1'),t.id);assert(r.ok);assert.equal(t.hp,200);assert(!h.status.commitment);assert(r.events.some(e=>e.type==='evaded'));
});
test('Head On physical redirect commits to actual contacted unit, does not free unrelated holder on original target',()=>{
 const s=fresh([H,'tensile','grit']),h=get(s,H),t=big(enemy(s)),guard=big(get(s,'tensile')),g=get(s,'grit');guard.team='enemy';
 guard.status.tensileGuard={targetId:t.id,charges:2,expiresAt:99};t.status.commitment=g.id;g.status.clinch=t.id;
 act(s,H,a('s1'),t.id,2);assert.equal(h.status.commitment,guard.id);assert.equal(g.status.clinch,t.id);assert.equal(t.hp,200);
});
test('Crossfire picks lowest HP other by stable slot tie; all packets area; solo replaces secondary with Echo(8)',()=>{
 const s=fresh(),h=get(s,H),primary=big(enemy(s)),second=big(enemy(s,'striker2'),20),tied=big(enemy(s,'mender'),20);
 h.hp=50;primary.status.evade=1;second.status.evade=1;go(s,H,3);
 const p=preview(s,a('s2'),primary.id);assert.deepEqual(p.effects.map(x=>x.targetId),[primary.id,second.id]);
 const e=perform(s,a('s2'),primary.id);assert(e.ok);assert.equal(primary.hp,188);assert.equal(second.hp,9);assert.equal(tied.hp,20);
 assert(packets(e.events,H).every(x=>x.mode==='area'));assert(primary.status.evade&&second.status.evade);
 const q=fresh();get(q,H).hp=50;const t=big(enemy(q));for(const v of q.units.filter(v=>v.team==='enemy'&&v.id!==t.id))v.hp=0;t.status.evade=1;
 const ev=act(q,H,a('s2'),t.id,3);assert.equal(t.hp,182);assert.equal(packets(ev,H).length,2);assert(packets(ev,H).every(x=>x.mode==='area'));
});
test('Open Guard intercept 16 at 60 HP -> 48; counter reevaluates stage, raw11, before post-hit heal',()=>{
 const s=fresh(),h=get(s,H),g=get(s,'grit'),t=enemy(s);h.hp=60;damageFixture(s,t,16);const ghp=g.hp,thp=t.hp;
 go(s,H,3);const p=preview(s,a('s3'),g.id);assert.equal(p.effects[0].cover,.75);assert(perform(s,a('s3'),g.id).ok);assert.equal(h.energy,0);
 t.status.regen=1;const e=act(s,t.id,'strike',g.id,3);assert.equal(g.hp,ghp);assert.equal(h.hp,48);assert(!h.status.openGuard);
 const c=e.find(x=>x.type==='open-guard-counter');assert.deepEqual([c.stage,c.hp,c.rawDamage],[2,48,11]);assert.equal(t.hp,thp-11+Math.ceil(t.maxHp*.05));
 assert(e.findIndex(x=>x.type==='open-guard-counter')<e.findIndex(x=>x.type==='heal'&&x.targetId===t.id));
});
test('Open Guard lethal hit counter zero; shield-only absorption retains HP stage and no counter',()=>{
 for(const lethal of [true,false]){
  const s=fresh(),h=get(s,H),g=get(s,'grit'),t=enemy(s);h.hp=lethal?10:60;if(!lethal){h.shield=20;h.maxShield=20;}
  damageFixture(s,t,16);act(s,H,a('s3'),g.id,3);const thp=t.hp;
  const e=act(s,t.id,'strike',g.id,3);assert.equal(t.hp,thp);assert(!e.some(x=>x.type==='open-guard-counter'));assert(!h.status.openGuard);
  if(lethal)assert.equal(h.hp,0);else{assert.equal(h.hp,60);assert.equal(h.shield,8);assert.equal(held5InjuryStage(h),1);}
 }
});
test('Open Guard does not supersede evasion, existing Screen or Bulwark; never reroute area',()=>{
 for(const type of ['evade','screen','bulwark']){
  const ally=type==='screen'?'bastion':type==='bulwark'?'tensile':'kika';
  const s=fresh([H,'grit',ally]),h=get(s,H),g=get(s,'grit');const hp=h.hp,ghp=g.hp;
  act(s,H,a('s3'),g.id,3);
  if(type==='evade'){g.status.evade=1;act(s,'striker1','strike','grit',3);}
  if(type==='screen'){act(s,'bastion','screen','bastion',4);const d=s.deployables.find(d=>d.kind==='bastion-screen');act(s,'mender','mender-pulse','grit',3);assert.equal(d.hp,56);}
  if(type==='bulwark'){act(s,'tensile','tensile-bulwark','grit',4);const t=get(s,'tensile'),pre=t.hp;act(s,'striker1','strike','grit',3);assert.equal(t.hp,pre-3);}
  assert.equal(h.hp,hp);assert.equal(g.hp,ghp);assert(h.status.openGuard);
 }
});
test('One direct multi-packet routing choice: Open Guard takes remaining packets; death returns remaining to original and no counter',()=>{
 for(const lethal of [true,false]){
  const s=fresh([H,'rig','grit']),h=get(s,H),g=get(s,'grit'),rig=get(s,'rig');rig.team='enemy';h.hp=lethal?5:60;
  act(s,H,a('s3'),'grit',3);const ghp=g.hp,ev=act(s,'rig','pulse-cannon','grit',3);
  assert.equal(ev.filter(e=>e.type==='open-guard-intercept').length,1);assert.equal(ev.filter(e=>e.type==='pulse').length,3);
  const hits=packets(ev,'rig');assert.deepEqual(hits.map(x=>x.targetId),lethal?[H,H,'grit']:[H,H,H]);
  if(lethal){assert.equal(h.hp,0);assert.equal(g.hp,ghp-3);assert(!ev.some(e=>e.type==='open-guard-counter'));}
  else{assert.equal(h.hp,51);assert.equal(g.hp,ghp);assert(ev.some(e=>e.type==='open-guard-counter'&&e.stage===1));}
 }
});
test('One higher-priority Bulwark winner spends charge once per directed action; leaves Open Guard ready',()=>{
 const s=fresh([H,'tensile','grit']);const guard=get(s,'tensile'),g=get(s,'grit'),h=get(s,H);
 // Real Rig executor is keyed by id, explicitly injected from known approved hero fixture.
 const rigState=createBattle({heroIds:['rig','grit','kika']});const actualRig={...structuredClone(get(rigState,'rig')),team:'enemy',slot:9};s.units.push(actualRig);
 act(s,H,a('s3'),g.id,3);act(s,'tensile','tensile-bulwark',g.id,4);const hp=guard.hp;
 const ev=act(s,'rig','pulse-cannon',g.id,3);assert.equal(guard.hp,hp-6);assert.equal(guard.status.tensileGuard.charges,1);
 assert.equal(ev.filter(e=>e.type==='intercept'&&e.actorId==='tensile').length,1);assert(h.status.openGuard);
});
test('Open Guard natural expiry at start next own activation and endpoint KO clears cover',()=>{
 let s=fresh();const h=get(s,H);h.turns=1;act(s,H,a('s3'),'grit',3);
 const other='kika';s.activeId=other;s.done=s.order.filter(id=>id!==other&&id!==H);
 assert(perform(s,'impulse','striker1').ok);assert.equal(s.activeId,H);assert(!h.status.openGuard);
 s=fresh();act(s,H,a('s3'),'grit',3);const g=get(s,'grit');g.hp=1;
 // Area fixture kills covered ally without routing.
 const t=enemy(s);t.actions=t.actions.map((x,i)=>i===0?{...x,mode:'area',d:9}:x);
 act(s,t.id,'strike',g.id,3);assert.equal(g.hp,0);assert(!get(s,H).status.openGuard);
});
test('Follow Through strips only personal shield, ordinary/borrowed shields still absorb; no extra HP from shield-only strip',()=>{
 const s=fresh(),h=get(s,H),t=big(enemy(s));h.hp=25;t.maxShield=t.shield=20;t.status.bastionShield={ownerId:'mender',hp:10,expiresAt:99,layerIds:[]};
 go(s,H,5);const p=preview(s,a('s4'),t.id);assert.equal(p.effects[0].stripPersonalShield,12);
 const ev=perform(s,a('s4'),t.id);assert(ev.ok);assert.equal(t.shield,0);assert(!t.status.bastionShield);assert.equal(t.hp,180);
 assert(ev.events.some(e=>e.type==='shield-only-impact'&&e.amount===12));assert.deepEqual(packets(ev.events,H).map(e=>e.amount),[0,20]);
});
test('Follow Through halved mitigation only on delayed packet, lasting Harden 30% then 15%',()=>{
 const s=fresh([H,'tensile','grit']),h=get(s,H),t=big(get(s,'tensile'));t.team='enemy';h.hp=50;
 t.status.harden={ownerId:t.id,expiresAt:99};
 const ev=act(s,H,a('s4'),t.id,5);assert.deepEqual(packets(ev,H).map(e=>e.amount),[12,11]);assert.equal(t.hp,177);
});
test('Cataclysm all four 55 at 25HP wipes exact, no response possible; solo takes only 55, no echo',()=>{
 const s=fresh(),h=get(s,H);h.hp=25;for(const v of s.units.filter(u=>u.team==='enemy'))big(v,55);
 go(s,H,10);const p=preview(s,a('u'),H);assert.equal(p.effects.length,4);assert(p.effects.every(x=>x.damage===55));
 const ev=perform(s,a('u'),H);assert(ev.ok);assert.equal(s.outcome,'victory');assert.equal(s.activeId,null);
 assert.deepEqual(packets(ev.events,H).map(x=>x.amount),[55,55,55,55]);assert(packets(ev.events,H).every(x=>!x.followUp));
 const q=fresh(),t=big(enemy(q),100);get(q,H).hp=25;for(const v of q.units.filter(x=>x.team==='enemy'&&x.id!==t.id))v.hp=0;
 act(q,H,a('u'),H,10);assert.equal(t.hp,45);
});
test('Suppression zero through two own activations incl intervening routed counter; stage restores only after second end',()=>{
 const s=fresh(),h=get(s,H),g=get(s,'grit'),t=big(enemy(s));for(const v of s.units.filter(v=>v.team==='enemy'))big(v);
 h.hp=25;h.turns=1;act(s,H,a('u'),H,10);assert.equal(h.status.injurySuppressed.expiresAt,3);assert.equal(held5InjuryStage(h),0);
 h.turns=2;act(s,H,a('s3'),g.id,3);assert(h.status.injurySuppressed);damageFixture(s,t,4);
 const counter=act(s,t.id,'strike',g.id,3);assert(counter.some(x=>x.type==='open-guard-counter'&&x.stage===0&&x.rawDamage===6));assert(h.hp<25);
 h.turns=3;const hp=t.hp;const e=act(s,H,a('b'),t.id,3);assert.equal(t.hp,hp-8);assert(!h.status.injurySuppressed);assert.equal(held5InjuryStage(h),3);
 const before=t.hp;act(s,H,a('b'),t.id,3);assert.equal(t.hp,before-18);
});
test('KO and restart clear own commitment, Cover and suppression; explicit healing timing surrogate immediate vs delayed',()=>{
 const s=fresh(),h=get(s,H),t=enemy(s);h.status.commitment=t.id;h.status.injurySuppressed={expiresAt:99};h.status.openGuard={targetId:'grit',expiresAt:99};h.hp=1;
 act(s,t.id,'strike',H,3);assert.equal(h.hp,0);assert(!h.status.commitment&&!h.status.openGuard&&!h.status.injurySuppressed);
 const healTrial=when=>{const q=fresh(),u=get(q,H),v=big(enemy(q));u.hp=25;if(when==='before')u.hp+=1;act(q,H,a('b'),v.id,3);if(when==='after')u.hp+=1;return [200-v.hp,u.hp];};
 assert.deepEqual(healTrial('before'),[14,26]);assert.deepEqual(healTrial('after'),[18,26]);
 const reset=fresh();assert.equal(get(reset,H).hp,100);assert.deepEqual(get(reset,H).status,{});
});
test('Actual seeded 3v4 with held-5, held-6 and Grit reaches terminal without stall',()=>{
 const s=fresh([H,F,'grit']);let actions=0;
 while(!s.outcome&&s.round<=30&&actions++<250){
  const u=get(s,s.activeId);let r;
  if(canRetreat(s))r=retreat(s,{confirm:true});
  else if(u.team==='enemy')r=enemyTurn(s);
  else{
   const ids=u.id===H?[a('u'),a('s4'),a('s2'),a('s1'),a('b')]:u.id===F?[F+'-u',F+'-b',F+'-s1',F+'-s4']:['combination','overthrow','pursuit','clinch','square','redline'];
   const key=ids.find(id=>legalTargets(s,id).length),target=key?legalTargets(s,key)[0]:u.id;r=perform(s,key??'pass',target);
  }
  assert(r.ok,JSON.stringify({round:s.round,actor:u.id}));
 }
 assert(s.outcome);assert(s.round<=30);
});
test('Whole action evasion blocks both punches and all echoes including Light, no Ice Jam token spent on nonexistent bonus',()=>{
 const s=fresh(),h=get(s,H),t=big(enemy(s));h.hp=25;h.status.light=1;h.status.iceJam={sourceId:'mender',expiresAt:99};t.status.evade=1;
 const ev=act(s,H,a('b'),t.id,3);
 assert.equal(t.hp,200);assert.equal(packets(ev,H).length,0);assert(!ev.some(x=>x.type==='follow-up-cancel'));
 assert(h.status.iceJam);assert.equal(ev.filter(x=>x.type==='evaded').length,1);
});
test('Destroyed Screen winner returns remaining Rig pulses to original without trying lower-priority Open Guard',()=>{
 const s=fresh([H,'bastion','grit']),h=get(s,H),g=get(s,'grit');
 const rigState=createBattle({heroIds:['rig','grit','kika']});s.units.push({...structuredClone(get(rigState,'rig')),team:'enemy',slot:9});
 act(s,H,a('s3'),g.id,3);act(s,'bastion','screen','bastion',4);
 const screen=s.deployables.find(d=>d.kind==='bastion-screen');screen.hp=2;
 const hp=g.hp,ghp=h.hp,ev=act(s,'rig','pulse-cannon',g.id,3);
 assert.equal(g.hp,hp-6);assert.equal(h.hp,ghp);assert(h.status.openGuard);
 assert.equal(ev.filter(e=>e.type==='intercept'&&e.actorId===screen.id).length,1);assert(!ev.some(e=>e.type==='open-guard-intercept'));
 assert.deepEqual(packets(ev,'rig').map(e=>e.targetId),[screen.id,g.id,g.id]);
});
test('Follow Through Echo halves routed percentage mitigation too; one action consumes one earlier Bulwark charge',()=>{
 const s=fresh([H,'tensile','grit']),h=get(s,H),t=big(enemy(s)),guard=big(get(s,'tensile'));guard.team='enemy';h.hp=25;
 guard.status.tensileGuard={targetId:t.id,charges:2,expiresAt:99};
 const ev=act(s,H,a('s4'),t.id,5);assert.equal(t.hp,200);assert.equal(guard.hp,173);assert.equal(guard.status.tensileGuard.charges,1);
 assert.deepEqual(packets(ev,H).map(x=>x.amount),[10,17]);
});
test('Suppression prevents zero-benefit Ice Jam without a currently possible Light follow-up; successful action cannot be repeated on stale actor',()=>{
 const s=fresh([H,F,'grit']),h=get(s,H);h.team='enemy';h.status.injurySuppressed={expiresAt:99};go(s,F,3);fail(s,F+'-s2',H);
 h.status.light=1;assert(legalTargets(s,F+'-s2').includes(H));
 const q=fresh();go(q,H,3);assert(perform(q,a('b'),'striker1').ok);assert.notEqual(q.activeId,H);
 const before=JSON.stringify(q);assert(!perform(q,a('b'),'striker1').ok);assert.equal(JSON.stringify(q),before);
});
