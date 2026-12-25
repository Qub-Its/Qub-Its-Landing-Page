// Exercise progress in localStorage: { <level id>: { done: tasks reached, solo: finished without hints or errors,
// grade: best grade of a flight } }.
const KEY='qubits.mcdu.progress.v1'
export function load(){ try{ const o=JSON.parse(localStorage.getItem(KEY)); return o&&typeof o==='object'&&!Array.isArray(o)?o:{} }catch{ return {} } }
export function save(all,id,done,solo,grade){ const b=all[id]||{}; all[id]={...b,done:Math.max(b.done||0,done),...(solo?{solo:true}:{}),...(grade!=null?{grade:Math.max(b.grade??0,grade)}:{})}; try{ localStorage.setItem(KEY,JSON.stringify(all)) }catch{ /* private mode: progress lasts as long as the page */ } }
