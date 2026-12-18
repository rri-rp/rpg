// The presentation owns only asset keys, timing and visual feedback.
// engine.mjs is the sole authority for targets, effects, order, costs and results.
export const ROOT='./assets/';
export const ART={kika:'kika',grit:'grit',protocol:'protocol-support'};
export const MARKS={kika:10,grit:22,protocol:34,striker1:62,striker2:72,bulwark:83,mender:93};
export const HEIGHTS={kika:150,grit:185,protocol:165,striker1:160,striker2:160,bulwark:202,mender:145};
export const FX=['impact-burst','motion-swirl','pulse-ripple','chevron-light','chevron-drag','damping-ring','constriction-bands','flow-wave','open-field','speed-lines','grapple-lock','shield-pulse','heal-sparkle','deploy-ring'];
export const KIKA_ICONS={impulse:'impulse',bias:'bias',inertia:'inertia',borrow:'borrowed-motion',current:'current',open:'open-flow'};
export const actionFallback={combination:'impact-burst',square:'grapple-lock',clinch:'grapple-lock',pursuit:'speed-lines',overthrow:'impact-burst',redline:'open-field',pulse:'pulse-ripple',disruptor:'constriction-bands',patch:'heal-sparkle',guard:'shield-pulse',service:'deploy-ring',override:'heal-sparkle',strike:'impact-burst',rush:'speed-lines',power:'impact-burst',bash:'impact-burst',brace:'damping-ring',intercept:'shield-pulse','mender-pulse':'pulse-ripple',repair:'heal-sparkle',reinforce:'shield-pulse'};
export const iconPath=(id)=>KIKA_ICONS[id]?ROOT+'icons/kika-'+KIKA_ICONS[id]+'.svg':ROOT+'vfx/'+(actionFallback[id]||'impact-burst')+'.svg';
export const fxPath=k=>ROOT+'vfx/'+k+'.svg';
export const allAssets=[
 ...Object.values(ART).map(x=>ROOT+x+'.webp'),
 ...['bg-far','bg-mid','floor'].map(x=>ROOT+'environments/training-facility/'+x+'.svg'),
 ROOT+'loading/loading-screen.svg',
 ...Object.values(KIKA_ICONS).map(x=>ROOT+'icons/kika-'+x+'.svg'),
 ...FX.map(fxPath),
 ...['active-ring','target-ring','turn-chip'].map(x=>ROOT+'ui/'+x+'.svg')
];
export function unitArt(u){
 if(ART[u.id])return ROOT+ART[u.id]+'.webp';
 const b=u.id==='bulwark',m=u.id==='mender',w=b?1.18:m?.85:1;
 const torso=b?'M17 54L28 40H72L83 54L73 101H27Z':m?'M22 56Q50 35 78 56L70 101Q50 108 30 101Z':'M25 49H75L68 100H32Z';
 const fill=m?'#759b91':b?'#7e7686':'#8b6650';
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 170"><g stroke="#121a20" stroke-width="4" stroke-linejoin="round" transform="translate(${50-50*w} ${m?25:0}) scale(${w} ${m?.85:1})"><path fill="#32414e" d="M32 95h36v29l12 34H61l-12-32-10 32H21l6-33z"/><path fill="${fill}" d="M28 48l-17 12-4 37 15 8 12-40m39-17 16 12 4 37-15 8-11-40"/><path fill="${fill}" d="${torso}"/><path fill="#e6a564" d="M30 62h35l-4 8H33z"/><path fill="#3a4b59" d="M36 20h29l9 13-8 16H38l-11-12z"/><path fill="${m?'#c2ffdb':'#ffe1a9'}" d="M32 31h34l-5 7H36z"/><path fill="#c2b3a1" d="M39 74h22v16H39z"/><path stroke="#e5a969" d="M13 80l9 3m64-3-9 3"/></g></svg>`);
}
export function statusMarks(u){
 const s=u.status||{},a=[];
 if(s.light)a.push(['chevron-light','Light']);
 if(s.ini<0)a.push(['chevron-drag','Delayed initiative']);
 if(s.ini>0)a.push(['chevron-light','Next-round initiative']);
 if(s.protection)a.push(['damping-ring','Protection']);
 if(s.borrow)a.push(['constriction-bands','Movement specials restricted']);
 if(s.clinch)a.push(['grapple-lock','Clinch']);
 if(s.pursuit||s.commitment)a.push(['grapple-lock','Engaged']);
 if(s.taunt)a.push(['grapple-lock','Taunted']);
 if(s.regen)a.push(['heal-sparkle','Regeneration']);
 if(s.controlWard)a.push(['shield-pulse','Control ward']);
 if(s.stun)a.push(['impact-burst','Stunned']);
 if(s.redline)a.push(['open-field','Redline']);
 return a;
}
