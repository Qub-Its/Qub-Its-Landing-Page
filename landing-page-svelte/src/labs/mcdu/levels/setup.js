// Shared by the exercise files: queries on the active plan and the data each level starts with.
import {S,setFromTo,applySid,applyArr,isa,go,setAir} from '../engine.js'
import {CO,APPRS} from '../navdb.js'
export {go}

export const has=id=>S.fpln.some(x=>x.t==='wpt'&&x.id===id)
export const idx=id=>S.fpln.findIndex(x=>x.t==='wpt'&&x.id===id)
export const wp=id=>S.fpln.find(x=>x.t==='wpt'&&x.id===id)
export const noDisco=()=>S.fpln.length>1&&!S.fpln.some(x=>x.t==='disco')
/** INIT A complete for MROC-KMIA; `route` loads the company route too. */
export function initA(route){ const i=S.init
  if(route){ setFromTo('MROC','KMIA',CO.MROCKMIA1.w); i.coRte='MROCKMIA1' } else setFromTo('MROC','KMIA')
  i.altn='KFLL'; i.flt='CRA450'; i.ci=35; i.crz=350; i.crzTemp=isa(350); i.irs=true }
export const dep=(rwy='07',sid='ESPO1A')=>applySid(rwy,sid)
export const arr=applyArr
export function fuel(block=9.5){ S.fuel.zfw=61.2; S.fuel.zfwcg=27.5; S.fuel.block=block }
export function takeoff(p={v1:142,vr:145,v2:149,flaps:1,ths:'UP0.8',flex:55}){ Object.assign(S.perf,p) }

/* Shared by the exercises in flight, the checks and the graded flights. */
export const holdAt=id=>{ const h=S.fpln[idx(id)+1]; return h?.t==='hold'?h:null }
/** True when the ILS tuned is the one of the approach in the plan. */
export const ilsOk=()=>{ const a=APPRS[S.init.to]?.find(x=>x.n===S.arr.appr); return !!a?.ident&&S.rad.ils?.id===a.ident }
export const windIs=v=>{ const [a,b]=v.split('/'); return S.perf.wind===`${a}°/${b.padStart(3,'0')}` }
/** In flight on the leg after `after`; does nothing when the plan no longer has that point. */
export const fly=o=>{ if(idx(o.after)>=0) setAir(o) }
export const p3=n=>String(n).padStart(3,'0')
/** Random weather report and takeoff card. */
export const atis=r=>({qnh:r.int(1003,1022),temp:r.int(18,33),wind:`${p3(r.int(70,130,10))}/${r.int(6,19)}`})
export const card=r=>{ const v1=r.int(128,144); return {v1,vr:v1+r.int(1,4),v2:v1+r.int(5,8),flaps:r.pick([1,2]),ths:r.pick(['UP0.6','UP1.2','DN0.3']),flex:r.int(44,60)} }
