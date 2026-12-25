// Texts of the settings screen and the list of controls that can be bound to a controller, a stick or pedals.

/** axis: moved, not pressed; level: from released to fully pressed. `ask` tells which way to move it. */
export const AXIS_ROWS = [
  { id: 'pitch', does: ['pitch'], axis: true, es: 'Morro arriba y abajo', en: 'Nose up and down', ask: { es: 'Tira de la palanca hacia ti.', en: 'Pull the stick towards you.' } },
  { id: 'roll', does: ['roll'], axis: true, es: 'Inclinar a los lados', en: 'Bank left and right', ask: { es: 'Mueve la palanca a la derecha.', en: 'Move the stick to the right.' } },
  { id: 'throttle', does: ['throttleAxis'], axis: true, es: 'Palanca de empuje', en: 'Thrust lever', ask: { es: 'Mueve la palanca de empuje.', en: 'Move the thrust lever.' } },
  { id: 'yaw', does: ['yaw'], axis: true, es: 'Pedales', en: 'Pedals', ask: { es: 'Pisa el pedal derecho o gira la palanca a la derecha.', en: 'Press the right pedal or twist the stick to the right.' } },
  { id: 'brakeL', does: ['brakeL'], axis: true, level: true, es: 'Freno izquierdo', en: 'Left brake', ask: { es: 'Pisa el freno izquierdo o pulsa un botón.', en: 'Press the left brake or a button.' } },
  { id: 'brakeR', does: ['brakeR'], axis: true, level: true, es: 'Freno derecho', en: 'Right brake', ask: { es: 'Pisa el freno derecho o pulsa un botón.', en: 'Press the right brake or a button.' } },
];
export const BUTTON_ROWS = [
  { id: 'throttleUp', does: ['throttleUp'], es: 'Más empuje', en: 'More thrust' },
  { id: 'throttleDown', does: ['throttleDown'], es: 'Menos empuje', en: 'Less thrust' },
  { id: 'toga', does: ['toga'], es: 'Empuje máximo', en: 'Full thrust' },
  { id: 'athrToggle', does: ['athrToggle'], es: 'Empuje automático', en: 'Autothrust' },
  { id: 'reverse', does: ['reverse'], es: 'Reversa', en: 'Reverse' },
  { id: 'brake', does: ['brake'], es: 'Frenos', en: 'Brakes' },
  { id: 'autobrakeCycle', does: ['autobrakeCycle'], es: 'Freno automático', en: 'Autobrake' },
  { id: 'spoilersArm', does: ['spoilersArm'], es: 'Armar los spoilers', en: 'Arm the spoilers' },
  { id: 'flapsDown', does: ['flapsDown'], es: 'Más flaps', en: 'More flaps' },
  { id: 'flapsUp', does: ['flapsUp'], es: 'Menos flaps', en: 'Less flaps' },
  { id: 'gearToggle', does: ['gearToggle'], es: 'Tren de aterrizaje', en: 'Landing gear' },
  { id: 'viewCycle', does: ['viewCycle'], es: 'Cambiar de vista', en: 'Change the view' },
  { id: 'pause', does: ['pause'], es: 'Pausa', en: 'Pause' },
];

