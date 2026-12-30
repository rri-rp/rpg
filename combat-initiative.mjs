// Preserve strongest same-polarity modifiers until the next round snapshot.
// Keep numeric status.ini for existing UI and tests. Opposite polarities combine.
export function applyInitiativeModifier(u,delta){
 const st=u.status;
 if(!Number.isFinite(delta)||!delta)return;
 // Older fixtures set ini directly; preserve its sign if no component is tracked.
 const old=st.ini??0;
 const pos=st.iniBuff??Math.max(0,old);
 const neg=st.iniDebuff??Math.min(0,old);
 st.iniBuff=Math.max(pos,delta,0);
 st.iniDebuff=Math.min(neg,delta,0);
 st.ini=st.iniBuff+st.iniDebuff;
}
export function cleanseNegativeInitiative(u){
 const st=u.status,pos=st.iniBuff??Math.max(0,st.ini??0);
 delete st.iniDebuff;delete st.iniBuff;delete st.ini;
 if(pos){st.iniBuff=pos;st.ini=pos;}
}
export function clearInitiativeModifier(u){delete u.status.ini;delete u.status.iniBuff;delete u.status.iniDebuff;}
