// MCDU pages of the changes in flight: HOLD, WIND and STEP ALTS. engine.js adds them to P. Both modules import each other,
// so nothing here may use the engine while the module loads, only inside functions.
import {S,plan,stats,predict,fuelCalc,recMax,use,go,put,putR,putC,p3,hhmm,fmtAlt} from './engine.js'

/* ---------- HOLD ---------- */
const HOLD_TPH=2.4 // fuel flow in the hold, t/h
/** Length in NM of the straight part: as entered, or from the time at the speed over the ground of 220 kt at that altitude. */
export const holdNm=h=>h.nm??h.min*220*(1+h.alt/50000)/60
function computed(idx){
  const pl=plan(), alt=predict(pl)?.[idx]?.alt??(S.init.crz||100)*100
  return {at:pl[idx].id,crs:Math.round(stats(pl).rows[idx].crs??0)||360,turn:'R',min:alt>14000?1.5:1,nm:null,alt,comp:true}
}
const current=idx=>{ const h=plan()[idx+1]; if(h?.t!=='hold') return null; const {t,...d}=h; return d }
const draft=()=>S.hold.d||current(S.hold.idx)||computed(S.hold.idx)
const set=x=>{ S.hold.d={...draft(),...x,comp:false}; use() }
/** Latest time to leave the hold with the minimum fuel at destination, and the fuel on board then. */
export function lastExit(idx){
  const fc=fuelCalc(), r=stats(S.fpln).rows[idx]; if(!fc||fc.extra==null||!r) return null
  return {utc:r.utc+Math.max(0,fc.extra)/HOLD_TPH*60,fuel:fc.efobDest+(fc.trip-(S.air?r.burn*0.0056:0.4+r.burn*0.0058))-Math.max(0,fc.extra),none:fc.extra<=0}
}
const HOLD={name:'HOLD',
 help:{d:'Patrón de espera en un punto. El FMGC propone uno (COMPUTED) y tú lo ajustas a la autorización. Todo giro empieza en el punto; el curso es el de acercamiento.',
   L1:'INB CRS: curso de acercamiento al punto, 1–360. Ej.: 015.',L2:'TURN: sentido de los giros, L (izquierda) o R (derecha).',L3:'TIME/DIST: tiempo o longitud del tramo recto. Ej.: 1.5 (minutos) o /10 (millas).',
   R2:'REVERT TO COMPUTED: vuelve a los datos propuestos.',L5:'LAST EXIT: última hora para salir de la espera y llegar al destino con el combustible mínimo, y el combustible que quedará a bordo entonces.',
   L6:'←ERASE descarta los cambios; <RETURN vuelve al F-PLN.',R6:'INSERT*: pone la espera en el plan.'},
 render(){ const d=draft(), x=lastExit(S.hold.idx), nm=holdNm(d)
   putC(0,(d.comp?'COMPUTED ':'')+'HOLD AT '+d.at)
   put(1,0,'INB CRS','w',1); put(2,0,p3(d.crs)+'°','c',d.comp?1:0); put(3,0,'TURN','w',1); put(4,0,d.turn,'c',d.comp?1:0)
   put(5,0,'TIME/DIST','w',1); put(6,0,`${(d.min??nm/(220*(1+d.alt/50000)/60)).toFixed(1)}/${nm.toFixed(1)}`,'c',d.comp?1:0)
   if(!d.comp){ putR(3,'REVERT TO ','w',1); putR(4,'COMPUTED→') }
   putC(8,'LAST EXIT','w',1); put(9,6,'UTC','w',1); put(9,14,'FUEL','w',1); put(10,6,x?hhmm(x.utc):'----',x?(x.none?'a':'g'):'w'); put(10,14,x?x.fuel.toFixed(1):'--.-',x?(x.none?'a':'g'):'w')
   if(S.hold.d||!current(S.hold.idx)){ put(12,0,'←ERASE','a'); putR(12,'INSERT*','a') } else put(12,0,'<RETURN') },
 lsk:{
  L1(v){ if(!v) return; if(!/^\d{1,3}$/.test(v)) return 'FORMAT ERROR'; if(+v<1||+v>360) return 'ENTRY OUT OF RANGE'; set({crs:+v}) },
  L2(v){ if(!v) return; if(!/^[LR]$/.test(v)) return 'FORMAT ERROR'; set({turn:v}) },
  L3(v){ if(!v) return; const m=v.match(/^(?:(\d(?:\.\d)?)|\/(\d{1,2}(?:\.\d)?))$/); if(!m) return 'FORMAT ERROR'; if(m[1]?+m[1]<0.5:+m[2]<1||+m[2]>50) return 'ENTRY OUT OF RANGE'; set(m[1]?{min:+m[1],nm:null}:{min:null,nm:+m[2]}) },
  R2(){ if(!draft().comp) S.hold.d=computed(S.hold.idx) },
  L6(){ go('FPLN') },
  R6(){ const i=S.hold.idx, d=draft(); if(!S.hold.d&&current(i)) return; plan().splice(i+1,current(i)?1:0,{t:'hold',...d}); go('FPLN') }}}

