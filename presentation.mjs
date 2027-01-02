import {hasReviewArt,standingArt} from './review-art.mjs';
// The presentation owns only asset keys, timing and visual feedback.
// engine.mjs is the sole authority for targets, effects, order, costs and results.
export const ROOT='./assets/';
export const ART={kika:'kika',grit:'grit',protocol:'protocol',striker1:'striker',striker2:'striker',bulwark:'bulwark',mender:'mender'};
export const MARKS={kika:8.8,grit:23.6,protocol:37.5,striker1:55.8,striker2:65.5,bulwark:79.4,mender:93.6};
export const HEIGHTS={kika:184,grit:217,protocol:176,striker1:140,striker2:140,bulwark:222,mender:143};
export const FX=['impact-burst','motion-swirl','pulse-ripple','chevron-light','chevron-drag','damping-ring','constriction-bands','flow-wave','open-field','speed-lines','grapple-lock','shield-pulse','heal-sparkle','deploy-ring','grit-taunt','grit-redline','grit-uppercut','grit-throw'];
export const KIKA_ICONS={impulse:'impulse',bias:'bias',inertia:'inertia',borrow:'borrowed-motion',current:'current',open:'open-flow'};
export const actionFallback={combination:'impact-burst',square:'grapple-lock',clinch:'grapple-lock',pursuit:'speed-lines',overthrow:'impact-burst',redline:'open-field',pulse:'pulse-ripple',disruptor:'constriction-bands',patch:'heal-sparkle',guard:'shield-pulse',service:'deploy-ring',override:'heal-sparkle',strike:'impact-burst',rush:'speed-lines',power:'impact-burst',bash:'impact-burst',brace:'damping-ring',intercept:'shield-pulse','mender-pulse':'pulse-ripple',repair:'heal-sparkle',reinforce:'shield-pulse',
 'pulse-cannon':'pulse-ripple','breach-cannon':'impact-burst','boost-step':'speed-lines','plate-guard':'shield-pulse','arc-cutter':'motion-swirl','full-circuit':'open-field',
 'spatial-bolt':'pulse-ripple','reserve':'deploy-ring','castle':'speed-lines','triage':'heal-sparkle','stabilize':'damping-ring','checkmate':'open-field',
 'elastic-chain':'impact-burst','harden':'damping-ring','smash':'grit-throw','tensile-bulwark':'shield-pulse','rebound':'motion-swirl','full-tension':'grit-redline',
 'held-2-b':'impact-burst','held-2-s1':'grit-taunt','held-2-s2':'shield-pulse','held-2-s3':'damping-ring','held-2-s4':'grapple-lock','held-2-u':'open-field',
 'held-1-b':'pulse-ripple','held-1-s1':'open-field','held-1-s2':'impact-burst','held-1-s3':'shield-pulse','held-1-s4':'motion-swirl','held-1-u':'grit-redline','held-14-b':'pulse-ripple','held-14-s1':'open-field','held-14-s2':'shield-pulse','held-14-s3':'impact-burst','held-14-s4':'heal-sparkle','held-14-u':'grit-redline','held-15-b':'impact-burst','held-15-s1':'chevron-light','held-15-s2':'chevron-drag','held-15-s3':'speed-lines','held-15-s4':'motion-swirl','held-15-u':'grit-redline','held-5-b':'impact-burst','held-5-s1':'speed-lines','held-5-s2':'grit-throw','held-5-s3':'damping-ring','held-5-s4':'motion-swirl','held-5-u':'grit-redline','held-6-b':'pulse-ripple','held-6-s1':'constriction-bands','held-6-s2':'grapple-lock','held-6-s3':'shield-pulse','held-6-s4':'flow-wave','held-6-u':'open-field','held-10-b':'chevron-light','held-10-s1':'heal-sparkle','held-10-s2':'shield-pulse','held-10-s3':'motion-swirl','held-10-s4':'constriction-bands','held-10-u':'open-field',
 'shield-ram':'impact-burst','lend':'shield-pulse','interpose':'constriction-bands','screen':'deploy-ring','reconstruct':'heal-sparkle','full-coverage':'open-field'};
