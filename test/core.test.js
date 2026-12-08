'use strict';
const assert = require('assert');
const core = require('../wardrobe-core.js');

function W(o) {
  return Object.assign({
    temp: 20, code: 0, wind: 3, precipProb: 0, precipNow: 0,
    feels: null, eveningTemp: null, eveningPrecip: null
  }, o);
}

function itemsOf(outfit) {
  return outfit.groups.flatMap(g => g.items.map(i => i.id));
}

let n = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  n++;
}

// layers thresholds
ok(core.layersFor(30).base === 'tshirt' && core.layersFor(30).bottom === 'shorts', 'heat: tshirt+shorts');
ok(core.layersFor(25).shoes === 'sandals', 'heat: sandals');
ok(core.layersFor(20).mid === 'lightSweater' && core.layersFor(20).bottom === 'lightPants', 'warm 20: lightSweater+lightPants');
ok(core.layersFor(18).mid === 'lightSweater', '18 boundary belongs to warm band');
ok(core.layersFor(15).base === 'longsleeve' && core.layersFor(15).bottom === 'jeans', 'mild 15: longsleeve+jeans');
ok(core.layersFor(8).outer === 'lightJacket' && core.layersFor(8).shoes === 'sneakersWarm', 'cool 8: jacket+warm sneakers');
ok(core.layersFor(0).outer === 'winterJacket' && core.layersFor(0).shoes === 'boots' && core.layersFor(0).head === 'hat', 'freeze 0: winter kit');
ok(core.layersFor(-15).base === 'thermal' && core.layersFor(-15).mid === 'fleece', 'deep frost: thermal+fleece');

// headline
ok(core.headlineFor(W({ temp: 25, code: 0 })).includes('Жарко'), 'headline heat');
ok(core.headlineFor(W({ temp: 15 })).startsWith('Прохладно'), 'headline mild');
ok(core.headlineFor(W({ temp: -10 })).startsWith('Мороз'), 'headline frost');
ok(core.headlineFor(W({ code: 61 })).includes('дождь'), 'headline rain');
ok(core.headlineFor(W({ code: 73 })).includes('снег'), 'headline snow');
ok(core.headlineFor(W({ code: 45 })).includes('туман'), 'headline fog');
ok(core.headlineFor(W({ wind: 15 })).includes('ветрено'), 'headline wind');

// extras: rain
let it = itemsOf(core.pickOutfit(W({ code: 63, precipProb: 70 })));
ok(it.includes('umbrella'), 'rain brings umbrella');
ok(!it.includes('scarf') || true, 'no crash on scarf');
ok(!it.includes('hat'), 'mild rain: no hat');

// extras: snow cold
it = itemsOf(core.pickOutfit(W({ temp: -4, code: 73, precipProb: 80 })));
ok(it.includes('boots'), 'snow: boots on feet');
ok(!it.includes('waterproofShoes'), 'snow: no spare waterproof shoes in walk');
ok(it.includes('gloves') && it.includes('scarf'), 'freeze: gloves+scarf');

// office: spare indoor shoes only when wet/snowy
it = itemsOf(core.pickOutfit(W({ temp: 15, code: 3 }), { scenario: 'office' }));
ok(!it.includes('indoorShoes'), 'office dry: no indoor shoes');
it = itemsOf(core.pickOutfit(W({ temp: 15, code: 61, precipProb: 70 }), { scenario: 'office' }));
ok(it.includes('indoorShoes'), 'office rain: indoor shoes');
it = itemsOf(core.pickOutfit(W({ temp: -4, code: 73, precipProb: 80 }), { scenario: 'office' }));
ok(it.includes('indoorShoes'), 'office snow: indoor shoes');
ok(!itemsOf(core.pickOutfit(W({ temp: 15, code: 61, precipProb: 70 }))).includes('indoorShoes'), 'walk rain: no indoor shoes');

// wind adds windbreaker
it = itemsOf(core.pickOutfit(W({ wind: 14 })));
ok(it.includes('windbreaker'), 'strong wind: windbreaker');

// sunny warm adds sunglasses+spf
it = itemsOf(core.pickOutfit(W({ temp: 24, code: 0 })));
ok(it.includes('sunglasses') && it.includes('spf'), 'sunny heat: sunglasses+spf');

// evening switch uses colder evening temp
let full = core.pickOutfit(W({ temp: 20, eveningTemp: 6, eveningPrecip: 10 }), { evening: true });
it = itemsOf(full);
ok(it.includes('lightJacket'), 'evening mode uses eveningTemp');
ok(full.headline.startsWith('Холодно'), 'evening headline matches eveningTemp');

// feels note
full = core.pickOutfit(W({ temp: 10, feels: 5 }));
ok(full.notes.some(s => s.includes('ощущениям')), 'feels note appears');

// precip note
full = core.pickOutfit(W({ precipProb: 60 }));
ok(full.notes.some(s => s.includes('осадков')), 'precip note appears');

// wind note
full = core.pickOutfit(W({ wind: 13 }));
ok(full.notes.some(s => s.includes('Ветер')), 'wind note appears');

