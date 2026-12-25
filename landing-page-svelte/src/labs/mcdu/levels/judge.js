// Levels 19 and 20: the MCDU is loaded with one wrong entry, or shows a message. Each task picks its case from a pool, so
// "Repeat without hints" gives other cases in another order.
import {S,reset,setAir,applySid} from '../engine.js'
import {has,idx,noDisco,initA,dep,arr,fuel,takeoff,go,ilsOk,windIs,atis,card,p3} from './setup.js'

const L=(es,en)=>({es,en})
const shuffle=(r,l)=>{ const a=[...l]; for(let i=a.length-1;i>0;i--){ const j=r.int(0,i); [a[i],a[j]]=[a[j],a[i]] } return a }
/** A new MCDU, keeping only what belongs to the page. */
const fresh=()=>reset({explain:S.explain,brt:S.brt})
const ROUTE=['ESPOX','TALUK','BOLOS','GUSKE','URSUS','PIKIS','FLORI','BISCA','HOMES','EVERG']

/* ---------- Find the error ---------- */
function ground(d){ fresh(); initA(true); dep(); arr('ILS08R','PIKI1B','HOMES'); S.fuel.zfw=+d.zfw; S.fuel.zfwcg=27.5; S.fuel.block=9.5; takeoff({v1:d.v1,vr:d.vr,v2:d.v2,flaps:d.flaps,ths:d.ths,flex:d.flex}); go('FPLN') }
function flight(d){ ground(d); setAir({after:'GUSKE',frac:0.5,utc:15*60+40,fob:4.9}); const [a,b]=d.wind.split('/'); Object.assign(S.perf,{qnh:d.qnh,temp:d.temp,wind:`${a}°/${b.padStart(3,'0')}`,mda:d.mda}) }
const plain=()=>S.fpln.filter(x=>x.t==='wpt'&&!x.kind).map(x=>x.id).join(' ')
const same=d=>noDisco()&&!S.tmpy&&S.arr.appr==='ILS08R'&&S.arr.star==='PIKI1B'&&S.arr.via==='HOMES'&&ilsOk()&&S.init.altn==='KFLL'&&S.init.crz===350&&S.fuel.zfw===+d.zfw
const groundOk=d=>same(d)&&plain()===ROUTE.join(' ')&&S.dep.rwy==='07'&&S.dep.sid==='ESPO1A'&&['v1','vr','v2','flaps','ths','flex'].every(k=>S.perf[k]===d[k])
const flightOk=d=>same(d)&&plain().endsWith(ROUTE.slice(4).join(' '))&&S.perf.qnh===d.qnh&&S.perf.mda===d.mda&&S.perf.temp===d.temp&&windIs(d.wind)
const groundSheet=d=>[[L('Ruta','Route'),ROUTE.slice(0,6).join(' ')],[L('Salida','Departure'),'07 · ESPO1A'],[L('Llegada','Arrival'),'PIKI1B · HOMES · ILS08R'],[L('Alterno','Alternate'),'KFLL'],[L('Crucero','Cruise'),'FL350'],['ZFW',d.zfw+' t'],['V1 / VR / V2',`${d.v1} / ${d.vr} / ${d.v2}`],['Flaps / THS',`${d.flaps} / ${d.ths}`],['FLEX',d.flex+' °C']]
const flightSheet=d=>[[L('Llegada','Arrival'),'PIKI1B · HOMES · ILS08R'],[L('Viento','Wind'),d.wind],['QNH',d.qnh],[L('Temperatura','Temperature'),d.temp+' °C'],[L('Mínimos (BARO)','Minimums (BARO)'),d.mda+' ft'],[L('Alterno','Alternate'),'KFLL'],[L('Crucero','Cruise'),'FL350'],['ZFW',d.zfw+' t']]
const TG=L('En tierra, antes de salir: hay un solo dato que no coincide con la hoja. Encuéntralo y corrígelo.','On the ground, before departure: one entry does not match the sheet. Find it and correct it.')
const TA=L('En crucero, con la llegada ya preparada: hay un solo dato que no coincide con la hoja. Encuéntralo y corrígelo.','In cruise, with the arrival already prepared: one entry does not match the sheet. Find it and correct it.')
const G=(bad,h,w,demo)=>({pre:d=>{ ground(d); bad(d) },t:TG,sheet:groundSheet,ok:groundOk,h,w,demo})
const A=(bad,h,w,demo)=>({pre:d=>{ flight(d); bad(d) },t:TA,sheet:flightSheet,ok:flightOk,h,w,demo})
const DEP="@L:MROC L1 L1 @pick:07 @pick:ESPO1A R6 @clear PERF '{v1} L1 '{vr} L2 '{v2} L3"
const FAULTS={
 zfw:G(d=>{ S.fuel.zfw=+(d.zfw-10).toFixed(1) },L('Mira los pesos en INIT B.','Look at the weights on INIT B.'),L('Un ZFW diez toneladas más bajo da velocidades y combustible falsos, y el FMGC no puede saberlo. Compara siempre TOW con la hoja de carga.','A ZFW ten tonnes too low gives false speeds and fuel, and the FMGC cannot tell. Always compare TOW with the load sheet.'),"@clear INIT RIGHT '{zfw} R1"),
 crz:G(()=>{ S.init.crz=250; S.init.crzTemp=-34 },L('Mira INIT A con calma.','Look at INIT A calmly.'),L('Con un crucero mal cargado, el ascenso, el tiempo y el combustible salen mal en todas las páginas.','With the wrong cruise level, climb, time and fuel are wrong on every page.'),"@clear INIT '350 L6"),
 altn:G(()=>{ S.init.altn='MPTO' },L('¿A dónde irías si Miami cierra? Mira INIT A.','Where would you go if Miami closed? Look at INIT A.'),L('Un alterno equivocado cambia el combustible mínimo al llegar. Aquí parecería que falta mucho combustible.','A wrong alternate changes the minimum fuel on arrival. Here it would look as if a lot of fuel were missing.'),"@clear INIT 'KFLL L2"),
 disco:G(()=>{ S.fpln.splice(idx('GUSKE')+1,0,{t:'disco'}) },L('Recorre el F-PLN línea por línea.','Go through the F-PLN line by line.'),L('Una discontinuidad en mitad de la ruta pasa inadvertida en tierra y aparece cuando el avión deja de seguir el plan.','A discontinuity in the middle of the route goes unnoticed on the ground and shows up when the aircraft stops following the plan.'),'@clear @nodisco'),
 skip:G(d=>{ S.fpln.splice(idx(d.lost),1) },L('Compara cada punto del F-PLN con la ruta de la hoja.','Compare every waypoint on the F-PLN with the route on the sheet.'),L('El plan se ve perfecto y sin cortes, pero no es la ruta autorizada. Solo se descubre comparando punto por punto.','The plan looks perfect, with no gaps, but it is not the cleared route. You only find out by comparing point by point.'),"@clear '{lost} @L:{after} @nodisco R6"),
 sid:G(d=>{ applySid('25','ESPO1B'); Object.assign(S.perf,{v1:d.v1,vr:d.vr,v2:d.v2}) },L('Mira la primera línea del F-PLN.','Look at the first line of the F-PLN.'),L('Al corregir la pista se borran las velocidades: hay que volver a escribirlas. Cargar la pista contraria es más común de lo que parece.','Correcting the runway erases the speeds: you must type them again. Loading the opposite runway is more common than it seems.'),'@clear '+DEP),
 v2:G(d=>{ S.perf.v2=d.v2+10 },L('Compara PERF con la tarjeta de despegue.','Compare PERF with the takeoff card.'),L('El FMGC solo comprueba que las velocidades estén en orden. Que sean las correctas lo comprueban ustedes dos leyendo la hoja.','The FMGC only checks that the speeds are in order. Whether they are the right ones is for the two of you to check against the sheet.'),"@clear PERF '{v2} L3"),
 ils:G(()=>{ Object.assign(S.rad,{ils:{id:'IVBU',f:'109.50'},ilsCrs:93,ilsAuto:false}) },L('Mira RAD NAV: el texto grande es una sintonía manual.','Look at RAD NAV: large text is a manual tuning.'),L('Alguien sintonizó a mano el ILS de la 09. Lo manual gana a lo automático y se queda ahí aunque cambies de pista.','Someone tuned the 09 ILS by hand. Manual beats automatic, and it stays there even if you change the runway.'),'@clear RADNAV CLR L3'),
 qnh:A(d=>{ S.perf.qnh=d.badQnh },L('Compara PERF APPR con el ATIS.','Compare PERF APPR with the ATIS.'),L('Dos cifras cambiadas de lugar. Cada hectopascal son unos 27 pies, así que aquí volarías cientos de pies más bajo de lo que crees.','Two digits swapped. Each hectopascal is about 27 feet, so here you would fly hundreds of feet lower than you think.'),"@clear PERF R6 R6 '{qnh} L1"),
 appr:A(()=>arr('ILS12','PIKI1B','HOMES'),L('¿Qué pista dice el final del F-PLN?','Which runway does the end of the F-PLN show?'),L('El plan, el ILS y PERF coinciden entre sí, y aun así todos llevan a la pista equivocada. La referencia es el ATIS, no el propio MCDU.','The plan, the ILS and PERF agree with each other, yet they all lead to the wrong runway. The reference is the ATIS, not the MCDU itself.'),'@clear FPLN L6 L1 L1 @pick:ILS08R @pick:PIKI1B @pick:HOMES R6'),
 mda:A(()=>{ S.perf.mda=120 },L('Mira los mínimos en PERF APPR.','Look at the minimums on PERF APPR.'),L('Con un mínimo demasiado bajo, el aviso llegaría cuando ya deberías haberte ido al aire.','With a minimum set too low, the callout would come after you should already have gone around.'),"@clear PERF R6 R6 '{mda} R2"),
 via:A(()=>{ arr('ILS08R','PIKI1B',null); Object.assign(S.rad,{ilsAuto:true}) },L('Mira cómo se unen la STAR y la aproximación.','Look at how the STAR joins the approach.'),L('Falta la vía HOMES y quedó un corte. Borrar el corte lo taparía con un tramo directo que no es el publicado.','The HOMES via is missing and a gap was left. Clearing the gap would hide it with a direct leg that is not the published one.'),'@clear FPLN L6 L1 L1 @pick:ILS08R @pick:PIKI1B @pick:HOMES R6')
}

