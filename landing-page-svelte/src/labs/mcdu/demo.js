// Demonstrations of the exercises: a short text such as "INIT 'MROC/KMIA R1" becomes key presses. Pure (no DOM).
// Tokens: L1…R6 = line select key · 'TEXT = type TEXT · any key name (INIT, FPLN, RIGHT, CLR…) · and, worked out from the
// screen when their turn comes: @clear (empty the scratchpad), @L:FIX / @R:FIX (line select key of FIX on the F-PLN),
// @see:FIX (scroll to FIX), @disco (left key of the first discontinuity), @nodisco (delete it, if any), @pick:NAME (an item of a DEPARTURE, ARRIVAL or DIR TO list).
import {S,P,plan,lsk,key} from './engine.js'

export const parse=demo=>demo.trim().split(/\s+/).filter(Boolean)
const ch=c=>c===' '?'SP':c

function fplnLine(find,side){
  const list=S.page==='SECFPLN'?S.sec.fpln:plan(), i=list.findIndex(find); if(i<0) throw new Error('demo: not in the F-PLN')
  const now=S.page==='SECFPLN'?S.secScroll:S.scroll, out=S.page==='FPLN'||S.page==='SECFPLN'?[]:['FPLN'], max=list.length+1
  let s=now; while(i-s>4){ s++; out.push('UP') } while(s>i&&s>0){ s--; out.push('DOWN') }
  if(s>max) throw new Error('demo: scroll'); out.push(side+(i-s+1)); return out
}
/** Presses for one token, given the state now. */
export function expand(tok){
  if(tok[0]==="'") return [...tok.slice(1)].flatMap(c=>c==='-'?['+/-']:c==='+'?['+/-','+/-']:[ch(c)])
  if(tok==='@clear') return [...(S.msg?['CLR']:[]),...Array(S.scratch.length).fill('CLR')]
  if(tok==='@disco') return fplnLine(x=>x.t==='disco','L')
  if(tok.startsWith('@L:')||tok.startsWith('@R:')){ const id=tok.slice(3); return fplnLine(x=>x.t==='wpt'&&x.id===id,tok[1]) }
  if(tok.startsWith('@see:')) return fplnLine(x=>x.id===tok.slice(5),'L').slice(0,-1)
  if(tok==='@nodisco') return plan().some(x=>x.t==='disco')?['FPLN','CLR',...fplnLine(x=>x.t==='disco','L').filter(k=>k!=='FPLN')]:[]
  if(tok.startsWith('@pick:')){ const name=tok.slice(6).replace(/_/g,' '), pg=P[S.page]
    if(S.page==='DIRTO'){ const c=pg.cands(), i=c.indexOf(name); if(i<0) throw new Error('demo: '+name); const top=Math.min(i,Math.max(0,c.length-4)); return [...Array(Math.max(0,top-S.dirScroll)).fill('UP'),'L'+(2+i-top)] }
    const i=pg.list().findIndex(x=>(x.n||x.v)===name); if(i<0||i>3) throw new Error('demo: '+name+' is not on '+S.page); return ['L'+(2+i)] }
  return [tok]
}
export const press=k=>/^[LR][1-6]$/.test(k)?lsk(k):key(k)
/** Plays a whole demonstration at once. `each` runs after every press. */
export function play(demo,each){ for(const tok of parse(demo)) for(const k of expand(tok)){ press(k); each&&each(k) } }
