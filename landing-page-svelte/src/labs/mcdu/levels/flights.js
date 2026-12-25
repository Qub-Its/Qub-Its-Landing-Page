// The four graded flights. Loaded only when one is opened (see loadLevel in levels.js).
// A phase gives a clearance or a sheet, never the keys. `items` are the entries that count for the grade; `pre` places the aircraft.
import {S,goAround} from '../engine.js'
import {idx,wp,noDisco,go,holdAt,ilsOk,windIs,fly,p3,atis,card} from './setup.js'

const L=(es,en)=>({es,en})
const I=(es,en,ok)=>({n:L(es,en),ok})
const phase=o=>({...o,ok:d=>o.items.every(i=>i.ok(d))})
const T=(h,m)=>h*60+m

/* Entries that several flights share */
const init=(from,to,altn)=>[I('Origen y destino','Origin and destination',()=>S.init.from===from&&S.init.to===to),I('Alterno','Alternate',()=>S.init.altn===altn),I('Número de vuelo','Flight number',d=>S.init.flt===d.flt),
  I('Cost index','Cost index',d=>S.init.ci===d.ci),I('Nivel de crucero','Cruise level',d=>S.init.crz===d.crz),I('IRS alineados','IRS aligned',()=>S.init.irs)]
const weights=[I('Combustible de rodaje','Taxi fuel',d=>S.fuel.taxi===+d.taxi),I('ZFW y centro de gravedad','ZFW and center of gravity',d=>S.fuel.zfw===+d.zfw&&S.fuel.zfwcg===+d.cg),I('Combustible total','Block fuel',d=>S.fuel.block===+d.block)]
const speeds=[I('V1, VR y V2','V1, VR and V2',d=>['v1','vr','v2'].every(k=>S.perf[k]===d[k])),I('Flaps y THS','Flaps and THS',d=>S.perf.flaps===d.flaps&&S.perf.ths===d.ths),I('FLEX','FLEX',d=>S.perf.flex===d.flex)]
const report=[I('QNH','QNH',d=>S.perf.qnh===d.qnh),I('Temperatura','Temperature',d=>S.perf.temp===d.temp),I('Viento','Wind',d=>windIs(d.wind))]
const mins=I('Mínimos','Minimums',d=>S.perf.mda===d.mda)
const dep=(rwy,sid)=>I('Pista y salida','Runway and departure',d=>S.dep.rwy===d[rwy]&&S.dep.sid===d[sid])
const arrival=(appr,star,via)=>I('Aproximación, STAR y vía','Approach, STAR and via',d=>S.arr.appr===d[appr]&&S.arr.star===star&&S.arr.via===via)
const joined=I('Ruta sin cortes','Route without gaps',()=>noDisco()&&!S.tmpy)
const tuned=I('ILS de la pista del plan','ILS of the runway in the plan',()=>ilsOk())
const inAppr=I('Fase de aproximación activa','Approach phase active',()=>S.air?.phase==='APPR')
const route=(...ids)=>I('Ruta punto por punto','Route, point by point',()=>{ const p=ids.map(idx); return p.every((n,i)=>n>=0&&(!i||n===p[i-1]+1)) })

const wSheet=d=>[['ZFW / CG',`${d.zfw} t / ${d.cg} %`],['Block / Taxi',`${d.block} t / ${d.taxi} t`]]
const cSheet=(d,rwy)=>[[L('Pista','Runway'),rwy],['V1 / VR / V2',`${d.v1} / ${d.vr} / ${d.v2}`],['Flaps / THS',`${d.flaps} / ${d.ths}`],['FLEX',d.flex+' °C']]
const aSheet=(d,apt,appr)=>[['ATIS '+apt,appr],[L('Viento','Wind'),d.wind],['QNH',d.qnh],[L('Temperatura','Temperature'),d.temp+' °C'],...(d.mda?[[L('Mínimos (BARO)','Minimums (BARO)'),d.mda+' ft']]:[])]
const oSheet=(d,pair,altn,rte)=>[[L('Vuelo','Flight'),d.flt],[L('Trayecto','City pair'),pair],...(rte?[[L('Ruta de compañía','Company route'),rte]]:[]),[L('Alterno','Alternate'),altn],['Cost index',d.ci],[L('Crucero','Cruise'),'FL'+d.crz]]

