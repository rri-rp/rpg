import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_SQUAD,levels,IMPLEMENTED_LEVELS,emptyProgress,normalizeProgress,recoverProgress,levelState,recordLevelOutcome,canLaunch,createReviewBattle} from './campaign.mjs';
import {legalTargets,legalSecondaryTargets,perform,enemyTurn} from './engine.mjs';

test('new campaign shows 30 ordered levels; only the implemented first mission is available',()=>{
 assert.deepEqual(IMPLEMENTED_LEVELS,[1]);assert.deepEqual(levels.map(x=>x.id),Array.from({length:30},(_,i)=>i+1));
 assert.equal(levelState(1),'available');for(let i=2;i<=30;i++)assert.equal(levelState(i),'locked');
 for(const id of [0,-1,31,null,'1',1.5,NaN])assert.equal(canLaunch(id,DEFAULT_SQUAD),false);
 assert.equal(canLaunch(1,DEFAULT_SQUAD),true);assert.equal(canLaunch(1,['kika','grit']),false);
});
test('victory unlocks a replayable clear, never claims an unimplemented level; repeated result is idempotent',()=>{
 const p=emptyProgress(),win=recordLevelOutcome(p,1,'victory');
 assert.deepEqual(p.cleared,[]);assert.deepEqual(win.cleared,[1]);assert.deepEqual(win.lastResult,{level:1,outcome:'victory'});
 assert.equal(levelState(1,win),'cleared');assert.equal(canLaunch(1,DEFAULT_SQUAD,win),true);
 for(let id=2;id<=30;id++){assert.equal(levelState(id,win),'locked');assert.equal(canLaunch(id,DEFAULT_SQUAD,win),false);assert.deepEqual(recordLevelOutcome(win,id,'victory'),win)}
 assert.deepEqual(recordLevelOutcome(win,1,'victory'),win);
 assert.deepEqual(recoverProgress(JSON.stringify(win)),win);
});
test('defeat records last attempt without clearing and cannot remove a prior clear',()=>{
 const defeat=recordLevelOutcome(emptyProgress(),1,'defeat');assert.deepEqual(defeat.cleared,[]);assert.equal(levelState(1,defeat),'available');
 assert.deepEqual(recoverProgress(JSON.stringify(defeat)),defeat);assert.equal(defeat.lastResult.outcome,'defeat');
 const won=recordLevelOutcome(defeat,1,'victory'),lostAfter=recordLevelOutcome(won,1,'defeat');
 assert.deepEqual(lostAfter.cleared,[1]);assert.equal(levelState(1,lostAfter),'cleared');assert.equal(lostAfter.lastResult.outcome,'defeat');
 assert.deepEqual(recordLevelOutcome(lostAfter,1,'unfinished'),lostAfter);
});
test('save normalization rejects corrupt, out-of-order, locked, duplicate and unknown levels',()=>{
 for(const raw of [null,'{','null','[]','{"version":2,"cleared":[1]}','{"version":1,"cleared":true}'])assert.deepEqual(recoverProgress(raw),emptyProgress());
 assert.deepEqual(normalizeProgress({version:1,cleared:[2,3,30],lastResult:{level:2,outcome:'victory'}}),emptyProgress());
 assert.deepEqual(normalizeProgress({version:1,cleared:[30,1,1,2,NaN,'1'],lastResult:{level:30,outcome:'victory'}}),{version:1,cleared:[1],lastResult:null});
});
test('future implemented encounter unlocks strictly after predecessor cleared, supports gaps safely',()=>{
 const installed=[1,2,3,5],p=emptyProgress();assert.equal(levelState(2,p,installed),'locked');
 const one=recordLevelOutcome(p,1,'victory',installed);assert.equal(levelState(2,one,installed),'available');assert.equal(levelState(3,one,installed),'locked');
 const two=recordLevelOutcome(one,2,'victory',installed);assert.equal(levelState(3,two,installed),'available');
 const three=recordLevelOutcome(two,3,'victory',installed);assert.equal(levelState(4,three,installed),'locked');assert.equal(levelState(5,three,installed),'locked');
 assert.equal(levelState(2,one),'locked'); // current runtime does not contain L02
});
test('actual shared engine victory feeds campaign progress; no fabricated encounter data',()=>{
 const s=createReviewBattle(['kika','grit','protocol']);let moves=0;
 while(!s.outcome&&moves++<300){
  const u=s.units.find(x=>x.id===s.activeId);let r;
  if(u.team==='enemy')r=enemyTurn(s);
  else {const choices=u.actions.map(a=>({a,ts:legalTargets(s,a.id)})).filter(x=>x.ts.length);const v=choices.filter(x=>x.a.d!=null).sort((a,b)=>b.a.d-a.a.d)[0]??choices[0];r=v?perform(s,v.a.id,v.ts[0],legalSecondaryTargets(s,v.a.id,v.ts[0])[0]):perform(s,'pass',u.id);}
  assert.ok(r.ok);
 }
 assert.equal(s.outcome,'victory');const p=recordLevelOutcome(emptyProgress(),1,s.outcome);assert.equal(levelState(1,p),'cleared');assert.equal(levelState(2,p),'locked');
});
test('campaign wiring: title opens map, only selected level can launch; all locked tiles disabled; terminal result reports and returns',()=>{
 const shell=readFileSync(new URL('./shell.mjs',import.meta.url),'utf8'),ui=readFileSync(new URL('./ui.mjs',import.meta.url),'utf8'),html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/Start campaign/);assert.match(html,/All 30 campaign levels/);
 assert.match(shell,/continue-button'\)\.onclick=\(\)=>openLevels\(true\)/);assert.match(shell,/b\.disabled=state==='locked'/);assert.match(shell,/if\(selectedLevel===null\)\{openLevels\(true\);return\}/);
 assert.match(shell,/if\(!canLaunch\(selectedLevel,squad,progress\)\|\|isPending\(\)\)return/);assert.match(shell,/outliers:launch.*levelId:activeLevel/);assert.match(shell,/outliers:level-result/);
 assert.match(ui,/if\(event\.detail\.levelId!==1\)return/);assert.match(ui,/outliers:level-result/);assert.match(ui,/menu\.onclick=\(\)=>\$\('#menu-back'\)\.click\(\)/);
});
