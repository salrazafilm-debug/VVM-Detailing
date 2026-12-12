// Prices and durations for online booking, copied from Square and written here on purpose.
// The site does NOT read prices from Square. Square is used only to see which days and times are already booked.
// When a price or length changes in Square, update it here too (and on the homepage).
// Engine Bay is quote-only and is not listed, as on the homepage.
const { kindOf } = require('./rules');

// [variation id, item name, size label, price in cents, minutes, minutes between jobs]
const ROWS = [
  ['CCCIFOELHJVWOPCBQSMEYQPA', 'Exterior Reset', 'Coupe', 15000, 75, 60],
  ['ZW3NMFQFVO2WE6Z2EYVETE3T', 'Exterior Reset', 'Sedan', 16000, 90, 0],
  ['RSHY6YRV3BBU5DLO6YDO3RUS', 'Exterior Reset', 'Truck', 17500, 120, 0],
  ['EV6277U7MIGLJX55YWXI3MD6', 'Interior Reset', 'Sedan', 27500, 215, 0],
  ['4TK4LE5UBP75QABUOOZBBKSL', 'Interior Reset', 'SUV / Truck', 29500, 240, 0],
  ['JOG3ZPAB66PYSBMRHCZNW5IV', 'Full Factory Reset', 'Sedan (Regular size)', 33500, 330, 0],
  ['4KALC6QBJF26FWASX3F3JQPC', 'Full Factory Reset', 'Coupe (2 door)', 30500, 300, 30],
  ['WBR7W5SAYQMYFUYDUSTO3UYQ', 'Full Factory Reset', 'Truck', 38500, 360, 0],
  ['BL3ZQGHFSFAS5I5J2M6UUHUK', 'Full Factory Reset', 'SUV', 36000, 360, 0],
  ['HHQOAPLGTP5BJO3BQILLLEZR', 'Full Factory Reset', 'Mini-Van', 45000, 390, 0],
  // Gloss Boost: one-step paint correction (machine polish). An UPGRADE only: with a Full Factory Reset or Exterior Reset
  // (rule in rules.js resolvePlan). Not in Square yet: ids are this site's own.
  ['GLOSS-COUPE', 'Gloss Boost', 'Coupe', 17500, 180, 0],
  ['GLOSS-SEDAN', 'Gloss Boost', 'Sedan', 20000, 210, 0],
  ['GLOSS-SUV', 'Gloss Boost', 'SUV', 27500, 270, 0],
  ['GLOSS-TRUCK', 'Gloss Boost', 'Truck', 35000, 270, 0],
  ['GLOSS-MINIVAN', 'Gloss Boost', 'Mini-Van', 35000, 270, 0],
  ['XUPH2SUQVMYWTZYSJGYDTMUJ', 'Headlight Restoration', 'Regular', 13500, 45, 0],
  ['HKSILNOZQNSM4HCOKFY4AMT3', 'Paint Enhancement + 5 yr Ceramic coating', 'Sedan', 79000, 450, 0],
  ['IXM6IW5GWRZFC2QXFH5G3LGE', 'Paint Enhancement + 5 yr Ceramic coating', 'Truck', 114000, 540, 0],
  ['3VBCXDLBN6YQ73X6XCKJRFO3', 'Paint Enhancement + 5 yr Ceramic coating', 'Coupe', 71500, 300, 0],
  ['6OMJPB4L2PZON4ELQM6OJKP2', 'Paint Enhancement + 5 yr Ceramic coating', 'SUV', 89000, 390, 0],
];

// Paint correction for members. Prices come from the vehicle in admin, so these carry no price here.
// Hidden: never listed on the website. Standalone starts 7-11 AM; the bundle with the reset must start 7-8 AM.
const PAINT_ROWS = [
  ['PAINT-ALONE', 'Paint correction', 'Morning 7-11 AM', 360, 11 * 60],
  ['PAINT-BUNDLE', 'Paint correction (with reset)', 'Start 7-8 AM', 360, 8 * 60],
];
const STATIC_CATALOG = {
  ...Object.fromEntries(ROWS.map(([id, item, label, priceCents, durationMin, transitionMin]) => [id, {
    id, item, label, kind: kindOf(item), priceCents, durationMin, transitionMin, version: 1, bookable: true, teamMemberId: 'TMxa3fFm7Kfql50I',
  }])),
  ...Object.fromEntries(PAINT_ROWS.map(([id, item, label, durationMin, latestStart]) => [id, {
    id, item, label, kind: 'full', priceCents: 0, durationMin, transitionMin: 0, latestStart, hidden: true, version: 1, bookable: true, teamMemberId: 'TMxa3fFm7Kfql50I',
  }])),
};

module.exports = { STATIC_CATALOG };