/* ---------- Messages ---------- */
function cruise(d,{after='GUSKE',frac=0.5,utc=15*60+40,fob=5,crz=350,msg,c='a'}){ fresh(); initA(true); dep(); arr('ILS08R'); fuel(); S.init.crz=crz; setAir({after,frac,utc,fob}); go('FPLN'); S.msg={t:msg,c} }
const M=(name,o)=>({...o,t:L(`Aparece ${name} en el scratchpad. ${o.t.es}`,`${name} appears on the scratchpad. ${o.t.en}`)})
const ask=(a,...o)=>({a,opts:o.map(([es,en])=>({es,en}))})
const MESSAGES={
 dest:M('ENTER DEST DATA',{t:L('Di qué significa y resuélvelo con el ATIS.','Say what it means and solve it with the ATIS.'),pre:d=>cruise(d,{msg:'ENTER DEST DATA'}),
  sheet:d=>[['ATIS KMIA','ILS08R'],['QNH',d.qnh],[L('Temperatura','Temperature'),d.temp+' °C'],[L('Viento','Wind'),d.wind]],
  ask:ask(1,['No hay ruta cargada hasta el destino','There is no route loaded to the destination'],['Faltan el QNH, la temperatura y el viento del destino','The destination QNH, temperature and wind are missing'],['El destino no está en la base de datos','The destination is not in the database']),
  h:L('PERF, R6 dos veces hasta APPR. {qnh} → L1, {temp} → L2 y {wind} → L3.','PERF, R6 twice to APPR. {qnh} → L1, {temp} → L2 and {wind} → L3.'),
  w:L('Sale cerca de 180 millas antes de llegar. Sin esos datos el FMGC no puede calcular bien el descenso ni la VAPP.','It appears about 180 miles out. Without those entries the FMGC cannot compute the descent or VAPP properly.'),
  demo:"@clear PERF R6 R6 '{qnh} L1 '{temp} L2 '{wind} L3",ok:d=>S.perf.qnh===d.qnh&&S.perf.temp===d.temp&&windIs(d.wind)}),
 efob:M('DEST EFOB BELOW MIN',{t:L('Antes de pensar en desviarte, busca la causa: compara los vientos cargados con los de la hoja.','Before thinking of a diversion, look for the cause: compare the winds entered with those on the sheet.'),
  pre:d=>{ cruise(d,{after:'BOLOS',frac:0.2,utc:15*60+10,fob:5.6,msg:'DEST EFOB BELOW MIN'}); S.wind.crz=[{dir:d.dir,spd:d.spd+100,alt:35000}] },
  sheet:d=>[[L('Viento a FL350','Wind at FL350'),`${p3(d.dir)}° / ${d.spd} kt`]],
  ask:ask(0,['Se calcula que llegarás con menos del combustible mínimo','You are predicted to arrive with less than the minimum fuel'],['Ya queda menos combustible del mínimo a bordo','There is already less than the minimum fuel on board'],['El alterno está demasiado lejos','The alternate is too far away']),
  h:L('VERT REV de cualquier punto, L5 (<WIND). Escribe {dir}/{spd}/350 y pulsa L1. Mira después el EFOB.','VERT REV of any waypoint, L5 (<WIND). Type {dir}/{spd}/350 and press L1. Then look at the EFOB.'),
  w:L('Es una predicción y vale lo que valen los datos que le diste. Si los datos están bien y el mensaje sigue, entonces sí: otro nivel, un directo o un desvío.','It is a prediction, only as good as the data you gave it. If the data is right and the message stays, then yes: another level, a direct, or a diversion.'),
  demo:"@clear @R:GUSKE L5 '{dir}/{spd}/350 L1",ok:d=>S.wind.crz.length===1&&S.wind.crz[0].spd===d.spd&&S.wind.crz[0].dir===d.dir&&S.wind.crz[0].alt===35000}),
 disco:M('LAT DISCONT AHEAD',{t:L('El control te autoriza directo de URSUS a PIKIS. Di qué significa y resuélvelo.','ATC clears you direct from URSUS to PIKIS. Say what it means and solve it.'),pre:d=>{ cruise(d,{frac:0.95,utc:15*60+50,msg:'LAT DISCONT AHEAD'}); S.fpln.splice(idx('URSUS')+1,0,{t:'disco'}) },
  ask:ask(2,['Te has desviado de la ruta','You have drifted off the route'],['El siguiente punto no existe','The next waypoint does not exist'],['En unos segundos la ruta se corta y el avión dejará de seguirla','In a few seconds the route breaks and the aircraft will stop following it']),
  h:L('F-PLN, CLR y el LSK izquierdo de la discontinuidad.','F-PLN, CLR and the left LSK of the discontinuity.'),
  w:L('Sale unos 30 segundos antes del corte. Si no haces nada, el piloto automático mantiene el rumbo que llevaba.','It appears about 30 seconds before the gap. If you do nothing, the autopilot holds the heading it had.'),
  demo:'@clear @nodisco',ok:()=>noDisco()&&has('URSUS')&&idx('PIKIS')===idx('URSUS')+1}),
 ils:M('RWY/LS MISMATCH',{t:L('Vas a la 08R. Di qué significa y resuélvelo.','You are going to 08R. Say what it means and solve it.'),pre:d=>{ cruise(d,{after:'PIKIS',utc:16*60+12,fob:4.2,msg:'RWY/LS MISMATCH'}); Object.assign(S.rad,{ils:{id:'ITXN',f:'108.30'},ilsCrs:127,ilsAuto:false}) },
  ask:ask(1,['El ILS de la pista está averiado','The runway ILS is out of service'],['El ILS sintonizado no es el de la pista del plan','The ILS tuned is not the one for the runway in the plan'],['La pista es demasiado corta','The runway is too short']),
  h:L('RAD NAV, CLR y L3: quita la sintonía manual y vuelve la automática. También vale escribir IMIA.','RAD NAV, CLR and L3: it removes the manual tuning and automatic returns. Typing IMIA works too.'),
  w:L('Con el ILS de otra pista, las barras te llevarían a otro sitio con toda precisión.','With the ILS of another runway, the bars would guide you very precisely to the wrong place.'),
  demo:'@clear RADNAV CLR L3',ok:()=>ilsOk()}),
 takeoff:M('CHECK TAKEOFF DATA',{t:L('Acaban de cambiarte a la pista 25. Di qué significa y resuélvelo con la tarjeta nueva.','You have just been moved to runway 25. Say what it means and solve it with the new card.'),
  pre:d=>{ fresh(); initA(true); dep('25','ESPO1B'); arr('ILS08R'); fuel(); takeoff({v1:null,vr:null,v2:null,flaps:3,ths:'UP2.0',flex:70}); go('FPLN'); S.msg={t:'CHECK TAKEOFF DATA',c:'a'} },
  sheet:d=>[['V1 / VR / V2',`${d.v1} / ${d.vr} / ${d.v2}`],['Flaps / THS',`${d.flaps} / ${d.ths}`],['FLEX',d.flex+' °C']],
  ask:ask(0,['Los datos de PERF pueden ser de otra pista','The PERF data may belong to another runway'],['Falta combustible para despegar','There is not enough fuel to take off'],['La pista está cerrada','The runway is closed']),
  h:L('PERF: V1, VR y V2 en L1, L2 y L3; {flaps}/{ths} → R3 y {flex} → R4.','PERF: V1, VR and V2 into L1, L2 and L3; {flaps}/{ths} → R3 and {flex} → R4.'),
  w:L('Borró las velocidades, pero flaps y FLEX siguen siendo los de antes y nadie más te lo dirá.','It erased the speeds, but flaps and FLEX are still the old ones, and nothing else will tell you.'),
  demo:"@clear PERF '{v1} L1 '{vr} L2 '{v2} L3 '{flaps}/{ths} R3 '{flex} R4",ok:d=>['v1','vr','v2','flaps','ths','flex'].every(k=>S.perf[k]===d[k])}),
 step:M('STEP AHEAD',{t:L('Pides FL370 y el control responde: «imposible, mantenga FL350». Di qué significa el mensaje y deja el plan como te autorizaron.','You request FL370 and ATC answers: “unable, maintain FL350”. Say what the message means and leave the plan as cleared.'),pre:d=>{ cruise(d,{frac:0.9,utc:15*60+48,msg:'STEP AHEAD',c:'w'}); S.steps=[{alt:37000,at:'URSUS'}] },
  ask:ask(2,['El avión ya empezó a subir','The aircraft has started to climb'],['Hay tráfico justo encima','There is traffic just above'],['Te acercas al punto donde programaste cambiar de nivel','You are near the point where you programmed a level change']),
  h:L('VERT REV, R5 (STEP ALTS>), CLR y L1.','VERT REV, R5 (STEP ALTS>), CLR and L1.'),
  w:L('El avión no sube solo, pero si dejas el cambio en el plan, la hora y el combustible previstos serán falsos.','The aircraft does not climb by itself, but if you leave the change in the plan, the predicted time and fuel will be false.'),
  demo:'@clear @R:PIKIS R5 CLR L1',ok:()=>!S.steps.length}),
 offset:M('DELETING OFFSET',{t:L('Volabas desplazado {ofst}{side}, hiciste un directo a PIKIS y el control quiere que sigas desplazado. Di qué significa y resuélvelo.','You were offset {ofst}{side}, you flew direct to PIKIS, and ATC wants you to stay offset. Say what it means and solve it.'),pre:d=>{ cruise(d,{after:'URSUS',frac:0.2,utc:15*60+58,msg:'DELETING OFFSET',c:'w'}); S.fpln[0]={t:'wpt',id:'T-P',kind:'tp',lat:S.air.lat,lon:S.air.lon} },
  ask:ask(1,['El desplazamiento terminará en unos minutos','The offset will end in a few minutes'],['El FMGC ha borrado el desplazamiento por el cambio de ruta','The FMGC has deleted the offset because the route changed'],['El desplazamiento es demasiado grande','The offset is too large']),
  h:L('LAT REV de T-P (primera línea), {ofst}{side} → L2 e INSERT* (R6).','T-P LAT REV (first line), {ofst}{side} → L2 and INSERT* (R6).'),
  w:L('El avión volvería a la ruta sin preguntar. Si el control te quería fuera de ella, hay que ponerlo otra vez.','The aircraft would go back to the route without asking. If ATC wanted you off it, you must enter it again.'),
  demo:"@clear @L:T-P '{ofst}{side} L2 R6",ok:d=>!S.tmpy&&S.fpln[0]?.ofst?.n===d.ofst&&S.fpln[0].ofst.side===d.side}),
 gps:M('GPS PRIMARY LOST',{t:L('Di qué significa y comprueba si la navegación sigue siendo precisa.','Say what it means and check whether navigation is still accurate.'),pre:d=>cruise(d,{msg:'GPS PRIMARY LOST'}),
  ask:ask(0,['La posición ya no usa el GPS, sino los IRS y las radioayudas','The position no longer uses GPS but the IRS and the navaids'],['El avión no sabe dónde está','The aircraft does not know where it is'],['La base de datos ha vencido','The database has expired']),
  h:L('Tecla PROG, línea de abajo: compara REQUIRED con ESTIMATED y busca HIGH.','PROG key, bottom line: compare REQUIRED with ESTIMATED and look for HIGH.'),
  w:L('Con precisión HIGH puedes seguir. Con LOW no podrías volar una llegada que dependa del GPS, y habría que decírselo al control.','With HIGH accuracy you can go on. With LOW you could not fly an arrival that depends on GPS, and ATC would have to know.'),
  demo:'@clear PROG',ok:()=>S.page==='PROG'})
}
export const POOLS={FAULTS,MESSAGES}

