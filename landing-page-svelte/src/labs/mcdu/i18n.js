// Interface text, English overrides of the page help and the key help of the MCDU trainer.
export const UIS={
 es:{sheet:'Hoja de datos',showMe:'Muéstrame',stopDemo:'Detener',solo:'Repetir sin pistas',soloTag:'Sin pistas',soloClean:'Sin pistas y sin errores. ¡Muy bien!',soloErrors:n=>`Completado sin pistas, con ${n} ${n===1?'mensaje':'mensajes'} de error. Repítelo hasta que salga limpio.`,soloBadge:'Completado sin pistas ni errores',
  check:'Comprobar',fixIt:'Corregir por mí y seguir',failed:n=>n===1?'Un dato no coincide con lo que te pidieron:':`${n} datos no coinciden con lo que te pidieron:`,phaseOf:(i,n)=>`Fase ${i}/${n}`,phase:n=>`Fase ${n}`,ofItems:(r,t)=>`${r} de ${t}`,
  gradeText:(ok,p)=>ok?'sobre 100. Aprobado.':`sobre 100. Se aprueba con ${p}.`,gradeData:(r,t)=>`Datos correctos en la primera comprobación: ${r} de ${t}`,gradeErrors:(n,l)=>`Mensajes de error: ${n} (−${l})`,gradeHints:(n,l)=>`Pistas: ${n} (−${l})`,byPhase:'Ver por fase',
  again:'Volar otra vez con otros datos',otherData:'Volar con otros datos',loadError:'No se pudo cargar el vuelo. Comprueba la conexión.',coldNote:'El vuelo empieza con el MCDU en frío.',
  gradeNote:(p,e,m,h)=>`Recibes autorizaciones y hojas, sin que se te diga qué tecla pulsar. Carga los datos y pulsa Comprobar. Cuenta lo correcto a la primera; cada mensaje de error resta ${e} (hasta ${m}) y cada pista ${h}. «Muéstrame» deja la fase en cero. Se aprueba con ${p}.`,
  askQ:'¿Qué significa?',askNo:'No es eso. Prueba otra vez.',
  soloNote:'«Repetir sin pistas» cambia los datos y oculta las ayudas.',resume:n=>`Seguir en la tarea ${n}`,fromStart:'Desde el principio',
  lvl:n=>`Nivel ${n}`,lvlDone:n=>`Nivel ${n} completado`,taskDone:'✓ Tarea completada',mcduReset:'MCDU reiniciado',
  free:'Modo libre',pickEx:'Elegir un ejercicio',freeTask:'Explora el MCDU a tu ritmo. Empieza con MCDU MENU → L1, o con INIT.',
  completed:'completado',viewLevels:'Ver niveles',nextUp:(n,name)=>`Siguiente: Nivel ${n}, ${name}.`,lastDone:'Completaste el último nivel.',startNext:n=>`Empezar nivel ${n}`,
  taskOf:(i,n)=>`Tarea ${i}/${n}`,hint:'Pista',hideHint:'Ocultar pista',showHint:'Ver pista',skip:'Saltar tarea',inProgress:'en curso',
  restartLv:'Reiniciar nivel',exitFree:'Salir a modo libre',startLv:n=>`Iniciar nivel ${n}`,lvComplete:'Nivel completado.',lvMore:'Puedes seguir con el siguiente o repetir este.',allDone:'¡Terminaste todos los niveles!',
  startNote:prev=>`Iniciar el nivel reinicia el MCDU y precarga lo necesario${prev?' (los datos de los niveles anteriores)':''}.`,
  inspTitle:'Inspector de teclas',inspExplain:'<b>Modo explicar activo.</b> Pulsa cualquier tecla o LSK y aquí verás qué hace, sin ejecutarla. Desactívalo para volver a operar el MCDU.',
  inspIdle:'Pasa el cursor por cualquier tecla para ver qué hace. En el teléfono, activa <b>Modo explicar</b> y toca la tecla.',
  keyTag:'TECLA',keyboard:'Teclado',typeChar:k=>`Escribe «${k}» en el scratchpad (última línea). Luego pulsa un LSK para llevar el texto a un campo.`,
  noFn:'Sin función en esta página.',lskName:(side,n)=>`LSK ${side==='L'?'izquierdo':'derecho'} ${n}`,thisPage:'Esta página',
  toInitB:'Pasa a INIT B.',toInitA:'Vuelve a INIT A.',scrollList:'Desplazan la lista.',slash:'Barra',why:'¿Por qué?',hideWhy:'Ocultar por qué',terms:(n,t)=>n===t?`${t} términos`:`${n} de ${t} términos`},
 en:{sheet:'Data sheet',showMe:'Show me',stopDemo:'Stop',solo:'Repeat without hints',soloTag:'No hints',soloClean:'No hints and no errors. Well done!',soloErrors:n=>`Completed without hints, with ${n} error ${n===1?'message':'messages'}. Repeat it until it comes out clean.`,soloBadge:'Completed without hints or errors',
  check:'Check',fixIt:'Fix it for me and go on',failed:n=>n===1?'One entry does not match what you were asked for:':`${n} entries do not match what you were asked for:`,phaseOf:(i,n)=>`Phase ${i}/${n}`,phase:n=>`Phase ${n}`,ofItems:(r,t)=>`${r} of ${t}`,
  gradeText:(ok,p)=>ok?'out of 100. Passed.':`out of 100. The pass mark is ${p}.`,gradeData:(r,t)=>`Correct entries on the first check: ${r} of ${t}`,gradeErrors:(n,l)=>`Error messages: ${n} (−${l})`,gradeHints:(n,l)=>`Hints: ${n} (−${l})`,byPhase:'See by phase',
  again:'Fly again with other data',otherData:'Fly with other data',loadError:'The flight could not be loaded. Check your connection.',coldNote:'The flight starts with a cold MCDU.',
  gradeNote:(p,e,m,h)=>`You get clearances and sheets, without being told which key to press. Enter the data and press Check. What is right the first time counts; each error message takes off ${e} (up to ${m}) and each hint ${h}. “Show me” scores zero for that phase. The pass mark is ${p}.`,
  askQ:'What does it mean?',askNo:'Not that one. Try again.',
  soloNote:'“Repeat without hints” changes the data and hides the help.',resume:n=>`Continue at task ${n}`,fromStart:'From the start',
  lvl:n=>`Level ${n}`,lvlDone:n=>`Level ${n} complete`,taskDone:'✓ Task complete',mcduReset:'MCDU reset',
  free:'Free mode',pickEx:'Pick an exercise',freeTask:'Explore the MCDU at your own pace. Start with MCDU MENU → L1, or with INIT.',
  completed:'complete',viewLevels:'View levels',nextUp:(n,name)=>`Next: Level ${n}, ${name}.`,lastDone:'You finished the last level.',startNext:n=>`Start level ${n}`,
  taskOf:(i,n)=>`Task ${i}/${n}`,hint:'Hint',hideHint:'Hide hint',showHint:'Show hint',skip:'Skip task',inProgress:'in progress',
  restartLv:'Restart level',exitFree:'Exit to free mode',startLv:n=>`Start level ${n}`,lvComplete:'Level complete.',lvMore:'Move on to the next one or repeat this one.',allDone:'You finished every level!',
  startNote:prev=>`Starting the level resets the MCDU and preloads what it needs${prev?' (the data from earlier levels)':''}.`,
  inspTitle:'Key inspector',inspExplain:'<b>Explain mode on.</b> Press any key or LSK to see what it does here, without running it. Turn it off to operate the MCDU again.',
  inspIdle:'Hover over any key to see what it does. On a phone, turn on <b>Explain mode</b> and tap the key.',
  keyTag:'KEY',keyboard:'Keyboard',typeChar:k=>`Types “${k}” into the scratchpad (last line). Then press an LSK to send the text to a field.`,
  noFn:'No function on this page.',lskName:(side,n)=>`${side==='L'?'Left':'Right'} LSK ${n}`,thisPage:'This page',
  toInitB:'Goes to INIT B.',toInitA:'Back to INIT A.',scrollList:'Scroll the list.',slash:'Slash',why:'Why?',hideWhy:'Hide why',terms:(n,t)=>n===t?`${t} terms`:`${n} of ${t} terms`}
};
export const KEY_HELP={
 DIR:['DIR','Direct To','Abre DIR TO para volar directo a un waypoint del plan o de la base de datos.'],
 PROG:['PROG','Progress','Progreso del vuelo: niveles CRZ/OPT/REC MAX, rumbo y distancia a un punto y precisión de navegación.'],
 PERF:['PERF','Performance','Páginas de performance por fase: TAKE OFF, CLB, CRZ, DES, APPR y GO AROUND. En tierra abre TAKE OFF.'],
 INIT:['INIT','Initialization','INIT A: ruta, aeropuertos, número de vuelo, cost index y nivel de crucero. Con → pasas a INIT B (pesos y combustible).'],
 DATA:['DATA','Data index','Monitores de posición e IRS, estado de la aeronave (A/C STATUS) y aeropuertos más cercanos.'],
 FPLN:['F-PLN','Flight plan','El plan de vuelo activo. LSK izquierdo = revisión lateral; LSK derecho = restricciones de velocidad/altitud.'],
 RADNAV:['RAD NAV','Radio navigation','Sintoniza VOR, ILS y ADF por identificador o frecuencia.'],
 FUELPRED:['FUEL PRED','Fuel prediction','Combustible estimado a bordo (EFOB) al llegar al destino y al alterno, reservas y extra.'],
 SECFPLN:['SEC F-PLN','Secondary flight plan','Plan secundario: copia del activo para preparar alternativas sin tocarlo.'],
 ATC:['ATC COMM','ATC communications','Menú de comunicaciones datalink con ATC (CPDLC). Solo el menú en este entrenador.'],
 MENU:['MCDU MENU','MCDU menu','Elige qué sistema controla el MCDU (FMGC, ATSU, AIDS, CFDS).'],
 AIRPORT:['AIRPORT','Airport','Salta en el F-PLN directamente al aeropuerto de destino, sin desplazarte línea por línea.'],
 BRT:['BRT','Bright','Aumenta el brillo de la pantalla.'],DIM:['DIM','Dim','Reduce el brillo de la pantalla.'],
 LEFT:['←','Slew left','Cambia entre páginas hermanas, como INIT A ↔ INIT B.'],RIGHT:['→','Slew right','Cambia entre páginas hermanas, como INIT A ↔ INIT B.'],
 UP:['↑','Scroll up','Desplaza listas largas (F-PLN, DIR TO, SEC): muestra los puntos siguientes.'],DOWN:['↓','Scroll down','Desplaza listas hacia atrás, de vuelta al inicio.'],
 CLR:['CLR','Clear','Borra el último carácter o un mensaje. Mantener presionado borra todo. Con el scratchpad vacío escribe CLR para borrar un campo con su LSK.'],
 OVFY:['OVFY','Overfly','Escribe Δ. En el avión real marca un waypoint para sobrevolarlo en vez de anticipar el viraje.'],
 SP:['SP','Space','Inserta un espacio en el scratchpad.'],
 '/':['/','Slash','Separa dos datos en un mismo campo: FROM/TO, ZFW/ZFWCG, velocidad/altitud.'],
 '+/-':['+/-','Sign','Escribe un signo menos (pulsa otra vez para cambiar a +). Útil para temperaturas: -54.'],
 '.':['.','Decimal','Punto decimal: 61.2, 115.90.']
};
export const KEY_EX={INIT:'Ej.: pulsa INIT y luego escribe MROC/KMIA → R1.',FPLN:'Ej.: escribe /FL240 y pulsa el LSK derecho de un waypoint.',RADNAV:'Ej.: escribe MIA → L1.',CLR:'Ej.: con el scratchpad vacío: CLR → LSK de la discontinuidad.',DIR:'Ej.: DIR → elige GUSKE → INSERT*.'};