const WEIGHTS="@clear INIT RIGHT '{taxi} L1 '{zfw}/{cg} R1 '{block} R2", CARD="@clear PERF '{v1} L1 '{vr} L2 '{v2} L3 '{flaps}/{ths} R3 '{flex} R4", REPORT="'{qnh} L1 '{temp} L2 '{wind} L3"
const wH=L('INIT y → abren INIT B. El peso va antes de la barra y el centro de gravedad después.','INIT and → open INIT B. The weight goes before the slash and the center of gravity after it.')
const wW=L('El FMGC no puede saber si te equivocaste de peso. Compara TOW con la hoja de carga antes de seguir.','The FMGC cannot tell whether you got the weight wrong. Compare TOW with the load sheet before going on.')
const cW=L('Se leen en voz alta entre los dos, de la tarjeta a la pantalla, y nunca de memoria.','They are read aloud by both pilots, from the card to the screen, and never from memory.')
const base=r=>({flt:'CRA'+r.int(100,980),ci:r.int(15,70,5),zfw:r.dec(57,61.5),cg:r.dec(25,30),taxi:r.pick(['0.3','0.4','0.5']),...card(r),...atis(r)})
const B={flt:'CRA450',ci:35,zfw:'61.2',cg:'27.5',taxi:'0.3',v1:142,vr:145,v2:149,flaps:1,ths:'UP0.8',flex:55,qnh:1016,temp:27,wind:'090/12'}

const kmia={
 data:{...B,crz:350,block:'9.8',rwy:'07',sid:'ESPO1A',f1:260,to:'GUSKE',appr0:'ILS08R',appr:'ILS12',mda:210,ldg:'CONF 3'},
 vary:r=>{ const appr=r.pick(['ILS09','ILS12']); return {...base(r),crz:r.int(330,370,10),block:r.dec(9.6,11),...r.pick([{rwy:'07',sid:'ESPO1A'},{rwy:'07',sid:'TALU1A'},{rwy:'25',sid:'ESPO1B'}]),f1:r.int(200,280,20),to:r.pick(['GUSKE','URSUS']),appr0:'ILS08R',appr,mda:r.pick([210,220,230]),ldg:'CONF 3'} },
 tasks:[
  phase({t:L('Despacho te entrega el vuelo. Cárgalo y deja los IRS alineando.','Dispatch hands you the flight. Load it and leave the IRS aligning.'),sheet:d=>oSheet(d,'MROC – KMIA','KFLL','MROCKMIA1'),
   h:L('Todo está en INIT A, y los IRS se alinean desde IRS INIT>.','Everything is on INIT A, and the IRS are aligned from IRS INIT>.'),w:L('Sin ruta no hay predicciones, y sin IRS no hay navegación: por eso va primero.','Without a route there are no predictions, and without IRS there is no navigation: that is why it comes first.'),
   demo:"@clear INIT 'MROCKMIA1 L1 'KFLL L2 '{flt} L3 '{ci} L5 '{crz} L6 R3 R6",items:init('MROC','KMIA','KFLL')}),
  phase({t:L('«{flt}, autorizado a Miami, salida {sid}, pista {rwy}, ruta del plan de vuelo. Espere la llegada PIKI1B y la {appr0}».','“{flt}, cleared to Miami, {sid} departure, runway {rwy}, flight plan route. Expect the PIKI1B arrival and {appr0}”.'),
   h:L('Salida desde la LAT REV del origen; llegada desde la del destino, con la vía HOMES.','Departure from the origin LAT REV; arrival from the destination one, with the HOMES via.'),w:L('La autorización se escribe tal como se recibe y después se recorre el plan punto por punto.','The clearance is entered as received, and then the plan is read point by point.'),
   demo:'@clear @L:MROC L1 @pick:{rwy} @pick:{sid} R6 @clear FPLN L6 L1 L1 @pick:{appr0} @pick:PIKI1B @pick:HOMES R6 @nodisco',items:[dep('rwy','sid'),arrival('appr0','PIKI1B','HOMES'),joined]}),
  phase({t:L('Llega la hoja de carga definitiva.','The final load sheet arrives.'),sheet:wSheet,h:wH,w:wW,demo:WEIGHTS,items:weights}),
  phase({t:L('Carga la tarjeta de despegue.','Enter the takeoff card.'),sheet:d=>cSheet(d,d.rwy),h:L('Todo va en PERF TAKE OFF.','It all goes on PERF TAKE OFF.'),w:cW,demo:CARD,items:speeds}),
  phase({pre:()=>fly({after:'ESPOX',frac:0.2,phase:'CLB',alt:20000,utc:T(14,29),fob:8.4}),t:L('En ascenso: «cruce TALUK a FL{f1} o por debajo».','Climbing: “cross TALUK at FL{f1} or below”.'),
   h:L('«O por debajo» se escribe con el signo menos, en la VERT REV de TALUK.','“Or below” is entered with a minus sign, on the TALUK VERT REV.'),w:L('Si olvidas el signo, el FMGC entiende que debes cruzar justo a ese nivel.','If you forget the sign, the FMGC takes it that you must cross at exactly that level.'),
   demo:"@clear @R:TALUK '-FL{f1} R3",items:[I('Altitud en TALUK','Altitude at TALUK',d=>wp('TALUK')?.alt===d.f1*100),I('«O por debajo»','“Or below”',d=>wp('TALUK')?.altT==='-')]}),
  phase({pre:d=>fly({after:'TALUK',frac:0.4,utc:T(14,53),fob:7}),t:L('«{flt}, directo a {to}».','“{flt}, direct {to}”.'),h:L('Es la tecla DIR.','It is the DIR key.'),w:L('Un directo se ejecuta desde donde estás ahora, no desde el último punto.','A direct starts from where you are now, not from the last waypoint.'),
   demo:'@clear DIR @pick:{to} R6',items:[I('Directo ejecutado','Direct executed',d=>S.fpln[0]?.kind==='tp'&&idx(d.to)===1),joined]}),
  phase({pre:d=>fly({after:d.to,frac:0.3,utc:T(15,48),fob:4.8}),t:L('Miami cambió de pista. Prepara la llegada con el ATIS: PIKI1B, {appr} y aterrizaje en {ldg}.','Miami has changed runway. Prepare the arrival with the ATIS: PIKI1B, {appr} and a {ldg} landing.'),sheet:d=>aSheet(d,'KMIA',`PIKI1B · ${d.appr}`),
   h:L('Primero ARRIVAL (con la vía HOMES), después RAD NAV y al final PERF APPR.','ARRIVAL first (with the HOMES via), then RAD NAV, and PERF APPR last.'),w:L('Al cambiar la pista cambian el ILS y los mínimos. Todo se prepara en crucero, con tiempo.','Changing the runway changes the ILS and the minimums. It is all prepared in cruise, with time to spare.'),
   demo:`@clear FPLN L6 L1 L1 @pick:{appr} @pick:PIKI1B @pick:HOMES R6 @nodisco PERF R6 R6 ${REPORT} '{mda} R2 R4`,items:[arrival('appr','PIKI1B','HOMES'),joined,tuned,...report,mins,I('Configuración de aterrizaje','Landing configuration',()=>S.perf.ldg==='CONF3')]}),
  phase({pre:()=>fly({after:'BISCA',frac:0.5,phase:'DES',alt:8000,utc:T(16,28),fob:3.4}),t:L('«Autorizado para la {appr}». Prepara el avión para reducir a la velocidad de aproximación.','“Cleared for the {appr}”. Get the aircraft ready to slow to approach speed.'),
   h:L('Hay que activar una fase en PERF, y pide confirmación.','A phase must be activated on PERF, and it asks for confirmation.'),w:L('Sin activar la fase, la velocidad administrada no baja hacia VAPP.','Unless the phase is activated, the managed speed does not come down towards VAPP.'),
   demo:'@clear PERF L6 L6',items:[inAppr,tuned]})]}