export const SETTINGS = {
  es: {
    title: 'Ajustes', done: 'Listo', reset: 'Restablecer estos ajustes',
    help: 'Ayudas al volar', rudder: 'Ayuda con el timón.', rudderText: 'Usa los pedales por ti. Quítala para practicar con viento cruzado.',
    athr: 'Empezar con empuje automático.', athrText: 'Mantiene la velocidad. Quítalo para llevar tú la palanca.', autobrake: 'Freno automático al empezar',
    brakes: [['OFF', 'Apagado'], ['LO', 'Suave'], ['MED', 'Medio']], free: 'Se aplican al vuelo libre. Cada lección trae sus propias ayudas. El empuje y el freno cambian al empezar el siguiente vuelo.',
    picture: 'Imagen', quality: 'Nitidez', qualities: [['auto', 'Automática'], ['low', 'Baja'], ['med', 'Media'], ['high', 'Alta']], qualityText: 'La automática baja la nitidez si el movimiento no es fluido.',
    fov: 'Campo de visión:', level: 'Mantener el horizonte nivelado.', levelText: 'Se inclina la cabina y no el paisaje. Puede ayudar si te mareas.', fullscreen: 'Volar a pantalla completa',
    sound: 'Sonido', soundOn: 'Sonido de la cabina', volume: 'Volumen:', radio: 'Radio de la torre (ATC)',
    controls: 'Controles', touch: 'Mostrar los controles táctiles.', touchText: 'Aparecen en la pantalla también con ratón.',
    pads: 'Mando, palanca o pedales', noPad: 'No hay ninguno conectado. Si acabas de conectarlo, pulsa uno de sus botones.', which: 'Dispositivo', ready: 'Ya funciona. Puedes cambiar lo que hace cada control.',
    unknown: 'Hay que decirle qué hace cada control. Empieza por el morro, la inclinación y el empuje.', none: 'sin asignar', assign: 'Asignar', change: 'Cambiar', cancel: 'Cancelar', ok: 'Listo',
    press: 'Pulsa el botón que quieras usar.', travel: 'Ahora muévelo hasta los dos topes y suéltalo.', travelLever: 'Ahora muévela hasta los dos topes y déjala en el máximo.', isKey: 'Eso es una tecla. Usa un control del mando, o Esc para cancelar.', isOther: 'Ese control es de otro dispositivo.', needsAxis: 'Aquí hace falta un control que se mueva, no un botón.',
    axis: 'Eje', button: 'Botón', stickAxis: ['Palanca izq. ←\u00a0→', 'Palanca izq. ↓\u00a0↑', 'Palanca der. ←\u00a0→', 'Palanca der. ↓\u00a0↑'], shared: 'Estos cambios valen también en los otros simuladores de vuelo.', resetPads: 'Restablecer los controles',
  },
  en: {
    title: 'Settings', done: 'Done', reset: 'Reset these settings',
    help: 'Flying aids', rudder: 'Rudder assist.', rudderText: 'Works the pedals for you. Turn it off to practise in a crosswind.',
    athr: 'Start with autothrust.', athrText: 'Holds the speed. Turn it off to handle the lever yourself.', autobrake: 'Autobrake at the start',
    brakes: [['OFF', 'Off'], ['LO', 'Low'], ['MED', 'Medium']], free: 'These apply to the free flight. Each lesson has its own aids. Thrust and brakes change when the next flight starts.',
    picture: 'Picture', quality: 'Sharpness', qualities: [['auto', 'Automatic'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High']], qualityText: 'Automatic lowers the sharpness if the motion is not smooth.',
    fov: 'Field of view:', level: 'Keep the horizon level.', levelText: 'The cockpit tilts instead of the landscape. It can help if you feel dizzy.', fullscreen: 'Fly in full screen',
    sound: 'Sound', soundOn: 'Cockpit sound', volume: 'Volume:', radio: 'Tower radio (ATC)',
    controls: 'Controls', touch: 'Show the touch controls.', touchText: 'They appear on the screen with a mouse too.',
    pads: 'Gamepad, stick or pedals', noPad: 'None is connected. If you have just connected one, press one of its buttons.', which: 'Device', ready: 'It already works. You can change what each control does.',
    unknown: 'It needs to know what each control does. Start with the nose, the bank and the thrust.', none: 'not assigned', assign: 'Assign', change: 'Change', cancel: 'Cancel', ok: 'Done',
    press: 'Press the button you want to use.', travel: 'Now move it to both ends and let go.', travelLever: 'Now move it to both ends and leave it at full thrust.', isKey: 'That is a key. Use a control on the device, or Esc to cancel.', isOther: 'That control belongs to another device.', needsAxis: 'This needs a control that moves, not a button.',
    axis: 'Axis', button: 'Button', stickAxis: ['Left stick ←\u00a0→', 'Left stick ↓\u00a0↑', 'Right stick ←\u00a0→', 'Right stick ↓\u00a0↑'], shared: 'These changes also apply in the other flight simulators.', resetPads: 'Reset the controls',
  },
};
