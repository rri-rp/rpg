// Work order #9: provisional Dec 17 RPG fixture values, working design locked Dec 24.
// No visual assets or canonical numeric calibration.
export const RIG_FIXTURE=Object.freeze({maxHp:110,maxShield:30,shieldRegen:6,initiative:9});
const action=(id,name,cost,target,description,extras={})=>({id,name,cost,target,description,...extras});
export const rigActions=Object.freeze([
 action('pulse-cannon','Pulse Cannon',0,'hostile','Three independent pulses; same target.',{d:3,mode:'projectile'}),
 action('breach-cannon','Breach Cannon',4,'foe','Heavy projectile; Primed: stronger, second target, initiative delay.',{d:24,mode:'projectile',module:'offense'}),
 action('boost-step','Boost Step',2,'foe','Approach and return; evade the next hostile direct single-target attack.',{d:4,mode:'melee',movement:true,module:'mobility'}),
 action('plate-guard','Plate Guard',3,'self','Personal temporary absorption; Primed: hostile direct break delays attacker.',{module:'defense'}),
 action('arc-cutter','Arc Cutter',3,'hostile','Extra shield-only or construct damage, then ordinary damage.',{d:12,mode:'direct',module:'engineering'}),
 action('full-circuit','Full Circuit',8,'self','Three subsequent Primed activations, then one Overheat activation.')
]);
export function moduleForecast(u,a){
 if(!a?.module)return null;
 const last=u.status.lastModule??null;
 const primed=!u.status.overheat&&(!!u.status.circuit||(last!==null&&last!==a.module));
 return {module:a.module,lastModule:last,primed};
}
export function initRig(u){u.shield=u.maxShield=RIG_FIXTURE.maxShield;u.incomingDamage=false;}
export function startRigTurn(u,emit){
 if(u.turns>0&&!u.incomingDamage){
  const amount=Math.min(u.maxShield-u.shield,RIG_FIXTURE.shieldRegen);
  if(amount>0){u.shield+=amount;emit('shield-regen',u,u,{amount});}
 }
 u.incomingDamage=false;
 if(u.status.evade){delete u.status.evade;emit('evade-expired',u,u);}
 if(u.status.plateGuard&&u.status.plateGuard.expiresAt<=u.turns+1){delete u.status.plateGuard;emit('plate-expired',u,u);}
}
export function endRigTurn(u,before,emit){
 if(before.circuit&&!--u.status.circuit){delete u.status.circuit;u.status.overheat=1;emit('overheat',u,u);}
 if(before.overheat){delete u.status.overheat;emit('overheat-end',u,u);}
}
export function resetRig(u){if(u.maxShield!==undefined){u.shield=0;delete u.incomingDamage;for(const key of ['lastModule','circuit','overheat','plateGuard','evade'])delete u.status[key];}}