const mroc={
 data:{...B,crz:360,block:'9.8',rwy:'08R',sid:'FLOR1A',rwy2:'27',sid2:'FLOR1B',w1:131,wr:133,w2:138,wf:2,wt:'DN0.3',wx:48,fix:'TALUK',crs:215,turn:'L',min:'2.0',appr:'ILS07',mda:3230},
 vary:r=>{ const b=card(r); return {...base(r),crz:r.int(320,360,20),block:r.dec(9.6,11),rwy:'08R',sid:'FLOR1A',rwy2:'27',sid2:'FLOR1B',w1:b.v1-3,wr:b.vr-3,w2:b.v2-3,wf:3,wt:'UP0.2',wx:r.int(35,43),fix:r.pick(['TALUK','BOLOS']),crs:r.int(210,240,5),turn:'L',min:r.pick(['1.0','2.0','2.5']),appr:'ILS07',mda:r.pick([3220,3230,3250])} },
 tasks:[
  phase({t:L('Vuelo de regreso. Cárgalo y deja los IRS alineando.','The flight back. Load it and leave the IRS aligning.'),sheet:d=>oSheet(d,'KMIA – MROC','MRLB','KMIAMROC1'),h:L('Todo está en INIT A, y los IRS se alinean desde IRS INIT>.','Everything is on INIT A, and the IRS are aligned from IRS INIT>.'),
   w:L('La ruta de regreso tiene otro nombre: cargar la de ida es un error clásico.','The return route has another name: loading the outbound one is a classic error.'),demo:"@clear INIT 'KMIAMROC1 L1 'MRLB L2 '{flt} L3 '{ci} L5 '{crz} L6 R3 R6",items:init('KMIA','MROC','MRLB')}),
  phase({t:L('«{flt}, autorizado a San José, salida {sid}, pista {rwy}, ruta del plan de vuelo. Espere la llegada ESPO2B y la {appr}, vía PUNTA».','“{flt}, cleared to San José, {sid} departure, runway {rwy}, flight plan route. Expect the ESPO2B arrival and {appr}, via PUNTA”.'),
   h:L('Salida desde la LAT REV del origen; llegada desde la del destino.','Departure from the origin LAT REV; arrival from the destination one.'),w:L('La autorización se escribe tal como se recibe y después se recorre el plan punto por punto.','The clearance is entered as received, and then the plan is read point by point.'),
   demo:'@clear @L:KMIA L1 @pick:{rwy} @pick:{sid} R6 @clear FPLN L6 L1 L1 @pick:{appr} @pick:ESPO2B @pick:PUNTA R6 @nodisco',items:[dep('rwy','sid'),arrival('appr','ESPO2B','PUNTA'),joined]}),
  phase({t:L('Llegan la hoja de carga y la tarjeta de despegue.','The load sheet and the takeoff card arrive.'),sheet:d=>[...wSheet(d),...cSheet(d,d.rwy)],h:L('INIT B y después PERF.','INIT B, then PERF.'),w:wW,demo:`${WEIGHTS} ${CARD}`,items:[...weights,...speeds]}),
  phase({t:L('Ya en rodaje: «cambio de pista, espere la {rwy2}, salida {sid2}». Tienes una tarjeta nueva.','Already taxiing: “runway change, expect {rwy2}, {sid2} departure”. You have a new card.'),sheet:d=>cSheet({v1:d.w1,vr:d.wr,v2:d.w2,flaps:d.wf,ths:d.wt,flex:d.wx},d.rwy2),
   h:L('Primero DEPARTURE y después todo PERF: el FMGC borra las velocidades, pero no los flaps ni el FLEX.','DEPARTURE first, then all of PERF: the FMGC erases the speeds, but not the flaps or FLEX.'),w:L('Con prisa y en movimiento es cuando se olvidan los flaps o el FLEX de la tarjeta anterior.','In a hurry and on the move is when the flaps or FLEX of the previous card get forgotten.'),
   demo:"@clear @L:KMIA L1 L1 @pick:{rwy2} @pick:{sid2} R6 @clear @nodisco PERF '{w1} L1 '{wr} L2 '{w2} L3 '{wf}/{wt} R3 '{wx} R4",
   items:[dep('rwy2','sid2'),joined,I('V1, VR y V2 nuevas','New V1, VR and V2',d=>S.perf.v1===d.w1&&S.perf.vr===d.wr&&S.perf.v2===d.w2),I('Flaps y THS nuevos','New flaps and THS',d=>S.perf.flaps===d.wf&&S.perf.ths===d.wt),I('FLEX nuevo','New FLEX',d=>S.perf.flex===d.wx)]}),
  phase({pre:()=>fly({after:'URSUS',frac:0.5,utc:T(15,12),fob:7.2}),t:L('«{flt}, espere en {fix}, curso de acercamiento {crs}, virajes a la izquierda, tramos de {min} minutos».','“{flt}, hold at {fix}, inbound course {crs}, left turns, {min} minute legs”.'),
   h:L('La página HOLD sale de la LAT REV de {fix}.','The HOLD page comes from the {fix} LAT REV.'),w:L('Cuatro datos en una frase larga: se anota, se repite al control y se teclea en ese orden.','Four items in one long sentence: write it down, read it back, and enter it in that order.'),
   demo:"@clear @L:{fix} L3 '{crs} L1 '{turn} L2 '{min} L3 R6",items:[I('Espera en el punto correcto','Hold at the right fix',d=>!!holdAt(d.fix)),I('Curso','Course',d=>holdAt(d.fix)?.crs===d.crs),I('Virajes','Turns',d=>holdAt(d.fix)?.turn===d.turn),I('Tiempo del tramo','Leg time',d=>holdAt(d.fix)?.min===+d.min)]}),
  phase({pre:d=>{ if(holdAt(d.fix)) fly({after:d.fix,frac:0,utc:T(16,20),fob:5.2,hold:d.fix}) },t:L('Llevas dos vueltas: «{flt}, salga de la espera y continúe según plan de vuelo».','You have flown two laps: “{flt}, leave the hold and continue on flight plan route”.'),
   h:L('En F-PLN, a la derecha de la línea HOLD.','On the F-PLN, to the right of the HOLD line.'),w:L('Salir por el punto deja la ruta intacta.','Leaving over the fix keeps the route intact.'),demo:'@clear FPLN @see:{fix} R2',items:[I('Salida de la espera','Leaving the hold',()=>S.air?.exit===true),joined]}),
  phase({pre:d=>fly({after:d.fix,frac:0.5,utc:T(16,34),fob:4.7}),t:L('Llega el ATIS de San José. Prepara la aproximación.','The San José ATIS arrives. Prepare the approach.'),sheet:d=>aSheet(d,'MROC',`ESPO2B · ${d.appr}`),
   h:L('PERF, hasta la página APPR.','PERF, up to the APPR page.'),w:L('La pista está a 3021 ft: aquí unos mínimos de 200 ft serían un disparate. BARO es altitud sobre el nivel del mar.','The runway is at 3021 ft: minimums of 200 ft would make no sense here. BARO is altitude above sea level.'),
   demo:`@clear PERF R6 R6 ${REPORT} '{mda} R2`,items:[...report,mins,tuned]}),
  phase({pre:()=>fly({after:'SELVA',frac:0.5,phase:'DES',alt:9500,utc:T(17,8),fob:3.5}),t:L('«Autorizado para la {appr}». Prepara el avión para reducir a la velocidad de aproximación.','“Cleared for the {appr}”. Get the aircraft ready to slow to approach speed.'),
   h:L('Hay que activar una fase en PERF, y pide confirmación.','A phase must be activated on PERF, and it asks for confirmation.'),w:L('Sin activar la fase, la velocidad administrada no baja hacia VAPP.','Unless the phase is activated, the managed speed does not come down towards VAPP.'),demo:'@clear PERF L6 L6',items:[inAppr]})]}

