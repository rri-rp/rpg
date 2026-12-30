import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,perform,legalTargets,previewCandidateAction,canPass,canRetreat,retreat} from './engine.mjs';
import {grantExternalEnergy,applyTaggedNegative,removableNegatives} from './candidate-status.mjs';
import {applyInitiativeModifier} from './combat-initiative.mjs';
import {personnel} from './personnel.mjs';
const H='held-10',id=s=>H+'-'+s,unit=(s,i)=>s.units.find(u=>u.id===i)||s.deployables.find(u=>u.id===i);
const fresh=(heroIds=[H,'kika','grit'])=>createBattle({heroIds,candidateIds:[H],rngSeed:1312});
const go=(s,i,e=10)=>{s.activeId=i;unit(s,i).energy=e;s.events=[]};
const act=(s,who,a,t,energy=10)=>{go(s,who,energy);const r=perform(s,a,t);assert.ok(r.ok,who+' '+a+' '+t);return r.events};
const fail=(s,a,t)=>{const snapshot=JSON.stringify(s);assert.equal(perform(s,a,t).ok,false);assert.equal(JSON.stringify(s),snapshot)};
test('held-10 only explicit candidate fixture; approval/HR/default remain unchanged, neutral 68 HP/13 initiative and six actions',()=>{
 assert.throws(()=>createBattle({heroIds:[H,'kika','grit']}));assert.throws(()=>createBattle({heroIds:[H,H],candidateIds:[H]}));
 assert.throws(()=>createBattle({heroIds:[H],candidateIds:[H,'held-13']}));
 assert.throws(()=>createBattle({heroIds:['protocol','held-1'],candidateIds:['held-1']}));
 assert.equal(createBattle().units.length,7);assert.equal(personnel.find(p=>p.id===H).workingKitApproved,false);
 const s=fresh(),h=unit(s,H);assert.equal(h.name,'Held slot 10');assert.equal(h.hp,68);assert.equal(h.initiative,13);assert.equal(s.activeId,H);
 assert.deepEqual(h.actions.map(x=>[x.id,x.cost]),[['b',0],['s1',2],['s2',3],['s3',4],['s4',5],['u',10]].map(([a,cost])=>[id(a),cost]));
 assert.ok(h.actions.every(a=>!a.d));assert.deepEqual(s.units.filter(u=>u.team==='hero').sort((a,b)=>a.slot-b.slot).map(u=>u.id),[H,'kika','grit']);
});
test('Soundcheck at 3 EN grants 1 to ally at 9, no refund, Light echo or self transfer; invalid atomic',()=>{
 const s=fresh(),h=unit(s,H),k=unit(s,'kika');k.energy=9;h.status.light=1;
 const p=previewCandidateAction(s,id('b'),'kika');assert.equal(p.legal,true);assert.equal(p.effects[0].energy.grant,1);
 const ev=perform(s,id('b'),'kika').events;assert.equal(h.energy,3);assert.equal(k.energy,10);assert.equal(ev.filter(e=>e.type==='energy-grant').length,1);assert.ok(!ev.some(e=>['impact','echo','heal'].includes(e.type)));
 go(s,H,3);fail(s,id('b'),'kika');fail(s,id('b'),H);fail(s,id('b'),'striker1');
});
test('Shared external grant caps interval at 2, no overflow/recurse and resets on recipient activation end',()=>{
 const s=fresh(),h=unit(s,H),g=unit(s,'grit'),k=unit(s,'kika');g.energy=4;
 assert.equal(grantExternalEnergy(s,k,g,1),1);assert.equal(g.externalEnergyGranted,1);
 act(s,H,id('b'),'grit',3);assert.equal(g.energy,6);assert.equal(g.externalEnergyGranted,2);go(s,H,3);fail(s,id('b'),'grit');
 assert.equal(grantExternalEnergy(s,k,g,2),0);assert.equal(grantExternalEnergy(s,h,h,2),0);
 act(s,'grit','combination','bulwark',6);assert.equal(g.externalEnergyGranted,undefined);assert.equal(grantExternalEnergy(s,k,g,2),2);assert.equal(g.energy,9);
});
test('Reset clears exactly tagged negatives, no physical links/positive initiative/armor/fatigue, zero benefit rejected',()=>{
 const s=fresh(),k=unit(s,'kika'),g=unit(s,'grit');g.team='enemy';k.status={taunt:g.id,borrow:1,stun:1,delay:1,burn:{remaining:2},frost:{remaining:2},pin:1,silence:{actionId:'bias'},bleed:{remaining:2},clinch:g.id,fatigue:1,plateGuard:{hp:40},controlWard:1};
 g.status.commitment=k.id;applyInitiativeModifier(k,3);applyInitiativeModifier(k,-2);
 const ev=act(s,H,id('s1'),'kika',5);assert.equal(unit(s,H).energy,3);
 assert.equal(k.status.clinch,g.id);assert.equal(g.status.commitment,k.id);assert.equal(k.status.fatigue,1);assert.equal(k.status.plateGuard.hp,40);assert.equal(k.status.controlWard,1);assert.equal(k.status.ini,3);
 assert.deepEqual(removableNegatives(s,k),[]);assert.equal(ev.find(e=>e.type==='cleanse').removed.length,10);go(s,H,10);fail(s,id('s1'),'kika');
});
test('Reset cleanses independently deployed Disruptor lock without destroying the construct or rerolling',()=>{
 const s=fresh([H,'kika','protocol']),p=unit(s,'protocol'),k=unit(s,'kika');p.team='enemy';act(s,'protocol','disruptor','kika');
 const d=s.deployables.find(d=>d.kind==='disruptor'),rng=s.disruptorRng;
 assert.ok(d.lock);act(s,H,id('s1'),'kika');assert.ok(s.deployables.includes(d));assert.equal(d.lock,null);assert.equal(d.lockCleansed,true);assert.equal(s.disruptorRng,rng);
});
test('Insulate blocks Kika Drag/Borrowed, Grit taunt, Clinch and Uppercut without blocking damage, consumes exactly once',()=>{
 const s=fresh([H,'grit','kika','rig']),r=unit(s,'rig'),k=unit(s,'kika'),g=unit(s,'grit');k.team='enemy';g.team='enemy';
 for(const [who,a,tag] of [['kika','bias','scheduled-delay'],['kika','borrow','movement-lock'],['grit','square','taunt'],['grit','clinch','movement-lock'],['grit','combination','stun']]){
  const hp=r.hp,shield=r.shield;delete g.status.commitment;delete g.status.pursuit;delete r.status.recover;delete r.status.taunt;delete r.status.clinch;delete r.status.borrow;
  if(a==='combination'){g.status.rhythm=3;g.status.rhythmTarget=r.id;}
  act(s,H,id('s2'),'rig');assert.ok(r.status.insulate);
  const ev=act(s,who,a,'rig');assert.equal(r.status.insulate,undefined);assert.ok(ev.some(e=>e.type==='insulate-block'&&e.tag===tag),a);
  if(['clinch','combination'].includes(a)){assert.ok(r.hp<hp||r.shield<shield);assert.equal(r.status.clinch,undefined);assert.equal(r.status.stun,undefined);assert.equal(g.status.commitment,undefined);}
  else assert.equal(r.hp,hp);
 }
});
test('Insulate refresh/expiry counts two subsequent recipient activations including a skip; equal ward no-benefit rejects',()=>{
 const s=fresh(),k=unit(s,'grit');act(s,H,id('s2'),'grit');const expiry=k.status.insulate.expiresAt;
 const active=s.activeId;go(s,H);fail(s,id('s2'),'grit');s.activeId=active;
 // Use scheduled activations via engine (initial held fixture is deliberately performing the ward before Kika).
 for(let i=0;i<25&&k.status.insulate;i++){
  const u=unit(s,s.activeId);
  if(u.id===H){const targets=legalTargets(s,id('b'));if(targets.length)assert.ok(perform(s,id('b'),targets[0]).ok);else assert.ok(perform(s,'pass',u.id).ok);}
  else if(u.id==='grit'){if(u.turns===expiry){u.status.stun=1;assert.ok(perform(s,'pass',u.id).ok);}else assert.ok(perform(s,'combination','bulwark').ok);}
  else {const basic=u.actions[0],ts=legalTargets(s,basic.id);assert.ok(ts.length?perform(s,basic.id,ts[0]).ok:perform(s,'pass',u.id).ok);}
 }
 assert.equal(k.turns,expiry);assert.equal(k.status.insulate,undefined);
});
test('Existing Bastion initiative ward wins first, Insulate remains for next valid incoming penalty',()=>{
 const s=fresh([H,'kika','rig']),r=unit(s,'rig'),k=unit(s,'kika');k.team='enemy';
 const b=unit(s,H);r.status.interposeWard={ownerId:b.id,expiresAt:100};act(s,H,id('s2'),'rig');
 let ev=act(s,'kika','bias','rig');assert.ok(ev.some(e=>e.type==='control-block'));assert.ok(r.status.insulate);
 ev=act(s,'kika','bias','rig');assert.ok(ev.some(e=>e.type==='insulate-block'));assert.equal(r.status.insulate,undefined);
});
test('Insulate blocks Overthrow queue delay and Rig primed Breach initiative, retaining damage',()=>{
 const s=fresh([H,'kika','grit','rig']),g=unit(s,'grit'),r=unit(s,'rig'),k=unit(s,'kika');g.team='enemy';r.team='enemy';
 act(s,H,id('s2'),'kika');s.done=[];s.order=[H,'grit','kika','striker2','rig','bulwark','mender','striker1'];
 let hp=k.hp;let ev=act(s,'grit','overthrow','kika');assert.equal(k.hp,hp-7);assert.ok(ev.some(e=>e.type==='insulate-block'));assert.ok(!ev.some(e=>e.type==='queue-delay'));
 act(s,H,id('s2'),'kika');r.status.lastModule='mobility';go(s,'rig');hp=k.hp;
 ev=perform(s,'breach-cannon','kika',H).events;assert.equal(k.hp,hp-32);assert.ok(ev.some(e=>e.type==='insulate-block'));assert.equal(k.status.ini,undefined);
});
test('Distortion priority evasion, protection, regen, oldest explicitly tagged boon; preserves shields/constructs',()=>{
 const s=fresh(),t=unit(s,'bulwark');t.shield=30;t.maxShield=30;t.status.evade=1;t.status.protection={expires:100};t.status.regen=2;t.status.taggedBoons=[{id:'latest',dispellable:true,appliedAt:5},{id:'old',dispellable:true,appliedAt:2},{id:'shield',kind:'shield',dispellable:true,appliedAt:1},{id:'unremovable',dispellable:false,appliedAt:0}];
 const expected=['evasion','ordinary-protection','regeneration','old','latest'];
 for(const boon of expected){const ev=act(s,H,id('s3'),t.id);assert.equal(ev.find(e=>e.type==='boon-stripped').boon,boon);assert.equal(t.shield,30)}
 go(s,H);fail(s,id('s3'),t.id);
});
test('Dead Air cancels only truly pending interruptible channel first; fallback Striker highest affordable ordinary and expires through activation',()=>{
 const s=fresh(),t=unit(s,'striker1');t.energy=4;t.status.channel={actionId:'power',interruptible:true,pending:true};
 let ev=act(s,H,id('s4'),t.id);assert.ok(ev.some(e=>e.type==='channel-cancel'));assert.equal(t.status.channel,undefined);
 t.status.channel={actionId:'protected-script',interruptible:false};
 ev=act(s,H,id('s4'),t.id);assert.equal(t.status.ordinarySeal.actionId,'power');assert.ok(t.status.channel);assert.equal(ev.find(e=>e.type==='seal').actionId,'power');
 assert.equal(s.activeId,'kika');assert.ok(perform(s,'impulse','bulwark').ok);assert.equal(s.activeId,t.id);t.energy=10;assert.ok(!legalTargets(s,'power').length);assert.ok(legalTargets(s,'strike').length);assert.ok(legalTargets(s,'rush').length);assert.ok(perform(s,'strike','kika').ok);
 assert.equal(t.status.ordinarySeal,undefined);t.energy=0;go(s,H);fail(s,id('s4'),t.id);
});
test('Dead Air excludes already locked, immune, ultimate and breaks affordability ties by bar order',()=>{
 const s=fresh(),t=unit(s,'striker1');t.energy=10;t.actions=[{id:'base',cost:0,target:'hostile'},{id:'locked',cost:5,target:'foe'},{id:'first',cost:4,target:'foe'},{id:'second',cost:4,target:'foe'},{id:'immune',cost:6,lockImmune:true,target:'foe'},{id:'ult',cost:7,ultimate:true,target:'foe'}];
 t.status.ordinarySeal={actionId:'locked',expiresAt:100};act(s,H,id('s4'),t.id);assert.equal(t.status.ordinarySeal.actionId,'first');
});
test('Live Broadcast cleanses squad then grants only other allies, interval cap, no extra action; zero benefit rejects',()=>{
 const s=fresh(),h=unit(s,H),k=unit(s,'kika'),g=unit(s,'grit');h.status.borrow=1;k.status.stun=1;g.status.taunt='striker1';g.energy=7;k.energy=9;k.externalEnergyGranted=1;
 go(s,H,10);const p=previewCandidateAction(s,id('u'),H);assert.ok(p.legal);const ev=perform(s,id('u'),H).events;
 assert.equal(h.energy,0);assert.equal(k.energy,10);assert.equal(g.energy,9);assert.equal(h.externalEnergyGranted,undefined);assert.equal(ev.filter(e=>e.type==='energy-grant').length,2);
 assert.ok(ev.findIndex(e=>e.type==='cleanse')<ev.findIndex(e=>e.type==='energy-grant'));assert.ok(!k.status.stun&&!g.status.taunt&&!h.status.borrow);
 k.energy=10;g.energy=10;go(s,H);fail(s,id('u'),H);
});
test('Capped support and forced hostile basic permit logged pass; no invented strike or refund',()=>{
 const s=fresh(),h=unit(s,H);unit(s,'kika').energy=10;unit(s,'grit').energy=10;assert.ok(canPass(s));
 let e=perform(s,'pass',H).events;assert.ok(e.some(e=>e.type==='pass'));assert.equal(h.energy,3);
 go(s,H,3);unit(s,'kika').energy=3;h.status.clinch='striker1';assert.deepEqual(legalTargets(s,id('b')),[]);assert.ok(canPass(s));e=perform(s,'pass',H).events;assert.ok(e.some(e=>e.type==='pass'));assert.equal(h.energy,3);
});
test('Last survivor explicit confirmed retreat only; no KO, no reset leakage, pending allied damage disables',()=>{
 const s=fresh([H]),h=unit(s,H);assert.ok(canRetreat(s));assert.ok(canPass(s));const snap=JSON.stringify(s);assert.equal(retreat(s).ok,false);assert.equal(JSON.stringify(s),snap);
 s.pendingDamage=[{team:'hero',pending:true}];assert.equal(canRetreat(s),false);assert.equal(retreat(s,{confirm:true}).ok,false);s.pendingDamage=[];
 const r=retreat(s,{confirm:true});assert.ok(r.ok);assert.equal(s.outcome,'defeat');assert.equal(h.hp,68);assert.ok(r.events.some(e=>e.type==='retreat'&&e.confirmed));assert.equal(canRetreat(s),false);
 const q=fresh(),u=unit(q,H);assert.equal(q.outcome,null);assert.equal(u.energy,3);assert.deepEqual(u.status,{});assert.equal(canRetreat(q),false);
});
test('KO clears candidate timed ward, seal and external grant accounting, no resurrect or source reset',()=>{
 const s=fresh(),h=unit(s,H);h.hp=1;h.externalEnergyGranted=1;h.status.insulate={expiresAt:99};h.status.ordinarySeal={actionId:id('s1'),expiresAt:99};
 act(s,'striker1','strike',H);assert.equal(h.hp,0);assert.equal(h.status.insulate,undefined);assert.equal(h.status.ordinarySeal,undefined);assert.equal(h.externalEnergyGranted,undefined);
 assert.equal(grantExternalEnergy(s,unit(s,'kika'),h,1),0);assert.equal(h.hp,0);
});
// Real action sequence, existing Kika basic/2-EN skill as timing surrogate until #25 is implemented.
function timing(grants,spend){
 const s=fresh(),starts=[];
 while(starts.length<4&&s.round<=5&&!s.outcome){
  const u=unit(s,s.activeId);let action,target;
  if(u.id===H){
   if(grants.includes(s.round)){action=id('b');target='kika';}
   else if(legalTargets(s,id('b')).includes('grit')){action=id('b');target='grit';}
   else{action=id('s2');target=legalTargets(s,action)[0];if(!target){action='pass';target=H;}}
  }else if(u.id==='kika'){
   starts.push(u.energy);if(starts.length===4)break;
   action=spend&&s.round===2?'bias':'impulse';target=action==='bias'?'kika':'bulwark';
  }else if(u.id==='grit'){action='combination';target='bulwark';}
  else{action=u.actions[0].id;target='grit';}
  assert.ok(perform(s,action,target).ok,action+' '+target+' '+s.round+' '+u.id);
 }
 return starts;
}
test('#25 timing surrogate natural sequence: no grants 3/6/9/10, one 4/7/10; two grants plus 2 EN spend yield 8 on turn 3',()=>{
 assert.deepEqual(timing([],false),[3,6,9,10]);assert.deepEqual(timing([1],false).slice(0,3),[4,7,10]);assert.deepEqual(timing([1,2],true).slice(0,3),[4,8,8]);
});
test('Solo enemy still supports all legal target previews; no hidden secondaries or actions',()=>{
 const s=fresh();for(const u of s.units)if(u.team==='enemy'&&u.id!=='striker1')u.hp=0;unit(s,'striker1').status.protection={expires:99};
 go(s,H);assert.deepEqual(legalTargets(s,id('s3')),['striker1']);const snap=JSON.stringify(s);assert.equal(perform(s,id('s3'),'striker1','striker2').ok,false);assert.equal(JSON.stringify(s),snap);
 assert.ok(perform(s,id('s3'),'striker1').ok);
});