const pool=(P,n)=>Array.from({length:n},(_,i)=>({of:d=>P[d.cases[i]]}))
const QNH=[[1012,1021],[1013,1031],[1014,1041]]
export default [
 {id:'find-error',group:'judge',
  data:{cases:['zfw','disco','ils','skip','qnh','appr'],zfw:'61.2',v1:142,vr:145,v2:149,flaps:1,ths:'UP0.8',flex:55,lost:'URSUS',after:'PIKIS',qnh:1013,badQnh:1031,temp:27,wind:'090/12',mda:210},
  vary:r=>{ const [qnh,badQnh]=r.pick(QNH), [lost,after]=r.pick([['URSUS','PIKIS'],['BOLOS','GUSKE'],['GUSKE','URSUS']]); return {cases:shuffle(r,Object.keys(FAULTS)).slice(0,6),zfw:r.dec(58,61.5),...card(r),lost,after,...atis(r),qnh,badQnh,mda:r.pick([210,220,230])} },
  name:L('Encuentra el error','Find the error'),
  intro:L('Otra persona cargó el MCDU y dejó un dato mal en cada caso. No se te dice dónde: compara las páginas con la hoja y corrígelo. Al repetir salen otros casos.','Someone else loaded the MCDU and left one wrong entry in each case. You are not told where: compare the pages with the sheet and correct it. Repeating gives other cases.'),
  setup(){},tasks:pool(FAULTS,6)},
 {id:'messages',group:'judge',
  data:{cases:['dest','disco','ils','efob','step','takeoff'],qnh:1016,temp:27,wind:'090/12',dir:30,spd:35,ofst:10,side:'R',v1:136,vr:138,v2:143,flaps:2,ths:'DN0.3',flex:48},
  vary:r=>({cases:shuffle(r,Object.keys(MESSAGES)).slice(0,6),...atis(r),dir:r.int(10,40,10),spd:r.int(25,45,5),ofst:r.int(5,15,5),side:r.pick(['L','R']),...card(r)}),
  name:L('Mensajes','Messages'),
  intro:L('Aparece un mensaje. Primero dices qué significa y después lo resuelves. Al repetir salen otros mensajes.','A message appears. First you say what it means, then you solve it. Repeating gives other messages.'),
  setup(){},tasks:pool(MESSAGES,6)}
]
