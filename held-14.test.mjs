import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,legalTargets,legalSecondaryTargets,previewCandidateAction,perform,enemyTurn} from './engine.mjs';
import {candidatePlan} from './candidate-review.mjs';
import {createReviewBattle} from './campaign.mjs';
import {cleanseTaggedNegatives} from './candidate-status.mjs';
import {statusMarks} from './presentation.mjs';
const H='held-14',a=slot=>H+'-'+slot,get=(s,id)=>s.units.find(u=>u.id===id);
function fresh(ids=[H,'grit','kika']){return createBattle({heroIds:ids,candidateIds:[H,...ids.filter(x=>['held-5','held-6','held-10'].includes(x))],rngSeed:1312})}
const big=u=>(u.hp=u.maxHp=500,u);
function go(s,id,en=10){s.activeId=id;get(s,id).energy=en;s.events=[]}
function act(s,id,key,target,en=10,second){go(s,id,en);const r=perform(s,key,target,second);assert.ok(r.ok,id+' '+key+' '+target+' '+second);return r.events}
function p(s,key,target,second){const b=JSON.stringify(s),v=previewCandidateAction(s,key,target,second);assert.equal(JSON.stringify(s),b);return v}
function burn(s,target){act(s,H,a('b'),target,3);assert.equal(get(s,target).status.burn.remaining,2)}
function tick(s,t){t.turns=t.status.burn?.nextAt??t.turns+1;return act(s,t.id,t.actions[0].id,'grit',3)}
test('explicit gate, six stable costs, 78 HP initiative11 and Standard neutral review',()=>{
 assert.throws(()=>createBattle({heroIds:[H]}));assert.throws(()=>createBattle({heroIds:[H,H],candidateIds:[H]}));
 const s=fresh(),u=get(s,H);assert.deepEqual([u.hp,u.initiative,u.name],[78,11,'Held slot 14']);
 assert.deepEqual(u.actions.map(x=>[x.id,x.cost]),[['b',0],['s1',2],['s2',3],['s3',4],['s4',5],['u',10]].map(([k,n])=>[a(k),n]));
 assert.equal(get(createReviewBattle([H,'grit','kika']),H).name,'Trial 14');
});
test('Pilot Light shield contact leaves two 4 ticks; Light echoes once, not another flame; scheduled damage precedes recovery',()=>{
 const s=fresh(),t=big(get(s,'striker1')),u=get(s,H);t.shield=10;u.status.light=1;
 const e=act(s,H,a('b'),t.id,3);assert.equal(u.energy,4);assert.equal(t.shield,1);assert.equal(t.hp,500);assert.equal(t.status.burn.remaining,2);assert.equal(e.filter(x=>x.type==='flame-ignite').length,1);
 assert(statusMarks(t).some(x=>x[1].includes('2 ticks')));
 t.shield=0;t.status.regen=1;t.hp=400;let ev=tick(s,t);assert.equal(t.status.burn.remaining,1);assert(ev.findIndex(x=>x.type==='damage-tick')<ev.findIndex(x=>x.type==='heal'));assert.equal(ev.find(x=>x.type==='damage-tick').amount,4);
 tick(s,t);assert(!t.status.burn);assert(!t.status.flameSpent);
});
test('Probe evasion, complete projectile guard, and construct do not ignite. Insulate consumes one burn attempt',()=>{
 const s=fresh(),t=big(get(s,'striker1'));t.status.evade=1;act(s,H,a('b'),t.id,3);assert(!t.status.burn);
 s.deployables.push({id:'guard-1',name:'Guard',kind:'guard',team:'enemy',ownerId:t.id,targetId:t.id,hp:25,maxHp:25,charges:3,status:{},expires:99});
 act(s,H,a('b'),t.id,3);assert(!t.status.burn);s.deployables=[];
 t.status.insulate={sourceId:'fixture',expiresAt:99};act(s,H,a('b'),t.id,3);assert(!t.status.burn);assert(!t.status.insulate);
 const d={id:'test-wall',kind:'wall',team:'enemy',hp:20,maxHp:20,status:{},expires:99};s.deployables.push(d);act(s,H,a('b'),d.id,3);assert.equal(d.hp,14);assert(!d.status.burn);
});
test('Fan explicit neighbor and preview; area to both, new flame only on unlit neighbor, gap and stale second rejected atomically',()=>{
 const s=fresh(),t=big(get(s,'bulwark')),left=big(get(s,'striker1')),right=big(get(s,'striker2'));burn(s,t.id);go(s,H,4);
 assert.deepEqual(legalSecondaryTargets(s,a('s1'),t.id),[left.id,right.id]);let before=JSON.stringify(s);
 assert(!perform(s,a('s1'),t.id).ok);assert(!perform(s,a('s1'),t.id,'mender').ok);assert(!p(s,a('s1'),t.id).legal);assert.equal(JSON.stringify(s),before);
 const plan=p(s,a('s1'),t.id,left.id);assert(plan.legal);assert.deepEqual(plan.effects.map(x=>x.targetId),[t.id,left.id]);assert(candidatePlan(s,a('s1'),t.id,left.id).lines.some(x=>x.includes('Ignite')));
 const hp=t.hp,l=left.hp,e=perform(s,a('s1'),t.id,left.id);assert(e.ok);assert.equal(t.hp,hp-6);assert.equal(left.hp,l-6);assert.equal(left.status.burn.remaining,2);assert(e.events.filter(x=>x.type==='impact').every(x=>x.mode==='area'));
 const gap=fresh();burn(gap,'striker1');get(gap,'bulwark').hp=0;go(gap,H,4);before=JSON.stringify(gap);assert(!legalTargets(gap,a('s1')).includes('striker1'));assert(!perform(gap,a('s1'),'striker1','striker2').ok);assert.equal(JSON.stringify(gap),before);
});
test('Flashover converts exactly 20 from two remaining ticks, spends on miss, leaves no tick; marker expires after caster next activation',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1'));u.turns=1;burn(s,t.id);go(s,H,4);
 const plan=p(s,a('s3'),t.id);assert.equal(plan.effects[0].damage,20);assert.equal(plan.effects[0].consumeFlame,2);
 const hp=t.hp,e=perform(s,a('s3'),t.id);assert(e.ok);assert.equal(t.hp,hp-20);assert(!t.status.burn);assert.equal(t.status.flameSpent.expiresAt,2);assert.equal(u.energy,0);
 t.turns++;const evt=act(s,t.id,'strike','grit',3);assert(!evt.some(x=>x.type==='damage-tick'));
 u.turns=2;act(s,H,a('b'),'striker2',3);assert(!t.status.flameSpent);
 const f=fresh(),v=big(get(f,'striker1'));burn(f,v.id);v.status.evade=1;const prior=v.hp;act(f,H,a('s3'),v.id,4);assert.equal(v.hp,prior);assert(!v.status.burn);assert(v.status.flameSpent);
});
test('Firebreak two ticks = shield8 lowest HP fraction and one explicit bonus cancel, native burst never canceled',()=>{
 const s=fresh([H,'grit','rig']),u=get(s,H),rig=get(s,'rig'),g=get(s,'grit');rig.team='enemy';rig.slot=4;u.hp=60;g.hp=40;
 burn(s,rig.id);
 const plan=(go(s,H,3),p(s,a('s2'),rig.id));assert.equal(plan.effects[1].targetId,g.id);assert.equal(plan.effects[1].firebreakShield,8);
 act(s,H,a('s2'),rig.id,3);assert(!rig.status.burn);assert(rig.status.firebreak);assert.equal(g.status.firebreakShield.hp,8);assert.equal(u.energy,0);
 rig.status.light=1;const hp=g.hp,e=act(s,rig.id,'pulse-cannon',g.id,3);
 assert.equal(e.filter(x=>x.type==='pulse').length,3);assert.equal(e.filter(x=>x.type==='follow-up-cancel'&&x.sourceAction==='firebreak').length,1);assert.equal(g.hp,hp-1);assert(!rig.status.firebreak);assert(!g.status.firebreakShield);
 assert(!e.some(x=>x.type==='damage-tick'));
});
test('Firebreak shield before Bastion personal layers, expires after recipient activation, one pool replaces',()=>{
 const s=fresh([H,'bastion','grit']),b=get(s,'bastion'),u=get(s,H),t=big(get(s,'striker1'));b.hp=1;burn(s,t.id);act(s,H,a('s2'),t.id,3);
 assert.equal(b.status.firebreakShield.hp,8);const prior=b.shield;act(s,t.id,'strike',b.id,3);assert.equal(b.shield,prior);assert.equal(b.status.firebreakShield.hp,3);
 burn(s,'striker2');act(s,H,a('s2'),'striker2',3);assert.equal(b.status.firebreakShield.hp,8);
 b.turns=b.status.firebreakShield.expiresAt;act(s,b.id,'shield-ram','striker1',3);assert(!b.status.firebreakShield);
});
test('Cleansing before conversion creates no spent marker or relight; status cannot be restored by Backburn',()=>{
 const s=fresh(),t=big(get(s,'striker1'));burn(s,t.id);
 assert(cleanseTaggedNegatives(s,get(s,'grit'),t).some(x=>x.tag==='burn'));assert(!t.status.burn);assert(!t.status.flameSpent);go(s,H,10);
 const before=JSON.stringify(s);for(const k of ['s2','s3','s4'])assert(!perform(s,a(k),t.id).ok);assert.equal(JSON.stringify(s),before);
});
test('Backburn relights one consumed flame and extends others once, reignite preserves extension flag and no endless growth',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1')),v=big(get(s,'striker2'));u.turns=1;
 burn(s,t.id);burn(s,v.id);act(s,H,a('s3'),t.id,4);go(s,H,5);assert.deepEqual(legalTargets(s,a('s4')),[t.id]);assert.equal(p(s,a('s4'),t.id).effects.find(x=>x.targetId===v.id).extendFlame,3);
 act(s,H,a('s4'),t.id,5);assert.equal(t.status.burn.remaining,2);assert(!t.status.flameSpent);assert.equal(v.status.burn.remaining,3);assert(v.status.burn.extended);
 burn(s,v.id);assert(v.status.burn.extended);assert.equal(v.status.burn.remaining,2);go(s,H,5);assert(!legalTargets(s,a('s4')).includes(v.id));
 act(s,H,a('s4'),t.id,5);assert.equal(t.status.burn.remaining,3);go(s,H,5);assert.equal(legalTargets(s,a('s4')).length,0);
});
test('Green Watch exact 18/14/14 before ticks, area ignores evasion, no bonus follow-up packet; solo remains area',()=>{
 const s=fresh(),t=big(get(s,'striker1')),x=big(get(s,'bulwark')),y=big(get(s,'striker2'));get(s,'mender').hp=0;burn(s,t.id);t.status.evade=1;x.status.evade=1;
 go(s,H,10);const plan=p(s,a('u'),H);assert.deepEqual(plan.effects.map(x=>x.damage),[18,14,14]);const e=perform(s,a('u'),H);assert(e.ok);assert.deepEqual(e.events.filter(x=>x.type==='impact').map(x=>x.amount),[18,14,14]);assert(e.events.filter(x=>x.type==='impact').every(x=>x.mode==='area'&&!x.followUp));assert([t,x,y].every(v=>v.status.burn.remaining===2));assert(t.status.evade&&x.status.evade);
 const f=fresh(),v=big(get(f,'striker1'));for(const z of f.units.filter(z=>z.team==='enemy'&&z!==v))z.hp=0;v.status.evade=1;const solo=act(f,H,a('u'),H,10);assert.equal(v.hp,486);assert(solo.find(x=>x.type==='impact').mode==='area');assert(v.status.evade);
});
test('KO removes endpoints and fresh encounter clears all owned resources',()=>{
 const s=fresh(),u=get(s,H),t=big(get(s,'striker1')),v=big(get(s,'striker2'));burn(s,t.id);burn(s,v.id);act(s,H,a('s2'),v.id,3);
 t.hp=1;act(s,'grit','combination',t.id,3);assert(!t.status.burn);
 u.hp=1;act(s,v.id,'power',u.id,4);assert(!v.status.firebreak&&!v.status.flameSpent);assert(s.units.every(x=>!x.status.firebreakShield));assert(fresh().units.every(x=>!x.status.burn&&!x.status.flameSpent&&!x.status.firebreakShield));
});
test('Firebreak cancels only the first explicit injury echo, never native punches or second echo',()=>{
 const s=fresh([H,'held-5','grit']),foe=get(s,'held-5'),g=get(s,'grit');
 foe.team='enemy';foe.slot=4;foe.hp=25;g.hp=40;
 burn(s,foe.id);act(s,H,a('s2'),foe.id,3);
 const e=act(s,foe.id,'held-5-b',g.id,3);
 assert.equal(e.filter(x=>x.type==='follow-up-cancel'&&x.sourceAction==='firebreak').length,1);
 assert.equal(e.filter(x=>x.type==='impact'&&x.actorId===foe.id&&!x.followUp).length,2);
 assert.equal(e.filter(x=>x.type==='impact'&&x.actorId===foe.id&&x.followUp).length,1);
 assert(!foe.status.firebreak);
});
test('Unexpected secondary on unsupported support or fire action denied atomically in engine and clone preview',()=>{
 const s=fresh([H,'held-10','grit']),u=get(s,'held-10');get(s,'grit').energy=2;go(s,u.id,3);
 const before=JSON.stringify(s);assert(legalTargets(s,'held-10-b').includes('grit'));const pr=p(s,'held-10-b','grit','kika');assert(!pr.legal);assert.match(pr.disabledReason,/no second target/i);
 assert(!perform(s,'held-10-b','grit','kika').ok);assert.equal(JSON.stringify(s),before);
 go(s,H,3);const b=JSON.stringify(s);assert(!p(s,a('b'),'striker1','striker2').legal);assert(!perform(s,a('b'),'striker1','striker2').ok);assert.equal(JSON.stringify(s),b);
});