const AWY="@L:ESPOX R5 'UR640 L1 'GUSKE R1 'UM782 L2 'PIKIS R2 R6 R6"
const divert={
 data:{...B,crz:330,block:'10.4',d1:30,s1:65,d2:20,s2:25,at:'GUSKE',fix:'PIKIS',rwy:'07',sid:'ESPO1A',appr0:'ILS08R',appr:'ILS10L',mda:0},
 vary:r=>({...base(r),crz:330,block:r.dec(10.4,11.4),d1:r.int(10,40,10),s1:r.int(55,75,5),d2:r.int(10,40,10),s2:r.int(15,30,5),at:r.pick(['BOLOS','GUSKE']),fix:'PIKIS',rwy:'07',sid:'ESPO1A',appr0:r.pick(['ILS08R','ILS09']),appr:'ILS10L',mda:0}),
 tasks:[
  phase({t:L('Hoy no hay ruta de compañía. Carga lo que sí tienes y deja los IRS alineando.','There is no company route today. Load what you do have and leave the IRS aligning.'),sheet:d=>oSheet(d,'MROC – KMIA','KFLL'),h:L('En lugar de CO RTE, usa FROM/TO en R1.','Instead of CO RTE, use FROM/TO on R1.'),
   w:L('FROM/TO deja un corte entre los dos aeropuertos: la ruta la pones tú.','FROM/TO leaves a gap between the two airports: you supply the route.'),demo:"@clear INIT 'MROC/KMIA R1 'KFLL L2 '{flt} L3 '{ci} L5 '{crz} L6 R3 R6",items:init('MROC','KMIA','KFLL')}),
  phase({t:L('«{flt}, autorizado a Miami, salida {sid}, pista {rwy}, UR640 GUSKE, UM782 PIKIS, llegada PIKI1B, {appr0}».','“{flt}, cleared to Miami, {sid} departure, runway {rwy}, UR640 GUSKE, UM782 PIKIS, PIKI1B arrival, {appr0}”.'),
   h:L('Salida, después AIRWAYS desde ESPOX, y al final la llegada con la vía HOMES.','Departure, then AIRWAYS from ESPOX, and finally the arrival with the HOMES via.'),w:L('En ese orden cada tramo se une con el anterior y no quedan cortes.','In that order each part joins the previous one and no gaps are left.'),
   demo:`@clear @L:MROC L1 @pick:{rwy} @pick:{sid} R6 @clear ${AWY} FPLN L6 L1 L1 @pick:{appr0} @pick:PIKI1B @pick:HOMES R6 @nodisco`,items:[dep('rwy','sid'),route('ESPOX','TALUK','BOLOS','GUSKE','URSUS','PIKIS'),arrival('appr0','PIKI1B','HOMES'),joined]}),
  phase({t:L('Llegan la hoja de carga y la tarjeta de despegue.','The load sheet and the takeoff card arrive.'),sheet:d=>[...wSheet(d),...cSheet(d,d.rwy)],h:L('INIT B y después PERF.','INIT B, then PERF.'),w:wW,demo:`${WEIGHTS} ${CARD}`,items:[...weights,...speeds]}),
  phase({pre:()=>fly({after:'ESPOX',frac:0.9,utc:T(14,40),fob:8.2}),t:L('En crucero a FL330 llegan vientos nuevos. Cárgalos.','In cruise at FL330 new winds arrive. Enter them.'),sheet:d=>[['FL330',`${p3(d.d1)}° / ${d.s1} kt`],['FL350',`${p3(d.d2)}° / ${d.s2} kt`]],
   h:L('La página WIND se abre desde una VERT REV.','The WIND page opens from a VERT REV.'),w:L('Los dos niveles hacen falta: con uno solo no puedes comparar.','You need both levels: with only one you cannot compare.'),demo:"@clear @R:BOLOS L5 '{d1}/{s1}/330 L1 '{d2}/{s2}/350 L2",
   items:[I('Viento a FL330','Wind at FL330',d=>S.wind.crz.some(x=>x.dir===d.d1&&x.spd===d.s1&&x.alt===33000)),I('Viento a FL350','Wind at FL350',d=>S.wind.crz.some(x=>x.dir===d.d2&&x.spd===d.s2&&x.alt===35000))]}),
  phase({t:L('Arriba hay menos viento en contra. «{flt}, prevea FL350 en {at}». Prográmalo.','There is less headwind higher up. “{flt}, expect FL350 at {at}”. Program it.'),h:L('STEP ALTS, desde una VERT REV.','STEP ALTS, from a VERT REV.'),w:L('Es una previsión, no una autorización: para subir hay que esperar a que el control lo diga.','It is a forecast, not a clearance: to climb you must wait until ATC says so.'),
   demo:"@clear @R:BOLOS R5 'FL350/{at} L1",items:[I('Nivel nuevo','New level',()=>S.steps[0]?.alt===35000),I('Punto del cambio','Point of the change',d=>S.steps[0]?.at===d.at)]}),
  phase({pre:()=>{ S.init.crz=350; S.steps=[]; fly({after:'GUSKE',frac:0.7,utc:T(15,50),fob:4.7}) },t:L('Ya a FL350: «{flt}, Miami está cerrado». Decides ir al alterno desde {fix}. «Autorizado a Fort Lauderdale directo desde {fix}, espere la {appr}».','Now at FL350: “{flt}, Miami is closed”. You decide to go to the alternate from {fix}. “Cleared to Fort Lauderdale direct from {fix}, expect {appr}”.'),
   h:L('ENABLE ALTN en la LAT REV de {fix}; después, la llegada y el corte.','ENABLE ALTN on the {fix} LAT REV; then the arrival and the gap.'),w:L('Primero el destino, luego la aproximación y al final los cortes: cambiar el destino borra lo que hubiera cargado.','Destination first, then the approach, and the gaps last: changing the destination erases what was loaded.'),
   demo:'@clear @L:{fix} L4 R6 @clear FPLN L6 L1 @pick:{appr} R6 @nodisco',items:[I('Destino KFLL','Destination KFLL',()=>S.init.to==='KFLL'),I('Aproximación','Approach',d=>S.init.to==='KFLL'&&S.arr.appr===d.appr),I('{fix} y luego el destino','{fix}, then the destination',d=>S.fpln[idx(d.fix)+1]?.id==='KFLL'),tuned]}),
  phase({t:L('Prepara la aproximación a Fort Lauderdale con su ATIS y comprueba el combustible.','Prepare the approach to Fort Lauderdale with its ATIS and check the fuel.'),sheet:d=>aSheet(d,'KFLL',d.appr),h:L('PERF APPR y después FUEL PRED. Pulsa Comprobar con FUEL PRED a la vista.','PERF APPR, then FUEL PRED. Press Check with FUEL PRED in view.'),
   w:L('Al desviarte ya no llevas combustible para otro alterno: hay que saber exactamente cuánto queda.','Once diverted you carry no fuel for another alternate: you must know exactly how much is left.'),demo:`@clear PERF R6 R6 ${REPORT} FUELPRED`,items:[...report,I('Combustible revisado','Fuel checked',()=>S.page==='FUELPRED')]}),
  phase({pre:()=>fly({after:'PIKIS',frac:0.75,phase:'DES',alt:7000,utc:T(16,30),fob:3}),t:L('«Autorizado para la {appr}». Prepara el avión para reducir a la velocidad de aproximación.','“Cleared for the {appr}”. Get the aircraft ready to slow to approach speed.'),
   h:L('Hay que activar una fase en PERF, y pide confirmación.','A phase must be activated on PERF, and it asks for confirmation.'),w:L('En un desvío, con otra pista y otra carta, los pasos normales son los que se escapan.','On a diversion, with another runway and another chart, the normal steps are the ones that slip.'),demo:'@clear PERF L6 L6',items:[inAppr,tuned]})]}