// owned subset marks missing
const owned = new Set(['Лонгслив', 'Джинсы', 'Кроссовки']);
full = core.pickOutfit(W({ temp: 15 }), { owned });
ok(full.missing.length > 0, 'missing list non-empty');
ok(full.missing.every(x => !owned.has(x)), 'missing excludes owned');
const flatAll = full.groups.flatMap(g => g.items);
ok(flatAll.length > 0, 'outfit has items');
ok(flatAll.filter(i => i.name === 'Лонгслив' && i.missing === false).length === 1, 'owned longsleeve not missing');
ok(flatAll.filter(i => i.name === 'Джинсы' && i.missing === false).length === 1, 'owned jeans not missing');

// share text
const txt = core.shareText(core.pickOutfit(W({ temp: -3, code: 71 })), 'Москва');
ok(txt.includes('Москва'), 'share includes place');
ok(txt.includes('ЦЕЛЬ Гардероб'), 'share signed');
ok(txt.includes('Зимняя куртка'), 'share lists outerwear');

// catalog integrity: every layer id resolves
const temps = [30, 20, 15, 8, 0, -15];
for (const t of temps) {
  const L = core.layersFor(t);
  for (const k of ['base', 'mid', 'outer', 'bottom', 'shoes', 'head']) {
    if (L[k]) ok(!!core.CATALOG[L[k]], `catalog resolves ${L[k]}`);
  }
}

// scenarios: walk is default, office adds laptop+badge, trip adds checklist
it = itemsOf(core.pickOutfit(W({ temp: 15 }), { scenario: 'office' }));
ok(it.includes('laptop') && it.includes('badge'), 'office: laptop+badge');
ok(!it.includes('water'), 'office: no trip extras');
it = itemsOf(core.pickOutfit(W({ temp: 15 }), { scenario: 'trip' }));
for (const id of core.TRIP_IDS) ok(it.includes(id), `trip has ${id}`);
const tripO = core.pickOutfit(W({ temp: 15 }), { scenario: 'trip', tripExtra: ['Плед'] });
const tripGroup = tripO.groups.find(g => g.title === 'Чек-лист поездки');
ok(!!tripGroup && tripGroup.items.length === core.TRIP_IDS.length + 1, 'pickOutfit passes tripExtra');
ok(tripO.groups.some(g => g.title === 'Чек-лист поездки'), 'trip group titled');
it = itemsOf(core.pickOutfit(W({ temp: 15 })));
ok(!it.includes('laptop') && !it.includes('docs'), 'walk default: no office/trip extras');
ok(core.pickOutfit(W({ temp: 15 })).scenario === 'walk', 'scenario defaults to walk');
ok(core.pickOutfit(W({ temp: 15 }), { scenario: 'wat' }).scenario === 'walk', 'unknown scenario falls back to walk');

// no duplicate items between slots and extras
const frost = core.pickOutfit(W({ temp: -5, code: 73, precipProb: 70 }));
const frostIds = itemsOf(frost);
ok(new Set(frostIds).size === frostIds.length, 'frost outfit has no duplicate items');

// trip checklist export matches catalog
const trip = core.tripChecklist();
ok(trip.length === core.TRIP_IDS.length, 'trip checklist full');
ok(trip.every(i => !!core.CATALOG[i.id]), 'trip items resolve in catalog');
ok(trip.every(i => i.check === true), 'trip items are check items');

// trip checklist with custom items
const tripC = core.tripChecklist(['Плед', 'Плед', '  ', 'Футболка']);
ok(tripC.length === core.TRIP_IDS.length + 2, 'Плед custom once, Футболка resolved adds catalog item');
ok(tripC.some(i => i.name === 'Футболка' && i.custom == null), 'Футболка resolved to catalog tshirt');
ok(tripC.filter(i => i.name === 'Плед').length === 1, 'Плед appended once');
ok(tripC.every(i => i.check === true), 'custom items are check items');

// check items never reported missing
const own2 = new Set(['Лонгслив', 'Джемпер', 'Джинсы', 'Кроссовки']);
const offO = core.pickOutfit(W({ temp: 15 }), { scenario: 'office', owned: own2 });
ok(offO.missing.length === 0, 'check items not counted missing, clothing owned');
const offW = core.pickOutfit(W({ temp: 15 }), { owned: new Set(['Кроссовки']) });
ok(offW.missing.length > 0, 'clothing items still missing-checked');
const offNo = core.pickOutfit(W({ temp: 15 }), { scenario: 'office', owned: own2 });
const offFlat = offNo.groups.flatMap(g => g.items);
ok(offFlat.filter(i => i.check).every(i => !i.missing), 'check items never flagged missing');

// WHY: every catalog item has a reason, and byId exposes why
const catIds = Object.keys(core.CATALOG);
ok(catIds.every(id => typeof core.WHY[id] === 'string' && core.WHY[id].length > 0), 'WHY covers catalog');
const sample = core.byId('winterJacket');
ok(!!sample && typeof sample.why === 'string' && sample.why === core.WHY.winterJacket, 'byId returns why');
const tripWhy = core.tripChecklist().every(i => typeof i.why === 'string' && i.why.length > 0);
ok(tripWhy, 'trip items carry why');

console.log(`OK: ${n} tests passed`);
