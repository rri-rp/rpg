import {personnel,STAGED_REVIEW_IDS} from './personnel.mjs';
import {developmentCandidateArt, iconPath, sceneryPaths} from './presentation.mjs';
import {standingArt, hasReviewArt} from './review-art.mjs';

// Only these public asset keys may be selected by a public pack.
const originals = ['kika','grit','protocol-support'];
const portraits = ['kika','grit','protocol','rig','rook','tensile','bastion'];
const treatments = ['kika','grit','protocol','grit-stance','grit-punch','grit-clinch'];
const paths = (folder, ids) => ids.map(id => './assets/'+folder+id+'.webp');
export const publicImages = Object.freeze([
  ...paths('', originals), ...paths('personnel/', portraits),
  ...paths('visual-refinement/', treatments)
]);
const actions = {
  kika:'impulse bias inertia borrow current open',
  rig:'pulse-cannon breach-cannon boost-step plate-guard arc-cutter full-circuit',
  protocol:'pulse disruptor patch guard service override',
  rook:'spatial-bolt reserve castle triage stabilize checkmate',
  bastion:'shield-ram lend interpose screen reconstruct full-coverage',
  tensile:'elastic-chain harden smash tensile-bulwark rebound full-tension',
  grit:'combination square clinch pursuit overthrow redline'
};
for (const id of STAGED_REVIEW_IDS)
  actions[id] = ['b','s1','s2','s3','s4','u'].map(key=>id+'-'+key).join(' ');

function defaults(id) {
  const base = id==='protocol' ? 'protocol-support' : id;
  const standing = standingArt.includes(id) && portraits.includes(id)
    ? './assets/personnel/'+id+'.webp'
    : hasReviewArt && treatments.includes(id) ? './assets/visual-refinement/'+id+'.webp'
    : originals.includes(base) ? './assets/'+base+'.webp' : null;
  const poses = {};
  if (id==='grit' && hasReviewArt)
    for (const key of ['stance','punch','clinch']) poses[key]='./assets/visual-refinement/grit-'+key+'.webp';
  const keys = actions[id]?.split(' ') ?? [];
  return {id, version:1, standing, portrait:standing, thumbnail:standing,
    poses, icons:Object.fromEntries(keys.map(k=>[k,iconPath(k)])),
    facing:'right', scale:1, pivot:[.5,1], contact:[.5,.45], effect:[.8,.4],
    fallback:developmentCandidateArt(id)};
}
const point = a => Array.isArray(a) && a.length===2 &&
  [a[0],a[1]].every(x=>Number.isFinite(x) && x>=0 && x<=1);
const surfaces = ['standing','thumbnail','portrait'];
function overlay(record, patch, allowed) {
  if (!patch || !Number.isSafeInteger(patch.version) || patch.version<=record.version)
    throw Error('Expected newer visual version');
  for (const [key,value] of Object.entries(patch).sort(([a],[b])=>Number(b==="standing")-Number(a==="standing"))) {
    if (surfaces.includes(key)) {
      if (!allowed.has(value)) throw Error('Unlisted image');
      if (key==="standing") { record.poses={}; record.portrait=value; record.thumbnail=value; }
    } else if (key==='poses'||key==='icons') {
      if (!value || Object.getPrototypeOf(value)!==Object.prototype) throw Error('Invalid map');
      for (const [name,path] of Object.entries(value)) {
        if (!/^[a-z][a-z0-9-]*$/.test(name) || !allowed.has(path)) throw Error('Invalid asset');
        record[key][name]=path;
      }
      continue;
    } else if (['pivot','contact','effect'].includes(key)) {
      if (!point(value)) throw Error('Invalid anchor');
    } else if (key==='scale') {
      if (!Number.isFinite(value)||value<=0||value>2) throw Error('Invalid scale');
    } else if (key==='facing') {
      if (!['left','right'].includes(value)) throw Error('Invalid facing');
    } else if (key!=='version') throw Error('Unknown visual field');
    record[key]=structuredClone(value);
  }
}

async function decode(path) {
  const image = new Image();
  image.src=path;
  await image.decode();
}

// A private caller must explicitly inject its local manifest. No discovery or global lookup.
export function createVisualPack({updates={}, privateOverlay={}, privateFiles=[],
  load=decode, timeout=5000}={}) {
  const records=new Map(personnel.map(({id})=>[id,defaults(id)]));
  const allowed=new Set(publicImages);
  if (!Number.isFinite(timeout)||timeout<=0||timeout>60000) throw Error('Invalid timeout');
  for (const [index,layer] of [updates,privateOverlay].entries()) {
    if (index===1) {
      for (const file of privateFiles) {
        if (!/^\.\/assets\/private\/[a-z0-9-]+\.webp$/.test(file)) throw Error('Invalid local file');
        allowed.add(file);
      }
    }
    for (const [id,patch] of Object.entries(layer)) {
      if (!records.has(id)) throw Error('Unknown form');
      overlay(records.get(id),patch,allowed);
    }
  }
  const cache=new Map();
  const status=path=>cache.get(path)?.state ?? 'idle';
  function request(path) {
    if (cache.has(path)) return cache.get(path).done;
    const entry={state:'loading'};
    cache.set(path,entry);
    let timer;
    const deadline=new Promise((_,reject)=>{timer=setTimeout(reject,timeout)});
    entry.done=Promise.race([Promise.resolve().then(()=>load(path)),deadline])
      .then(()=>entry.state='ready',()=>entry.state='unavailable')
      .finally(()=>clearTimeout(timer));
    return entry.done;
  }
  function record(id) {
    if (!records.has(id)) throw Error('Unknown form');
    return structuredClone(records.get(id));
  }
  async function warm(ids,{scene=true,extras=[]}={}) {
    const files=new Set(scene?sceneryPaths:[]);
    for(const path of extras)if(/^\.\/assets\/visual-refinement\/(striker|bulwark|mender)\.webp$/.test(path))files.add(path);
    for (const id of ids) {
      const r=record(id);
      for (const file of [r.standing,r.thumbnail,r.portrait,...Object.values(r.poses),...Object.values(r.icons)])
        if (file) files.add(file);
    }
    await Promise.all([...files].map(request));
    return [...files].filter(path=>status(path)==='unavailable');
  }
  function resolve(id,surface='standing',key) {
    const r=record(id);
    const map=surface==='poses'||surface==='icons';
    if (!map&&!surfaces.includes(surface)) throw Error('Unknown surface');
    const path=map ? (Object.hasOwn(r[surface],key)?r[surface][key]:null) : r[surface];
    const state=path?status(path):'unavailable';
    const fallback=status(r.standing)==='ready' ? r.standing : r.fallback;
    return {version:r.version,src:state==='ready'?path:fallback,state,
      reason:!path?'missing '+surface+(map?' '+key:''):state==='unavailable'?'decode failed or timed out':null};
  }
  return {record,resolve,warm,status};
}

// This entry point is shared by the roster, arena and turn ribbon.
export const visuals=createVisualPack();

// A deployable can share an allied team but is not a personnel form.
export function personnelAnchor(pack, units, id){
 return units.some(u=>u.id===id&&u.team==='hero')?pack.record(id):null;
}
