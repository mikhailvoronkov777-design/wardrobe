(function (global) {
  'use strict';

  const CATALOG = {
    tshirt: { name: 'Футболка', emoji: '🎽', alts: ['Лонгслив'] },
    longsleeve: { name: 'Лонгслив', emoji: '👕', alts: ['Рубашка', 'Футболка'] },
    shirt: { name: 'Рубашка', emoji: '👔', alts: ['Лонгслив'] },
    lightSweater: { name: 'Лёгкий джемпер', emoji: '🧥', alts: ['Рубашка'] },
    sweater: { name: 'Джемпер', emoji: '🧶', alts: ['Флиска'] },
    warmSweater: { name: 'Тёплый джемпер', emoji: '🧶', alts: ['Флиска'] },
    fleece: { name: 'Флиска', emoji: '🧶', alts: ['Тёплый джемпер'] },
    thermal: { name: 'Термобельё', emoji: '🩲', alts: [] },
    shorts: { name: 'Шорты', emoji: '🩳', alts: ['Лёгкие брюки'] },
    lightPants: { name: 'Лёгкие брюки', emoji: '👖', alts: ['Шорты'] },
    jeans: { name: 'Джинсы', emoji: '👖', alts: ['Брюки'] },
    pants: { name: 'Брюки', emoji: '👖', alts: ['Джинсы'] },
    warmJeans: { name: 'Тёплые джинсы', emoji: '👖', alts: ['Термобельё + джинсы'] },
    sneakers: { name: 'Кроссовки', emoji: '👟', alts: ['Кеды'] },
    sneakersWarm: { name: 'Утеплённые кроссовки', emoji: '👟', alts: ['Зимние ботинки'] },
    boots: { name: 'Зимние ботинки', emoji: '🥾', alts: ['Утеплённые кроссовки'] },
    sandals: { name: 'Сандалии', emoji: '🩴', alts: ['Кроссовки'] },
    lightJacket: { name: 'Демисезонная куртка', emoji: '🧥', alts: ['Ветровка + джемпер'] },
    winterJacket: { name: 'Зимняя куртка', emoji: '🧥', alts: ['Пуховик'] },
    windbreaker: { name: 'Ветровка', emoji: '🌬️', alts: ['Демисезонная куртка'] },
    umbrella: { name: 'Зонт', emoji: '☂️', alts: ['Дождевик'] },
    raincoat: { name: 'Дождевик', emoji: '🌧️', alts: ['Зонт'] },
    waterproofShoes: { name: 'Непромокаемая обувь', emoji: '🥾', alts: [] },
    hat: { name: 'Шапка', emoji: '🧢', alts: [] },
    scarf: { name: 'Шарф', emoji: '🧣', alts: ['Снуд'] },
    gloves: { name: 'Перчатки', emoji: '🧤', alts: [] },
    sunglasses: { name: 'Солнцезащитные очки', emoji: '🕶️', alts: [] },
    spf: { name: 'Крем SPF', emoji: '🧴', alts: [] },
    cap: { name: 'Кепка', emoji: '🧢', alts: ['Панама'] }
  };

  function byId(id) {
    const it = CATALOG[id];
    return it ? { id, name: it.name, emoji: it.emoji, alts: it.alts.slice() } : null;
  }

  function layersFor(temp) {
    if (temp >= 23) {
      return { base: 'tshirt', mid: null, outer: null, bottom: 'shorts', shoes: 'sandals', head: 'cap' };
    }
    if (temp >= 18) {
      return { base: 'tshirt', mid: 'lightSweater', outer: null, bottom: 'lightPants', shoes: 'sneakers', head: null };
    }
    if (temp >= 12) {
      return { base: 'longsleeve', mid: 'sweater', outer: null, bottom: 'jeans', shoes: 'sneakers', head: null };
    }
    if (temp >= 5) {
      return { base: 'longsleeve', mid: 'warmSweater', outer: 'lightJacket', bottom: 'jeans', shoes: 'sneakersWarm', head: null };
    }
    if (temp >= -6) {
      return { base: 'longsleeve', mid: 'fleece', outer: 'winterJacket', bottom: 'warmJeans', shoes: 'boots', head: 'hat' };
    }
    return { base: 'thermal', mid: 'fleece', outer: 'winterJacket', bottom: 'warmJeans', shoes: 'boots', head: 'hat' };
  }

  const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
  const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);

  function extrasFor(w) {
    const ex = [];
    const wet = (w.precipProb != null && w.precipProb >= 40) || (w.precipNow != null && w.precipNow > 0);
    if (wet && (RAIN_CODES.has(w.code) || w.code == null)) ex.push('umbrella');
    if (wet && SNOW_CODES.has(w.code)) ex.push('waterproofShoes');
    if (SNOW_CODES.has(w.code) && w.temp < 0 && !ex.includes('waterproofShoes')) ex.push('waterproofShoes');
    if (w.temp < 0) {
      if (!ex.includes('hat')) ex.push('hat');
      ex.push('scarf', 'gloves');
    } else if (w.temp <= 5) {
      ex.push('scarf');
    }
    if (w.wind != null && w.wind >= 12 && !ex.includes('windbreaker')) ex.push('windbreaker');
    if (w.code != null && w.code <= 1 && w.temp >= 20) ex.push('sunglasses', 'spf');
    return ex;
  }

  function headlineFor(w) {
    let t;
    if (w.temp >= 23) t = 'Жарко';
    else if (w.temp >= 18) t = 'Тепло';
    else if (w.temp >= 12) t = 'Прохладно';
    else if (w.temp >= -6) t = 'Холодно';
    else t = 'Мороз';
    let c = '';
    if (SNOW_CODES.has(w.code)) c = 'и снег';
    else if (RAIN_CODES.has(w.code)) c = 'и дождь';
    else if (w.code === 45 || w.code === 48) c = 'и туман';
    else if (w.wind != null && w.wind >= 12) c = 'и ветрено';
    else if (w.code != null && w.code <= 1) c = 'и ясно';
    return t + ' ' + c;
  }

  function notesFor(w) {
    const notes = [];
    if (w.feels != null && Math.abs(w.feels - w.temp) >= 3) {
      notes.push(`По ощущениям около ${Math.round(w.feels)}°`);
    }
    if (w.precipProb != null && w.precipProb >= 40) {
      notes.push(`Вероятность осадков ${w.precipProb}% — возьми зонт или дождевик`);
    }
    if (w.wind != null && w.wind >= 12) {
      notes.push(`Ветер до ${Math.round(w.wind)} м/с — лучше с капюшоном`);
    }
    if (w.code === 45 || w.code === 48) {
      notes.push('Туман — будь заметнее на дороге');
    }
    return notes;
  }

  function markMissing(items, owned) {
    if (!owned) return items;
    return items.map(it => ({ ...it, missing: owned && !owned.has(it.name) }));
  }

  function pickOutfit(w, opts) {
    const o = opts || {};
    const owned = o.owned && o.owned.size ? o.owned : null;
    const L = layersFor(o.evening ? Math.min(w.temp, w.eveningTemp != null ? w.eveningTemp : w.temp) : w.temp);
    const base = {
      temp: o.evening && w.eveningTemp != null ? w.eveningTemp : w.temp,
      feels: w.feels,
      precipProb: o.evening && w.eveningPrecip != null ? w.eveningPrecip : w.precipProb,
      precipNow: w.precipNow,
      wind: w.wind,
      code: w.code
    };
    const slots = [
      { title: 'Верх', id: L.base },
      { title: 'Слой', id: L.mid },
      { title: 'Верхняя одежда', id: L.outer },
      { title: 'Низ', id: L.bottom },
      { title: 'Обувь', id: L.shoes },
      { title: 'Голова', id: L.head }
    ].filter(s => s.id);

    const groups = [];
    for (const s of slots) {
      const it = byId(s.id);
      if (it) groups.push({ title: s.title, items: [it] });
    }
    const ex = extrasFor(base).map(byId).filter(Boolean);
    if (ex.length) groups.push({ title: 'Взять с собой', items: ex });

    const flat = [];
    for (const g of groups) for (const it of g.items) flat.push(it);
    const checked = markMissing(flat, owned);
    let k = 0;
    for (const g of groups) {
      g.items = checked.slice(k, k + g.items.length);
      k += g.items.length;
    }
    return {
      headline: headlineFor(base),
      groups,
      notes: notesFor(base),
      missing: checked.filter(i => i.missing).map(i => i.name)
    };
  }

  function shareText(outfit, place) {
    const lines = [];
    lines.push(`Образ на ${place ? place + ', ' : ''}сегодня — ${outfit.headline}`);
    for (const g of outfit.groups) {
      lines.push(g.title + ': ' + g.items.map(i => i.name).join(', '));
    }
    if (outfit.notes.length) lines.push(outfit.notes.join('. '));
    lines.push('— ЦЕЛЬ Гардероб');
    return lines.join('\n');
  }

  const api = { CATALOG, pickOutfit, shareText, layersFor, extrasFor, headlineFor, notesFor };
  global.WardrobeCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
