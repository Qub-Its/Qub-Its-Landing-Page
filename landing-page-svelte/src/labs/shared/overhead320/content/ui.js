// Words of the card of the A320 overhead, for the simulator and the study page. The same as the 737's, except what is its own.
import { TEXT as BASE } from '../../overhead737/content/ui.js';

const own = {
  es: {
    kinds: { toggle: 'Interruptor', rotary: 'Selector', dial: 'Perilla', button: 'Botón', korry: 'Botón con luces', light: 'Luz', gauge: 'Indicador', display: 'Pantalla', keys: 'Teclado', panel: 'Panel' }, closed: 'La tapa está cerrada: ábrela para mover el control.', takeoff: 'Dejar listo para despegar',
    doubt: 'Sin confirmar: no encontramos este detalle en una fuente del A320, o no todos los aviones lo tienen así.', pageHref: '/labs/a320-overhead/', study: 'Dibujo propio para estudiar, sin relación con Airbus. No sirve para operar ni sustituye al manual de tu avión.', colors: { amber: 'ámbar', blue: 'azul', green: 'verde', white: 'blanca', red: 'roja' },
    sounds: { fire: 'Aviso de fuego', evac: 'Bocina de evacuación', chime: 'Llamada a la tripulación', ground: 'Llamada a tierra', single: 'Aviso en la cabina' },
  },
  en: {
    kinds: { toggle: 'Switch', rotary: 'Selector', dial: 'Knob', button: 'Button', korry: 'Button with lights', light: 'Light', gauge: 'Gauge', display: 'Display', keys: 'Keyboard', panel: 'Panel' }, closed: 'The guard is closed: open it to move the control.', takeoff: 'Set ready for takeoff',
    doubt: 'Not confirmed: we did not find this detail in a source for the A320, or not every aircraft has it like this.', pageHref: '/en/labs/a320-overhead/', study: 'Our own drawing, for study, not affiliated with Airbus. Not for operation, and it does not replace your aircraft’s manual.', colors: { amber: 'amber', blue: 'blue', green: 'green', white: 'white', red: 'red' },
    sounds: { fire: 'Fire warning', evac: 'Evacuation horn', chime: 'Cabin crew call', ground: 'Ground call', single: 'Cabin chime' },
  },
};
export const TEXT = { es: { ...BASE.es, ...own.es }, en: { ...BASE.en, ...own.en } };