/* =========================================================
   I18N — English overrides (Spanish is the inline default)
   ========================================================= */
export const STATIC_EN={
 map3d:'3D map',mapLoading:'Loading 3D map…',mapNoWebgl:'Your browser does not support WebGL: the 3D map is unavailable.',
 mapError:'The 3D map could not be loaded.',mapReload:'Reload page',mapEmpty:'Enter origin and destination in INIT A (e.g. MROC/KMIA → R1) to see the route.',
 mapFly:'Fly route ▶',mapPause:'Pause',mapFollow:'Follow aircraft',mapReset:'Reset view',mapProgress:'Flight progress',
 mapStage:'3D map: arrow keys to rotate, + and − to zoom in or out',mapActive:'Active plan',mapTmpy:'Temporary plan (TMPY)',
 mapScale:'Vertical scale exaggerated ×20. Simplified profile: climb 2.5 NM per 1000 ft, descent 3 NM per 1000 ft.',
 mapNoCrz:'No cruise FL: enter it in INIT A (e.g. 350 → L6) to see the vertical profile.',
 title:'A320 MCDU Trainer',
 subtitle:'Interactive Multipurpose Control & Display Unit simulator · fictional navigation data',
 explain:'? Explain mode',explainTitle:'When on, pressing a key explains it instead of running it',
 reset:'Reset MCDU',guide:'Guide',exercises:'Exercises',back:'← Qub-its',
 glossary:'Glossary',landing:'Landing →',intro:'Intro',introTitle:'Watch cockpit intro',glSearch:'Search terms',glEmpty:'No results.',close:'Close',
 simLabel:'Simulator',screenLabel:'MCDU screen',panelLabel:'Guide and exercises',closePanel:'Close panel',
 kbdNote:'Physical keyboard: letters, numbers, <kbd>/</kbd> <kbd>.</kbd> <kbd>space</kbd> · <kbd>⌫</kbd> = CLR · <kbd>Delete</kbd> = clear all · arrows = ← → ↑ ↓',
 colors:'Screen colors',
 legend1:'Amber: required data or pending action',legend2:'Cyan: field the pilot can modify',legend3:'Green: computed or active data',
 legend4:'White: titles, labels and options',legend5:'Yellow: unconfirmed temporary plan',legend6:'Magenta: speed or altitude constraints',
 howTo:'How to use it',
 c1S:'Scratchpad and LSK: the basic loop',
 c1B:'Everything you type appears on the last line (the scratchpad). To send it to a field, press the line select key (LSK) next to that field. Example: type <code>MROC/KMIA</code> and press R1 on INIT A. If the entry is invalid the scratchpad shows a message; clear it with CLR.',
 c2S:'&lt; and &gt; symbols',
 c2B:'An option with <code>&lt;</code> or <code>&gt;</code> opens another page. One with <code>*</code> runs an action (INSERT*). <code>←ERASE</code> discards a temporary change.',
 c3S:'Temporary plan (TMPY)',
 c3B:'Lateral revisions (inserting a waypoint, SID, DIR TO, changing the destination) are prepared in a yellow temporary plan. They do not affect the active plan until you press <code>INSERT*</code>. <code>←ERASE</code> discards it.',
 c4S:'Clearing a field with CLR',
 c4B:'With an empty scratchpad, CLR types <code>CLR</code>. Then press the field\'s LSK to clear it (for example, a waypoint or an F-PLN discontinuity). CLR with text deletes one character; hold it to delete everything.',
 c5S:'Scratchpad messages',
 c5B:`<ul class="msgs">
          <li><code>FORMAT ERROR</code><span>The format does not match the field.</span></li>
          <li><code>NOT IN DATABASE</code><span>The identifier does not exist in the database.</span></li>
          <li><code>ENTRY OUT OF RANGE</code><span>The value is outside the allowed limits.</span></li>
          <li><code>NOT ALLOWED</code><span>That action is not possible in that field.</span></li>
          <li><code>NOT AVAILABLE</code><span>Function not simulated in this trainer.</span></li>
          <li><code>AWY/WPT MISMATCH</code><span>The airway does not pass through that waypoint.</span></li>
          <li><code>CHECK TAKEOFF DATA</code><span>The runway or the plan changed: review the takeoff data.</span></li>
          <li><code>NO NAV INTERCEPT</code><span>On your present heading you do not cross that radial. Check whether you typed the course instead of the radial.</span></li>
          <li><code>STEP ABOVE MAX FL</code><span>The aircraft is too heavy for that level.</span></li>
          <li><code>STEP DELETED</code><span>A level change was deleted because its waypoint is no longer in the plan.</span></li>
          <li><code>DELETING OFFSET</code><span>The direct cancelled the offset.</span></li>
          <li><code>DEST EFOB BELOW MIN</code><span>You are predicted to arrive with less than the minimum fuel.</span></li>
          <li><code>LAT DISCONT AHEAD</code><span>In a few seconds you reach a discontinuity.</span></li>
          <li><code>RWY/LS MISMATCH</code><span>The ILS tuned is not the one for the runway in the plan.</span></li>
          <li><code>STEP AHEAD</code><span>You are near a programmed level change.</span></li>
          <li><code>GPS PRIMARY LOST</code><span>The position no longer uses GPS.</span></li>
          <li><code>ENTER DEST DATA</code><span>Destination QNH, temperature and wind are missing.</span></li>
          <li><code>V1/VR/V2 DISAGREE</code><span>The speeds do not satisfy V1 ≤ VR ≤ V2.</span></li>
        </ul>`,
 c6S:'This trainer\'s database',
 c6B:'Airports: <code>MROC MRLB KMIA KFLL MPTO MMUN</code>. Waypoints: <code>ESPOX TALUK BOLOS GUSKE URSUS PIKIS SELVA NAVAS TORTU ROLEX FLORI BISCA HOMES EVERG CAYOS ATLAN PUNTA KANTO COZUM LAGUN PALMO BAYAN COIBA</code>. Airways: <code>UR640 UM782 UL417 UN525 UB510 UG430 UA319</code>. VOR: <code>TIO 116.40 · LIB 114.10 · MIA 115.90 · DHP 113.30 · FLL 114.40</code>. Company routes: <code>MROCKMIA1 KMIAMROC1</code>. Coordinates, frequencies and procedures are fictional: do not use them for real navigation.',
 levels:'Levels',
 levelsNote:'All levels are unlocked: jump to any one you like. Starting a level preloads the MCDU with what that level needs.',
 progressNote:'Your progress is saved in this browser. It is not sent anywhere.'
};

