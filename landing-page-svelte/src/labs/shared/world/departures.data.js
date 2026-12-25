// Written by scripts/import-airports.mjs from the FAA CIFP, cycle 2613. Do not edit by hand.
// Legs as published: VA = heading until an altitude, DF = direct to a fix, TF = track to a fix. magnetic: heading, deg. minFt, maxFt, maxKt: limits at the
// end of the leg, above sea level and indicated. flyOver: pass over the fix before turning.
export const DEPARTURE_CYCLE = '2613';
/** @typedef {{ type: 'VA'|'DF'|'TF', fix?: string, magnetic?: number, turn?: 'L'|'R', flyOver?: boolean, minFt?: number, maxFt?: number, maxKt?: number }} CodedLeg */
/** @type {Record<string, { id: string, runway: string, transition: string|null, legs: CodedLeg[], fixes: Record<string, { lat: number, lon: number }> }>} */
export const DEPARTURE_DATA = {
  KSFO: { id: 'TRUKN2', runway: '28R', transition: null,
    legs: [
      {"type":"VA","magnetic":283.8,"minFt":520,"maxKt":210},
      {"type":"DF","fix":"TRUKN","turn":"R"},
    ],
    fixes: {"TRUKN":{"lat":37.7175583,"lon":-122.2145889}} },
  KJFK: { id: 'SKORR6', runway: '31L', transition: 'YNKEE',
    legs: [
      {"type":"VA","magnetic":313.8,"minFt":520},
      {"type":"DF","fix":"SKORR","turn":"L","minFt":2500,"maxKt":210},
      {"type":"TF","fix":"CESID","minFt":2500,"maxKt":250},
      {"type":"TF","fix":"YNKEE"},
    ],
    fixes: {"SKORR":{"lat":40.5963917,"lon":-73.8894},"CESID":{"lat":40.5402333,"lon":-73.8569556},"YNKEE":{"lat":40.4835833,"lon":-73.8492167}} },
  KSAN: { id: 'ZZOOO4', runway: '27', transition: 'CENZA',
    legs: [
      {"type":"DF","fix":"JETTI","flyOver":true},
      {"type":"DF","fix":"ZZOOO","turn":"L","maxFt":23000,"minFt":6000,"maxKt":230},
      {"type":"TF","fix":"CENZA"},
    ],
    fixes: {"JETTI":{"lat":32.76375,"lon":-117.31455},"ZZOOO":{"lat":32.6314556,"lon":-117.2458278},"CENZA":{"lat":32.5867056,"lon":-117.1021806}} },
};
