import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,legalTargets,perform,actionCost,enemyTurn} from './engine.mjs';
import {engagement,gritPose,gritFollowUp,iconPath} from './presentation.mjs';
const actor=(s,id)=>s.units.find(u=>u.id===id);
const fresh=()=>{const s=createBattle();actor(s,'grit').energy=10;return s;};
function act(s,who,id,target,energy){
 s.activeId=who;if(energy!=null)actor(s,who).energy=energy;
 const r=perform(s,id,target);assert.ok(r.ok,who+' '+id+' to '+target);return r.events;
}
test('Combination, target switch, and independent Uppercut use locked damage and Rhythm',()=>{
 const s=fresh(), g=actor(s,'grit'), a=actor(s,'striker1'), b=actor(s,'striker2');
 for(let i=0;i<3;i++){const hp=a.hp;const ev=act(s,'grit','combination',a.id);assert.equal(hp-a.hp,5);assert.ok(!ev.some(x=>x.type==='uppercut'))}
 assert.equal(gritFollowUp(s).rhythm,3);assert.equal(engagement(s),null);
 const hp=a.hp;assert.ok(act(s,'grit','combination',a.id).some(x=>x.type==='uppercut'));
 assert.equal(hp-a.hp,7);assert.equal(a.status.stun,1);assert.equal(gritFollowUp(s).rhythm,0);
 act(s,'grit','combination',a.id);act(s,'grit','combination',b.id);
 assert.equal(gritFollowUp(s).rhythm,1);assert.equal(g.status.rhythmTarget,b.id);
 b.hp=4;act(s,'grit','combination',b.id);assert.equal(gritFollowUp(s).target,undefined);
});
test('Square Up redirects direct specials, does not damage or move Grit, and leaves support legal',()=>{
 const s=fresh(), b=actor(s,'bulwark'), g=actor(s,'grit'), hp=b.hp, energy=g.energy;
 act(s,g.id,'square',b.id);assert.equal(b.hp,hp);assert.equal(g.energy,energy-2);
 assert.equal(engagement(s),null);s.activeId=b.id;b.energy=10;
 assert.deepEqual(legalTargets(s,'bash'),[g.id]);assert.deepEqual(legalTargets(s,'brace'),[b.id]);
 act(s,b.id,'brace',b.id);assert.equal(b.status.taunt,undefined);
});
test('Clinch restricts one activation, remains held visually, and cannot chain hard control',()=>{
 const s=fresh(), a=actor(s,'striker1'), g=actor(s,'grit');
 act(s,g.id,'clinch',a.id);assert.equal(a.hp,a.maxHp-4);assert.equal(gritPose(s),'clinch');
 s.activeId=a.id;assert.deepEqual(legalTargets(s,'rush'),[]);assert.deepEqual(legalTargets(s,'strike'),[g.id]);
 act(s,a.id,'strike',g.id);assert.equal(engagement(s).restrained,false);assert.equal(gritPose(s),'clinch');
 s.activeId=g.id;assert.deepEqual(legalTargets(s,'clinch'),[]);
 g.status.rhythm=3;act(s,g.id,'combination',a.id);assert.equal(a.status.stun,undefined);assert.equal(engagement(s),null);
 act(s,a.id,'strike',g.id);s.activeId=g.id;assert.ok(legalTargets(s,'clinch').includes(a.id));
});
test('Pursuit commits only Grit and an allied Emergency Override does not cleanse it',()=>{
 const s=fresh(), a=actor(s,'striker1'), g=actor(s,'grit');
 act(s,g.id,'pursuit',a.id);assert.equal(a.hp,a.maxHp-5);assert.equal(gritFollowUp(s).rhythm,2);assert.equal(gritPose(s),'stance');
 s.activeId=a.id;a.energy=10;assert.ok(legalTargets(s,'rush').includes('kika'));
 act(s,'protocol','override',g.id,10);assert.equal(engagement(s).target,a.id);
 s.activeId=g.id;assert.deepEqual(legalTargets(s,'pursuit'),[]);assert.deepEqual(legalTargets(s,'combination'),[a.id]);
 act(s,g.id,'combination',a.id);assert.equal(engagement(s),null);assert.equal(gritFollowUp(s).rhythm,3);
});
test('Overthrow live-grapple discount releases restraint and reorders pending turn once',()=>{
 const s=fresh(), a=actor(s,'striker1'), g=actor(s,'grit');
 act(s,g.id,'clinch',a.id);s.activeId=g.id;
 assert.equal(actionCost(s,'overthrow',a.id),3);
 const ev=act(s,g.id,'overthrow',a.id);
 assert.equal(a.hp,a.maxHp-11);assert.equal(engagement(s),null);assert.equal(a.status.clinch,undefined);
 assert.equal(s.order.at(-1),a.id);assert.equal(s.order.filter(x=>x===a.id).length,1);
 assert.equal(ev.filter(x=>x.type==='queue-delay').length,1);
 assert.ok(!act(s,g.id,'overthrow',a.id,10).some(x=>x.type==='queue-delay'));
});
test('Overthrow after target acted delays next round without skipping; last pending does not reorder',()=>{
 let s=fresh();const a=actor(s,'striker1');s.done=['kika',a.id];const current=[...s.order];
 const e=act(s,'grit','overthrow',a.id).find(x=>x.type==='queue-delay');
 assert.equal(e.round,2);assert.deepEqual(s.order,current);
 for(let i=0;i<9&&s.round===1;i++){if(actor(s,s.activeId).team==='enemy')enemyTurn(s);else{const id=actor(s,s.activeId).actions[0].id;perform(s,id,legalTargets(s,id)[0]);}}
 assert.equal(s.round,2);assert.equal(s.order.at(-1),a.id);assert.equal(s.order.filter(x=>x===a.id).length,1);
 s=fresh();const last=s.order.at(-1);
 assert.ok(!act(s,'grit','overthrow',last).some(x=>x.type==='queue-delay'));
});
test('Redline recast retains three subsequent activations, then charges one fatigue activation',()=>{
 const s=fresh(), g=actor(s,'grit');act(s,g.id,'redline',g.id);
 assert.equal(g.energy,2);assert.equal(gritFollowUp(s).redline,3);
 s.activeId=g.id;assert.equal(actionCost(s,'pursuit','striker1'),1);assert.equal(actionCost(s,'redline',g.id),8);
 act(s,g.id,'redline',g.id,10);assert.equal(gritFollowUp(s).redline,3);
 for(let i=2;i>=0;i--){act(s,g.id,'combination','striker1');assert.equal(gritFollowUp(s).redline,i)}
 assert.equal(gritFollowUp(s).fatigue,true);s.activeId=g.id;
 assert.equal(actionCost(s,'pursuit','striker1'),5);assert.equal(actionCost(s,'combination','striker1'),0);
 act(s,g.id,'combination','striker1');assert.equal(gritFollowUp(s).fatigue,false);
});
test('KO clears active link for either participant; a new battle never inherits it',()=>{
 for(const who of ['grit','striker1']){
  const s=fresh();act(s,'grit','pursuit','striker1');actor(s,who).hp=1;
  if(who==='grit')act(s,'striker1','strike','grit');
  else act(s,'kika','impulse','striker1');
  assert.equal(engagement(s),null);
 }
 assert.deepEqual(gritFollowUp(createBattle()),{rhythm:0,target:undefined,redline:0,fatigue:false});
});
test('Each Grit action plus Uppercut has its own readable icon path',()=>{
 const ids=['combination','uppercut','square','clinch','pursuit','overthrow','redline'];
 assert.equal(new Set(ids.map(iconPath)).size,7);assert.ok(ids.every(id=>iconPath(id).includes('/grit/')));
});