/* ---------- WIND ---------- */
const PH=['CLB','CRZ','DES'], TITLE={CLB:'CLIMB WIND',CRZ:'CRUISE WIND',DES:'DESCENT WIND'}
const winds=()=>S.wind[S.windPh.toLowerCase()]
const windEntry=k=>v=>{ const l=winds(); if(!v) return; if(k>l.length) return 'NOT ALLOWED'
  if(v==='CLR'){ if(!l[k]) return 'NOT ALLOWED'; l.splice(k,1); use(); return }
  const m=v.match(/^(\d{1,3})\/(\d{1,3})\/(?:FL)?(\d{2,3})$/); if(!m) return 'FORMAT ERROR'; if(+m[1]>360||+m[2]>250||+m[3]>398) return 'ENTRY OUT OF RANGE'
  l[k]={dir:+m[1]||360,spd:+m[2],alt:m[3]*100}; use() }
const WIND={name:'WIND',
 help:{d:'Vientos previstos por fase y por nivel. El FMGC usa el del nivel más cercano para calcular la velocidad sobre el suelo, la hora y el combustible. En la página real también se pueden pedir por datalink.',
   L1:'Dirección, velocidad y nivel del viento. Ej.: 250/065/FL350. CLR lo borra.',L2:'Segundo viento, a otro nivel.',L3:'Tercer viento.',L4:'Cuarto viento.',
   R4:'PREV PHASE>: vientos de la fase anterior.',R5:'NEXT PHASE>: vientos de la fase siguiente.',L6:'<RETURN: vuelve a la página anterior.'},
 render(){ const l=winds(), i=PH.indexOf(S.windPh); putC(0,TITLE[S.windPh]); put(1,0,'TRU WIND/ALT','w',1)
   for(let k=0;k<Math.min(4,l.length+1);k++) put(2+2*k,0,l[k]?`${p3(l[k].dir)}°/${String(l[k].spd).padStart(3,'0')}/FL${l[k].alt/100}`:'[ ]°/[ ]/[   ]','c')
   if(i>0){ putR(7,'PREV ','w',1); putR(8,'PHASE>') } if(i<2){ putR(9,'NEXT ','w',1); putR(10,'PHASE>') } put(12,0,'<RETURN') },
 lsk:{L1:windEntry(0),L2:windEntry(1),L3:windEntry(2),L4:windEntry(3),R4(){ S.windPh=PH[Math.max(0,PH.indexOf(S.windPh)-1)] },R5(){ S.windPh=PH[Math.min(2,PH.indexOf(S.windPh)+1)] },L6:()=>go(S.windBack)}}

/* ---------- STEP ALTS ---------- */
/** Fuel (t) and time (min) saved by the steps, against staying at the cruise level. */
export function stepSaving(){ const on=fuelCalc(), keep=S.steps; S.steps=[]; const off=fuelCalc(); S.steps=keep; return on&&off?{fuel:off.trip-on.trip,min:off.tripMin-on.tripMin}:null }
const stepEntry=k=>v=>{ const l=S.steps; if(!v) return; if(k>l.length) return 'NOT ALLOWED'
  if(v==='CLR'){ if(!l[k]) return 'NOT ALLOWED'; l.splice(k,1); use(); return }
  const m=v.match(/^(?:FL)?(\d{2,3})\/([A-Z]{2,5})$/); if(!m) return 'FORMAT ERROR'; const fl=+m[1], pl=plan(), at=id=>pl.findIndex((x,i)=>i>0&&x.t==='wpt'&&!x.kind&&x.id===id), i=at(m[2]); if(i<0) return 'NOT ALLOWED'
  if(fl>398) return 'ENTRY OUT OF RANGE'; if(fl>recMax(fuelCalc())) return 'STEP ABOVE MAX FL'
  const next=[...l]; next[k]={alt:fl*100,at:m[2]}; next.sort((a,b)=>at(a.at)-at(b.at))
  if(next.some((q,n)=>q.alt<=(n?next[n-1].alt:S.init.crz*100)||(n&&q.at===next[n-1].at))) return 'NOT ALLOWED'
  S.steps=next; use() }
const STEPALTS={name:'STEP ALTS',
 help:{d:'Ascenso escalonado: hasta cuatro cambios de nivel en crucero. Al gastar combustible el avión pesa menos y rinde mejor más alto. Este entrenador solo admite pasos hacia arriba y en un punto del plan.',
   L1:'ALT/WPT: nivel y punto donde empieza a subir. Ej.: FL350/GUSKE. CLR lo borra.',L2:'Segundo cambio de nivel.',L3:'Tercer cambio de nivel.',L4:'Cuarto cambio de nivel.',R1:'SAVE: combustible y tiempo que ahorran los cambios frente a seguir al mismo nivel.',L6:'<RETURN: vuelve a VERT REV.'},
 render(){ const l=S.steps, s=l.length&&stepSaving(); put(0,1,'STEP ALTS'); put(0,11,'FROM','w',1); put(0,16,S.init.crz?'FL'+S.init.crz:'-----','g')
   put(1,1,'ALT/WPT','w',1); for(let k=0;k<Math.min(4,l.length+1);k++) put(2+2*k,0,l[k]?`${fmtAlt(l[k].alt)}/${l[k].at}`:'[   ]/[   ]','c')
   if(s){ const sg=n=>n<0?'-':''; putR(1,'SAVE FUEL/TIME','w',1); putR(2,`${sg(s.fuel)}${Math.abs(s.fuel).toFixed(1)}/${sg(s.min)}${hhmm(Math.abs(s.min))}`,s.fuel<0?'a':'g') } put(12,0,'<RETURN') },
 lsk:{L1:stepEntry(0),L2:stepEntry(1),L3:stepEntry(2),L4:stepEntry(3),L6:()=>go('VERTREV')}}

export const AIR_PAGES={HOLD,WIND,STEPALTS}
