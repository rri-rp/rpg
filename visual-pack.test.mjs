import test from 'node:test';
import assert from 'node:assert/strict';
import {createVisualPack,publicImages} from './visual-pack.mjs';
import {personnel,createReviewBattle,DEFAULT_SQUAD,isReviewPlayable} from './campaign.mjs';
import {sceneryPaths} from './presentation.mjs';

const first='./assets/grit.webp', second='./assets/personnel/grit.webp';
const fixture=(version,standing)=>({'held-5':{version,standing}});
const load=async()=>{};
test('each form has its own record and live kit icons',()=>{
  const pack=createVisualPack();
  assert.equal(personnel.length,23);
  for (const {id} of personnel) {
    const record=pack.record(id);
    assert.equal(record.id,id);
    if (!isReviewPlayable(id)) continue;
    const squad=[id,...DEFAULT_SQUAD.filter(x=>x!==id).slice(0,2)];
    const actor=createReviewBattle(squad).units.find(x=>x.id===id);
    for (const action of actor.actions) assert.ok(record.icons[action.id]);
  }
});
test('two treatments and rollback update all surfaces without moving the floor',async()=>{
  for (const [version,path] of [[2,first],[3,second],[2,first]]) {
    const pack=createVisualPack({updates:fixture(version,path),load});
    await pack.warm(['held-5']);
    for (const surface of ['standing','thumbnail','portrait'])
      assert.equal(pack.resolve('held-5',surface).src,path);
    assert.deepEqual(pack.record('held-5').pivot,[.5,1]);
    assert.equal(pack.resolve('held-5','poses','clinch').reason,'missing poses clinch');
  }
});
test('warm only selected forms and scene, coalesce concurrent requests and cache',async()=>{
  const calls=[];
  const pack=createVisualPack({load:path=>calls.push(path)});
  assert.deepEqual(calls,[]);
  await Promise.all([pack.warm(['grit']),pack.warm(['grit'])]);
  await pack.warm(['grit']);
  assert.equal(calls.length,new Set(calls).size);
  assert.ok(sceneryPaths.every(x=>calls.includes(x)));
  assert.ok(!calls.some(path=>path.includes('kika')));
});
test('late decode and missing images always fall back safely',async()=>{
  const pack=createVisualPack({updates:fixture(2,first),timeout:15,
    load:path=>path===first?new Promise(()=>{}):Promise.reject(Error())});
  const done=pack.warm(['held-5']);
  assert.equal(pack.resolve('held-5').state,'loading');
  assert.ok((await done).includes(first));
  assert.equal(pack.resolve('held-5').state,'unavailable');
  assert.match(pack.resolve('held-5').src,/^data:image/);
});
test('public allowlist and local overlay stay independent of eligibility',async()=>{
  const file='./assets/private/test.webp';
  assert.ok(!publicImages.includes(file));
  const layer={'held-2':{version:2,standing:file}};
  assert.throws(()=>createVisualPack({updates:layer,privateFiles:[file]}));
  const pack=createVisualPack({privateOverlay:layer,privateFiles:[file],load});
  await pack.warm(['held-2']);
  assert.equal(pack.resolve('held-2').src,file);
  assert.equal(isReviewPlayable('held-2'),false);
  assert.notEqual(createVisualPack().record('held-2').standing,file);
});
test('reject unknown fields, stale versions, external paths and invalid transforms',()=>{
  for (const patch of [{scale:0},{effect:[1,NaN]},{facing:'up'},{version:1},
    {poses:{hit:'https://example.invalid'}},{standing:'../x'},{playable:true}])
    assert.throws(()=>createVisualPack({updates:{grit:{version:2,...patch}}}));
});
