// The Corner World: what a place's page says about the visitor's own journey, for the map (assets/app.js), the place
// pages (assets/place.js) and scripts/build-pages.mjs, so all three say the same: where they fly from, how long it takes
// to get there, and what their passport needs. Home is guessed from the browser's time zone or picked under "Flying
// from" in Your account; the passport is taken to be that country's, and each line names the passport it is for.
globalThis.visitor = (() => {
"use strict";
// Time zone to home (a country, or a state where a country's are on the map)
const ZONES = {
  "Europe/London": "GBR", "Europe/Belfast": "GBR", "Europe/Dublin": "IRL", "Europe/Paris": "FRA", "Europe/Berlin": "DEU", "Europe/Madrid": "ESP",
  "Europe/Lisbon": "PRT", "Europe/Rome": "ITA", "Europe/Amsterdam": "NLD", "Europe/Brussels": "BEL", "Europe/Luxembourg": "LUX", "Europe/Zurich": "CHE",
  "Europe/Vienna": "AUT", "Europe/Prague": "CZE", "Europe/Warsaw": "POL", "Europe/Budapest": "HUN", "Europe/Bratislava": "SVK", "Europe/Ljubljana": "SVN",
  "Europe/Zagreb": "HRV", "Europe/Belgrade": "SRB", "Europe/Sarajevo": "BIH", "Europe/Skopje": "MKD", "Europe/Tirane": "ALB", "Europe/Podgorica": "MNE",
  "Europe/Athens": "GRC", "Europe/Sofia": "BGR", "Europe/Bucharest": "ROU", "Europe/Chisinau": "MDA", "Europe/Kiev": "UKR", "Europe/Kyiv": "UKR",
  "Europe/Minsk": "BLR", "Europe/Vilnius": "LTU", "Europe/Riga": "LVA", "Europe/Tallinn": "EST", "Europe/Helsinki": "FIN", "Europe/Stockholm": "SWE",
  "Europe/Oslo": "NOR", "Europe/Copenhagen": "DNK", "Atlantic/Reykjavik": "ISL", "Europe/Malta": "MLT", "Asia/Nicosia": "CYP", "Europe/Istanbul": "TUR",
  "Europe/Moscow": "RUS", "Atlantic/Canary": "ES-GCA", "Atlantic/Madeira": "PT-30", "Atlantic/Azores": "PT-20",
  "America/New_York": "US-NY", "America/Detroit": "US-MI", "America/Indiana/Indianapolis": "US-IN", "America/Kentucky/Louisville": "US-KY",
  "America/Chicago": "US-IL", "America/Denver": "US-CO", "America/Boise": "US-ID", "America/Phoenix": "US-AZ", "America/Los_Angeles": "US-CA",
  "America/Anchorage": "US-AK", "Pacific/Honolulu": "US-HI",
  "America/Toronto": "CA-ON", "America/Montreal": "CA-QC", "America/Vancouver": "CA-BC", "America/Edmonton": "CA-AB", "America/Winnipeg": "CA-MB",
  "America/Regina": "CA-SK", "America/Halifax": "CA-NS", "America/St_Johns": "CA-NL", "America/Moncton": "CA-NB",
  "America/Mexico_City": "MEX", "America/Cancun": "MEX", "America/Monterrey": "MEX", "America/Tijuana": "MEX", "America/Guatemala": "GTM",
  "America/Belize": "BLZ", "America/El_Salvador": "SLV", "America/Tegucigalpa": "HND", "America/Managua": "NIC", "America/Costa_Rica": "CRI",
  "America/Panama": "PAN", "America/Havana": "CUB", "America/Jamaica": "JAM", "America/Santo_Domingo": "DOM", "America/Puerto_Rico": "PRI",
  "America/Port_of_Spain": "TTO", "America/Barbados": "BRB", "America/Bogota": "COL", "America/Caracas": "VEN", "America/Lima": "PER",
  "America/Guayaquil": "ECU", "America/La_Paz": "BOL", "America/Santiago": "CHL", "America/Argentina/Buenos_Aires": "ARG", "America/Buenos_Aires": "ARG",
  "America/Montevideo": "URY", "America/Asuncion": "PRY", "America/Sao_Paulo": "BRA", "America/Fortaleza": "BRA", "America/Manaus": "BRA",
  "Africa/Casablanca": "MAR", "Africa/Algiers": "DZA", "Africa/Tunis": "TUN", "Africa/Cairo": "EGY", "Africa/Lagos": "NGA", "Africa/Accra": "GHA",
  "Africa/Dakar": "SEN", "Africa/Abidjan": "CIV", "Africa/Nairobi": "KEN", "Africa/Addis_Ababa": "ETH", "Africa/Dar_es_Salaam": "TZA",
  "Africa/Kampala": "UGA", "Africa/Kigali": "RWA", "Africa/Lusaka": "ZMB", "Africa/Harare": "ZWE", "Africa/Maputo": "MOZ", "Africa/Windhoek": "NAM",
  "Africa/Gaborone": "BWA", "Africa/Johannesburg": "ZAF", "Indian/Mauritius": "MUS", "Indian/Antananarivo": "MDG",
  "Asia/Dubai": "ARE", "Asia/Qatar": "QAT", "Asia/Bahrain": "BHR", "Asia/Kuwait": "KWT", "Asia/Riyadh": "SAU", "Asia/Muscat": "OMN",
  "Asia/Amman": "JOR", "Asia/Beirut": "LBN", "Asia/Jerusalem": "ISR", "Asia/Baghdad": "IRQ", "Asia/Tehran": "IRN", "Asia/Tbilisi": "GEO",
  "Asia/Yerevan": "ARM", "Asia/Baku": "AZE", "Asia/Almaty": "KAZ", "Asia/Tashkent": "UZB", "Asia/Bishkek": "KGZ", "Asia/Karachi": "PAK",
  "Asia/Kabul": "AFG", "Asia/Kolkata": "IND", "Asia/Calcutta": "IND", "Asia/Kathmandu": "NPL", "Asia/Dhaka": "BGD", "Asia/Colombo": "LKA",
  "Indian/Maldives": "MDV", "Asia/Thimphu": "BTN", "Asia/Yangon": "MMR", "Asia/Bangkok": "THA", "Asia/Vientiane": "LAO", "Asia/Phnom_Penh": "KHM",
  "Asia/Ho_Chi_Minh": "VNM", "Asia/Saigon": "VNM", "Asia/Kuala_Lumpur": "MY-PM", "Asia/Kuching": "MY-EM", "Asia/Singapore": "SGP",
  "Asia/Jakarta": "ID-JW", "Asia/Makassar": "ID-BA", "Asia/Manila": "PHL", "Asia/Shanghai": "CHN", "Asia/Hong_Kong": "HKG", "Asia/Macau": "MAC",
  "Asia/Taipei": "TWN", "Asia/Seoul": "KOR", "Asia/Tokyo": "JPN", "Asia/Ulaanbaatar": "MNG", "Asia/Novosibirsk": "RUS", "Asia/Yekaterinburg": "RUS",
  "Asia/Vladivostok": "RUS",
  "Australia/Sydney": "AU-NSW", "Australia/Melbourne": "AU-VIC", "Australia/Brisbane": "AU-QLD", "Australia/Perth": "AU-WA",
  "Australia/Adelaide": "AU-SA", "Australia/Hobart": "AU-TAS", "Australia/Darwin": "AU-NT", "Australia/Canberra": "AU-ACT",
  "Pacific/Auckland": "NZL", "Pacific/Fiji": "FJI", "Pacific/Tahiti": "PYF", "Pacific/Guam": "GUM",
};
// Where people fly from and to in countries whose middle is far from their main airports (lat, lng, and a
// name for the place). Other places use the middle of their shape.
const HUBS = {
  GBR: [51.5, -0.1, "London"], RUS: [55.8, 37.6, "Moscow"], CAN: [43.7, -79.4, "Toronto"], AUS: [-33.9, 151.2, "Sydney"],
  CHN: [31.2, 121.5, "Shanghai"], BRA: [-23.5, -46.6, "São Paulo"], USA: [40.7, -74, "New York"], CHL: [-33.4, -70.7, "Santiago"],
  ARG: [-34.6, -58.4, "Buenos Aires"], NOR: [59.9, 10.8, "Oslo"], SWE: [59.3, 18.1, "Stockholm"], FIN: [60.2, 24.9, "Helsinki"],
  IDN: [-8.4, 115.2, "Bali"], KAZ: [43.2, 76.9, "Almaty"], EGY: [30, 31.2, "Cairo"], ZAF: [-33.9, 18.4, "Cape Town"], NZL: [-36.8, 174.8, "Auckland"],
};
// Names that read with "the" in front
const THE = new Set(["USA", "NLD", "PHL", "ARE", "BHS", "GMB", "CZE", "DOM", "CAF", "COD", "MDV", "SYC", "SLB", "MHL", "COM", "CYM", "VGB", "VIR", "TCA", "FRO", "FLK"]);

const where = (c) => (HUBS[c.id] ? { lat: HUBS[c.id][0], lng: HUBS[c.id][1] } : { lat: c.lat, lng: c.lng });
const homeName = (c) => HUBS[c.id]?.[2] || (THE.has(c.id) ? `the ${c.name}` : c.name);

// ---------- getting there ----------

function km(a, b) {
  const rad = Math.PI / 180;
  return 6371 * Math.acos(Math.min(1, Math.sin(a.lat * rad) * Math.sin(b.lat * rad) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((a.lng - b.lng) * rad)));
}
// Where the train is the way to go: the fastest times on eurostar.com (2h16, 1h53, 3h52; Paris 1h22, 3h20) and, inside
// the UK, the usual fast trains, all rounded
const TRAINS = {
  "GBR FRA": ["2 h 15 min", "Paris"], "GBR BEL": ["2 h", "Brussels"], "GBR NLD": ["4 h", "Amsterdam"], "FRA BEL": ["1 h 30 min", "Brussels"], "FRA NLD": ["3 h 30 min", "Amsterdam"],
  "BEL FRA": ["1 h 30 min", "Paris"], "NLD FRA": ["3 h 30 min", "Paris"], "GBR GB-SCT": ["4 h 20 min", "Edinburgh"], "GBR GB-WLS": ["2 h", "Cardiff"],
};
// European airlines go round Russia, by the Caspian Sea, so a flight east is longer than the straight line. Chinese
// airlines still cross it, and so do the ones based here:
const OVER_RUSSIA = new Set(["RUS", "BLR", "SRB", "TUR"]), BAKU = { lat: 40.4, lng: 49.9 };
// [how long, by what] from home to a place, or null when there's nothing useful to say. A jet's 830 km/h, and half an hour to
// climb and land; stops aren't counted, because they depend on the flight.
function journey(home, c, region = home.region) {
  const train = TRAINS[`${home.id} ${c.id}`];
  if (train) return [`About ${train[0]}`, `by train to ${train[1]}`];
  const a = where(home), b = c.within ? { lat: c.lat, lng: c.lng } : where(c);
  let far = km(a, b);
  if (far < 150 || (far < 500 && home.id !== c.id && [c.id, c.within].includes(home.within || home.id) && c.id !== "GB-NIR") || home.id === c.id || home.within === c.id) return null;
  if (region === "Europe" && !OVER_RUSSIA.has(home.id) && b.lng > 60 && c.id !== "CHN" && c.within !== "CHN") far = Math.max(far, km(a, BAKU) + km(BAKU, b));
  const hours = Math.max(1, far / 830 + 0.5), half = hours < 5 ? Math.round(hours * 2) / 2 : Math.round(hours);
  return [`About ${Math.floor(half)}${half % 1 ? "½" : ""} h`, half >= 7 ? "by plane, plus any stops" : "by plane"];
}

// ---------- passports ----------

// Places that use another country's passport
const PASSPORT = {
  PRI: "USA", GUM: "USA", VIR: "USA", MNP: "USA", GLP: "FRA", MTQ: "FRA", GUF: "FRA", REU: "FRA", MYT: "FRA", PYF: "FRA", NCL: "FRA", WLF: "FRA", SPM: "FRA", BLM: "FRA", MAF: "FRA",
  GRL: "DNK", FRO: "DNK", ALA: "FIN", SJM: "NOR", ABW: "NLD", CUW: "NLD", SXM: "NLD", BES: "NLD", COK: "NZL", NIU: "NZL", TKL: "NZL", CXR: "AUS", CCK: "AUS", NFK: "AUS", JEY: "GBR", GGY: "GBR", IMN: "GBR",
};
const SAME = { VAT: "ITA", ALA: "FIN", PRI: "USA", VIR: "USA" }; // places entered on another country's rules
const passportOf = (home) => PASSPORT[home.id] || home.within || home.id;
const stay = (days, window) => (days ? `Up to ${days} days${window ? ` in any ${window}` : ""}` : "Check how long you can stay");
const RULES = {
  move: () => ["free", "No visa", "You can come and go freely"],
  free: (days, window) => ["free", "No visa", stay(days, window)],
  either: () => ["free", "No visa to arrange", "You may need to get one when you land"],
  arrival: (days, window) => ["arrival", "Visa on arrival", stay(days, window)],
  eta: () => ["online", "Apply online first", "A travel authorisation, not a full visa"],
  online: () => ["online", "Apply online first", "Before you travel"],
  needed: () => ["online", "Visa needed", "Online first or on arrival: check which"],
  evisa: () => ["online", "E-visa before you go", "Apply online"],
  visa: () => ["visa", "Visa before you go", "Apply in advance"],
  no: () => ["visa", "Entry not allowed", "On this passport"],
  check: () => ["check", "Check before you go", "We aren't sure of this one"],
};
// What a passport's file (data/visa/<passport>.json, from scripts/build-visas.mjs) says of a place: [kind, what, more], as
// in data/entry.json. Null for the visitor's own country.
function rule(file, passport, c) {
  const to = c.within && !file.to[c.id] ? c.within : c.id;
  if (to === passport) return null;
  if (PASSPORT[to] === passport && to !== "TKL") return ["free", "No visa", "Your own passport is all you need"];
  const [kind, days, window] = (file.to[to] || file.to[SAME[to]] || "check").split(" ");
  return RULES[kind](days, window);
}

// ---------- the tiles ----------

// The bigger of a place's marks to show off: its highest, and where several share it, one of them, always the same one for
// the same place. Budget is left out, since it moves with the visitor's home, and Safety, unless nothing else is as high.
function bestAt(id, marks) {
  const top = Math.max(...marks.map(([, v]) => v)), tied = marks.filter(([, v]) => v === top), fun = tied.filter(([name]) => name !== "Safety");
  const from = fun.length ? fun : tied;
  return from[[...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7) % from.length];
}

// The tiles at the top of a place, in order: [name, label, value, more, class]. The bucket list goes after the first two
// (or however many of them there are). Money comes in only when it's needed to fill the last row.
function tiles({ c, rule, who, trip, from, best }) {
  const money = c.currencies?.[0] || "", list = [
    rule && ["visa", who ? `${who} passport` : "Visa", rule[1], rule[2], `v-${rule[0]}`],
    trip && ["trip", `From ${from}`, trip[0], trip[1], ""],
    best && ["best", "Best for", best[0].replace("Family friendly", "Families"), `${best[1]} out of 10`, ""],
    c.languages?.length && ["talk", "Language", c.languages[0], c.languages.length > 1 ? `and ${c.languages.slice(1, 3).join(", ")}` : "", ""],
  ].filter(Boolean);
  if (list.length % 2 && money) list.push(["money", "Money", money.replace(/ \(.*/, ""), money.match(/\((.*)\)/)?.[1] || "", ""]);
  return list;
}

return { tiles, ZONES, HUBS, where, homeName, journey, passportOf, rule, bestAt };
})();