const GRIT_ICONS=['combination','uppercut','square','clinch','pursuit','overthrow','redline'];
export const iconPath=(id)=>GRIT_ICONS.includes(id)?ROOT+'icons/grit/'+id+'.svg':KIKA_ICONS[id]?ROOT+'icons/kika-'+KIKA_ICONS[id]+'.svg':ROOT+'vfx/'+(actionFallback[id]||'impact-burst')+'.svg';
export const fxPath=k=>ROOT+'vfx/'+k+'.svg';
const DEVELOPMENT_ART={kika:'kika',grit:'grit',protocol:'protocol-support'};
export const sceneryPaths=hasReviewArt?[ROOT+'visual-refinement/facility.webp']:
 ['bg-far','bg-mid','floor'].map(name=>ROOT+'environments/training-facility/'+name+'.svg');
export const allAssets=[
 ...sceneryPaths,
 ...standingArt.filter(id=>id!=='title').map(id=>ROOT+'personnel/'+id+'.webp'),
 ...(hasReviewArt?[
   ...[...new Set(Object.values(ART))].map(x=>ROOT+'visual-refinement/'+x+'.webp'),
   ...['stance','punch','clinch'].map(p=>ROOT+'visual-refinement/grit-'+p+'.webp')
 ]:Object.values(DEVELOPMENT_ART).map(x=>ROOT+x+'.webp')),
 ROOT+'loading/loading-screen.svg',
 ...GRIT_ICONS.map(iconPath),
 ...Object.values(KIKA_ICONS).map(x=>ROOT+'icons/kika-'+x+'.svg'),
 ...FX.map(fxPath),
 ...['active-ring','target-ring','turn-chip'].map(x=>ROOT+'ui/'+x+'.svg')
];
function developmentUnitArt(u){
 if(DEVELOPMENT_ART[u.id])return ROOT+DEVELOPMENT_ART[u.id]+'.webp';
 const b=u.id==='bulwark',m=u.id==='mender',w=b?1.18:m?.85:1;
 const torso=b?'M17 54L28 40H72L83 54L73 101H27Z':m?'M22 56Q50 35 78 56L70 101Q50 108 30 101Z':'M25 49H75L68 100H32Z';
 const fill=m?'#759b91':b?'#7e7686':'#8b6650';
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 170"><g stroke="#121a20" stroke-width="4" stroke-linejoin="round" transform="translate(${50-50*w} ${m?25:0}) scale(${w} ${m?.85:1})"><path fill="#32414e" d="M32 95h36v29l12 34H61l-12-32-10 32H21l6-33z"/><path fill="${fill}" d="M28 48l-17 12-4 37 15 8 12-40m39-17 16 12 4 37-15 8-11-40"/><path fill="${fill}" d="${torso}"/><path fill="#e6a564" d="M30 62h35l-4 8H33z"/><path fill="#3a4b59" d="M36 20h29l9 13-8 16H38l-11-12z"/><path fill="${m?'#c2ffdb':'#ffe1a9'}" d="M32 31h34l-5 7H36z"/><path fill="#c2b3a1" d="M39 74h22v16H39z"/><path stroke="#e5a969" d="M13 80l9 3m64-3-9 3"/></g></svg>`);
}
// An explicitly non-final development silhouette, labelled by neutral slot ID.
export function developmentCandidateArt(id){
 const match=/^held-(\d{1,2})$/.exec(id),label=match?match[1].padStart(2,'0'):'—';
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 170"><g fill="#263448" stroke="#eb7c38" stroke-width="2"><circle cx="50" cy="25" r="16"/><path d="M33 43L21 53 12 95 26 99 34 77 33 108 25 153 41 153 50 116 59 153 75 153 67 108 66 77 74 99 88 95 79 53 67 43Z"/></g><rect x="19" y="65" width="62" height="31" rx="3" fill="#0f1b27" stroke="#e99855"/><text x="50" y="78" fill="#fff" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">TRIAL ${label}</text><text x="50" y="89" fill="#ffc194" font-family="sans-serif" font-size="8" text-anchor="middle">TEMP ART</text></svg>`);
}
export function unitArt(u){
 if(u.team==='enemy'&&u.archetype){
  return hasReviewArt?ROOT+'visual-refinement/'+u.archetype+'.webp':developmentUnitArt({...u,id:u.archetype});
 }
 if(u.team==='hero'&&/^held-/.test(u.id))return developmentCandidateArt(u.id);if(u.team==='hero'&&!ART[u.id]&&standingArt.includes(u.id))return ROOT+'personnel/'+u.id+'.webp';if(u.team==='hero'&&!ART[u.id])return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 170"><rect x="24" y="45" width="52" height="65" fill="#263448" stroke="#eb7c38" stroke-width="3"/><circle cx="50" cy="29" r="16" fill="#263448" stroke="#eb7c38" stroke-width="3"/><path d="M34 110v46M66 110v46" stroke="#263448" stroke-width="15"/><text x="50" y="75" fill="#fff" font-family="sans-serif" font-size="18" text-anchor="middle">${u.name.split(' ').map(x=>x[0]).slice(0,2).join('')}</text><text x="50" y="93" font-size="8" fill="#fff" text-anchor="middle">TEMP</text></svg>`);return hasReviewArt?ROOT+'visual-refinement/'+ART[u.id]+'.webp':developmentUnitArt(u)}
export function statusMarks(u){
 const s=u.status||{},a=[];
 if(s.castle)a.push(['speed-lines','Castle: next attack evade']);
 if(s.triage)a.push(['heal-sparkle','Triage mitigation']);
 if(s.stabilize)a.push(['deploy-ring','Stabilize: prevent lethal']);
 if(s.harden)a.push(['damping-ring','Harden']);
 if(s.tensileGuard)a.push(['shield-pulse','Bulwark interception']);
 if(s.rebound)a.push(['impact-burst','Rebound']);
 if(s.tension)a.push(['grit-redline','Full Tension · '+s.tension.charge]);
 if(s.coverage)a.push(['damping-ring','Coverage pool · '+s.coverage.hp]);
 if(s.bastionShield)a.push(['shield-pulse','Temporary ally shield']);
 if(s.interposeWard)a.push(['constriction-bands','Interpose control ward']);
 if(s.evade)a.push(['speed-lines','Evade next direct attack']);
 if(s.plateGuard)a.push(['shield-pulse','Plate Guard '+s.plateGuard.hp]);
 if(s.circuit)a.push(['grit-redline','Full Circuit · '+s.circuit]);
 if(s.overheat)a.push(['chevron-drag','Overheat']);
 if(s.light)a.push(['chevron-light','Light']);
 if(s.ini<0)a.push(['chevron-drag','Delayed initiative']);
 if(s.ini>0)a.push(['chevron-light','Next-round initiative']);
 if(s.protection)a.push(['damping-ring','Protection']);
 if(s.borrow)a.push(['constriction-bands','Movement specials restricted']);
 if(s.clinch)a.push(['grapple-lock','Clinch']);
 if(s.pursuit||s.commitment)a.push(['speed-lines','Engaged']);
 if(s.taunt)a.push(['grit-taunt','Taunted']);
 if(s.regen)a.push(['heal-sparkle','Regeneration']);
 if(s.controlWard)a.push(['shield-pulse','Control ward']);
 if(s.stun)a.push(['impact-burst','Stunned']);
 if(s.redline)a.push(['grit-redline','Redline: '+s.redline+' activations left']);
 if(s.fatigue)a.push(['chevron-drag','Fatigue: +2 EN this activation']);
 if(s.insulate)a.push(['shield-pulse','Insulate — activation '+s.insulate.expiresAt]);
 if(s.ordinarySeal)a.push(['constriction-bands','Sealed: '+(u.actions?.find(x=>x.id===s.ordinarySeal.actionId)?.name??s.ordinarySeal.actionId)]);
 if(s.frost)a.push(['pulse-ripple','Frost — activation '+s.frost.expiresAt]);
 if(s.movementLock)a.push(['constriction-bands','Movement lock']);
 if(s.iceJam)a.push(['grapple-lock','Ice Jam: next follow-up canceled']);
 if(s.zeroHourSkip)a.push(['chevron-drag','Zero Hour: next action skipped']);
 if(s.injurySuppressed)a.push(['grit-redline','Injury output suppressed through activation '+s.injurySuppressed.expiresAt]);
 if(s.coverAlly)a.push(['shield-pulse','Cover: '+s.coverAlly+' until next start']);
 if(s.lastLine)a.push(['open-field','Last Line: '+s.lastLine.join(', ')]);
 if(s.braceThrough)a.push(['damping-ring','Brace: 10+ through turn '+s.braceThrough]);
 if(s.openGuard)a.push(['damping-ring','Open Guard: one intercept']);
 if(s.predictionRead)a.unshift(['chevron-light','Read: '+s.predictionRead.kind+' on '+s.predictionRead.targetId]);
 if(s.predictedBy)a.unshift(['chevron-drag','Predicted '+s.predictedBy.kind]);
 if(s.predictionCharges)a.unshift(['grit-redline','Charges '+s.predictionCharges+'/3']);
 if(s.heat)a.unshift(['chevron-drag','Heat '+s.heat+'/3'+(s.heat===3?' · forced cooling':'')]);
 if(s.siegeGrid)a.unshift(['shield-pulse','Grid: one projectile packet']);
 if(s.firebreak)a.unshift(['constriction-bands','Firebreak · one bonus packet suppressed']);
 if(s.firebreakShield)a.unshift(['shield-pulse','Firebreak shield '+s.firebreakShield.hp]);
 if(s.flameSpent)a.unshift(['chevron-drag','Flame spent · relight through caster activation '+s.flameSpent.expiresAt]);
 if(s.burn)a.push(['impact-burst','Burn'+(s.burn.remaining?' · '+s.burn.remaining+' ticks':'')]);
 if(s.bleed)a.push(['grit-throw','Bleed'+(s.bleed.remaining?' · '+s.bleed.remaining+' ticks':'')]);
 return a;
}

// The combat engine owns commitment. No independent movement state is stored.
export function engagement(state){
 const g=state.units.find(u=>u.id==='grit'),id=g?.status.pursuit||g?.status.commitment;
 const t=state.units.find(u=>u.id===id&&u.hp>0&&u.team!==g?.team);
 return g?.hp&&t?{target:t.id,restrained:t.status.clinch===g.id,holding:g.status.commitment===t.id}:null;
}
export function visualPosition(state,id){
 const link=id==='grit'?engagement(state):null;
 const u=state.units.find(x=>x.id===id);const heroIndex=state.heroSlots?state.heroSlots.indexOf(id):state.units.filter(x=>x.team==='hero').findIndex(x=>x.id===id);const x=u?.team==='hero'?[8.8,23.6,37.5][heroIndex]:MARKS[id];return link?{x:MARKS[link.target]-(link.target==='bulwark'?12:9.3),bottom:17.5,link}: {x:x??34,bottom:20.3,link:null};
}
export function gritPose(state){
 const link=engagement(state);
 return link?(link.holding?'clinch':'stance'):'idle';
}
export function gritFollowUp(state){
 const g=state.units.find(u=>u.id==='grit');
 return {rhythm:g?.status.rhythm??0,target:g?.status.rhythmTarget,redline:g?.status.redline??0,fatigue:!!g?.status.fatigue};
}
export function poseArt(pose){return !hasReviewArt?ROOT+'grit.webp':ROOT+'visual-refinement/grit'+(pose==='idle'?'':'-'+pose)+'.webp'}

// Approach and projectile precede routing in the replay. Resolve each cue
// independently so an interceptor KO cannot redirect later pellets.
export function packetRecipient(events,index){
 const cue=events[index];
 let receiver=cue.targetId;
 if(!['approach','projectile'].includes(cue.type))return receiver;
 for(let j=index+1;j<events.length;j++){
  const e=events[j];
  if(['approach','projectile','return','action','turn','pass'].includes(e.type))break;
  if(e.actorId===cue.actorId&&['routed-packet','impact','evaded'].includes(e.type))return e.targetId;
  if(e.type==='siege-grid-block')return e.targetId;
  if(e.type==='intercept'&&e.targetId===receiver)receiver=e.actorId;
 }
 return receiver;
}

// Reserve space on the attacker's side. If another body occupies the
// contact lane, stay in formation and point the strike at the receiver.
export function contactSlot(from,to,others){
 const dir=Math.sign(from.x-to.x)||1;
 const x=to.x+dir*((from.width+to.width)/2+1);
 if(x<from.width/2||x>100-from.width/2||others.some(o=>Math.abs(o.x-x)<(from.width+o.width)/2))return null;
 return {x,bottom:to.bottom-2};
}
