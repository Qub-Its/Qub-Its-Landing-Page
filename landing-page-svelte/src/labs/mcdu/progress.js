// Exercise progress in localStorage: { <level id>: { done: tasks reached, solo: finished without hints or errors,
// own: finished without "Show me" or "Skip", aid: the run in progress used them, grade: best grade of a flight } }.
import { noteProgress } from '../shared/pilot/note.js'
const KEY='qubits.mcdu.progress.v1'
export function load(){ try{ const o=JSON.parse(localStorage.getItem(KEY)); return o&&typeof o==='object'&&!Array.isArray(o)?o:{} }catch{ return {} } }
export function save(all,id,done,{solo,own,aid=false,grade}={}){
  const b=all[id]||{}
  if(done<(b.done||0)) aid=aid||!!b.aid // a new run that is still behind: the one to resume is the old one
  all[id]={...b,done:Math.max(b.done||0,done),aid,...(solo?{solo:true}:{}),...(own?{own:true}:{}),...(grade!=null?{grade:Math.max(b.grade??0,grade)}:{})}
  try{ localStorage.setItem(KEY,JSON.stringify(all)) }catch{ /* private mode: progress lasts as long as the page */ }
  noteProgress()
}
