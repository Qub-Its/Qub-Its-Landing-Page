// Written by scripts/import-airports.mjs from the FAA CIFP. Do not edit by hand.
// lat, lon: landing threshold (after any displacement). lengthFt: the whole runway. tchFt: height over the threshold on the glide path.
export const CYCLE = '2613';
/** @type {Record<string, { ref: { lat: number, lon: number }, elevFt: number, magVar: number, landing: string, gpDeg: number, ils: { ident: string, freq: string }|null,
 *   ends: Record<string, { lat: number, lon: number, magnetic: number, lengthFt: number, elevFt: number, displacedFt: number, tchFt: number, widthFt: number }> }>} */
export const AIRPORT_DATA = {
  KSFO: {
    "ref":{"lat":37.6188056,"lon":-122.3754167},"elevFt":13,"magVar":14,"landing":"28R","gpDeg":3,"ils":{"ident":"IGWQ","freq":"111.70"}, "ends": {
      "01L": {"lat":37.6094528,"lon":-122.3818972,"magnetic":14,"lengthFt":7650,"elevFt":10,"displacedFt":640,"tchFt":50,"widthFt":200},
      "01R": {"lat":37.6076917,"lon":-122.3801389,"magnetic":14,"lengthFt":8650,"elevFt":11,"displacedFt":560,"tchFt":50,"widthFt":200},
      "10L": {"lat":37.6287389,"lon":-122.3933917,"magnetic":104,"lengthFt":11870,"elevFt":6,"displacedFt":0,"tchFt":55,"widthFt":200},
      "10R": {"lat":37.6262917,"lon":-122.3931056,"magnetic":104,"lengthFt":11381,"elevFt":7,"displacedFt":0,"tchFt":60,"widthFt":200},
      "19L": {"lat":37.6273417,"lon":-122.3671111,"magnetic":194,"lengthFt":8650,"elevFt":11,"displacedFt":0,"tchFt":55,"widthFt":200},
      "19R": {"lat":37.6264806,"lon":-122.3706083,"magnetic":194,"lengthFt":7650,"elevFt":9,"displacedFt":0,"tchFt":55,"widthFt":200},
      "28L": {"lat":37.6120972,"lon":-122.3592639,"magnetic":284,"lengthFt":11381,"elevFt":13,"displacedFt":300,"tchFt":53,"widthFt":200},
      "28R": {"lat":37.6139194,"lon":-122.3580583,"magnetic":284,"lengthFt":11870,"elevFt":13,"displacedFt":300,"tchFt":55,"widthFt":200},
    },
  },
  KJFK: {
    "ref":{"lat":40.6399278,"lon":-73.7786917},"elevFt":13,"magVar":-13,"landing":"31L","gpDeg":3,"ils":{"ident":"IMOH","freq":"111.35"}, "ends": {
      "04L": {"lat":40.6231056,"lon":-73.7847361,"magnetic":44,"lengthFt":12079,"elevFt":12,"displacedFt":460,"tchFt":57,"widthFt":200},
      "04R": {"lat":40.6254278,"lon":-73.7703444,"magnetic":44,"lengthFt":8400,"elevFt":12,"displacedFt":0,"tchFt":53,"widthFt":200},
      "13L": {"lat":40.6564917,"lon":-73.7874306,"magnetic":134,"lengthFt":10000,"elevFt":13,"displacedFt":907,"tchFt":58,"widthFt":200},
      "13R": {"lat":40.6454944,"lon":-73.8103861,"magnetic":134,"lengthFt":14511,"elevFt":13,"displacedFt":2044,"tchFt":55,"widthFt":200},
      "22L": {"lat":40.6452361,"lon":-73.7548611,"magnetic":224,"lengthFt":8400,"elevFt":12,"displacedFt":0,"tchFt":53,"widthFt":200},
      "22R": {"lat":40.6424333,"lon":-73.7696361,"magnetic":224,"lengthFt":12079,"elevFt":13,"displacedFt":3424,"tchFt":59,"widthFt":200},
      "31L": {"lat":40.6325778,"lon":-73.7818861,"magnetic":314,"lengthFt":14511,"elevFt":13,"displacedFt":3264,"tchFt":58,"widthFt":200},
      "31R": {"lat":40.6451667,"lon":-73.7624528,"magnetic":314,"lengthFt":10000,"elevFt":13,"displacedFt":1027,"tchFt":42,"widthFt":200},
    },
  },
  KSAN: {
    "ref":{"lat":32.7335639,"lon":-117.1896639},"elevFt":17,"magVar":11,"landing":"27","gpDeg":3.5,"ils":null, "ends": {
      "27": {"lat":32.7313722,"lon":-117.1806306,"magnetic":275,"lengthFt":9401,"elevFt":15,"displacedFt":1810,"tchFt":65,"widthFt":200},
      "09": {"lat":32.7363639,"lon":-117.2012306,"magnetic":95,"lengthFt":9401,"elevFt":16,"displacedFt":1000,"tchFt":55,"widthFt":200},
    },
  },
};
