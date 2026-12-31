// The UI advances activations, not unit identities. Engine actions stay atomic;
// presentation may fail after a committed action, so recovery never replays it.
export function activation(s) {
 const actor=s.units.find(u=>u.id===s.activeId);
 return {round:s.round,id:s.activeId,turn:actor?.turns??null,outcome:s.outcome??null};
}
export function progressed(before,after) {
 return !!after.outcome || before.round!==after.round || before.id!==after.id || before.turn!==after.turn;
}
export async function driveEnemyCycle({current,alive,prepare,wait,snapshot,turn,accept,play,report}) {
 while(alive()&&!current().outcome&&current().units.find(u=>u.id===current().activeId)?.team==='enemy') {
  let phase='prepare',before=activation(current()),committed=false;
  try {
   prepare(); await wait(110); if(!alive())return;
   const prior=snapshot(),candidate=structuredClone(current());
   phase='engine';
   const result=turn(candidate);
   if(!result?.ok)throw new Error('Enemy action refused');
   if(!progressed(before,activation(candidate)))throw new Error('Enemy activation did not advance');
   accept(candidate); committed=true;
   phase='playback';
   await play(result.events,prior);
  } catch(error) {
   if(alive())report({phase,before,after:activation(current()),committed,
    lastEvent:current().events?.at(-1)?.type??null,error:String(error?.message??error)});
   return;
  }
 }
}