const mpto={
 data:{...B,crz:350,block:'10.8',rwy:'03R',sid:'PALM2A',appr0:'ILS08R',appr:'ILS12',mda:220,acc:2000,appr3:'ILS09',qnh2:1013,wind2:'080/18'},
 vary:r=>{ const a=atis(r), o=r.pick([['ILS12','ILS09'],['ILS09','ILS12']]); return {...base(r),crz:r.int(330,370,20),block:r.dec(10.8,11.8),...r.pick([{rwy:'03R',sid:'PALM2A'},{rwy:'21L',sid:'PALM2B'}]),appr0:'ILS08R',appr:o[0],mda:r.pick([210,220,230]),acc:r.int(1800,2500,100),appr3:o[1],qnh2:a.qnh,wind2:a.wind} },
 tasks:[
  phase({t:L('Vuelo desde Panamá, sin ruta de compañía. Cárgalo y deja los IRS alineando.','A flight from Panama, with no company route. Load it and leave the IRS aligning.'),sheet:d=>oSheet(d,'MPTO – KMIA','KFLL'),h:L('FROM/TO va en R1 de INIT A.','FROM/TO goes on R1 of INIT A.'),
   w:L('En un origen que no es el tuyo, comprueba también la posición con la que se alinean los IRS.','At an origin that is not your base, also check the position the IRS align with.'),demo:"@clear INIT 'MPTO/KMIA R1 'KFLL L2 '{flt} L3 '{ci} L5 '{crz} L6 R3 R6",items:init('MPTO','KMIA','KFLL')}),
  phase({t:L('«{flt}, autorizado a Miami, salida {sid}, pista {rwy}, UG430 TALUK, UR640 GUSKE, UM782 PIKIS, llegada PIKI1B, {appr0}».','“{flt}, cleared to Miami, {sid} departure, runway {rwy}, UG430 TALUK, UR640 GUSKE, UM782 PIKIS, PIKI1B arrival, {appr0}”.'),
   h:L('Son tres aerovías seguidas, desde PALMO. La llegada, con la vía HOMES.','Three airways in a row, from PALMO. The arrival, with the HOMES via.'),w:L('Con tres aerovías es fácil saltarse un cruce: compara los puntos uno por uno.','With three airways it is easy to miss a crossing: compare the waypoints one by one.'),
   demo:"@clear @L:MPTO L1 @pick:{rwy} @pick:{sid} R6 @clear @L:PALMO R5 'UG430 L1 'TALUK R1 'UR640 L2 'GUSKE R2 'UM782 L3 'PIKIS R3 R6 R6 FPLN L6 L1 L1 @pick:{appr0} @pick:PIKI1B @pick:HOMES R6 @nodisco",
   items:[dep('rwy','sid'),route('PALMO','TALUK','BOLOS','GUSKE','URSUS','PIKIS'),arrival('appr0','PIKI1B','HOMES'),joined]}),
  phase({t:L('Llegan la hoja de carga y la tarjeta de despegue.','The load sheet and the takeoff card arrive.'),sheet:d=>[...wSheet(d),...cSheet(d,d.rwy)],h:L('INIT B y después PERF.','INIT B, then PERF.'),w:cW,demo:`${WEIGHTS} ${CARD}`,items:[...weights,...speeds]}),
  phase({pre:()=>fly({after:'GUSKE',frac:0.4,utc:T(15,44),fob:5}),t:L('El ATIS avisa: la 08R puede cerrar y se usaría la {appr}. Déjalo listo sin tocar el plan activo.','The ATIS warns that 08R may close and {appr} would be used. Have it ready without touching the active plan.'),sheet:d=>aSheet(d,'KMIA',`PIKI1B · ${d.appr}`),
   h:L('Copia el activo al SEC, cambia ahí la llegada (vía HOMES) y pon ahí también los datos de aproximación.','Copy the active plan to SEC, change the arrival there (HOMES via), and enter the approach data there too.'),w:L('Si la 08R no cierra, no habrás tocado nada. Si cierra, serán dos teclas.','If 08R does not close, you will not have touched anything. If it does, it will take two keys.'),
   demo:`@clear SECFPLN L1 R1 L6 L1 L1 @pick:{appr} @pick:PIKI1B @pick:HOMES R6 SECFPLN R2 R6 R6 ${REPORT} '{mda} R2`,
   items:[I('Llegada en el plan secundario','Arrival in the secondary plan',d=>S.sec?.arr?.appr===d.appr&&S.sec.arr.star==='PIKI1B'&&S.sec.arr.via==='HOMES'),I('QNH en el secundario','QNH in the secondary',d=>S.sec?.perf?.qnh===d.qnh),I('Mínimos en el secundario','Minimums in the secondary',d=>S.sec?.perf?.mda===d.mda),I('Plan activo sin tocar','Active plan untouched',d=>S.arr.appr===d.appr0)]}),
  phase({pre:()=>fly({after:'URSUS',frac:0.4,utc:T(16,6),fob:4.3}),t:L('«Pista 08R cerrada, espere la {appr}». Hazlo activo.','“Runway 08R closed, expect {appr}”. Make it active.'),h:L('ACTIVATE SEC está en el índice SEC.','ACTIVATE SEC is on the SEC index.'),w:L('Después de activar siempre se mira el ILS: es la prueba de que el cambio llegó a todas partes.','After activating, you always look at the ILS: it proves the change reached everywhere.'),
   demo:'@clear SECFPLN L4',items:[arrival('appr','PIKI1B','HOMES'),tuned,I('QNH','QNH',d=>S.perf.qnh===d.qnh),mins]}),
  phase({pre:()=>fly({after:'BISCA',frac:0.5,phase:'DES',alt:8000,utc:T(16,44),fob:3.7}),t:L('«Autorizado para la {appr}». Activa la fase que toca y, por si acaso, pon la aceleración de la frustrada en {acc} ft.','“Cleared for the {appr}”. Activate the right phase and, just in case, set the go-around acceleration to {acc} ft.'),
   h:L('Las dos cosas están en PERF.','Both are on PERF.'),w:L('Lo que prepares antes de una frustrada es lo único que tendrás durante ella.','What you prepare before a go-around is all you will have during it.'),demo:"@clear PERF L6 L6 R6 '/{acc} L1",items:[inAppr,I('Altitud de aceleración','Acceleration altitude',d=>S.perf.ga.acc===d.acc)]}),
  phase({pre:()=>{ if(S.air?.phase!=='GA') goAround({alt:3000,utc:T(16,58),fob:3.1}) },t:L('Motor y al aire por viento. «{flt}, prevea otra aproximación, ahora {appr3}, desde HOMES».','Go-around because of the wind. “{flt}, expect another approach, now {appr3}, from HOMES”.'),
   h:L('ARRIVAL otra vez, sin STAR y con la vía HOMES.','ARRIVAL again, no STAR and with the HOMES via.'),w:L('Una STAR te mandaría lejos otra vez. La vía une la frustrada con la nueva final.','A STAR would send you far away again. The via joins the missed approach to the new final.'),
   demo:'@clear FPLN L6 L1 L1 @pick:{appr3} @pick:NO_STAR @pick:HOMES R6 @nodisco',items:[I('Nueva aproximación con vía y sin STAR','New approach with via and no STAR',d=>S.arr.appr===d.appr3&&!S.arr.star&&S.arr.via==='HOMES'),joined,tuned]}),
  phase({t:L('Segundo intento: «viento y QNH nuevos, autorizado para la {appr3}». Deja listo lo que falta.','Second attempt: “new wind and QNH, cleared for the {appr3}”. Complete what is missing.'),sheet:d=>[[L('Viento','Wind'),d.wind2],['QNH',d.qnh2]],
   h:L('PERF: hay una fase que activar de nuevo y dos datos que actualizar.','PERF: there is a phase to activate again and two entries to update.'),w:L('La fase de aproximación hay que activarla otra vez después de cada frustrada.','The approach phase must be activated again after every go-around.'),
   demo:"@clear PERF L6 L6 '{qnh2} L1 '{wind2} L3",items:[inAppr,I('QNH nuevo','New QNH',d=>S.perf.qnh===d.qnh2),I('Viento nuevo','New wind',d=>windIs(d.wind2))]})]}

const setup=()=>go('MENU')
export default Object.fromEntries(Object.entries({'flight-kmia':kmia,'flight-mroc':mroc,'flight-divert':divert,'flight-mpto':mpto}).map(([id,f])=>[id,{...f,setup}]))