const PHASE_EN=ph=>({d:`${ph} phase: ECON speed mode (based on the cost index) and speed managed by the FMGC.`,
 L1:'ACT MODE: active speed mode (ECON).',L2:'CI: cost index entered on INIT A.',L3:'MANAGED: managed speed/Mach.',L4:'SELECTED: preselected speed (not simulated).',L6:'<PREV PHASE: previous phase. In the phase being flown it is ←ACTIVATE APPR PHASE, and asks for a second press to confirm.',R6:'NEXT PHASE>: next phase.'});
export const HELP_EN={
 MENU:{d:'MCDU main menu. Choose which aircraft system this display controls. The FMGC (Flight Management & Guidance Computer) is the one used to plan the flight.',
  L1:'<FMGC: enters the flight management computer (opens A/C STATUS).',L2:'<ATSU: datalink communications (not simulated).',L3:'<AIDS: aircraft data monitoring (not simulated).',L4:'<CFDS: maintenance system (not simulated).'},
 ACSTATUS:{d:'Aircraft status: model, engines and navigation database. Before every flight, check that the active database is current (28-day AIRAC cycle).',
  L1:'ENG: installed engine model.',L2:'ACTIVE DATA BASE: validity dates and identifier of the active database.',L3:'SECOND DATA BASE: backup database. On the real aircraft it is swapped on the ground.',L5:'CHG CODE: maintenance code to change parameters (not simulated).',L6:'IDLE/PERF: engine degradation factors used by the fuel predictions.'},
 DATA:{d:'Data index: position and sensor monitors, aircraft status and nearby airports.',
  L1:'POSITION MONITOR: compares the position from each FMGC, GPS and IRS.',L2:'IRS MONITOR: status of the three inertial units (ALIGN / NAV).',L3:'GPS MONITOR (not simulated).',L4:'A/C STATUS: aircraft model and database.',L5:'CLOSEST AIRPORTS: the 4 closest airports with bearing and distance.',L6:'EQUITIME POINT (not simulated).',R1:'STORED WAYPOINTS (not simulated).'},
 POSMON:{d:'Position computed by each source. On the ground they all start from the origin airport reference.',L6:'←FREEZE: freezes the reading (not simulated).'},
 IRSMON:{d:'Status of the three inertial reference units. ALIGN = aligning; NAV = ready to navigate.',L1:'IRS1: unit detail (not simulated).',L2:'IRS2',L3:'IRS3'},
 CLOSEST:{d:'The four airports closest to the current position, with true bearing and distance. Useful for planning a diversion.',L1:'Closest airport.',L2:'Second closest.',L3:'Third.',L4:'Fourth.'},
 INITA:{d:'First page of flight preparation. Amber boxes are mandatory. Use the ← → arrows to go to INIT B.',
  L1:'CO RTE: company route. E.g. MROCKMIA1 loads origin, destination and every waypoint.',R1:'FROM/TO: origin/destination as ICAO codes. E.g. MROC/KMIA. Creates a plan with a discontinuity between them.',
  L2:'ALTN: alternate airport. E.g. KFLL.',R2:'INIT REQUEST: requests initialization data over datalink (not simulated).',
  L3:'FLT NBR: flight number, up to 8 characters. E.g. CRA450.',R3:'IRS INIT>: page to align the inertial units.',
  L4:'LAT: origin latitude; the reference used to align the IRS.',R4:'LONG: origin longitude.',R5:'WIND>: forecast winds by phase and level.',
  L5:'COST INDEX: 0–999. Low = saves fuel; high = flies faster.',
  L6:'CRZ FL/TEMP: cruise level and temperature. E.g. 350 or FL350/-54. Without a temperature, ISA is used.',R6:'TROPO: tropopause altitude in feet (36090 by default).'},
 IRSINIT:{d:'Alignment of the three inertial units (IRS) with the origin airport reference position. Requires FROM/TO on INIT A.',
  L1:'LAT: reference latitude.',R1:'LONG: reference longitude.',L2:'REFERENCE: airport used as the reference.',R2:'GPS POSITION: GPS position for comparison.',L6:'<RETURN: back to INIT A.',R6:'ALIGN IRS→: confirms the position and aligns the IRS.'},
 INITB:{d:'Weights and fuel. With ZFW and BLOCK the FMGC computes trip, reserves, takeoff and landing weights and extra fuel. Use ← → to return to INIT A.',
  L1:'TAXI: taxi fuel in tonnes (0.2 by default).',R1:'ZFW/ZFWCG: zero fuel weight (t) and its center of gravity (%MAC). E.g. 61.2/27.5.',
  L2:'TRIP/TIME: computed trip fuel and time.',R2:'BLOCK: total fuel on board before taxi (t). E.g. 9.5.',
  L3:'RTE RSV/%: route reserve. Change the percentage by typing /5.0.',L4:'ALTN/TIME: fuel and time to the alternate.',R4:'TOW/LW: estimated takeoff and landing weights.',
  L5:'FINAL/TIME: final reserve (30 min).',R5:'TRIP WIND: average wind component for the whole trip. HD or - is a headwind, TL or + a tailwind. E.g. HD025. It is no longer used once winds are entered on the WIND page.',L6:'EXTRA/TIME: fuel left over after all reserves.',R6:'MIN DEST FOB: minimum fuel on arrival (alternate + final).'},
 FPLN:{d:'Active flight plan: waypoint, estimated UTC time and speed/altitude. ↑ shows waypoints further ahead and ↓ goes back. Yellow lines are a temporary plan (TMPY), confirmed with INSERT*.',
  L1:'Empty left LSK: opens the lateral revision (LAT REV) for the waypoint. With an identifier: inserts it at that position. With CLR: deletes the waypoint or discontinuity.',
  L2:'Same as L1, for the second visible line.',L3:'Same as L1, for the third visible line.',L4:'Same as L1, for the fourth visible line.',L5:'Same as L1, for the fifth visible line.',
  R1:'Empty right LSK: opens the vertical revision (VERT REV). With data: 250/ = speed, /FL240 or /5000 = altitude, 250/FL100 = both, /+FL240 = at FL240 or above. CLR removes them.',R2:'Speed/altitude constraint for the second line.',R3:'Constraint for the third line.',R4:'Constraint for the fourth line.',R5:'Constraint for the fifth line.',
  L6:'Destination line (time, total distance, estimated fuel). Opens the destination LAT REV. With TMPY: ←ERASE discards the changes.',R6:'With TMPY: INSERT* activates the temporary plan.'},
 LATREV:{d:'Lateral revision of a waypoint: departures, arrivals, inserting the next waypoint or changing the destination. Opened with the left LSK on the F-PLN.',
  L1:'<DEPARTURE (at the origin) or <ARRIVAL (at the destination): runways, SIDs and approaches.',L2:'OFFSET: route parallel to the right or left, 1 to 50 miles. E.g. 10R. CLR removes it. Only at the FROM waypoint.',L3:'<HOLD: holding pattern at this waypoint.',L4:'<ENABLE ALTN: from this waypoint, go to the alternate airport. Creates a TMPY plan.',
  R2:'NEXT WPT: inserts a waypoint right after this one. Creates a TMPY plan.',R3:'NEW DEST: changes the destination from this waypoint on. Creates a TMPY plan.',R5:'AIRWAYS>: loads a stretch of route by airways from this waypoint.',L6:'<RETURN: back to the F-PLN.'},
 DEP:{d:'Departures from the origin airport. Pick the runway first, then the SID (standard instrument departure). The selection stays yellow until you press INSERT*.',
  L1:'Shows the selected runway / SID. Press it to go back to the runway list.',L2:'Selects the item on this line (runway or SID).',L3:'Selects the item on this line.',L4:'Selects the item on this line.',L5:'Selects the item on this line.',
  L6:'←ERASE discards the selection; <RETURN goes back to the F-PLN.',R6:'INSERT*: inserts the runway and SID into the active plan.'},
 VERTREV:{d:'Vertical revision of a waypoint: the speed limit of the phase and the speed and altitude constraints. Opened with the right LSK on the F-PLN, with an empty scratchpad. The asterisk is magenta if the constraint will be met and amber if not.',
  L2:'CLB or DES SPD LIM: speed limit below an altitude. E.g. 280/10000. CLR removes it.',L3:'SPD CSTR: maximum speed at this waypoint. E.g. 250. CLR clears it.',
  R3:'ALT CSTR: altitude at this waypoint. FL240 = at that level, +FL240 = at or above, -FL240 = at or below. CLR clears it.',L5:'<WIND: forecast winds by phase and level.',R5:'STEP ALTS>: programmed cruise level changes.',L6:'<RETURN: back to the F-PLN.'},
 AIRWAYS:{d:'Loads a stretch of route by airways from the revised waypoint. Each line has the airway on the left and the point where you leave it on the right. If you type the next airway without an exit point, the crossing of the two is used.',
  L1:'VIA: airway identifier. E.g. UR640.',R1:'TO: point where you leave the airway. E.g. GUSKE.',L2:'Second airway. It must pass through the point where you leave the previous one.',R2:'Point where you leave the second airway.',
  L3:'Third airway.',R3:'Exit point of the third.',L4:'Fourth airway.',R4:'Exit point of the fourth.',L5:'Fifth airway.',R5:'Exit point of the fifth.',
  L6:'←ERASE discards the entries; <RETURN goes back to the F-PLN.',R6:'INSERT*: takes the waypoints to the temporary plan (TMPY).'},
 ARR:{d:'Arrival at the destination, in three steps: approach, STAR (arrival) and VIA (the link between them). If it is an ILS, its frequency and course are tuned automatically on RAD NAV (small text = automatic).',
  L1:'Selected approach, via and STAR. Press it to go back to the approach list.',L2:'Selects the item on this line.',L3:'Selects the item on this line.',L4:'Selects the item on this line.',L5:'Selects the item on this line.',
  L6:'←ERASE discards the selection; <RETURN goes back to the F-PLN.',R6:'INSERT*: activates the arrival in the plan. You can insert the approach alone.'},
 DIRTO:{d:'Direct to a waypoint: removes the intermediate waypoints and creates a turn point (T-P) at the current position. On the right you choose how to get there: direct, with abeam points, or intercepting a radial.',
  L1:'WAYPOINT: type an identifier from the plan or the database.',L2:'Selects this waypoint from the plan. ↑ ↓ scroll the list.',L3:'Selects this waypoint.',L4:'Selects this waypoint.',L5:'Selects this waypoint.',
  R2:'DIRECT TO: direct from the present position. The normal option.',R3:'WITH ABEAM PTS: direct, keeping the skipped waypoints as abeam points (AB...) to compare time and fuel.',
  R4:'RADIAL IN: radial of the waypoint on which you approach it. The course you fly is the reciprocal of the radial.',R5:'RADIAL OUT: radial on which you fly away from the waypoint.',
  L6:'←ERASE: cancels the selection.',R6:'INSERT*: executes the direct.'},
 PERF_TO:{d:'Takeoff data. V1, VR and V2 are mandatory (amber). F, S and O (green, center) are the flap retraction, slat retraction and best glide speeds; they appear once INIT B is complete.',
  L1:'V1: decision speed (kt). E.g. 142.',L2:'VR: rotation speed (kt).',L3:'V2: takeoff safety speed. V1 ≤ VR ≤ V2 must hold.',
  R1:'RWY: takeoff runway chosen in DEPARTURE.',R3:'FLAPS/THS: flaps (1–3) and stabilizer trim. E.g. 1/UP0.8 or 2/DN0.5.',
  L4:'TRANS ALT: transition altitude (above it, set 1013 hPa).',R4:'FLEX TO TEMP: assumed temperature for a reduced-thrust takeoff. E.g. 55.',
  L5:'THR RED/ACC: thrust reduction and acceleration altitudes. They are altitudes above sea level: 1500 ft above San José (3021 ft) is 4520. E.g. 4520/4520.',R5:'ENG OUT ACC: acceleration altitude with one engine failed.',R6:'NEXT PHASE>: climb page (CLB).'},
 PERF_CLB:PHASE_EN('Climb'),
 PERF_CRZ:Object.assign(PHASE_EN('Cruise'),{R3:'DES CABIN RATE: descent rate of the pressurized cabin.'}),
 PERF_DES:PHASE_EN('Descent'),
 PERF_APPR:{d:'Approach data for the destination. QNH is mandatory. BARO (MDA) and RADIO (DH) are mutually exclusive: entering one clears the other.',
  L1:'QNH: pressure in hPa (1015) or inHg (29.97).',L2:'TEMP: temperature at destination (°C).',L3:'MAG WIND: magnetic wind. E.g. 090/10.',L4:'TRANS FL: transition level.',L5:'VAPP: approach speed computed from the landing weight; you can override it.',
  R1:'FINAL: approach selected in ARRIVAL.',R2:'BARO: minimum descent altitude (MDA) in feet.',R3:'RADIO: decision height (DH) in feet. E.g. 200.',R4:'CONF3*: landing in configuration 3.',R5:'FULL*: landing with FULL flaps.',
  L6:'<PREV PHASE: descent.',R6:'NEXT PHASE>: go-around.'},
 PERF_GA:{d:'Go-around: thrust reduction and acceleration altitudes for the missed approach.',L1:'THR RED/ACC: thrust reduction and acceleration altitudes above sea level. By default, 1500 ft above the destination.',L2:'ENG OUT ACC: acceleration with one engine failed.',L6:'<PREV PHASE: approach. After a go-around it is ←ACTIVATE APPR PHASE, with a second press to confirm.'},
 PROG:{d:'Flight progress: cruise levels, bearing and distance to any point, and navigation accuracy.',
  L1:'CRZ / OPT / REC MAX: cruise, optimum and recommended maximum level for the current weight.',L2:'<REPORT: position report (not simulated).',L3:'POSITION UPDATE AT: manual position update (not simulated).',
  R4:'TO: type a waypoint or airport to see bearing/distance from the current position.',L5:'<GPS: GPS availability prediction (not simulated).',L6:'REQUIRED / ESTIMATED: required vs. estimated accuracy. HIGH = accurate navigation.'},
 FUELPRED:{d:'Fuel predictions: estimated time and fuel on board (EFOB) on arrival at the destination and the alternate. Requires INIT A and INIT B to be complete.',
  L1:'Destination: estimated UTC time and EFOB.',L2:'Alternate: time and EFOB at the alternate.',L3:'RTE RSV/%: route reserve.',R3:'GW/CG: gross weight and center of gravity.',
  L4:'ALTN/TIME: fuel and time to the alternate.',R4:'FOB: fuel on board. FF+FQ means it is computed from measured flow and quantity.',L5:'FINAL/TIME: final reserve.',R5:'MIN DEST FOB: minimum on arrival.',L6:'EXTRA/TIME: extra fuel available.'},
 RADNAV:{d:'Radio navaid tuning. Type the identifier or the frequency. Large text = manual pilot tuning; small text = automatic FMGC tuning.',
  L1:'VOR1/FREQ: identifier (MIA) or frequency (115.90). Range 108.00–117.95.',R1:'FREQ/VOR2: same as VOR1. E.g. 113.30.',
  L2:'CRS VOR1: selected course, 0–360.',R2:'CRS VOR2.',
  L3:'ILS/FREQ: identifier (IMIA) or frequency (108.10–111.95). Tuned automatically when you pick an ILS approach. CLR removes a manual tuning and goes back to automatic.',L4:'CRS ILS: localizer course.',
  L5:'ADF1/FREQ: NDB frequency in kHz (190–1750).',R5:'FREQ/ADF2.'},
 SEC:{d:'Secondary plan index: a copy of the active plan to prepare alternatives without touching it.',L1:'<COPY ACTIVE: copies the active plan to the secondary.',R1:'SEC F-PLN>: opens the secondary plan to review or change it.',L2:'<SWAP ACTIVE: swaps active and secondary.',R2:'PERF>: performance data of the secondary plan.',L3:'<DELETE SEC: deletes the secondary plan.',L4:'*ACTIVATE SEC: the secondary plan becomes the active one.'},
 HOLD:{d:'Holding pattern at a waypoint. The FMGC proposes one (COMPUTED) and you match it to the clearance. Every turn starts at the fix; the course is the inbound one.',
  L1:'INB CRS: course towards the fix, 1–360. E.g. 015.',L2:'TURN: direction of the turns, L (left) or R (right).',L3:'TIME/DIST: time or length of the straight leg. E.g. 1.5 (minutes) or /10 (miles).',
  R2:'REVERT TO COMPUTED: goes back to the proposed data.',L5:'LAST EXIT: latest time to leave the hold and reach the destination with the minimum fuel, and the fuel on board at that moment.',
  L6:'←ERASE discards the changes; <RETURN goes back to the F-PLN.',R6:'INSERT*: puts the hold into the plan.'},
 WIND:{d:'Forecast winds by phase and level. The FMGC uses the one at the nearest level to compute ground speed, time and fuel. On the real page they can also be requested by datalink.',
  L1:'Wind direction, speed and level. E.g. 250/065/FL350. CLR deletes it.',L2:'Second wind, at another level.',L3:'Third wind.',L4:'Fourth wind.',
  R4:'PREV PHASE>: winds of the previous phase.',R5:'NEXT PHASE>: winds of the next phase.',L6:'<RETURN: back to the previous page.'},
 STEPALTS:{d:'Step climb: up to four level changes in cruise. As fuel is burned the aircraft weighs less and performs better higher up. This trainer only takes steps up, at a waypoint of the plan.',
  L1:'ALT/WPT: level and waypoint where the climb begins. E.g. FL350/GUSKE. CLR deletes it.',L2:'Second level change.',L3:'Third level change.',L4:'Fourth level change.',R1:'SAVE: fuel and time the changes save against staying at the same level.',L6:'<RETURN: back to VERT REV.'},
 ATC:{d:'Datalink communications with air traffic control (CPDLC). This trainer shows the menu but does not simulate the link.',L1:'<LAT REQ: lateral request (direct, deviation).',R1:'VERT REQ>: vertical request (level, climb).',L2:'<WHEN CAN WE: asks ATC when something will be possible.',R2:'OTHER REQ>',L3:'<MSG RECORD: message history.',R3:'TEXT>: free text message.',L6:'<CONNECTION: connection status with the ATC center.'}
};

