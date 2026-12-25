// Navigation database of the MCDU trainer. FICTIONAL, training only: real airport codes, invented everything else.
export const AP={
  MROC:{lat:9.9939,lon:-84.2088,el:3021,rwys:[['07',3012],['25',3012]]},
  MRLB:{lat:10.5933,lon:-85.5444,el:270,rwys:[['07',2750],['25',2750]]},
  KMIA:{lat:25.7932,lon:-80.2906,el:8,rwys:[['08R',3962],['09',2621],['12',2851],['27',2621]]},
  KFLL:{lat:26.0726,lon:-80.1527,el:9,rwys:[['10L',2743],['28R',2743]]},
  MPTO:{lat:9.0714,lon:-79.3835,el:135,rwys:[['03R',3050],['21L',3050]]},
  MMUN:{lat:21.0365,lon:-86.8771,el:22,rwys:[['12L',3500],['30R',3500]]}
};
export const WP={ESPOX:[11.20,-83.90],TALUK:[13.50,-83.20],BOLOS:[16.00,-82.50],GUSKE:[18.70,-81.90],URSUS:[21.30,-81.30],PIKIS:[23.60,-80.70],
  SELVA:[10.40,-84.70],NAVAS:[15.00,-84.00],TORTU:[19.50,-82.80],ROLEX:[22.00,-79.90],
  FLORI:[24.60,-80.60],BISCA:[25.20,-80.80],HOMES:[25.45,-81.05],EVERG:[25.74,-80.75],CAYOS:[23.90,-79.90],ATLAN:[25.80,-79.75],
  PUNTA:[9.85,-84.65],KANTO:[19.60,-85.30],COZUM:[20.35,-86.40],LAGUN:[21.25,-87.25],PALMO:[10.10,-81.60],BAYAN:[8.70,-80.30],COIBA:[8.75,-79.65]};
export const NAV={TIO:{f:'116.40',lat:10.05,lon:-84.30},LIB:{f:'114.10',lat:10.60,lon:-85.55},MIA:{f:'115.90',lat:25.80,lon:-80.30},DHP:{f:'113.30',lat:25.80,lon:-80.35},FLL:{f:'114.40',lat:26.07,lon:-80.15}};
export const SIDS={MROC:[{n:'ESPO1A',rwy:'07',w:['ESPOX']},{n:'TALU1A',rwy:'07',w:['ESPOX','TALUK']},{n:'ESPO1B',rwy:'25',w:['SELVA','ESPOX']}],
  KMIA:[{n:'CAYO1A',rwy:'08R',w:['ATLAN','CAYOS']},{n:'CAYO1C',rwy:'09',w:['ATLAN','CAYOS']},{n:'CAYO1D',rwy:'12',w:['ATLAN','CAYOS']},{n:'FLOR1B',rwy:'27',w:['HOMES','FLORI']},{n:'FLOR1A',rwy:'08R',w:['ATLAN','FLORI']}],
  MPTO:[{n:'PALM2A',rwy:'03R',w:['PALMO']},{n:'PALM2B',rwy:'21L',w:['COIBA','PALMO']}],
  MMUN:[{n:'KANT2A',rwy:'12L',w:['COZUM','KANTO']},{n:'KANT2B',rwy:'30R',w:['LAGUN','KANTO']}]};
export const APPRS={KMIA:[{n:'ILS08R',rwy:'08R',ident:'IMIA',f:'110.30',crs:87},{n:'ILS09',rwy:'09',ident:'IVBU',f:'109.50',crs:93},{n:'ILS12',rwy:'12',ident:'ITXN',f:'108.30',crs:127},{n:'RNAV27',rwy:'27'}],
  KFLL:[{n:'ILS10L',rwy:'10L',ident:'IFLL',f:'111.50',crs:97}],MROC:[{n:'ILS07',rwy:'07',ident:'ICRS',f:'109.70',crs:70}],
  MPTO:[{n:'ILS03R',rwy:'03R',ident:'ITUM',f:'109.90',crs:30}],MMUN:[{n:'ILS12L',rwy:'12L',ident:'ICUN',f:'109.30',crs:123}]};
// Arrivals. rwys: the runways each one serves. c: published constraints by fix (type '' = at, '-' = at or below, '+' = at or above).
export const STARS={
  KMIA:[{n:'PIKI1B',rwys:['08R','09','12'],w:['PIKIS','FLORI','BISCA'],c:{FLORI:{alt:20000,altT:'-'},BISCA:{alt:10000,altT:'',spd:250}}},
    {n:'ROLX2A',rwys:['08R','09','12'],w:['ROLEX','CAYOS','BISCA'],c:{BISCA:{alt:10000,altT:'',spd:250}}},
    {n:'PIKI1C',rwys:['27'],w:['PIKIS','CAYOS'],c:{CAYOS:{alt:16000,altT:'-'}}}],
  MROC:[{n:'ESPO2B',rwys:['07'],w:['ESPOX','SELVA'],c:{SELVA:{alt:11000,altT:'',spd:250}}}],
  MMUN:[{n:'KANT1A',rwys:['12L'],w:['KANTO','COZUM'],c:{COZUM:{alt:12000,altT:'-'}}}],
  MPTO:[{n:'PALM1A',rwys:['03R'],w:['PALMO','BAYAN'],c:{BAYAN:{alt:9000,altT:'',spd:250}}}]};
// Approach vias: they join the end of the arrival to the final approach.
export const VIAS={KMIA:[{n:'HOMES',rwys:['08R','09','12'],w:['HOMES','EVERG'],c:{EVERG:{alt:3000,altT:''}}},{n:'BISCA',rwys:['12'],w:['BISCA','EVERG'],c:{EVERG:{alt:3000,altT:''}}},{n:'ATLAN',rwys:['27'],w:['ATLAN'],c:{ATLAN:{alt:3000,altT:''}}}],
  MROC:[{n:'PUNTA',rwys:['07'],w:['PUNTA'],c:{PUNTA:{alt:8000,altT:'+'}}}],MMUN:[{n:'LAGUN',rwys:['12L'],w:['LAGUN'],c:{LAGUN:{alt:3000,altT:''}}}],MPTO:[{n:'COIBA',rwys:['03R'],w:['COIBA'],c:{COIBA:{alt:3000,altT:''}}}]};
// Missed approach of each airport with practice in the trainer.
export const MISSED={KMIA:{w:['ATLAN','HOMES'],c:{ATLAN:{alt:3000,altT:''}}}};
export const AWYS={UR640:['ESPOX','TALUK','BOLOS','GUSKE'],UM782:['GUSKE','URSUS','PIKIS','FLORI'],UL417:['TALUK','NAVAS','KANTO'],UN525:['TORTU','URSUS','ROLEX','CAYOS'],
  UB510:['NAVAS','TORTU'],UG430:['PALMO','TALUK'],UA319:['ESPOX','PALMO']};
export const ILS_LIST=Object.values(APPRS).flat().filter(a=>a.ident);
export const CO={MROCKMIA1:{from:'MROC',to:'KMIA',w:['ESPOX','TALUK','BOLOS','GUSKE','URSUS','PIKIS']},
  KMIAMROC1:{from:'KMIA',to:'MROC',w:['FLORI','PIKIS','URSUS','GUSKE','BOLOS','TALUK','ESPOX']}};
