// Pure MCDU model: state, pages, fuel and predictions, key and LSK dispatch. No DOM: the checks run it in Node.
// Page help is Spanish here; the English overrides are in i18n.js.
import {AP,WP,NAV,SIDS,APPRS,STARS,VIAS,AWYS,ILS_LIST,CO} from './navdb.js';

export function lookupFix(id){ if(WP[id]) return {lat:WP[id][0],lon:WP[id][1]}; if(NAV[id]) return {lat:NAV[id].lat,lon:NAV[id].lon}; return null; }
function mkWpt(id){ const f=lookupFix(id); return {t:'wpt',id,lat:f.lat,lon:f.lon}; }
function mkApt(id,kind){ const a=AP[id]; return {t:'wpt',id,kind,lat:a.lat,lon:a.lon}; }
function buildPlan(from,to,w){ return [mkApt(from,'orig'), ...(w? w.map(mkWpt):[{t:'disco'}]), mkApt(to,'dest')]; }
export const clone=o=>JSON.parse(JSON.stringify(o));

/* geo */
const rad=Math.PI/180;
export function dist(a,b){ const dLat=(b.lat-a.lat)*rad,dLon=(b.lon-a.lon)*rad; const h=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon/2)**2; return 2*3440.065*Math.asin(Math.sqrt(h)); }
export function brg(a,b){ const y=Math.sin((b.lon-a.lon)*rad)*Math.cos(b.lat*rad); const x=Math.cos(a.lat*rad)*Math.sin(b.lat*rad)-Math.sin(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos((b.lon-a.lon)*rad); return (Math.atan2(y,x)/rad+360)%360; }
function fmtLat(v){ const h=v>=0?'N':'S'; v=Math.abs(v); const d=Math.floor(v); return String(d).padStart(2,'0')+((v-d)*60).toFixed(1).padStart(4,'0')+h; }
function fmtLon(v){ const h=v>=0?'E':'W'; v=Math.abs(v); const d=Math.floor(v); return String(d).padStart(3,'0')+((v-d)*60).toFixed(1).padStart(4,'0')+h; }
const p3=n=>String(Math.round(n)%360||360).padStart(3,'0');
export function hhmm(min){ min=Math.round(min); min=((min%1440)+1440)%1440; return String(Math.floor(min/60)).padStart(2,'0')+String(min%60).padStart(2,'0'); }
export function isa(fl){ return Math.round(Math.max(-56.5,15-1.98*fl/10)); }

/* =========================================================
   STATE
   ========================================================= */
/** Live state and last event. Importers read them as live bindings; only this module assigns them. */
export let S, E={};
export function fresh(){ return {
  page:'MENU', scratch:'', msg:null, explain:false, brt:1,
  init:{coRte:null,from:null,to:null,altn:null,flt:null,ci:null,crz:null,crzTemp:null,tropo:36090,irs:false},
  fuel:{taxi:0.2,zfw:null,zfwcg:null,block:null,rsvPct:5.0},
  fpln:[], tmpy:null, scroll:0, latRevIdx:0,
  dep:{rwy:null,sid:null}, depSel:null, arr:{appr:null,star:null,via:null}, arrSel:null,
  air:null, spdLim:{clb:{spd:250,alt:10000},des:{spd:250,alt:10000}}, vertRevIdx:0, awy:null,
  dirSel:null, dirScroll:0,
  perf:{v1:null,vr:null,v2:null,flaps:null,ths:null,flex:null,transAlt:18000,thrRed:null,acc:null,engOut:null,ga:{thrRed:null,acc:null,engOut:null},qnh:null,temp:null,wind:null,transFl:180,vapp:null,mda:null,dh:null,ldg:'FULL'},
  rad:{vor1:null,vor2:null,crs1:null,crs2:null,ils:null,ilsCrs:null,ilsAuto:false,adf1:null,adf2:null},
  sec:null, secScroll:0, progTo:null
};}
S=fresh();
/** Back to a cold MCDU; `keep` overrides fields (explain mode, brightness). */
export function reset(keep={}){ S=Object.assign(fresh(),keep); E={}; }
export const snapshot=()=>clone(S);
export function restore(snap){ S=clone(snap); E={}; }
export const plan=()=>S.tmpy||S.fpln;
function use(){ S.scratch=''; }
export function go(p){ S.page=p; }

export function setFromTo(from,to,w){
  const i=S.init; i.from=from; i.to=to; i.coRte=null;
  S.fpln=buildPlan(from,to,w); S.tmpy=null; S.scroll=0;
  S.dep={rwy:null,sid:null}; S.arr={appr:null,star:null,via:null};
  setThrAlts(S.perf,from); setThrAlts(S.perf.ga,to);
  if(S.rad.ilsAuto){ S.rad.ils=null; S.rad.ilsCrs=null; S.rad.ilsAuto=false; }
}
/** Default thrust reduction, acceleration and engine-out altitudes: 1500 ft above the field, shown as altitudes (MSL). */
export const aal1500=id=>Math.round((AP[id].el+1500)/10)*10;
function setThrAlts(o,id){ o.thrRed=o.acc=o.engOut=aal1500(id); }
/** Present position: the origin on the ground, a point of the route in flight. */
export const ppos=()=>S.air||(S.init.from?AP[S.init.from]:null);
/** Puts the aircraft in flight on the leg that starts at `after`. */
export function setAir({after,frac=0.5,phase='CRZ',alt,utc,fob}){
  const i=S.fpln.findIndex(x=>x.id===after); S.fpln.splice(0,i); const a=S.fpln[0], b=S.fpln.slice(1).find(x=>x.t==='wpt');
  S.air={phase,utc,fob,alt:alt??S.init.crz*100,lat:a.lat+(b.lat-a.lat)*frac,lon:a.lon+(b.lon-a.lon)*frac}; S.scroll=0;
}
export function stats(pl){
  const air=S.air, t0=air?air.utc:14*60+15; let cum=0,prev=null;
  const rows=pl.map(x=>{ if(x.t!=='wpt') return null; let leg=0,crs=null; const first=!prev;
    if(prev){ const from=air&&prev===pl[0]?air:prev; leg=dist(from,x); crs=brg(from,x); cum+=leg; }
    const utc=first?(air?t0-dist(x,air)/450*60:14*60):t0+cum/450*60; prev=x; return {leg,crs,cum,utc}; });
  return {rows,total:cum};
}
/* Vertical predictions, a teaching approximation shared with the 3D map: climb 2.5 NM and descent 3 NM per 1000 ft.
   Constraints of the first half of the route act on the climb, the others on the descent. Returns null until there is a
   cruise level; otherwise one {alt,spd,miss,ph} per plan item. */
const CLB_NM=2.5, DES_NM=3, STEEP_NM=2.2, ALT_TOL=250;
export function cstrPhase(cum,total){ return S.air&&S.air.phase!=='CLB'?'DES':(cum<total/2?'CLB':'DES'); }
export function predict(pl){
  const st=stats(pl); if(!S.init.crz||!st.total) return null;
  const crz=S.init.crz*100, ix=pl.map((x,i)=>x.t==='wpt'?i:-1).filter(i=>i>=0), n=ix.length, last=pl[ix[n-1]];
  const ph=ix.map(i=>cstrPhase(st.rows[i].cum,st.total)), leg=k=>st.rows[ix[k]].leg, w=k=>pl[ix[k]];
  const clb=[], des=[]; let alt=S.air?S.air.alt:(AP[pl[0].id]?.el||0);
  for(let k=0;k<n;k++){ let cap=crz; for(let j=k;j<n;j++) if(ph[j]==='CLB'&&w(j).alt&&w(j).altT!=='+') cap=Math.min(cap,w(j).alt);
    if(k) alt=alt>cap?alt:Math.min(cap,alt+leg(k)/CLB_NM*1000); clb[k]=alt; }
  des[n-1]=AP[last.id]?.el||0;
  for(let k=n-2;k>=0;k--){ let a=Math.min(crz,des[k+1]+leg(k+1)/DES_NM*1000); const c=ph[k]==='DES'&&w(k).alt, steep=des[k+1]+leg(k+1)/STEEP_NM*1000;
    if(c){ if(w(k).altT!=='+'&&a>c) a=c; else if(w(k).altT!=='-'&&a<c) a=Math.min(c,steep); } des[k]=a; }
  const out=pl.map(()=>null);
  for(let k=0;k<n;k++){ const x=w(k), a=Math.round(Math.min(clb[k],des[k])/10)*10, inClb=ph[k]==='CLB', lim=inClb?S.spdLim.clb:S.spdLim.des;
    let spd=a>=28000?null:300; if(lim&&a<=lim.alt) spd=Math.min(spd??lim.spd,lim.spd);
    for(let j=0;j<n;j++) if(w(j).spd&&(ph[j]==='CLB'?j>=k&&inClb:j<=k&&!inClb)) spd=Math.min(spd??999,w(j).spd);
    const c=x.alt, miss=!!c&&((x.altT!=='-'&&a<c-ALT_TOL)||(x.altT!=='+'&&a>c+ALT_TOL));
    out[ix[k]]={alt:a,spd:spd??'.78',miss,ph:ph[k]}; }
  return out;
}
export function fuelCalc(){
  const i=S.init,f=S.fuel; if(!i.from||!i.to||!S.fpln.length) return null;
  const air=S.air, d=stats(S.fpln).total; const trip=air?d*0.0056:0.4+d*0.0058, tripMin=air?d/450*60+8:d/450*60+25;
  const rsv=trip*f.rsvPct/100;
  let altn=0,altnMin=0; if(i.altn){ const ad=dist(AP[i.to],AP[i.altn]); altn=0.4+ad*0.006; altnMin=ad/300*60+12; }
  const final=1.1; const r={d,trip,tripMin,rsv,altn,altnMin,final,minDest:altn+final};
  if(air){ r.efobDest=air.fob-trip; r.efobAltn=r.efobDest-altn; r.extra=r.efobDest-r.minDest; r.extraMin=r.extra/2.4*60; if(f.zfw!=null){ r.tow=f.zfw+air.fob; r.lw=r.tow-trip; } return r; }
  if(f.block!=null){ r.extra=f.block-f.taxi-trip-rsv-altn-final; r.extraMin=r.extra/2.4*60; r.efobDest=f.block-f.taxi-trip; r.efobAltn=r.efobDest-altn; }
  if(f.block!=null&&f.zfw!=null){ r.tow=f.zfw+f.block-f.taxi; r.lw=r.tow-trip; }
  return r;
}
export function fmtAlt(a){ return a>=S.perf.transAlt? 'FL'+String(Math.round(a/100)).padStart(3,'0') : String(a); }

/* =========================================================
   SCREEN BUILDER
   ========================================================= */
export const BX='□';
export let SC;
export function blank(){ SC=Array.from({length:14},()=>Array.from({length:24},()=>({c:' ',k:'w',s:0}))); }
export function put(r,c,t,k='w',s=0){ t=String(t); for(let i=0;i<t.length;i++){ const x=c+i; if(x>=0&&x<24) SC[r][x]={c:t[i],k,s}; } }
function putR(r,t,k='w',s=0){ put(r,24-String(t).length,t,k,s); }
function putC(r,t,k='w',s=0){ put(r,Math.floor((24-String(t).length)/2),t,k,s); }
const NA='NOT AVAILABLE';

/* =========================================================
   PAGES
   ========================================================= */
export const P={};

P.MENU={name:'MCDU MENU',
 help:{d:'Menú principal del MCDU. Elige qué sistema de la aeronave usa esta pantalla. El FMGC (Flight Management & Guidance Computer) es el que se usa para planificar el vuelo.',
   L1:'<FMGC: entra al computador de gestión de vuelo (abre A/C STATUS).',L2:'<ATSU: comunicaciones datalink (no simulado).',L3:'<AIDS: monitoreo de datos del avión (no simulado).',L4:'<CFDS: sistema de mantenimiento (no simulado).'},
 render(){ putC(0,'MCDU MENU'); put(2,0,'<FMGC','g'); put(4,0,'<ATSU'); put(6,0,'<AIDS'); put(8,0,'<CFDS'); putC(11,'SELECT DESIRED SYSTEM','w',1); },
 lsk:{L1:()=>go('ACSTATUS'),L2:()=>NA,L3:()=>NA,L4:()=>NA}};

P.ACSTATUS={name:'A/C STATUS',
 help:{d:'Estado de la aeronave: modelo, motores y base de datos de navegación. Antes de cada vuelo se comprueba que la base de datos activa esté vigente (ciclo AIRAC de 28 días).',
   L1:'ENG: modelo de motor instalado.',L2:'ACTIVE DATA BASE: fechas de validez e identificador de la base de datos activa.',L3:'SECOND DATA BASE: base de datos de respaldo. En el avión real se intercambia en tierra.',L5:'CHG CODE: código de mantenimiento para cambiar parámetros (no simulado).',L6:'IDLE/PERF: factores de degradación del motor que usan las predicciones de combustible.'},
 render(){ putC(0,'A320-214'); put(1,0,'ENG','w',1); put(2,0,'CFM56-5B4','g');
   put(3,0,'ACTIVE DATA BASE','w',1); put(4,0,'25SEP-22OCT','c'); putR(4,'AB49170001','g');
   put(5,0,'SECOND DATA BASE','w',1); put(6,0,'28AUG-24SEP','c',1);
   put(9,0,'CHG CODE','w',1); put(10,0,'[  ]','c'); put(11,0,'IDLE/PERF','w',1); put(12,0,'+0.0/+0.0','g'); },
 lsk:{L3:()=> 'NOT ALLOWED',L5:v=>v?'NOT ALLOWED':undefined}};

P.DATA={name:'DATA INDEX',
 help:{d:'Índice de datos: monitores de posición y sensores, estado del avión y aeropuertos cercanos.',
   L1:'POSITION MONITOR: compara la posición de cada FMGC, GPS e IRS.',L2:'IRS MONITOR: estado de las tres unidades inerciales (ALIGN / NAV).',L3:'GPS MONITOR (no simulado).',L4:'A/C STATUS: modelo de avión y base de datos.',L5:'CLOSEST AIRPORTS: los 4 aeropuertos más cercanos con rumbo y distancia.',L6:'EQUITIME POINT (no simulado).',R1:'STORED WAYPOINTS (no simulado).'},
 render(){ putC(0,'DATA INDEX'); put(1,1,'POSITION','w',1); put(2,0,'<MONITOR'); put(3,1,'IRS','w',1); put(4,0,'<MONITOR'); put(5,1,'GPS','w',1); put(6,0,'<MONITOR');
   put(8,0,'<A/C STATUS'); put(9,1,'CLOSEST','w',1); put(10,0,'<AIRPORTS'); put(11,1,'EQUITIME','w',1); put(12,0,'<POINT'); putR(1,'STORED ','w',1); putR(2,'WAYPOINTS>'); },
 lsk:{L1:()=>go('POSMON'),L2:()=>go('IRSMON'),L3:()=>NA,L4:()=>go('ACSTATUS'),L5:()=>go('CLOSEST'),L6:()=>NA,R1:()=>NA}};

P.POSMON={name:'POSITION MONITOR',
 help:{d:'Posición calculada por cada fuente. En tierra todas parten de la referencia del aeropuerto de origen.',L6:'←FREEZE: congela la lectura (no simulado).'},
 render(){ putC(0,'POSITION MONITOR'); const a=ppos(); const pos=a? fmtLat(a.lat)+'/'+fmtLon(a.lon):'----.--/-----.--';
   [['FMGC1',2],['FMGC2',4],['GPIRS',6],['MIX IRS',8]].forEach(([n,r])=>{ put(r,0,n); putR(r,pos,a?'g':'w',r===8?0:0); });
   put(9,0,'IRS1   IRS2   IRS3','w',1); const st=S.init.irs?'NAV':'ALIGN'; put(10,0,(st.padEnd(7)+st.padEnd(7)+st),'g'); put(12,0,'←FREEZE'); },
 lsk:{L6:()=>NA}};

P.IRSMON={name:'IRS MONITOR',
 help:{d:'Estado de las tres unidades de referencia inercial. ALIGN = alineando; NAV = listas para navegar.',L1:'IRS1: detalle de la unidad (no simulado).',L2:'IRS2',L3:'IRS3'},
 render(){ putC(0,'IRS MONITOR'); ['IRS1','IRS2','IRS3'].forEach((n,i)=>{ put(1+2*i,1,S.init.irs?'NAV':(S.init.from?'ALIGN 6':'ALIGN'),'g',1); put(2+2*i,0,'<'+n); }); },
 lsk:{L1:()=>NA,L2:()=>NA,L3:()=>NA}};

P.CLOSEST={name:'CLOSEST AIRPORTS',
 help:{d:'Los cuatro aeropuertos más cercanos a la posición actual, con rumbo verdadero y distancia. Útil para planificar un desvío.',L1:'Aeropuerto más cercano.',L2:'Segundo más cercano.',L3:'Tercero.',L4:'Cuarto.'},
 render(){ putC(0,'CLOSEST AIRPORTS'); const ref=ppos()||AP.MROC;
   const list=Object.entries(AP).map(([id,a])=>({id,d:dist(ref,a),b:brg(ref,a)})).sort((x,y)=>x.d-y.d).slice(0,4);
   put(1,7,'BRG','w',1); put(1,14,'DIST','w',1);
   list.forEach((x,i)=>{ const r=2+2*i; put(r,0,x.id); put(r,6,(x.d<1?'---':p3(x.b))+'°','g'); put(r,13,String(Math.round(x.d)).padStart(4)+'NM','g'); }); }};

P.INITA={name:'INIT A',
 help:{d:'Primera página de la preparación del vuelo. Los recuadros ámbar son obligatorios. Con las flechas ← → pasas a INIT B.',
   L1:'CO RTE: ruta de compañía. Ej.: MROCKMIA1 carga origen, destino y todos los waypoints.',R1:'FROM/TO: origen/destino en código OACI. Ej.: MROC/KMIA. Crea un plan con una discontinuidad entre ambos.',
   L2:'ALTN: aeropuerto alterno. Ej.: KFLL.',R2:'INIT REQUEST: pide los datos de inicialización por datalink (no simulado).',
   L3:'FLT NBR: número de vuelo, hasta 8 caracteres. Ej.: CRA450.',R3:'IRS INIT>: página para alinear las unidades inerciales.',
   L4:'LAT: latitud del origen; es la referencia para alinear los IRS.',R4:'LONG: longitud del origen.',
   L5:'COST INDEX: 0–999. Bajo = ahorra combustible; alto = vuela más rápido.',
   L6:'CRZ FL/TEMP: nivel de crucero y temperatura. Ej.: 350 o FL350/-54. Sin temperatura se usa la ISA.',R6:'TROPO: altitud de la tropopausa en pies (36090 por defecto).'},
 render(){ const i=S.init, has=!!i.from;
   putC(0,'INIT'); put(0,20,'←→','w');
   put(1,1,'CO RTE','w',1); putR(1,'FROM/TO  ','w',1);
   put(2,0,i.coRte||BX.repeat(10),i.coRte?'c':'a'); putR(2,has?`${i.from}/${i.to}`:'□□□□/□□□□',has?'c':'a');
   put(3,0,'ALTN/CO RTE','w',1); putR(3,'INIT ','a',1);
   put(4,0,(i.altn||'----')+'/----------',i.altn?'c':(has?'c':'w')); putR(4,'REQUEST*','a');
   put(5,0,'FLT NBR','w',1);
   put(6,0,i.flt||BX.repeat(8),i.flt?'c':'a'); putR(6,'IRS INIT>');
   put(7,1,'LAT','w',1); putR(7,'LONG  ','w',1);
   if(has){ put(8,0,fmtLat(AP[i.from].lat),'c'); putR(8,fmtLon(AP[i.from].lon),'c'); } else { put(8,0,'----.-'); putR(8,'-----.-'); }
   put(9,0,'COST INDEX','w',1); putR(9,'WIND/TEMP ','w',1);
   put(10,0,i.ci!=null?String(i.ci):(has?BX.repeat(3):'---'),i.ci!=null?'c':(has?'a':'w')); putR(10,'WIND>');
   put(11,0,'CRZ FL/TEMP','w',1); putR(11,'TROPO','w',1);
   if(i.crz) put(12,0,`FL${String(i.crz).padStart(3,'0')}/${i.crzTemp}°`,'c'); else put(12,0,has?'□□□□□/□□□°':'-----/---°',has?'a':'w');
   putR(12,String(i.tropo),'c'); },
 slew(){ if(S.air) return 'NOT ALLOWED'; go('INITB'); },
 lsk:{
  L1(v){ if(!v) return; if(v==='CLR') return 'NOT ALLOWED'; const r=CO[v]; if(!r) return 'NOT IN DATABASE'; setFromTo(r.from,r.to,r.w); S.init.coRte=v; use(); },
  R1(v){ if(!v) return; if(v==='CLR') return 'NOT ALLOWED'; const m=v.match(/^([A-Z]{4})\/([A-Z]{4})$/); if(!m) return 'FORMAT ERROR'; if(!AP[m[1]]||!AP[m[2]]) return 'NOT IN DATABASE'; if(m[1]===m[2]) return 'NOT ALLOWED'; setFromTo(m[1],m[2]); use(); },
  L2(v){ if(!v) return; if(v==='CLR'){ S.init.altn=null; use(); return; } if(!S.init.to) return 'NOT ALLOWED'; const id=v.split('/')[0]; if(!/^[A-Z]{4}$/.test(id)) return 'FORMAT ERROR'; if(!AP[id]) return 'NOT IN DATABASE'; S.init.altn=id; use(); },
  R2:()=>NA,
  L3(v){ if(!v) return; if(v==='CLR'){ S.init.flt=null; use(); return; } if(!/^[A-Z0-9]{1,8}$/.test(v)) return 'FORMAT ERROR'; S.init.flt=v; use(); },
  R3:()=>go('IRSINIT'),
  L5(v){ if(!v) return; if(!/^\d{1,4}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n>999) return 'ENTRY OUT OF RANGE'; S.init.ci=n; use(); },
  R5:()=>NA,
  L6(v){ if(!v) return; if(v==='CLR') return 'NOT ALLOWED'; const m=v.match(/^(?:FL)?(\d{2,3})?(?:\/([+-]?\d{1,2}))?$/); if(!m||(!m[1]&&m[2]==null)) return 'FORMAT ERROR';
    if(m[1]){ const fl=+m[1]; if(fl<10||fl>398) return 'ENTRY OUT OF RANGE'; S.init.crz=fl; S.init.crzTemp=isa(fl); }
    if(m[2]!=null){ if(!S.init.crz) return 'NOT ALLOWED'; S.init.crzTemp=+m[2]; } use(); },
  R6(v){ if(!v) return; if(!/^\d{4,5}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n<10000||n>60000) return 'ENTRY OUT OF RANGE'; S.init.tropo=n; use(); }
 }};

P.IRSINIT={name:'IRS INIT',
 help:{d:'Alineación de las tres unidades inerciales (IRS) con la posición de referencia del aeropuerto de origen. Necesita FROM/TO en INIT A.',
   L1:'LAT: latitud de referencia.',R1:'LONG: longitud de referencia.',L2:'REFERENCE: aeropuerto usado como referencia.',R2:'GPS POSITION: posición GPS para comparar.',L6:'<RETURN: vuelve a INIT A.',R6:'ALIGN IRS→: confirma la posición y alinea los IRS.'},
 render(){ const i=S.init,a=i.from&&AP[i.from];
   putC(0,'IRS INIT'); put(1,1,'LAT','w',1); putR(1,'LONG  ','w',1);
   if(a){ put(2,0,fmtLat(a.lat),'c'); putR(2,fmtLon(a.lon),'c'); } else { put(2,0,'----.-'); putR(2,'-----.-'); }
   put(3,0,'REFERENCE','w',1); putR(3,'GPS POSITION','w',1);
   put(4,0,a?i.from+'/GATE':'----','g'); putR(4,a?fmtLat(a.lat+0.0006).slice(0,5)+'/'+fmtLon(a.lon).slice(0,6):'-----/------','g',1);
   ['IRS1','IRS2','IRS3'].forEach((n,k)=>put(6+k,1,n+(i.irs?'  ALIGNED':(a?'  ALIGN ON REF':'  -----')),i.irs?'g':'w',1));
   put(12,0,'<RETURN'); if(a&&!i.irs) putR(12,'ALIGN IRS→','a'); if(i.irs) putR(12,'IRS ALIGNED','g',1); },
 lsk:{L6:()=>go('INITA'),R6(){ if(!S.init.from) return 'NOT ALLOWED'; S.init.irs=true; }}};

P.INITB={name:'INIT B',
 help:{d:'Pesos y combustible. Con ZFW y BLOCK el FMGC calcula viaje, reservas, pesos de despegue y aterrizaje y combustible extra. Con ← → vuelves a INIT A.',
   L1:'TAXI: combustible de rodaje en toneladas (0.2 por defecto).',R1:'ZFW/ZFWCG: peso sin combustible (t) y su centro de gravedad (%MAC). Ej.: 61.2/27.5.',
   L2:'TRIP/TIME: combustible y tiempo de viaje calculados.',R2:'BLOCK: combustible total a bordo antes del rodaje (t). Ej.: 9.5.',
   L3:'RTE RSV/%: reserva de ruta. Cambia el porcentaje escribiendo /5.0.',L4:'ALTN/TIME: combustible y tiempo hasta el alterno.',R4:'TOW/LW: pesos estimados de despegue y aterrizaje.',
   L5:'FINAL/TIME: reserva final (30 min).',R5:'TRIP WIND: componente media de viento (no editable aquí).',L6:'EXTRA/TIME: combustible sobrante tras todas las reservas.',R6:'MIN DEST FOB: combustible mínimo al llegar (alterno + final).'},
 render(){ const f=S.fuel, fc=fuelCalc();
   putC(0,'INIT'); put(0,20,'←→','w');
   put(1,0,'TAXI','w',1); putR(1,'ZFW/ZFWCG','w',1);
   put(2,0,f.taxi.toFixed(1),'c'); putR(2,f.zfw!=null?`${f.zfw.toFixed(1)}/${f.zfwcg!=null?f.zfwcg.toFixed(1):'--.-'}`:'□□.□/□□.□',f.zfw!=null?'c':'a');
   put(3,0,'TRIP/TIME','w',1); putR(3,'BLOCK','w',1);
   put(4,0,fc?`${fc.trip.toFixed(1)}/${hhmm(fc.tripMin)}`:'---.-/----',fc?'g':'w'); putR(4,f.block!=null?f.block.toFixed(1):'□□.□',f.block!=null?'c':'a');
   put(5,0,'RTE RSV/%','w',1);
   put(6,0,fc?fc.rsv.toFixed(1):'---.-',fc?'g':'w'); put(6,fc?String(fc.rsv.toFixed(1)).length:5,'/'+f.rsvPct.toFixed(1),'c');
   put(7,0,'ALTN/TIME','w',1); putR(7,'TOW/LW','w',1);
   put(8,0,fc&&S.init.altn?`${fc.altn.toFixed(1)}/${hhmm(fc.altnMin)}`:'---.-/----',fc&&S.init.altn?'g':'w'); putR(8,fc&&fc.tow!=null?`${fc.tow.toFixed(1)}/${fc.lw.toFixed(1)}`:'---.-/---.-',fc&&fc.tow!=null?'g':'w');
   put(9,0,'FINAL/TIME','w',1); putR(9,'TRIP WIND','w',1);
   put(10,0,'1.1/0030','c'); putR(10,'HD000','c');
   put(11,0,'EXTRA/TIME','w',1); putR(11,'MIN DEST FOB','w',1);
   if(fc&&fc.extra!=null) put(12,0,`${fc.extra.toFixed(1)}/${fc.extra>0?hhmm(fc.extraMin):'0000'}`,fc.extra<0?'a':'g'); else put(12,0,'---.-/----');
   putR(12,fc?fc.minDest.toFixed(1):'---.-',fc?'c':'w'); },
 slew(){ go('INITA'); },
 lsk:{
  L1(v){ if(!v) return; if(!/^\d(\.\d)?$/.test(v)) return 'FORMAT ERROR'; S.fuel.taxi=+v; use(); },
  R1(v){ if(!v) return; if(v==='CLR') return 'NOT ALLOWED'; const m=v.match(/^(\d{1,2}(?:\.\d)?)?(?:\/(\d{1,2}(?:\.\d)?))?$/); if(!m||(!m[1]&&!m[2])) return 'FORMAT ERROR';
    if(m[1]&&(+m[1]<35||+m[1]>62.5)) return 'ENTRY OUT OF RANGE'; if(m[2]&&(+m[2]<8||+m[2]>50)) return 'ENTRY OUT OF RANGE';
    if(!m[1]&&S.fuel.zfw==null) return 'NOT ALLOWED';
    if(m[1]) S.fuel.zfw=+m[1]; if(m[2]) S.fuel.zfwcg=+m[2]; use(); },
  R2(v){ if(!v) return; if(v==='CLR') return 'NOT ALLOWED'; if(!/^\d{1,2}(\.\d)?$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n<1||n>19) return 'ENTRY OUT OF RANGE'; S.fuel.block=n; use(); },
  L3(v){ if(!v) return; const m=v.match(/^\/(\d{1,2}(?:\.\d)?)$/); if(!m) return 'FORMAT ERROR'; if(+m[1]>15) return 'ENTRY OUT OF RANGE'; S.fuel.rsvPct=+m[1]; use(); }
 }};

/* ---------- F-PLN ---------- */
function fplnItems(pl){ return [...pl,{t:'end'},{t:'noaltn'}]; }
function renderPlan(pl,opts){
  const tmp=opts.tmp, sec=opts.sec, scroll=opts.scroll;
  const st=stats(pl), items=fplnItems(pl), pred=predict(pl);
  const active=pl.findIndex((x,i)=>i>0&&x.t==='wpt');
  if(tmp) put(0,0,'TMPY','y'); else if(sec) put(0,0,'SEC','w');
  put(0,tmp||sec?5:1,'FROM','w',1);
  if(S.init.flt) putR(0,S.init.flt+' ');
  for(let k=1;k<=5;k++){
    const idx=scroll+k-1, it=items[idx], lr=2*k-1, dr=2*k; if(!it) continue;
    if(k===1&&scroll===0){ put(lr,9,'TIME','w',1); put(lr,16,'SPD/ALT','w',1); }
    if(it.t==='disco'){ put(dr,0,'---F-PLN DISCONTINUITY--'); continue; }
    if(it.t==='end'){ put(dr,0,'------END OF F-PLN------'); continue; }
    if(it.t==='noaltn'){ put(dr,0,'-----NO ALTN F-PLN------'); continue; }
    const r=st.rows[idx];
    if(!(k===1&&scroll===0)&&r&&r.crs!=null){ put(lr,1,'C'+p3(r.crs)+'°','g',1); putR(lr,Math.round(r.leg)+'NM  ','g',1); }
    const col= tmp?'y':(sec?'w':(idx===active?'w':'g'));
    let name=it.id; if(it.kind==='orig'&&S.dep.rwy&&!sec) name+=S.dep.rwy; if(it.kind==='dest'&&S.arr.appr&&!sec) name+=(APPRS[it.id]||[]).find(a=>a.n===S.arr.appr)?.rwy||'';
    put(dr,0,name,col);
    if(S.init.from) put(dr,8,hhmm(r.utc),tmp?'y':'g',1);
    let spd='---', alt; const pr=pred&&!it.kind?pred[idx]:null, star=pr&&it.alt?1:0;
    if(it.kind==='orig') alt=String(AP[it.id]?.el ?? '-----');
    else if(it.kind==='dest') alt=String(AP[it.id]?.el ?? '-----');
    else alt=pr?fmtAlt(pr.alt):it.alt?fmtAlt(it.alt):'-----';
    if(pr) spd=String(pr.spd); else if(it.spd) spd=String(it.spd);
    put(dr,13,(it.spd?'*':' ')+spd.padStart(3),it.spd?'m':(tmp?'y':'g'),it.spd?0:1);
    put(dr,17,'/',tmp?'y':'w');
    put(dr,18,alt.padStart(6),it.alt&&!pr?'m':(tmp?'y':'g'),it.alt?0:1);
    if(star) put(dr,18,'*',pr.miss?'a':'m');
  }
  if(tmp){ put(12,0,'←ERASE','a'); putR(12,'INSERT*','a'); return; }
  const dest=pl.find(x=>x.kind==='dest');
  put(11,0,'DEST','w',1); put(11,8,'TIME','w',1); put(11,14,'DIST','w',1); putR(11,'EFOB','w',1);
  if(dest){ const fc=fuelCalc(); const dr=st.rows[pl.indexOf(dest)];
    let dn=dest.id; if(S.arr.appr&&!sec) dn+=(APPRS[dest.id]||[]).find(a=>a.n===S.arr.appr)?.rwy||'';
    put(12,0,dn); put(12,8,hhmm(dr.utc),'g'); put(12,14,String(Math.round(st.total)).padStart(4),'g'); putR(12,fc&&fc.efobDest!=null?fc.efobDest.toFixed(1):'--.-','g'); }
  else { put(12,0,'----'); put(12,8,'----'); put(12,14,'----'); putR(12,'--.-'); }
}
function collapseDiscos(t){ for(let i=t.length-2;i>=0;i--){ if(t[i].t==='disco'&&t[i+1].t==='disco') t.splice(i,1); } }
function insertTmpy(){ S.fpln=S.tmpy; S.tmpy=null; const d=S.fpln.find(x=>x.kind==='dest'); if(d&&d.id!==S.init.to){ S.init.to=d.id; setThrAlts(S.perf.ga,d.id); if(S.init.altn===d.id) S.init.altn=null; } }

function fplnLeft(k){ return v=>{
  const pl=plan(), idx=S.scroll+k-1, it=fplnItems(pl)[idx]; if(!it) return;
  if(!v){ if(it.t==='wpt'){ S.latRevIdx=idx; go('LATREV'); } return; }
  if(it.t==='end'||it.t==='noaltn') return 'NOT ALLOWED';
  if(v==='CLR'){
    if(it.t==='wpt'&&(it.kind==='orig'||it.kind==='dest')) return 'NOT ALLOWED';
    pl.splice(idx,1); collapseDiscos(pl); use(); return;
  }
  if(idx===0) return 'NOT ALLOWED';
  if(!/^[A-Z]{2,5}$/.test(v)) return 'FORMAT ERROR';
  if(!lookupFix(v)) return 'NOT IN DATABASE';
  const t=S.tmpy||clone(S.fpln);
  const j=t.findIndex((x,i)=>i>=idx&&x.t==='wpt'&&x.id===v);
  if(j===idx) return 'NOT ALLOWED';
  if(j>idx) t.splice(idx,j-idx);
  else if(t[idx].t==='disco') t.splice(idx,0,mkWpt(v));
  else t.splice(idx,0,mkWpt(v),{t:'disco'});
  collapseDiscos(t); S.tmpy=t; use();
};}
function parseAlt(t){ const m=t.match(/^([+-])?(FL)?(\d{1,5})$/); if(!m) return 'FORMAT ERROR'; const n=+m[3], a=m[2]||n<=410?n*100:n;
  return a<1000||a>39800?'ENTRY OUT OF RANGE':{alt:Math.round(a/10)*10,altT:m[1]||''}; }
function parseSpd(t){ if(!/^\d{3}$/.test(t)) return 'FORMAT ERROR'; const n=+t; return n<100||n>350?'ENTRY OUT OF RANGE':{spd:n}; }
function parseConstraint(v){
  const m=v.match(/^([^/]*)\/?([^/]*)$/); if(!m||(!m[1]&&!m[2])||(m[2]&&!v.includes('/'))) return 'FORMAT ERROR';
  const r={}; for(const part of [m[1]&&parseSpd(m[1]),m[2]&&parseAlt(m[2])]){ if(typeof part==='string'&&part) return part; Object.assign(r,part||{}); }
  return r;
}
function fplnRight(k){ return v=>{
  const pl=plan(), idx=S.scroll+k-1, it=pl[idx]; if(!it||it.t!=='wpt') return;
  if(it.kind||(S.air&&idx===0)) return v?'NOT ALLOWED':undefined;
  if(!v){ S.vertRevIdx=idx; go('VERTREV'); return; }
  if(v==='CLR'){ delete it.spd; delete it.alt; delete it.altT; use(); return; }
  const r=parseConstraint(v); if(typeof r==='string') return r;
  Object.assign(it,r); use();
};}
const fmtLim=l=>l?`${l.spd}/${l.alt>=S.perf.transAlt?'FL'+l.alt/100:l.alt}`:'---/-----';
P.VERTREV={name:'VERT REV',
 help:{d:'Revisión vertical de un waypoint: límite de velocidad de la fase y restricciones de velocidad y altitud. Se abre con el LSK derecho en el F-PLN, con el scratchpad vacío. El asterisco es magenta si la restricción se cumplirá y ámbar si no.',
   L2:'CLB o DES SPD LIM: límite de velocidad por debajo de una altitud. Ej.: 280/10000. CLR lo quita.',L3:'SPD CSTR: velocidad máxima en este punto. Ej.: 250. CLR la borra.',
   R3:'ALT CSTR: altitud en este punto. FL240 = a ese nivel, +FL240 = a ese nivel o por encima, -FL240 = a ese nivel o por debajo. CLR la borra.',L6:'<RETURN: vuelve al F-PLN.'},
 render(){ const pl=plan(), it=pl[S.vertRevIdx]; if(!it){ go('FPLN'); return P.FPLN.render(); }
   const st=stats(pl), pr=predict(pl)?.[S.vertRevIdx], ph=cstrPhase(st.rows[S.vertRevIdx].cum,st.total), lim=ph==='CLB'?S.spdLim.clb:S.spdLim.des;
   put(0,0,'VERT REV','w'); put(0,9,'AT','w',1); put(0,12,it.id,'g');
   put(1,1,'PREDICTED','w',1); put(2,0,pr?`${pr.spd}/${fmtAlt(pr.alt)}`:'---/-----',pr?'g':'w');
   put(3,1,ph+' SPD LIM','w',1); put(4,0,fmtLim(lim),'c');
   put(5,1,'SPD CSTR','w',1); putR(5,'ALT CSTR ','w',1);
   put(6,0,it.spd?(pr?'*':'')+it.spd:'[ ]',it.spd?'m':'c');
   const a=it.alt?(it.altT||'')+fmtAlt(it.alt):'[    ]'; putR(6,a,it.alt?'m':'c'); if(it.alt&&pr) put(6,23-a.length,'*',pr.miss?'a':'m');
   if(pr&&pr.miss) putR(7,'CSTR MISSED','a',1);
   put(12,0,'<RETURN'); },
 lsk:{
  L2(v){ if(!v) return; const pl=plan(), st=stats(pl), key=cstrPhase(st.rows[S.vertRevIdx].cum,st.total)==='CLB'?'clb':'des';
    if(v==='CLR'){ S.spdLim[key]=null; use(); return; } const r=parseConstraint(v); if(typeof r==='string') return r; if(!r.spd||!r.alt||r.altT) return 'FORMAT ERROR'; S.spdLim[key]={spd:r.spd,alt:r.alt}; use(); },
  L3(v){ const it=plan()[S.vertRevIdx]; if(!v) return; if(v==='CLR'){ delete it.spd; use(); return; } const r=parseSpd(v.replace(/\/$/,'')); if(typeof r==='string') return r; it.spd=r.spd; use(); },
  R3(v){ const it=plan()[S.vertRevIdx]; if(!v) return; if(v==='CLR'){ delete it.alt; delete it.altT; use(); return; } const r=parseAlt(v.replace(/^\//,'')); if(typeof r==='string') return r; Object.assign(it,r); use(); },
  L6:()=>go('FPLN')}};
P.FPLN={name:'F-PLN',
 help:{d:'Plan de vuelo activo: waypoint, hora UTC estimada y velocidad/altitud. ↑ muestra puntos más adelante y ↓ regresa. Las líneas amarillas son un plan temporal (TMPY) que se confirma con INSERT*.',
   L1:'LSK izquierdo vacío: abre la revisión lateral (LAT REV) del punto. Con un identificador: lo inserta en esa posición. Con CLR: borra el punto o la discontinuidad.',
   L2:'Igual que L1, para la segunda línea visible.',L3:'Igual que L1, para la tercera línea visible.',L4:'Igual que L1, para la cuarta línea visible.',L5:'Igual que L1, para la quinta línea visible.',
   R1:'LSK derecho vacío: abre la revisión vertical (VERT REV). Con datos: 250/ = velocidad, /FL240 o /5000 = altitud, 250/FL100 = ambas, /+FL240 = a FL240 o por encima. CLR las borra.',R2:'Restricción de velocidad/altitud de la segunda línea.',R3:'Restricción de la tercera línea.',R4:'Restricción de la cuarta línea.',R5:'Restricción de la quinta línea.',
   L6:'Línea de destino (hora, distancia total, combustible estimado). Abre la LAT REV del destino. Con TMPY: ←ERASE descarta los cambios.',R6:'Con TMPY: INSERT* activa el plan temporal.'},
 render(){ renderPlan(plan(),{tmp:!!S.tmpy,scroll:S.scroll}); },
 scroll(d){ const n=fplnItems(plan()).length; S.scroll=Math.max(0,Math.min(n-1,S.scroll+d)); },
 lsk:{L1:fplnLeft(1),L2:fplnLeft(2),L3:fplnLeft(3),L4:fplnLeft(4),L5:fplnLeft(5),R1:fplnRight(1),R2:fplnRight(2),R3:fplnRight(3),R4:fplnRight(4),R5:fplnRight(5),
  L6(){ if(S.tmpy){ S.tmpy=null; return; } const i=S.fpln.findIndex(x=>x.kind==='dest'); if(i>=0){ S.latRevIdx=i; go('LATREV'); } },
  R6(){ if(S.tmpy) insertTmpy(); }}};

P.LATREV={name:'LAT REV',
 help:{d:'Revisión lateral de un waypoint: salidas, llegadas, insertar el siguiente punto o cambiar el destino. Se abre con el LSK izquierdo en el F-PLN.',
   L1:'<DEPARTURE (en el origen) o <ARRIVAL (en el destino): pistas, SID y aproximaciones.',L3:'<HOLD: patrón de espera (no simulado).',
   R2:'NEXT WPT: inserta un waypoint justo después de este. Crea un plan TMPY.',R3:'NEW DEST: cambia el destino a partir de este punto. Crea un plan TMPY.',R5:'AIRWAYS>: carga un tramo de ruta por aerovías desde este punto.',L6:'<RETURN: vuelve al F-PLN.'},
 render(){ const it=plan()[S.latRevIdx]; if(!it){ go('FPLN'); return P.FPLN.render(); }
   put(0,0,'LAT REV','w'); put(0,8,'FROM','w',1); put(0,13,it.id,'g');
   put(1,2,fmtLat(it.lat)+'/'+fmtLon(it.lon),'g',1);
   if(it.kind==='orig') put(2,0,'<DEPARTURE'); else if(it.kind==='dest') put(2,0,'<ARRIVAL'); else put(6,0,'<HOLD');
   if(it.kind!=='dest'){ putR(3,'NEXT WPT  ','w',1); putR(4,'[      ]','c'); putR(5,'NEW DEST','w',1); putR(6,'[   ]','c'); }
   if(awyOk(it)) putR(10,'AIRWAYS>');
   put(12,0,'<RETURN'); },
 lsk:{
  L1(){ const it=plan()[S.latRevIdx]; if(it.kind==='orig'){ S.depSel={rwy:S.dep.rwy,sid:S.dep.sid,mode:'rwy'}; go('DEP'); } else if(it.kind==='dest'){ S.arrSel={...S.arr,mode:'appr'}; go('ARR'); } },
  L3(){ const it=plan()[S.latRevIdx]; if(it.kind!=='orig'&&it.kind!=='dest') return NA; },
  R2(v){ const idx=S.latRevIdx, it=plan()[idx]; if(!v||it.kind==='dest') return; if(!/^[A-Z]{2,5}$/.test(v)) return 'FORMAT ERROR'; if(!lookupFix(v)) return 'NOT IN DATABASE';
    const t=S.tmpy||clone(S.fpln); const j=t.findIndex((x,i)=>i>idx&&x.t==='wpt'&&x.id===v);
    if(j===idx+1) return 'NOT ALLOWED';
    if(j>idx) t.splice(idx+1,j-idx-1); else { t.splice(idx+1,0,mkWpt(v)); const nx=t[idx+2]; if(nx&&nx.t!=='disco') t.splice(idx+2,0,{t:'disco'}); }
    collapseDiscos(t); S.tmpy=t; use(); go('FPLN'); },
  R3(v){ const idx=S.latRevIdx, it=plan()[idx]; if(!v||it.kind==='dest') return; if(!/^[A-Z]{4}$/.test(v)) return 'FORMAT ERROR'; if(!AP[v]) return 'NOT IN DATABASE';
    const t=S.tmpy||clone(S.fpln); t.splice(idx+1); t.push({t:'disco'},mkApt(v,'dest')); S.tmpy=t; S.arr={appr:null,star:null,via:null}; use(); go('FPLN'); },
  R5(){ if(awyOk(plan()[S.latRevIdx])){ S.awy={idx:S.latRevIdx,rows:[]}; go('AIRWAYS'); } },
  L6:()=>go('FPLN')
 }};
const awyOk=it=>!it.kind&&!!WP[it.id];

/* ---------- AIRWAYS ---------- */
const awyStart=k=>k?S.awy.rows[k-1]?.to:plan()[S.awy.idx].id;
function awyVia(k){ return v=>{ const rows=S.awy.rows; if(!v) return; if(k>rows.length) return 'NOT ALLOWED';
  if(v==='CLR'){ rows.splice(k); use(); return; } const awy=AWYS[v]; if(!awy) return /^[A-Z]{1,2}\d{1,4}$/.test(v)?'NOT IN DATABASE':'FORMAT ERROR';
  const prev=rows[k-1];
  if(prev&&!prev.to){ const x=AWYS[prev.via].find(id=>awy.includes(id)&&id!==awyStart(k-1)); if(!x) return 'AWY/WPT MISMATCH'; prev.to=x; }
  if(!awy.includes(awyStart(k))) return 'AWY/WPT MISMATCH'; rows.splice(k); rows.push({via:v,to:null}); use(); };}
function awyTo(k){ return v=>{ const r=S.awy.rows[k]; if(!v) return; if(!r) return 'NOT ALLOWED'; if(v==='CLR'){ r.to=null; S.awy.rows.splice(k+1); use(); return; }
  if(!lookupFix(v)) return 'NOT IN DATABASE'; if(!AWYS[r.via].includes(v)) return 'AWY/WPT MISMATCH'; if(v===awyStart(k)) return 'NOT ALLOWED'; r.to=v; S.awy.rows.splice(k+1); use(); };}
/** Fixes flown along airway `via` from `a` (left out) to `b`. */
export function awyFixes(via,a,b){ const w=AWYS[via], i=w.indexOf(a), j=w.indexOf(b); return j>i?w.slice(i+1,j+1):w.slice(j,i).reverse(); }
P.AIRWAYS={name:'AIRWAYS',
 help:{d:'Carga un tramo de ruta por aerovías a partir del waypoint revisado. En cada línea va la aerovía a la izquierda y el punto donde la dejas a la derecha. Si escribes la siguiente aerovía sin punto de salida, se usa el cruce entre las dos.',
   L1:'VIA: identificador de la aerovía. Ej.: UR640.',R1:'TO: punto donde se deja la aerovía. Ej.: GUSKE.',L2:'Segunda aerovía. Debe pasar por el punto donde dejas la anterior.',R2:'Punto donde se deja la segunda aerovía.',
   L3:'Tercera aerovía.',R3:'Punto de salida de la tercera.',L4:'Cuarta aerovía.',R4:'Punto de salida de la cuarta.',L5:'Quinta aerovía.',R5:'Punto de salida de la quinta.',
   L6:'←ERASE descarta lo escrito; <RETURN vuelve al F-PLN.',R6:'INSERT*: lleva los puntos al plan temporal (TMPY).'},
 render(){ const {rows,idx}=S.awy; put(0,0,'AIRWAYS'); put(0,9,'FROM','w',1); put(0,14,plan()[idx]?.id||'','g');
   for(let k=0;k<Math.min(5,rows.length+1);k++){ const r=rows[k]; put(1+2*k,1,'VIA','w',1); putR(1+2*k,'TO ','w',1); put(2+2*k,0,r?r.via:'[   ]','c'); if(r) putR(2+2*k,r.to||'[   ]','c'); }
   if(rows.length){ put(12,0,'←ERASE','a'); putR(12,'INSERT*','a'); } else put(12,0,'<RETURN'); },
 lsk:{L1:awyVia(0),L2:awyVia(1),L3:awyVia(2),L4:awyVia(3),L5:awyVia(4),R1:awyTo(0),R2:awyTo(1),R3:awyTo(2),R4:awyTo(3),R5:awyTo(4),
  L6(){ if(S.awy.rows.length) S.awy.rows=[]; else go('FPLN'); },
  R6(){ const {rows,idx}=S.awy; if(!rows.length) return; if(rows.some(r=>!r.to)) return 'NOT ALLOWED';
    const t=clone(plan()), ids=rows.flatMap((r,k)=>awyFixes(r.via,awyStart(k),r.to)), end=ids[ids.length-1], j=t.findIndex((x,i)=>i>idx&&x.t==='wpt'&&x.id===end);
    t.splice(idx+1,j>idx?j-idx:0,...ids.map(mkWpt)); const nx=t[idx+1+ids.length]; if(!(j>idx)&&nx&&nx.t!=='disco') t.splice(idx+1+ids.length,0,{t:'disco'});
    collapseDiscos(t); S.tmpy=t; go('FPLN'); }}};

/* ---------- DEPARTURE / ARRIVAL ---------- */
export function applySid(rwy,sid){
  const t=S.fpln; for(let i=t.length-1;i>=0;i--) if(t[i].sid) t.splice(i,1);
  S.dep={rwy,sid};
  const s=(SIDS[t[0].id]||[]).find(x=>x.n===sid);
  if(s){ const ins=s.w.map(id=>Object.assign(mkWpt(id),{sid:true})); t.splice(1,0,...ins); const end=ins.length, last=s.w[s.w.length-1];
    const j=t.findIndex((x,i)=>i>end&&x.t==='wpt'&&x.id===last);
    if(j>end){ t.splice(end+1,j-end); delete t[end].sid; } // shared with the route: it stays if the SID changes
     else if(t[end+1]&&t[end+1].t!=='disco') t.splice(end+1,0,{t:'disco'}); }
  collapseDiscos(t);
}
P.DEP={name:'DEPARTURES',
 help:{d:'Salidas desde el aeropuerto de origen. Primero eliges la pista y luego la SID (salida instrumental). La selección queda en amarillo hasta pulsar INSERT*.',
   L1:'Muestra pista / SID seleccionadas. Púlsalo para volver a la lista de pistas.',L2:'Elige el elemento de esta línea (pista o SID).',L3:'Elige el elemento de esta línea.',L4:'Elige el elemento de esta línea.',L5:'Elige el elemento de esta línea.',
   L6:'←ERASE descarta la selección; <RETURN vuelve al F-PLN.',R6:'INSERT*: inserta la pista y la SID en el plan activo.'},
 list(){ const o=S.fpln[0]?.id; const d=S.depSel; if(d.mode==='rwy') return (AP[o]?.rwys||[]).map(([r,l])=>({k:'rwy',v:r,info:l+'M'})); return [...(SIDS[o]||[]).filter(s=>s.rwy===d.rwy).map(s=>({k:'sid',v:s.n,info:s.w.join(' ')})),{k:'sid',v:'NO SID',info:''}]; },
 render(){ const o=S.fpln[0]; if(!o||o.kind!=='orig'){ go('FPLN'); return P.FPLN.render(); } const d=S.depSel, changed=d.rwy!==S.dep.rwy||d.sid!==S.dep.sid;
   put(0,0,'DEPARTURES','w'); put(0,11,'FROM','w',1); put(0,16,o.id,'g');
   put(1,1,'RWY','w',1); put(1,8,'SID','w',1); put(1,16,'TRANS','w',1);
   put(2,0,d.rwy||'---',changed&&d.rwy?'y':(d.rwy?'g':'w')); put(2,7,d.sid||'------',changed&&d.sid?'y':(d.sid?'g':'w')); put(2,16,'------');
   put(3,0,d.mode==='rwy'?'AVAILABLE RUNWAYS':'AVAILABLE SIDS','w',1);
   this.list().slice(0,4).forEach((x,i)=>{ const r=4+2*i; put(r,0,'←'+x.v,'c'); if(x.info) put(r,9,x.info,'g',1); });
   if(changed){ put(12,0,'←ERASE','a'); putR(12,'INSERT*','a'); } else put(12,0,'<RETURN'); },
 lsk:{
  L1(){ S.depSel.mode='rwy'; },
  L2(){ return P.DEP.pick(0); },L3(){ return P.DEP.pick(1); },L4(){ return P.DEP.pick(2); },L5(){ return P.DEP.pick(3); },
  L6(){ const d=S.depSel; if(d.rwy!==S.dep.rwy||d.sid!==S.dep.sid) S.depSel={rwy:S.dep.rwy,sid:S.dep.sid,mode:'rwy'}; else go('FPLN'); },
  R6(){ const d=S.depSel; if(d.rwy===S.dep.rwy&&d.sid===S.dep.sid) return; if(!d.rwy) return 'NOT ALLOWED'; const p=S.perf, stale=S.dep.rwy&&S.dep.rwy!==d.rwy&&(p.v1||p.vr||p.v2);
   applySid(d.rwy,d.sid==='NO SID'?null:d.sid); S.dep.sid=d.sid; go('FPLN'); S.scroll=0;
   if(stale){ p.v1=p.vr=p.v2=null; return {t:'CHECK TAKEOFF DATA',c:'a'}; } }
 },
 pick(i){ const x=this.list()[i]; if(!x) return; const d=S.depSel; if(x.k==='rwy'){ d.rwy=x.v; d.sid=null; d.mode='sid'; } else d.sid=x.v; }};

/** Loads approach, arrival and via into the active plan. Without a via, a discontinuity separates the arrival from the approach. */
export function applyArr(appr,star=null,via=null){
  const t=S.fpln, dest=t.find(x=>x.kind==='dest'), a=(APPRS[dest.id]||[]).find(x=>x.n===appr); S.arr={appr,star,via};
  const had=t.some(x=>x.arr); for(let i=t.length-1;i>=0;i--) if(t[i].arr) t.splice(i,1);
  const st=(STARS[dest.id]||[]).find(x=>x.n===star), vi=(VIAS[dest.id]||[]).find(x=>x.n===via), seg=[];
  const add=p=>p.w.forEach(id=>{ if(seg[seg.length-1]?.id!==id) seg.push(Object.assign(mkWpt(id),{arr:true},p.c?.[id])); });
  if(st) add(st); if(vi) add(vi); else if(st) seg.push({t:'disco',arr:true});
  const end=t.length-1, j=seg.length?t.findIndex((x,i)=>i>0&&x.t==='wpt'&&x.id===seg[0].id):-1;
  if(j>0){ delete seg[0].arr; t.splice(j,end-j,...seg); } // the shared fix belongs to the route: it stays if the arrival changes
  else if(seg.length) t.splice(end,0,...(t[end-1].t==='disco'?[]:[{t:'disco'}]),...seg);
  else if(had&&t[end-1].t!=='disco') t.splice(end,0,{t:'disco'});
  collapseDiscos(t);
  if(a&&a.ident&&(S.rad.ilsAuto||!S.rad.ils)){ S.rad.ils={id:a.ident,f:a.f}; S.rad.ilsCrs=a.crs; S.rad.ilsAuto=true; }
  else if(a&&!a.ident&&S.rad.ilsAuto){ S.rad.ils=null; S.rad.ilsCrs=null; S.rad.ilsAuto=false; }
}
P.ARR={name:'ARRIVAL',
 help:{d:'Llegada al destino, en tres pasos: aproximación, STAR (llegada) y VIA (unión entre ambas). Si es un ILS, su frecuencia y curso se sintonizan solos en RAD NAV (texto pequeño = automático).',
   L1:'Aproximación, vía y STAR seleccionadas. Púlsalo para volver a la lista de aproximaciones.',L2:'Elige el elemento de esta línea.',L3:'Elige el elemento de esta línea.',L4:'Elige el elemento de esta línea.',L5:'Elige el elemento de esta línea.',
   L6:'←ERASE descarta la selección; <RETURN vuelve al F-PLN.',R6:'INSERT*: activa la llegada en el plan. Puedes insertar solo la aproximación.'},
 list(){ const d=S.fpln.find(x=>x.kind==='dest'), s=S.arrSel; if(!d) return []; const A=APPRS[d.id]||[]; if(!s||s.mode==='appr') return A;
   const rwy=A.find(a=>a.n===s.appr)?.rwy, db=s.mode==='star'?STARS:VIAS; return [...(db[d.id]||[]).filter(x=>x.rwys.includes(rwy)),{n:s.mode==='star'?'NO STAR':'NO VIA',none:true}]; },
 changed(){ const s=S.arrSel, a=S.arr; return s.appr!==a.appr||(s.star||null)!==(a.star||null)||(s.via||null)!==(a.via||null); },
 render(){ const d=S.fpln.find(x=>x.kind==='dest'); if(!d){ go('FPLN'); return P.FPLN.render(); } const s=S.arrSel, changed=this.changed(), col=k=>s[k]?(s[k]!==S.arr[k]?'y':'g'):'w';
   put(0,0,'ARRIVAL','w'); put(0,8,'TO','w',1); put(0,11,d.id,'g');
   put(1,1,'APPR','w',1); put(1,10,'VIA','w',1); put(1,18,'STAR','w',1);
   put(2,0,s.appr||'------',col('appr')); put(2,9,s.via||'------',col('via')); putR(2,s.star||'------',col('star'));
   put(3,0,s.mode==='appr'?'APPROACHES':s.mode==='star'?'AVAILABLE STARS':'APPR VIAS','w',1);
   const L=this.list(); if(!L.length) put(4,0,'NONE','w');
   L.slice(0,4).forEach((x,i)=>{ const r=4+2*i; put(r,0,'←'+x.n,'c'); if(x.w) put(r,8,x.w.map(w=>w.slice(0,5)).join(' ').slice(0,16),'g',1); else if(x.f) put(r,10,x.f+' '+p3(x.crs)+'°','g',1); else if(!x.none) put(r,10,'GNSS','g',1); });
   if(changed){ put(12,0,'←ERASE','a'); putR(12,'INSERT*','a'); } else put(12,0,'<RETURN'); },
 lsk:{L1(){ S.arrSel.mode='appr'; },L2(){ return P.ARR.pick(0); },L3(){ return P.ARR.pick(1); },L4(){ return P.ARR.pick(2); },L5(){ return P.ARR.pick(3); },
  L6(){ if(P.ARR.changed()) S.arrSel={...S.arr,mode:'appr'}; else go('FPLN'); },
  R6(){ const s=S.arrSel; if(!s.appr||!P.ARR.changed()) return; applyArr(s.appr,s.star||null,s.via||null); go('FPLN'); }},
 pick(i){ const x=this.list()[i], s=S.arrSel; if(!x) return;
   if(s.mode==='appr'){ if(s.appr!==x.n){ s.appr=x.n; s.star=null; s.via=null; } s.mode='star'; }
   else if(s.mode==='star'){ s.star=x.none?null:x.n; s.mode='via'; }
   else s.via=x.none?null:x.n; }};

/* ---------- DIR TO ---------- */
function dirCands(){ return S.fpln.filter((x,i)=>i>0&&x.t==='wpt'&&x.kind!=='tp').map(x=>x.id); }
export function directTo(id){
  const pl=S.fpln; const tp={t:'wpt',id:'T-P',kind:'tp',lat:(S.air||pl[0]).lat,lon:(S.air||pl[0]).lon};
  const j=pl.findIndex((x,i)=>i>0&&x.t==='wpt'&&x.id===id);
  if(j>0) S.fpln=[tp,...pl.slice(j)];
  else { const act=pl.findIndex((x,i)=>i>0&&x.t==='wpt'); S.fpln=[tp,mkWpt(id),{t:'disco'},...pl.slice(act)]; }
  S.tmpy=null; S.dirSel=null; S.scroll=0; go('FPLN');
}
P.DIRTO={cands:()=>dirCands(),name:'DIR TO',
 help:{d:'Directo a un punto: elimina los waypoints intermedios y crea un punto de viraje (T-P) en la posición actual. Útil cuando ATC autoriza un directo.',
   L1:'WAYPOINT: escribe un identificador del plan o de la base de datos.',L2:'Elige este waypoint del plan. ↑ ↓ desplazan la lista.',L3:'Elige este waypoint.',L4:'Elige este waypoint.',L5:'Elige este waypoint.',
   L6:'←ERASE: cancela la selección.',R6:'INSERT*: ejecuta el directo.'},
 render(){ putC(0,'DIR TO'); put(1,0,'WAYPOINT','w',1);
   put(2,0,S.dirSel?S.dirSel:'[     ]',S.dirSel?'y':'c');
   if(!S.fpln.length){ put(4,0,'NO F-PLN','w'); return; }
   put(3,0,'F-PLN WPTS','w',1);
   dirCands().slice(S.dirScroll,S.dirScroll+4).forEach((id,i)=>{ put(4+2*i,0,'←','w'); put(4+2*i,1,id,'g'); });
   if(S.dirSel){ put(12,0,'←ERASE','a'); putR(12,'INSERT*','a'); } },
 scroll(d){ const n=dirCands().length; S.dirScroll=Math.max(0,Math.min(Math.max(0,n-4),S.dirScroll+d)); },
 lsk:{
  L1(v){ if(!v) return; if(!S.fpln.length) return 'NOT ALLOWED'; if(!/^[A-Z]{2,5}$/.test(v)) return 'FORMAT ERROR'; if(!dirCands().includes(v)&&!lookupFix(v)) return 'NOT IN DATABASE'; S.dirSel=v; use(); },
  L2(){ return P.DIRTO.pick(0); },L3(){ return P.DIRTO.pick(1); },L4(){ return P.DIRTO.pick(2); },L5(){ return P.DIRTO.pick(3); },
  L6(){ S.dirSel=null; },
  R6(){ if(S.dirSel) directTo(S.dirSel); }},
 pick(i){ const id=dirCands()[S.dirScroll+i]; if(id) S.dirSel=id; }};

/* ---------- PERF ---------- */
function speedsFSO(){ const fc=fuelCalc(); if(!fc||fc.tow==null) return null; const O=Math.round(140+fc.tow); return {F:O-65,S:O-25,O}; }
function vEntry(field){ return v=>{ if(!v) return; if(v==='CLR'){ S.perf[field]=null; use(); return; } if(!/^\d{3}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n<90||n>200) return 'ENTRY OUT OF RANGE'; S.perf[field]=n; use(); const p=S.perf; if(p.v1&&p.vr&&p.v2&&!(p.v1<=p.vr&&p.vr<=p.v2)) return {t:'V1/VR/V2 DISAGREE',c:'a'}; }; }
function altEntry(field,lo,hi){ return v=>{ if(!v) return; if(!/^\d{3,5}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n<lo||n>hi) return 'ENTRY OUT OF RANGE'; S.perf[field]=n; use(); }; }
/** THR RED/ACC (two fields) or a single altitude: at least 400 ft above the airport. */
function thrEntry(obj,apt,one){ return v=>{ if(!v) return; const id=apt(); if(!id) return 'NOT ALLOWED'; const m=one?v.match(/^(\d{3,5})$/):v.match(/^(\d{3,5})?(?:\/(\d{3,5}))?$/); if(!m||(!m[1]&&!m[2])) return 'FORMAT ERROR';
  const lo=AP[id].el+400; if([m[1],m[2]].some(x=>x&&(+x<lo||+x>AP[id].el+9000))) return 'ENTRY OUT OF RANGE';
  const o=obj(); if(one) o[one]=+m[1]; else { if(m[1]) o.thrRed=+m[1]; if(m[2]) o.acc=+m[2]; } use(); };}
P.PERF_TO={name:'PERF TAKE OFF',
 help:{d:'Datos de despegue. V1, VR y V2 son obligatorios (ámbar). F, S y O (verde, al centro) son las velocidades de retracción de flaps, de slats y la de mejor planeo; aparecen cuando INIT B está completo.',
   L1:'V1: velocidad de decisión (kt). Ej.: 142.',L2:'VR: velocidad de rotación (kt).',L3:'V2: velocidad de seguridad al despegue. Debe cumplirse V1 ≤ VR ≤ V2.',
   R1:'RWY: pista de despegue elegida en DEPARTURE.',R3:'FLAPS/THS: flaps (1–3) y ajuste del estabilizador. Ej.: 1/UP0.8 o 2/DN0.5.',
   L4:'TRANS ALT: altitud de transición (al pasarla se ajusta 1013 hPa).',R4:'FLEX TO TEMP: temperatura asumida para despegue con empuje reducido. Ej.: 55.',
   L5:'THR RED/ACC: altitudes de reducción de empuje y de aceleración. Son altitudes sobre el nivel del mar: 1500 ft sobre San José (3021 ft) son 4520. Ej.: 4520/4520.',R5:'ENG OUT ACC: altitud de aceleración con un motor fallado.',R6:'NEXT PHASE>: página de ascenso (CLB).'},
 render(){ const p=S.perf, f=speedsFSO();
   putC(0,'TAKE OFF','g');
   put(1,0,'V1','w',1); put(1,8,'FLP RETR','w',1); putR(1,'RWY','w',1);
   put(2,0,p.v1?String(p.v1):BX.repeat(3),p.v1?'c':'a'); put(2,9,f?'F='+f.F:'F=---','g'); putR(2,S.dep.rwy||'--','g');
   put(3,0,'VR','w',1); put(3,8,'SLT RETR','w',1);
   put(4,0,p.vr?String(p.vr):BX.repeat(3),p.vr?'c':'a'); put(4,9,f?'S='+f.S:'S=---','g');
   put(5,0,'V2','w',1); put(5,9,'CLEAN','w',1); putR(5,'FLAPS/THS','w',1);
   put(6,0,p.v2?String(p.v2):BX.repeat(3),p.v2?'c':'a'); put(6,9,f?'O='+f.O:'O=---','g'); putR(6,p.flaps?`${p.flaps}/${p.ths||'[   ]'}`:'[ ]/[   ]','c');
   put(7,0,'TRANS ALT','w',1); putR(7,'FLEX TO TEMP','w',1);
   put(8,0,String(p.transAlt),'c'); putR(8,p.flex!=null?p.flex+'°':'[ ]°','c');
   put(9,0,'THR RED/ACC','w',1); putR(9,'ENG OUT ACC','w',1);
   put(10,0,`${p.thrRed??'-----'}/${p.acc??'-----'}`,p.acc?'c':'w'); putR(10,String(p.engOut??'-----'),p.engOut?'c':'w');
   putR(11,'NEXT ','w',1); putR(12,'PHASE>'); },
 lsk:{L1:vEntry('v1'),L2:vEntry('vr'),L3:vEntry('v2'),
  R3(v){ if(!v) return; if(v==='CLR'){ S.perf.flaps=null; S.perf.ths=null; use(); return; }
    const m=v.match(/^([0-9])?(?:\/(?:(UP|DN)(\d\.\d)|(\d\.\d)(UP|DN)))?$/); if(!m||(!m[1]&&!m[2]&&!m[4])) return 'FORMAT ERROR';
    if(m[1]&&(+m[1]<1||+m[1]>3)) return 'ENTRY OUT OF RANGE';
    const dir=m[2]||m[5], val=m[3]||m[4]; if(val&&+val>2.5) return 'ENTRY OUT OF RANGE';
    if(m[1]) S.perf.flaps=+m[1]; if(dir) S.perf.ths=dir+val; if(!S.perf.flaps) return 'NOT ALLOWED'; use(); },
  L4:altEntry('transAlt',1000,39000),
  R4(v){ if(!v) return; if(v==='CLR'){ S.perf.flex=null; use(); return; } if(!/^[+-]?\d{1,2}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n<0||n>75) return 'ENTRY OUT OF RANGE'; S.perf.flex=n; use(); },
  L5:thrEntry(()=>S.perf,()=>S.init.from),
  R5:thrEntry(()=>S.perf,()=>S.init.from,'engOut'),
  R6:()=>go('PERF_CLB')}};

function phasePage(id,title,managed,prev,next,extra){
  return {name:'PERF '+title,
   help:Object.assign({d:`Fase de ${({CLB:'ascenso',CRZ:'crucero',DES:'descenso'})[title]}: modo de velocidad ECON (según el cost index) y velocidad administrada por el FMGC.`,
     L1:'ACT MODE: modo de velocidad activo (ECON).',L2:'CI: cost index ingresado en INIT A.',L3:'MANAGED: velocidad/Mach administrada.',L4:'SELECTED: velocidad preseleccionada (no simulado).',L6:'<PREV PHASE: fase anterior.',R6:'NEXT PHASE>: fase siguiente.'},extra&&extra.help),
   render(){ putC(0,title); put(1,0,'ACT MODE','w',1); put(2,0,'ECON','g'); put(3,0,'CI','w',1); put(4,0,S.init.ci!=null?String(S.init.ci):'---',S.init.ci!=null?'c':'w');
     put(5,0,'MANAGED','w',1); put(6,0,managed,'m'); put(7,0,'SELECTED','w',1); put(8,0,'[ ]','c');
     if(extra) extra.render(); put(11,0,'PREV','w',1); put(12,0,'<PHASE'); putR(11,'NEXT ','w',1); putR(12,'PHASE>'); },
   lsk:{L6:()=>go(prev),R6:()=>go(next),L4:v=>v?NA:undefined}};
}
P.PERF_CLB=phasePage('PERF_CLB','CLB','*250/0.78','PERF_TO','PERF_CRZ');
P.PERF_CRZ=phasePage('PERF_CRZ','CRZ','*.78','PERF_CLB','PERF_DES',{help:{R3:'DES CABIN RATE: tasa de descenso de la cabina presurizada.'},render(){ putR(5,'DES CABIN RATE','w',1); putR(6,'-350FT/MN','c'); }});
P.PERF_DES=phasePage('PERF_DES','DES','*.78/300','PERF_CRZ','PERF_APPR');
P.PERF_APPR={name:'PERF APPR',
 help:{d:'Datos de aproximación al destino. QNH es obligatorio. BARO (MDA) y RADIO (DH) son excluyentes: ingresar uno borra el otro.',
   L1:'QNH: presión en hPa (1015) o inHg (29.97).',L2:'TEMP: temperatura en destino (°C).',L3:'MAG WIND: viento magnético. Ej.: 090/10.',L4:'TRANS FL: nivel de transición.',L5:'VAPP: velocidad de aproximación calculada con el peso de aterrizaje; puedes sobrescribirla.',
   R1:'FINAL: aproximación seleccionada en ARRIVAL.',R2:'BARO: altitud mínima de descenso (MDA) en pies.',R3:'RADIO: altura de decisión (DH) en pies. Ej.: 200.',R4:'CONF3*: aterrizaje en configuración 3.',R5:'FULL*: aterrizaje con flaps FULL.',
   L6:'<PREV PHASE: descenso.',R6:'NEXT PHASE>: motor y al aire (GO AROUND).'},
 render(){ const p=S.perf, fc=fuelCalc();
   putC(0,'APPR'); put(1,0,'QNH','w',1); putR(1,'FINAL','w',1);
   put(2,0,p.qnh!=null?String(p.qnh):BX.repeat(4),p.qnh!=null?'c':'a'); putR(2,S.arr.appr||'------','g');
   put(3,0,'TEMP','w',1); putR(3,'BARO','w',1);
   put(4,0,p.temp!=null?p.temp+'°':'[ ]°','c'); putR(4,p.mda!=null?String(p.mda):'[    ]','c');
   put(5,0,'MAG WIND','w',1); putR(5,'RADIO','w',1);
   put(6,0,p.wind||'[ ]°/[ ]','c'); putR(6,p.dh!=null?String(p.dh):'[   ]','c');
   put(7,0,'TRANS FL','w',1); putR(7,'LDG CONF','w',1);
   put(8,0,'FL'+String(p.transFl).padStart(3,'0'),'c'); putR(8,p.ldg==='CONF3'?'CONF3':'CONF3*',p.ldg==='CONF3'?'g':'c');
   put(9,0,'VAPP','w',1);
   const vapp=p.vapp||(fc&&fc.lw?Math.round(105+fc.lw*0.5):null);
   put(10,0,vapp?String(vapp):'---',p.vapp?'c':'g',p.vapp?0:1); putR(10,p.ldg==='FULL'?'FULL':'FULL*',p.ldg==='FULL'?'g':'c');
   put(11,0,'PREV','w',1); put(12,0,'<PHASE'); putR(11,'NEXT ','w',1); putR(12,'PHASE>'); },
 lsk:{
  L1(v){ if(!v) return; if(/^\d{3,4}$/.test(v)){ const n=+v; if(n<745||n>1100) return 'ENTRY OUT OF RANGE'; S.perf.qnh=n; use(); return; } if(/^\d{2}\.\d{2}$/.test(v)){ const n=+v; if(n<22||n>32.48) return 'ENTRY OUT OF RANGE'; S.perf.qnh=v; use(); return; } return 'FORMAT ERROR'; },
  L2(v){ if(!v) return; if(!/^[+-]?\d{1,2}$/.test(v)) return 'FORMAT ERROR'; S.perf.temp=+v; use(); },
  L3(v){ if(!v) return; const m=v.match(/^(\d{1,3})\/(\d{1,3})$/); if(!m) return 'FORMAT ERROR'; if(+m[1]>360||+m[2]>200) return 'ENTRY OUT OF RANGE'; S.perf.wind=p3(+m[1]||360)+'°/'+String(+m[2]).padStart(3,'0'); use(); },
  L4(v){ if(!v) return; const m=v.match(/^(?:FL)?(\d{2,3})$/); if(!m) return 'FORMAT ERROR'; S.perf.transFl=+m[1]; use(); },
  L5(v){ if(!v) return; if(v==='CLR'){ S.perf.vapp=null; use(); return; } if(!/^\d{3}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n<90||n>350) return 'ENTRY OUT OF RANGE'; S.perf.vapp=n; use(); },
  R2(v){ if(!v) return; if(v==='CLR'){ S.perf.mda=null; use(); return; } if(!/^\d{1,4}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n>5000) return 'ENTRY OUT OF RANGE'; S.perf.mda=n; S.perf.dh=null; use(); },
  R3(v){ if(!v) return; if(v==='CLR'){ S.perf.dh=null; use(); return; } if(v==='NO'){ S.perf.dh='NO'; S.perf.mda=null; use(); return; } if(!/^\d{1,3}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n>700) return 'ENTRY OUT OF RANGE'; S.perf.dh=n; S.perf.mda=null; use(); },
  R4(){ S.perf.ldg='CONF3'; }, R5(){ S.perf.ldg='FULL'; },
  L6:()=>go('PERF_DES'), R6:()=>go('PERF_GA')}};
P.PERF_GA={name:'PERF GO AROUND',
 help:{d:'Motor y al aire: altitudes de reducción de empuje y aceleración para la frustrada.',L1:'THR RED/ACC: altitudes de reducción de empuje y aceleración sobre el nivel del mar. Por defecto, 1500 ft sobre el destino.',L2:'ENG OUT ACC: aceleración con un motor fallado.',L6:'<PREV PHASE: aproximación.'},
 render(){ const g=S.perf.ga; putC(0,'GO AROUND'); put(1,0,'THR RED/ACC','w',1); put(2,0,`${g.thrRed??'-----'}/${g.acc??'-----'}`,g.acc?'c':'w'); put(3,0,'ENG OUT ACC','w',1); put(4,0,String(g.engOut??'-----'),g.engOut?'c':'w'); put(11,0,'PREV','w',1); put(12,0,'<PHASE'); },
 lsk:{L1:thrEntry(()=>S.perf.ga,()=>S.init.to),L2:thrEntry(()=>S.perf.ga,()=>S.init.to,'engOut'),L6:()=>go('PERF_APPR')}};

/* ---------- PROG / FUEL PRED ---------- */
P.PROG={name:'PROG',
 help:{d:'Progreso del vuelo: niveles de crucero, rumbo y distancia a cualquier punto y precisión de la navegación.',
   L1:'CRZ / OPT / REC MAX: nivel de crucero, óptimo y máximo recomendado para el peso actual.',L2:'<REPORT: reporte de posición (no simulado).',L3:'POSITION UPDATE AT: actualización manual de posición (no simulado).',
   R4:'TO: escribe un waypoint o aeropuerto y verás rumbo/distancia desde la posición actual.',L5:'<GPS: predicción de disponibilidad GPS (no simulado).',L6:'REQUIRED / ESTIMATED: precisión requerida vs. estimada. HIGH = navegación precisa.'},
 render(){ const i=S.init, fc=fuelCalc();
   putC(0,S.air?({CLB:'CLIMB',CRZ:'CRUISE',DES:'DESCENT',APPR:'APPROACH'})[S.air.phase]:'TAKE OFF','g'); if(i.flt) putR(0,i.flt);
   put(1,1,'CRZ','w',1); put(1,9,'OPT','w',1); putR(1,'REC MAX','w',1);
   put(2,0,i.crz?'FL'+String(i.crz).padStart(3,'0'):'-----',i.crz?'c':'w');
   const rm=fc&&fc.tow!=null?Math.min(398,Math.round((430-fc.tow*1.1)/10)*10):398; const opt=fc&&fc.tow!=null?Math.min(rm,Math.round((420-fc.tow*1.2)/10)*10):null;
   put(2,8,opt?'FL'+opt:'FL---','g'); putR(2,'FL'+rm,'m');
   put(4,0,'<REPORT'); put(5,0,'POSITION UPDATE AT','w',1); put(6,0,'*[      ]','c');
   put(7,1,'BRG /DIST','w',1);
   const ref=ppos(); let tgt=null; if(S.progTo) tgt=lookupFix(S.progTo)||AP[S.progTo];
   if(ref&&tgt){ put(8,0,p3(brg(ref,tgt))+'°/'+dist(ref,tgt).toFixed(1),'g'); } else put(8,0,' ---°/----.-');
   put(8,15,'TO','w',1); putR(8,S.progTo||'[    ]','c');
   put(9,0,'PREDICTIVE','w',1); put(10,0,'<GPS');
   put(11,0,'REQUIRED','w',1); put(11,9,'ACCUR','w',1); putR(11,'ESTIMATED','w',1);
   put(12,0,'3.0NM','c'); put(12,10,i.irs?'HIGH':'LOW',i.irs?'g':'a'); putR(12,i.irs?'0.08NM':'---','g'); },
 lsk:{L2:()=>NA,L3:v=>v?NA:undefined,L5:()=>NA,
  R4(v){ if(!v) return; if(v==='CLR'){ S.progTo=null; use(); return; } if(!/^[A-Z]{2,5}$/.test(v)) return 'FORMAT ERROR'; if(!lookupFix(v)&&!AP[v]) return 'NOT IN DATABASE'; if(!S.init.from) return 'NOT ALLOWED'; S.progTo=v; use(); }}};

P.FUELPRED={name:'FUEL PRED',
 help:{d:'Predicciones de combustible: hora estimada y combustible a bordo (EFOB) al llegar al destino y al alterno. Necesita INIT A e INIT B completos.',
   L1:'Destino: hora UTC estimada y EFOB.',L2:'Alterno: hora y EFOB al alterno.',L3:'RTE RSV/%: reserva de ruta.',R3:'GW/CG: peso bruto y centro de gravedad.',
   L4:'ALTN/TIME: combustible y tiempo al alterno.',R4:'FOB: combustible a bordo. FF+FQ indica que se calcula con flujo y cantidad medidos.',L5:'FINAL/TIME: reserva final.',R5:'MIN DEST FOB: mínimo al llegar.',L6:'EXTRA/TIME: combustible extra disponible.'},
 render(){ const i=S.init,f=S.fuel,fc=fuelCalc(); const st=S.fpln.length?stats(S.fpln):null; const ok=fc&&fc.efobDest!=null;
   putC(0,'FUEL PRED');
   put(1,0,'AT','w',1); put(1,8,'UTC','w',1); put(1,15,'EFOB','w',1);
   put(2,0,i.to||'----'); put(2,8,st?hhmm(st.rows[st.rows.length-1].utc):'----',st?'g':'w'); put(2,15,ok?fc.efobDest.toFixed(1):'--.-',ok?'g':'w');
   put(4,0,i.altn||'----'); put(4,8,st&&i.altn?hhmm(st.rows[st.rows.length-1].utc+fc.altnMin):'----',st&&i.altn?'g':'w'); put(4,15,ok&&i.altn?fc.efobAltn.toFixed(1):'--.-',ok&&i.altn?'g':'w');
   put(5,0,'RTE RSV/%','w',1); putR(5,'GW/CG','w',1);
   put(6,0,fc?`${fc.rsv.toFixed(1)}/${f.rsvPct.toFixed(1)}`:'---.-/-.-',fc?'g':'w'); putR(6,fc&&fc.tow!=null?`${fc.tow.toFixed(1)}/${(f.zfwcg??27).toFixed(1)}`:'---.-/--.-',fc&&fc.tow!=null?'g':'w');
   put(7,0,'ALTN/TIME','w',1); putR(7,'FOB','w',1);
   put(8,0,fc&&i.altn?`${fc.altn.toFixed(1)}/${hhmm(fc.altnMin)}`:'---.-/----',fc&&i.altn?'g':'w'); putR(8,S.air?S.air.fob.toFixed(1)+' FF+FQ':f.block!=null?(f.block.toFixed(1)+' FF+FQ'):'---.-','g');
   put(9,0,'FINAL/TIME','w',1); putR(9,'MIN DEST FOB','w',1);
   put(10,0,'1.1/0030','c'); putR(10,fc?fc.minDest.toFixed(1):'---.-',fc?'c':'w');
   put(11,0,'EXTRA/TIME','w',1);
   put(12,0,ok?`${fc.extra.toFixed(1)}/${fc.extra>0?hhmm(fc.extraMin):'0000'}`:'---.-/----',ok?(fc.extra<0?'a':'g'):'w'); }};

/* ---------- RAD NAV ---------- */
function navEntry(v,type){
  if(/^\d{3}(\.\d{1,2})?$/.test(v)){ const f=+v; const [lo,hi]=type==='VOR'?[108,117.95]:[108.1,111.95]; if(f<lo||f>hi) return 'ENTRY OUT OF RANGE'; const fs=f.toFixed(2);
    if(type==='VOR'){ const e=Object.entries(NAV).find(([,n])=>n.f===fs); return {id:e?e[0]:'',f:fs}; } const a=ILS_LIST.find(x=>x.f===fs); return {id:a?a.ident:'',f:fs,crs:a?a.crs:null}; }
  if(/^[A-Z]{2,4}$/.test(v)){ if(type==='VOR'){ const n=NAV[v]; if(!n) return 'NOT IN DATABASE'; return {id:v,f:n.f}; } const a=ILS_LIST.find(x=>x.ident===v); if(!a) return 'NOT IN DATABASE'; return {id:v,f:a.f,crs:a.crs}; }
  return 'FORMAT ERROR';
}
function crsEntry(field){ return v=>{ if(!v) return; if(v==='CLR'){ S.rad[field]=null; use(); return; } if(!/^\d{1,3}$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n>360) return 'ENTRY OUT OF RANGE'; S.rad[field]=n; if(field==='ilsCrs') S.rad.ilsAuto=false; use(); }; }
function vorEntry(field){ return v=>{ if(!v) return; if(v==='CLR'){ S.rad[field]=null; use(); return; } const r=navEntry(v,'VOR'); if(typeof r==='string') return r; S.rad[field]=r; use(); }; }
function adfEntry(field){ return v=>{ if(!v) return; if(v==='CLR'){ S.rad[field]=null; use(); return; } if(!/^\d{3,4}(\.\d)?$/.test(v)) return 'FORMAT ERROR'; const n=+v; if(n<190||n>1750) return 'ENTRY OUT OF RANGE'; S.rad[field]=n.toFixed(1); use(); }; }
P.RADNAV={name:'RAD NAV',
 help:{d:'Sintonía de radioayudas. Escribe el identificador o la frecuencia. Texto grande = sintonía manual del piloto; texto pequeño = sintonía automática del FMGC.',
   L1:'VOR1/FREQ: identificador (MIA) o frecuencia (115.90). Rango 108.00–117.95.',R1:'FREQ/VOR2: igual que VOR1. Ej.: 113.30.',
   L2:'CRS VOR1: curso seleccionado, 0–360.',R2:'CRS VOR2.',
   L3:'ILS/FREQ: identificador (IMIA) o frecuencia (108.10–111.95). Se sintoniza solo al elegir una aproximación ILS.',L4:'CRS ILS: curso del localizador.',
   L5:'ADF1/FREQ: frecuencia NDB en kHz (190–1750).',R5:'FREQ/ADF2.'},
 render(){ const r=S.rad;
   putC(0,'RADIO NAV');
   put(1,0,'VOR1/FREQ','w',1); putR(1,'FREQ/VOR2','w',1);
   put(2,0,r.vor1?`${r.vor1.id||'---'}/${r.vor1.f}`:'[ ]/[  . ]','c'); putR(2,r.vor2?`${r.vor2.f}/${r.vor2.id||'---'}`:'[  . ]/[ ]','c');
   put(3,0,'CRS','w',1); putR(3,'CRS','w',1);
   put(4,0,r.crs1!=null?p3(r.crs1):'[ ]','c'); putR(4,r.crs2!=null?p3(r.crs2):'[ ]','c');
   put(5,0,'ILS /FREQ','w',1);
   put(6,0,r.ils?`${r.ils.id||'----'}/${r.ils.f}`:'[  ]/[   . ]','c',r.ils&&r.ilsAuto?1:0);
   put(7,0,'CRS','w',1); put(8,0,r.ilsCrs!=null?p3(r.ilsCrs):'[ ]','c',r.ilsAuto?1:0);
   put(9,0,'ADF1/FREQ','w',1); putR(9,'FREQ/ADF2','w',1);
   put(10,0,r.adf1?`---/${r.adf1}`:'[ ]/[   . ]','c'); putR(10,r.adf2?`${r.adf2}/---`:'[   . ]/[ ]','c'); },
 lsk:{L1:vorEntry('vor1'),R1:vorEntry('vor2'),L2:crsEntry('crs1'),R2:crsEntry('crs2'),
  L3(v){ if(!v) return; if(v==='CLR'){ S.rad.ils=null; S.rad.ilsCrs=null; S.rad.ilsAuto=false; use(); return; } const r=navEntry(v,'ILS'); if(typeof r==='string') return r; S.rad.ils={id:r.id,f:r.f}; if(r.crs!=null) S.rad.ilsCrs=r.crs; S.rad.ilsAuto=false; use(); },
  L4:crsEntry('ilsCrs'),L5:adfEntry('adf1'),R5:adfEntry('adf2')}};

/* ---------- SEC / ATC ---------- */
P.SEC={name:'SEC INDEX',
 help:{d:'Índice del plan secundario: una copia del plan activo para preparar alternativas sin tocarlo.',L1:'<COPY ACTIVE: copia el plan activo al secundario.',R1:'SEC F-PLN>: muestra el plan secundario.',L2:'<SWAP ACTIVE: intercambia activo y secundario (no simulado).',L3:'<DELETE SEC: borra el plan secundario.'},
 render(){ putC(0,'SEC INDEX'); put(2,0,'<COPY ACTIVE'); put(4,0,'<SWAP ACTIVE'); if(S.sec){ put(6,0,'<DELETE SEC'); putR(2,'SEC F-PLN>'); putR(1,'SEC COPIED ','g',1); } },
 lsk:{L1(){ if(!S.fpln.length) return 'NOT ALLOWED'; S.sec=clone(S.fpln); S.secScroll=0; }, R1(){ if(S.sec) go('SECFPLN'); }, L2:()=>NA, L3(){ if(S.sec) S.sec=null; }}};
P.SECFPLN={name:'SEC F-PLN',
 help:{d:'Plan secundario. En este entrenador es de solo lectura; ↑ ↓ para desplazarte. Pulsa SEC F-PLN para volver al índice.'},
 render(){ renderPlan(S.sec||[],{sec:true,scroll:S.secScroll}); },
 scroll(d){ const n=fplnItems(S.sec||[]).length; S.secScroll=Math.max(0,Math.min(n-1,S.secScroll+d)); },
 lsk:Object.fromEntries(['L1','L2','L3','L4','L5','R1','R2','R3','R4','R5'].map(k=>[k,()=> 'NOT ALLOWED']))};
P.ATC={name:'ATC MENU',
 help:{d:'Comunicaciones por datalink con el control de tránsito aéreo (CPDLC). Este entrenador muestra el menú, pero no simula el enlace.',L1:'<LAT REQ: solicitud lateral (directo, desvío).',R1:'VERT REQ>: solicitud vertical (nivel, ascenso).',L2:'<WHEN CAN WE: pregunta a ATC cuándo se puede.',R2:'OTHER REQ>',L3:'<MSG RECORD: historial de mensajes.',R3:'TEXT>: mensaje libre.',L6:'<CONNECTION: estado de conexión con el centro ATC.'},
 render(){ putC(0,'ATC MENU'); put(2,0,'<LAT REQ'); putR(2,'VERT REQ>'); put(4,0,'<WHEN CAN WE'); putR(4,'OTHER REQ>'); put(6,0,'<MSG RECORD'); putR(6,'TEXT>'); put(11,0,'NOTIFY','w',1); put(12,0,'<CONNECTION'); },
 lsk:Object.fromEntries(['L1','L2','L3','L6','R1','R2','R3'].map(k=>[k,()=>NA]))};

/* =========================================================
   INPUT DISPATCH
   ========================================================= */
/** Presses a line select key. */
export function lsk(key){
  E={type:'lsk',key,page:S.page};
  const pg=P[S.page], fn=pg.lsk&&pg.lsk[key];
  S.msg=null;
  if(fn){ const r=fn(S.scratch); if(typeof r==='string') S.msg={t:r,c:'w'}; else if(r&&r.t) S.msg=r; }
  E.error=!!S.msg&&S.msg.c==='w'; E.has=!!fn;
}
function typeChar(ch){ if(S.msg){ S.msg=null; } if(S.scratch==='CLR') S.scratch=''; if(S.scratch.length<22) S.scratch+=ch; }
/** Presses any other key: page keys, arrows, CLR, characters. */
export function key(k){
  E={type:'key',key:k};
  const goPage={DIR:()=>{ S.dirSel=null; S.dirScroll=0; go('DIRTO'); },PROG:()=>go('PROG'),PERF:()=>go(S.air?'PERF_'+S.air.phase:'PERF_TO'),INIT:()=>go('INITA'),DATA:()=>go('DATA'),
    FPLN:()=>{ go('FPLN'); },RADNAV:()=>go('RADNAV'),FUELPRED:()=>go('FUELPRED'),SECFPLN:()=>go('SEC'),ATC:()=>go('ATC'),MENU:()=>go('MENU'),
    AIRPORT:()=>{ go('FPLN'); const i=plan().findIndex(x=>x.kind==='dest'); S.scroll=i>=0?i:0; }};
  if(goPage[k]) goPage[k]();
  else if(k==='BRT') S.brt=Math.min(1.15,S.brt+0.15);
  else if(k==='DIM') S.brt=Math.max(0.3,S.brt-0.15);
  else if(k==='LEFT'||k==='RIGHT'){ const pg=P[S.page]; const r=pg.slew&&pg.slew(k==='LEFT'?-1:1); if(typeof r==='string') S.msg={t:r,c:'w'}; }
  else if(k==='UP'||k==='DOWN'){ const pg=P[S.page]; pg.scroll&&pg.scroll(k==='UP'?1:-1); }
  else if(k==='CLR'){
    if(S.msg){ S.msg=null; E={type:'clrMsg'}; }
    else if(S.scratch==='CLR'){ S.scratch=''; }
    else if(S.scratch){ S.scratch=S.scratch.slice(0,-1); if(!S.scratch) E={type:'clrEmpty'}; }
    else S.scratch='CLR';
  }
  else if(k==='SP') typeChar(' ');
  else if(k==='OVFY') typeChar('Δ');
  else if(k==='+/-'){ if(S.msg) S.msg=null; const s=S.scratch; if(s.endsWith('-')) S.scratch=s.slice(0,-1)+'+'; else if(s.endsWith('+')) S.scratch=s.slice(0,-1)+'-'; else if(s.length<22) S.scratch=(s==='CLR'?'':s)+'-'; }
  else if(k.length===1) typeChar(k);
}
export function clrAll(){ S.msg=null; const had=!!S.scratch; S.scratch=''; E={type:had?'clrEmpty':'clrMsg'}; }
