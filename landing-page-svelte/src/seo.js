// Per-language <head> metadata. Shared by App.svelte (runtime) and
// scripts/localize-heads.mjs (writes static English heads after the build).
export const siteUrl = 'https://www.qub-its.com';

export const seo = {
  home: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/`,
      title: 'Desarrollo de software a medida | Qub-its',
      description: 'Qub-its crea software a medida, productos digitales y plataformas web para empresas que quieren crecer con tecnología. Estrategia, diseño e ingeniería.',
      ogDescription: 'Productos digitales, plataformas web y software a medida para empresas.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/`,
      title: 'Custom Software Development | Qub-its',
      description: 'Qub-its builds custom software, digital products, and web platforms for businesses ready to grow with technology. Strategy, design, and engineering.',
      ogDescription: 'Digital products, web platforms, and custom software for businesses.',
      imageAlt: 'Qub-its logo'
    }
  },
  mcdu: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/mcdu-trainer/`,
      title: 'Entrenador MCDU A320 | Qub-its Labs',
      description: 'Simulador interactivo y gratuito del MCDU del Airbus A320: aprende INIT, F-PLN, PERF y RAD NAV con una guía de teclas y ejercicios por niveles.',
      ogDescription: 'Aprende a usar el MCDU del A320 con un simulador interactivo y ejercicios por niveles.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/mcdu-trainer/`,
      title: 'A320 MCDU Trainer | Qub-its Labs',
      description: 'Free interactive Airbus A320 MCDU simulator: learn INIT, F-PLN, PERF and RAD NAV with a key-by-key guide and level-based exercises.',
      ogDescription: 'Learn the A320 MCDU with an interactive simulator and level-based exercises.',
      imageAlt: 'Qub-its logo'
    }
  },
  pfd: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/pfd-trainer/`,
      title: 'Entrenador PFD A320 | Qub-its Labs',
      description: 'Simulador interactivo y gratuito del PFD del Airbus A320: aprende a leer actitud, cintas de velocidad y altitud, FMA e ILS, vuela con el FCU y practica con ejercicios por niveles.',
      ogDescription: 'Aprende a leer el Primary Flight Display del A320 con un simulador interactivo y ejercicios por niveles.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/pfd-trainer/`,
      title: 'A320 PFD Trainer | Qub-its Labs',
      description: 'Free interactive Airbus A320 PFD simulator: learn to read attitude, speed and altitude tapes, FMA and ILS, fly with the FCU and practice with level-based exercises.',
      ogDescription: 'Learn to read the A320 Primary Flight Display with an interactive simulator and level-based exercises.',
      imageAlt: 'Qub-its logo'
    }
  },
  e6b: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/e6b-trainer/`,
      title: 'Entrenador E6B · Computadora de vuelo | Qub-its Labs',
      description: 'Aprende a usar la computadora de vuelo E6B (regla circular): tiempo-velocidad-distancia, combustible, TAS, altitud densidad y triángulo de viento, con ejercicios por niveles y práctica ilimitada.',
      ogDescription: 'Aprende a usar la computadora de vuelo E6B con un simulador interactivo, ejercicios por niveles y práctica.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/e6b-trainer/`,
      title: 'E6B Flight Computer Trainer | Qub-its Labs',
      description: 'Learn to use the E6B flight computer (whiz wheel): time-speed-distance, fuel, TAS, density altitude and the wind triangle, with level-based exercises and unlimited practice.',
      ogDescription: 'Learn the E6B flight computer with an interactive simulator, level-based exercises and practice.',
      imageAlt: 'Qub-its logo'
    }
  },
  g1000: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/g1000-trainer/`,
      title: 'Curso G1000 · Garmin G1000 interactivo | Qub-its Labs',
      description: 'Curso gratuito del Garmin G1000 de un C172 con simulador interactivo y escenas 3D: arquitectura, PFD, encendido, transponder, COM, navegación VOR/GPS, MFD y plan de vuelo.',
      ogDescription: 'Aprende el Garmin G1000 con un curso guiado, un simulador interactivo y escenas 3D.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/g1000-trainer/`,
      title: 'G1000 Course · Interactive Garmin G1000 | Qub-its Labs',
      description: 'Free Garmin G1000 course for the C172 with an interactive simulator and 3D scenes: architecture, PFD, power-up, transponder, COM, VOR/GPS navigation, MFD and flight plan.',
      ogDescription: 'Learn the Garmin G1000 with a guided course, an interactive simulator and 3D scenes.',
      imageAlt: 'Qub-its logo'
    }
  },
  hub: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/`,
      title: 'Lab de aviación · Simuladores de vuelo gratis | Qub-its Labs',
      description: 'Simuladores de vuelo y entrenamientos gratis en el navegador: Cessna 172, despegue del Boeing 737 MAX, aterrizaje del Airbus A320, PFD, MCDU, Garmin G1000 y E6B.',
      ogDescription: 'Vuela, conoce la cabina y planifica desde el navegador. Gratis y sin registro.',
      imageAlt: 'Pista a la vista desde la cabina del simulador del A320'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/`,
      title: 'Aviation Lab · Free Flight Simulators | Qub-its Labs',
      description: 'Free flight simulators and training in your browser: Cessna 172, Boeing 737 MAX takeoff, Airbus A320 landing, PFD, MCDU, Garmin G1000 and E6B.',
      ogDescription: 'Fly, learn the flight deck and plan from your browser. Free, with no sign-up.',
      imageAlt: 'Runway in sight from the cockpit of the A320 simulator'
    }
  },
  logbook: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/logbook/`,
      title: 'Bitácora de piloto · Puntos e insignias | Qub-its Labs',
      description: 'Tus puntos, tu rango de piloto y tus insignias en los simuladores de vuelo de Qub-its: Cessna 172, Airbus A320, Boeing 737 MAX, G1000 y E6B. Gratis y sin registro.',
      ogDescription: 'Suma puntos, sube de rango y gana insignias en los simuladores de vuelo. Gratis y sin registro.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/logbook/`,
      title: 'Pilot Logbook · Points and Badges | Qub-its Labs',
      description: 'Your points, pilot rank and badges in the Qub-its flight simulators: Cessna 172, Airbus A320, Boeing 737 MAX, G1000 and E6B. Free, with no sign-up.',
      ogDescription: 'Earn points, rise in rank and collect badges in the flight simulators. Free, with no sign-up.',
      imageAlt: 'Qub-its logo'
    }
  },
  c172: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/c172-trainer/`,
      title: 'Simulador C172 · Vuela un Cessna 172 de escuela | Qub-its Labs',
      description: 'Simulador gratuito de un Cessna 172 con panel analógico: aprende los seis instrumentos, potencia y actitud, compensador, virajes, vuelo lento, pérdidas, despegue y aterrizaje, con lecciones y maniobras evaluadas.',
      ogDescription: 'Vuela un Cessna 172 en el navegador: seis instrumentos, lecciones y maniobras evaluadas.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/c172-trainer/`,
      title: 'C172 Simulator · Fly a Training Cessna 172 | Qub-its Labs',
      description: 'Free Cessna 172 simulator with the analogue panel: learn the six instruments, power and attitude, trim, turns, slow flight, stalls, takeoff and landing, with lessons and scored manoeuvres.',
      ogDescription: 'Fly a Cessna 172 in the browser: six instruments, lessons and scored manoeuvres.',
      imageAlt: 'Qub-its logo'
    }
  },
  ldg: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/landing-trainer/`,
      title: 'Simulador de aterrizaje A320 | Qub-its Labs',
      description: 'Simulador gratuito de aterrizaje del Airbus A320 en el navegador: vuela la aproximación desde la cabina a pantalla completa con teclado, mando o joystick, haz la recogida y la toma, y revisa la repetición desde fuera con tu puntuación.',
      ogDescription: 'Aterriza un A320 desde la cabina, con mando o teclado, y mira la repetición con tu puntuación.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/landing-trainer/`,
      title: 'A320 Landing Simulator | Qub-its Labs',
      description: 'Free Airbus A320 landing simulator in the browser: fly the approach from the cockpit in full screen with keyboard, gamepad or joystick, flare and touch down, then review the replay from outside with your score.',
      ogDescription: 'Land an A320 from the cockpit, with a gamepad or keyboard, and watch the replay with your score.',
      imageAlt: 'Qub-its logo'
    }
  },
  tko: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/takeoff-trainer/`,
      title: 'Simulador de despegue 737 MAX | Qub-its Labs',
      description: 'Simulador gratuito de despegue del Boeing 737 MAX en el navegador: rueda por la pista desde la cabina en 3D, rota a su velocidad, sube el tren y los flaps o aborta a tiempo, con lecciones, repetición desde fuera y calificación.',
      ogDescription: 'Despega un 737 MAX desde la cabina en 3D, con teclado, mando o pantalla táctil, y mira la repetición con tu nota.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/takeoff-trainer/`,
      title: '737 MAX Takeoff Simulator | Qub-its Labs',
      description: 'Free Boeing 737 MAX takeoff simulator in the browser: roll down the runway from the 3D cockpit, rotate at the right speed, raise the gear and flaps or reject in time, with lessons, a replay from outside and a grade.',
      ogDescription: 'Take off in a 737 MAX from the 3D cockpit, with keyboard, gamepad or touch, and watch the replay with your grade.',
      imageAlt: 'Qub-its logo'
    }
  },
  chart: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/chart-trainer/`,
      title: 'Cartas de navegación | Qub-its Labs',
      description: 'Aprende a leer una carta de navegación visual real en 3D: escala, relieve, aeropuertos y espacio aéreo, con lecciones cortas y juegos.',
      ogDescription: 'Una carta de navegación real levantada en 3D: aprende a leerla jugando.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/chart-trainer/`,
      title: 'Navigation Charts | Qub-its Labs',
      description: 'Learn to read a real visual navigation chart in 3D: scale, terrain, airports and airspace, with short lessons and games.',
      ogDescription: 'A real navigation chart raised in 3D: learn to read it by playing.',
      imageAlt: 'Qub-its logo'
    }
  },
  ovh: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/737-overhead/`,
      title: 'Panel superior 737 MAX | Qub-its Labs',
      description: 'Panel superior completo del Boeing 737 MAX para estudiar: mueve cada interruptor, mira qué luces enciende, sigue recorridos guiados, ponte a prueba e imprímelo en A4, A3 o como mural.',
      ogDescription: 'Mueve cada control del panel superior del 737 MAX, aprende para qué sirve e imprímelo para la pared.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/737-overhead/`,
      title: '737 MAX Overhead Panel | Qub-its Labs',
      description: 'The whole Boeing 737 MAX overhead panel to study: move every switch, see which lights respond, follow guided tours, test yourself and print it on A4, A3 or as a wall poster.',
      ogDescription: 'Move every control of the 737 MAX overhead panel, learn what it does and print it for your wall.',
      imageAlt: 'Qub-its logo'
    }
  },
  ovh320: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/a320-overhead/`,
      title: 'Panel superior A320 | Qub-its Labs',
      description: 'Panel superior completo del Airbus A320 para estudiar: pulsa cada botón, mira qué luces enciende, sigue recorridos guiados, ponte a prueba e imprímelo en A4, A3 o como mural.',
      ogDescription: 'Mueve cada control del panel superior del A320, aprende para qué sirve e imprímelo para la pared.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/a320-overhead/`,
      title: 'A320 Overhead Panel | Qub-its Labs',
      description: 'The whole Airbus A320 overhead panel to study: press every button, see which lights respond, follow guided tours, test yourself and print it on A4, A3 or as a wall poster.',
      ogDescription: 'Move every control of the A320 overhead panel, learn what it does and print it for your wall.',
      imageAlt: 'Qub-its logo'
    }
  },
  wx: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/weather-course/`,
      title: 'Meteorología para pilotos | Qub-its Labs',
      description: 'Curso de meteorología para piloto privado y comercial: aprende a leer METAR, TAF, nubes, frentes y tormentas moviendo el cielo, y decide vuelos con el clima de Costa Rica.',
      ogDescription: 'Mueve el cielo, lee METAR y TAF y decide si sales. Curso para piloto privado y comercial con el clima de Costa Rica.',
      imageAlt: 'Logo de Qub-its'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/weather-course/`,
      title: 'Weather for Pilots | Qub-its Labs',
      description: 'Weather course for private and commercial pilots: learn to read METAR, TAF, clouds, fronts and storms by moving the sky, and decide flights with the climate of Costa Rica.',
      ogDescription: 'Move the sky, read METAR and TAF and decide whether you go. A course for private and commercial pilots with the climate of Costa Rica.',
      imageAlt: 'Qub-its logo'
    }
  }
};
