// The graded flights as the list shows them. Their exercises are in flights.js, loaded when one is opened.
// n: number of phases (checked by scripts/check-mcdu.mjs).
const L=(es,en)=>({es,en})
export const FLIGHTS=[
 {id:'flight-kmia',group:'flight',graded:true,n:8,name:L('San José – Miami','San José – Miami'),
  intro:L('El vuelo de siempre, de cabina fría a la aproximación, con un directo y otra pista en la llegada.','The usual flight, from cold cockpit to approach, with a direct and another runway on arrival.')},
 {id:'flight-mroc',group:'flight',graded:true,n:8,name:L('Miami – San José','Miami – San José'),
  intro:L('El regreso: cambio de pista antes de despegar y una espera antes de llegar.','The way back: a runway change before takeoff and a hold before arrival.')},
 {id:'flight-divert',group:'flight',graded:true,n:8,name:L('Un destino que cierra','A destination that closes'),
  intro:L('Sin ruta de compañía: aerovías, vientos y cambio de nivel. Miami cierra y terminas en Fort Lauderdale.','No company route: airways, winds and a level change. Miami closes and you end up in Fort Lauderdale.')},
 {id:'flight-mpto',group:'flight',graded:true,n:8,name:L('Panamá – Miami, dos intentos','Panama – Miami, two attempts'),
  intro:L('El más exigente: plan secundario, cambio de pista confirmado tarde y motor y al aire.','The most demanding: secondary plan, a late runway change and a go-around.')}
]