HELP_EN.SECFPLN={...HELP_EN.FPLN,d:'Secondary plan, in white. It is changed like the active one but without a temporary plan: each change is made at once, and the aircraft does not follow it until you press *ACTIVATE SEC. Press SEC F-PLN to return to the index.',L6:'Destination line (time, total distance, estimated fuel). Opens the destination LAT REV.',R6:'Estimated fuel on arrival with the secondary plan.'};

export const KEY_HELP_EN={
 DIR:'Opens DIR TO to fly direct to a waypoint from the plan or the database.',
 PROG:'Flight progress: CRZ/OPT/REC MAX levels, bearing and distance to a point, and navigation accuracy.',
 PERF:'Performance pages by phase: TAKE OFF, CLB, CRZ, DES, APPR and GO AROUND. On the ground it opens TAKE OFF.',
 INIT:'INIT A: route, airports, flight number, cost index and cruise level. Use → to go to INIT B (weights and fuel).',
 DATA:'Position and IRS monitors, aircraft status (A/C STATUS) and closest airports.',
 FPLN:'The active flight plan. Left LSK = lateral revision; right LSK = speed/altitude constraints.',
 RADNAV:'Tunes VOR, ILS and ADF by identifier or frequency.',
 FUELPRED:'Estimated fuel on board (EFOB) on arrival at the destination and the alternate, reserves and extra.',
 SECFPLN:'Secondary plan: a copy of the active one to prepare alternatives without touching it.',
 ATC:'Datalink communications menu with ATC (CPDLC). Menu only in this trainer.',
 MENU:'Chooses which system the MCDU controls (FMGC, ATSU, AIDS, CFDS).',
 AIRPORT:'Jumps the F-PLN straight to the destination airport, without scrolling line by line.',
 BRT:'Increases screen brightness.',DIM:'Decreases screen brightness.',
 LEFT:'Switches between sibling pages, such as INIT A ↔ INIT B.',RIGHT:'Switches between sibling pages, such as INIT A ↔ INIT B.',
 UP:'Scrolls long lists (F-PLN, DIR TO, SEC): shows the next waypoints.',DOWN:'Scrolls lists back toward the start.',
 CLR:'Deletes the last character or a message. Hold it to delete everything. With an empty scratchpad it types CLR to clear a field with its LSK.',
 OVFY:'Types Δ. On the real aircraft it marks a waypoint to be overflown instead of anticipating the turn.',
 SP:'Inserts a space in the scratchpad.',
 '/':'Separates two entries in the same field: FROM/TO, ZFW/ZFWCG, speed/altitude.',
 '+/-':'Types a minus sign (press again to switch to +). Useful for temperatures: -54.',
 '.':'Decimal point: 61.2, 115.90.'
};
export const KEY_EX_EN={INIT:'E.g. press INIT, then type MROC/KMIA → R1.',FPLN:'E.g. type /FL240 and press the right LSK of a waypoint.',RADNAV:'E.g. type MIA → L1.',CLR:'E.g. with an empty scratchpad: CLR → LSK of the discontinuity.',DIR:'E.g. DIR → pick GUSKE → INSERT*.'};

