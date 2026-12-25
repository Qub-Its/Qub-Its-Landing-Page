// Shared by the exercise files: queries on the active plan and the data each level starts with.
import {S,setFromTo,applySid,applyArr,isa,go} from '../engine.js'
import {CO} from '../navdb.js'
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
