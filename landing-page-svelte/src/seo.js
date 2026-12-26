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
      name: 'Entrenador MCDU A320',
      title: 'Simulador MCDU A320 gratis en línea | Qub-its Labs',
      description: 'Simulador gratis del MCDU del Airbus A320 en el navegador: aprende INIT, F-PLN, PERF y RAD NAV con ejercicios por niveles y vuelos completos con nota.',
      ogDescription: 'Aprende a usar el MCDU del A320 con un simulador interactivo y ejercicios por niveles.',
      imageAlt: 'Pantalla del MCDU del A320 en la página de despegue'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/mcdu-trainer/`,
      name: 'A320 MCDU Trainer',
      title: 'Free A320 MCDU Simulator Online | Qub-its Labs',
      description: 'Free Airbus A320 MCDU simulator in your browser: learn INIT, F-PLN, PERF and RAD NAV with a key-by-key guide, levels and whole flights with a grade.',
      ogDescription: 'Learn the A320 MCDU with an interactive simulator and level-based exercises.',
      imageAlt: 'A320 MCDU screen on the takeoff page'
    }
  },
  pfd: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/pfd-trainer/`,
      name: 'Entrenador PFD A320',
      title: 'Simulador PFD A320: aprende a leerlo | Qub-its Labs',
      description: 'Simulador gratis del PFD del Airbus A320: aprende a leer actitud, velocidad, altitud, FMA e ILS, vuela con el FCU y practica con ejercicios y maniobras.',
      ogDescription: 'Aprende a leer el Primary Flight Display del A320 con un simulador interactivo y ejercicios por niveles.',
      imageAlt: 'Pantalla de vuelo (PFD) del A320'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/pfd-trainer/`,
      name: 'A320 PFD Trainer',
      title: 'A320 PFD Simulator: Learn to Read It | Qub-its Labs',
      description: 'Free Airbus A320 PFD simulator: learn to read attitude, speed, altitude, FMA and ILS, fly with the FCU and practise with exercises and manoeuvres.',
      ogDescription: 'Learn to read the A320 Primary Flight Display with an interactive simulator and level-based exercises.',
      imageAlt: 'A320 primary flight display (PFD)'
    }
  },
  e6b: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/e6b-trainer/`,
      name: 'Entrenador E6B',
      title: 'E6B en línea: computadora de vuelo gratis | Qub-its Labs',
      description: 'Aprende a usar el E6B gratis: tiempo, velocidad y distancia, combustible, TAS, altitud de densidad y triángulo de viento, con ejercicios y práctica.',
      ogDescription: 'Aprende a usar la computadora de vuelo E6B con un simulador interactivo, ejercicios por niveles y práctica.',
      imageAlt: 'Cara de cálculo de la computadora de vuelo E6B'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/e6b-trainer/`,
      name: 'E6B Flight Computer Trainer',
      title: 'Free Online E6B Flight Computer Trainer | Qub-its Labs',
      description: 'Learn the E6B flight computer (whiz wheel) for free: time, speed and distance, fuel, TAS, density altitude and wind triangle, with endless practice.',
      ogDescription: 'Learn the E6B flight computer with an interactive simulator, level-based exercises and practice.',
      imageAlt: 'Calculator face of the E6B flight computer'
    }
  },
  g1000: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/g1000-trainer/`,
      name: 'Curso G1000',
      title: 'Curso gratis de Garmin G1000 interactivo | Qub-its Labs',
      description: 'Curso gratis del Garmin G1000 del Cessna 172 con simulador y escenas 3D: PFD, encendido, transponder, radios, navegación VOR y GPS, MFD y plan de vuelo.',
      ogDescription: 'Aprende el Garmin G1000 con un curso guiado, un simulador interactivo y escenas 3D.',
      imageAlt: 'Pantalla del Garmin G1000 en vuelo'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/g1000-trainer/`,
      name: 'G1000 Course',
      title: 'Free Interactive Garmin G1000 Course | Qub-its Labs',
      description: 'Free Garmin G1000 course for the Cessna 172 with a simulator and 3D scenes: PFD, power-up, transponder, radios, VOR and GPS navigation, MFD, flight plan.',
      ogDescription: 'Learn the Garmin G1000 with a guided course, an interactive simulator and 3D scenes.',
      imageAlt: 'Garmin G1000 display in flight'
    }
  },
  hub: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/`,
      name: 'Lab de aviación',
      title: 'Simuladores de vuelo y cursos gratis | Qub-its Labs',
      description: 'Simuladores de vuelo y cursos de aviación gratis en el navegador: Cessna 172, A320, 737 MAX, G1000, E6B, meteorología y cartas de navegación.',
      ogDescription: 'Vuela, conoce la cabina y planifica desde el navegador. Gratis y sin registro.',
      imageAlt: 'Pista a la vista desde la cabina del simulador del A320'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/`,
      name: 'Aviation lab',
      title: 'Free Flight Simulators and Pilot Courses | Qub-its Labs',
      description: 'Free flight simulators and aviation courses in your browser: Cessna 172, A320, 737 MAX, G1000, E6B, weather for pilots and navigation charts.',
      ogDescription: 'Fly, learn the flight deck and plan from your browser. Free, with no sign-up.',
      imageAlt: 'Runway in sight from the cockpit of the A320 simulator'
    }
  },
  logbook: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/logbook/`,
      name: 'Bitácora de piloto',
      title: 'Bitácora de piloto · Puntos e insignias | Qub-its Labs',
      description: 'Tus puntos, tu rango de piloto y tus insignias en los simuladores y cursos de vuelo de Qub-its. Gratis, sin registro y guardado en tu navegador.',
      ogDescription: 'Suma puntos, sube de rango y gana insignias en los simuladores de vuelo. Gratis y sin registro.',
      imageAlt: 'Pista a la vista desde la cabina del simulador del A320'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/logbook/`,
      name: 'Pilot logbook',
      title: 'Pilot Logbook · Points and Badges | Qub-its Labs',
      description: 'Your points, pilot rank and badges in the Qub-its flight simulators and courses. Free, with no sign-up, and kept in your own browser.',
      ogDescription: 'Earn points, rise in rank and collect badges in the flight simulators. Free, with no sign-up.',
      imageAlt: 'Runway in sight from the cockpit of the A320 simulator'
    }
  },
  c172: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/c172-trainer/`,
      name: 'Simulador C172',
      title: 'Simulador de Cessna 172 gratis en línea | Qub-its Labs',
      description: 'Simulador gratis del Cessna 172 en el navegador: seis instrumentos, virajes, pérdidas, viento cruzado, despegue y aterrizaje, con lecciones y nota.',
      ogDescription: 'Vuela un Cessna 172 en el navegador: seis instrumentos, lecciones y maniobras evaluadas.',
      imageAlt: 'Cabina del Cessna 172 del simulador, en la pista'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/c172-trainer/`,
      name: 'C172 Simulator',
      title: 'Free Cessna 172 Simulator Online | Qub-its Labs',
      description: 'Free Cessna 172 simulator in your browser: six instruments, turns, stalls, crosswind, takeoff and landing, with lessons and graded manoeuvres.',
      ogDescription: 'Fly a Cessna 172 in the browser: six instruments, lessons and scored manoeuvres.',
      imageAlt: 'Cockpit of the Cessna 172 simulator, on the runway'
    }
  },
  ldg: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/landing-trainer/`,
      name: 'Simulador de aterrizaje A320',
      title: 'Simulador de aterrizaje A320 gratis | Qub-its Labs',
      description: 'Aterriza un Airbus A320 gratis en el navegador: aproximación desde la cabina 3D, pistas reales, lecciones, torre en la radio y repetición con nota.',
      ogDescription: 'Aterriza un A320 desde la cabina, con mando o teclado, y mira la repetición con tu puntuación.',
      imageAlt: 'Pista a la vista desde la cabina del simulador del A320'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/landing-trainer/`,
      name: 'A320 Landing Simulator',
      title: 'Free A320 Landing Simulator Online | Qub-its Labs',
      description: 'Land an Airbus A320 for free in your browser: fly the approach from the 3D cockpit to real runways, with lessons, tower radio and a graded replay.',
      ogDescription: 'Land an A320 from the cockpit, with a gamepad or keyboard, and watch the replay with your score.',
      imageAlt: 'Runway in sight from the cockpit of the A320 simulator'
    }
  },
  tko: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/takeoff-trainer/`,
      name: 'Simulador de despegue 737 MAX',
      title: 'Simulador de despegue 737 MAX gratis | Qub-its Labs',
      description: 'Despega un Boeing 737 MAX gratis en el navegador: cabina 3D, rotación, despegue abortado, salidas de aeropuertos reales, lecciones y repetición con nota.',
      ogDescription: 'Despega un 737 MAX desde la cabina en 3D, con teclado, mando o pantalla táctil, y mira la repetición con tu nota.',
      imageAlt: 'Cabina del Boeing 737 MAX del simulador, en la pista'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/takeoff-trainer/`,
      name: '737 MAX Takeoff Simulator',
      title: 'Free 737 MAX Takeoff Simulator | Qub-its Labs',
      description: 'Take off in a Boeing 737 MAX for free in your browser: 3D cockpit, rotation, rejected takeoff, departures from real airports, lessons and a graded replay.',
      ogDescription: 'Take off in a 737 MAX from the 3D cockpit, with keyboard, gamepad or touch, and watch the replay with your grade.',
      imageAlt: 'Cockpit of the Boeing 737 MAX simulator, on the runway'
    }
  },
  chart: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/chart-trainer/`,
      name: 'Cartas de navegación',
      title: 'Curso gratis de cartas de navegación | Qub-its Labs',
      description: 'Curso gratis para leer una carta de navegación visual real en 3D: escala, relieve, espacio aéreo, rumbo y viento, con lecciones y vuelos con nota.',
      ogDescription: 'Una carta de navegación real levantada en 3D: aprende a leerla jugando.',
      imageAlt: 'Carta de navegación de San Diego levantada en 3D'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/chart-trainer/`,
      name: 'Navigation Charts',
      title: 'Free Navigation Chart Course for Pilots | Qub-its Labs',
      description: 'Free course on reading a real visual navigation chart in 3D: scale, terrain, airspace, course and wind, with short lessons and graded flights.',
      ogDescription: 'A real navigation chart raised in 3D: learn to read it by playing.',
      imageAlt: 'Navigation chart of San Diego raised in 3D'
    }
  },
  ovh: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/737-overhead/`,
      name: 'Panel superior 737 MAX',
      title: 'Panel superior del 737 MAX interactivo | Qub-its Labs',
      description: 'Panel superior del Boeing 737 MAX para estudiar gratis: mueve cada interruptor, mira qué luces enciende, ponte a prueba e imprímelo en A4 o A3.',
      ogDescription: 'Mueve cada control del panel superior del 737 MAX, aprende para qué sirve e imprímelo para la pared.',
      imageAlt: 'Panel superior del Boeing 737 MAX'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/737-overhead/`,
      name: '737 MAX Overhead Panel',
      title: 'Interactive 737 MAX Overhead Panel | Qub-its Labs',
      description: 'Study the Boeing 737 MAX overhead panel for free: move every switch, see which lights respond, follow tours, test yourself and print it in A4 or A3.',
      ogDescription: 'Move every control of the 737 MAX overhead panel, learn what it does and print it for your wall.',
      imageAlt: 'Boeing 737 MAX overhead panel'
    }
  },
  ovh320: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/a320-overhead/`,
      name: 'Panel superior A320',
      title: 'Panel superior del A320 interactivo | Qub-its Labs',
      description: 'Panel superior del Airbus A320 para estudiar gratis: pulsa cada botón, mira qué luces enciende, ponte a prueba e imprímelo en A4, A3 o como mural.',
      ogDescription: 'Mueve cada control del panel superior del A320, aprende para qué sirve e imprímelo para la pared.',
      imageAlt: 'Panel superior del Airbus A320'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/a320-overhead/`,
      name: 'A320 Overhead Panel',
      title: 'Interactive A320 Overhead Panel | Qub-its Labs',
      description: 'Study the Airbus A320 overhead panel for free: press every button, see which lights respond, follow tours, test yourself and print it in A4 or A3.',
      ogDescription: 'Move every control of the A320 overhead panel, learn what it does and print it for your wall.',
      imageAlt: 'Airbus A320 overhead panel'
    }
  },
  wx: {
    es: {
      lang: 'es',
      ogLocale: 'es_ES',
      url: `${siteUrl}/labs/weather-course/`,
      name: 'Meteorología para pilotos',
      title: 'Curso gratis de meteorología para pilotos | Qub-its Labs',
      description: 'Curso gratis de meteorología aeronáutica para piloto privado y comercial: METAR, TAF, nubes, frentes y tormentas, con el clima de Costa Rica.',
      ogDescription: 'Mueve el cielo, lee METAR y TAF y decide si sales. Curso para piloto privado y comercial con el clima de Costa Rica.',
      imageAlt: 'Cielo con nubes sobre una pista en el curso de meteorología'
    },
    en: {
      lang: 'en',
      ogLocale: 'en_US',
      url: `${siteUrl}/en/labs/weather-course/`,
      name: 'Weather for Pilots',
      title: 'Free Aviation Weather Course for Pilots | Qub-its Labs',
      description: 'Free aviation weather course for private and commercial pilots: METAR, TAF, clouds, fronts and storms, with the climate of Costa Rica.',
      ogDescription: 'Move the sky, read METAR and TAF and decide whether you go. A course for private and commercial pilots with the climate of Costa Rica.',
      imageAlt: 'Sky with clouds over a runway in the weather course'
    }
  }
};
