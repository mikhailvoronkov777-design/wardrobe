'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const LS_W = 'cel_wardrobe_v1';

  const state = {
    weather: null,
    place: null,
    evening: false,
    scenario: 'walk',
    outfit: null,
    done: new Set(),
    owned: [],
    tripExtra: [],
    updatedAt: 0
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(LS_W);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (Array.isArray(s.owned)) state.owned = s.owned;
      if (s.place && s.place.lat != null) state.place = s.place;
      if (WardrobeCore.SCENARIOS[s.scenario]) state.scenario = s.scenario;
      if (Array.isArray(s.tripExtra)) state.tripExtra = s.tripExtra.filter(x => typeof x === 'string');
    } catch (e) { /* ignore */ }
  }

  function saveState() {
    try {
      localStorage.setItem(LS_W, JSON.stringify({ owned: state.owned, place: state.place, scenario: state.scenario, tripExtra: state.tripExtra }));
    } catch (e) { /* ignore */ }
  }

  function showErr(msg) {
    const el = $('err');
    if (!msg) { el.hidden = true; return; }
    el.hidden = false;
    el.textContent = msg;
  }

  const WMO = {
    0: ['Ясно', '☀️'], 1: ['Преимущественно ясно', '🌤️'], 2: ['Переменная облачность', '⛅'],
    3: ['Пасмурно', '☁️'], 45: ['Туман', '🌫️'], 48: ['Изморозь', '🌫️'],
    51: ['Морось', '🌦️'], 53: ['Морось', '🌦️'], 55: ['Сильная морось', '🌧️'],
    56: ['Ледяная морось', '🌧️'], 57: ['Ледяная морось', '🌧️'],
    61: ['Небольшой дождь', '🌦️'], 63: ['Дождь', '🌧️'], 65: ['Сильный дождь', '🌧️'],
    66: ['Ледяной дождь', '🌧️'], 67: ['Ледяной дождь', '🌧️'],
    71: ['Небольшой снег', '🌨️'], 73: ['Снег', '❄️'], 75: ['Сильный снег', '❄️'], 77: ['Снежные зёрна', '❄️'],
    80: ['Ливень', '🌧️'], 81: ['Ливень', '🌧️'], 82: ['Сильный ливень', '⛈️'],
    85: ['Снегопад', '🌨️'], 86: ['Снегопад', '❄️'],
    95: ['Гроза', '⛈️'], 96: ['Гроза с градом', '⛈️'], 99: ['Гроза с градом', '⛈️']
  };

  function wmo(code) {
    return WMO[code] || ['Погода', '🌐'];
  }

  async function geocodeList(name) {
    const u = 'https://geocoding-api.open-meteo.com/v1/search?count=6&language=ru&format=json&name=' + encodeURIComponent(name);
    const r = await fetch(u);
    if (!r.ok) throw new Error('geocode ' + r.status);
    const j = await r.json();
    return (j.results || []).map(g => ({
      name: g.name,
      country: g.country || '',
      admin1: g.admin1 || '',
      lat: g.latitude,
      lon: g.longitude
    }));
  }

  async function fetchWeather(p) {
    const u = 'https://api.open-meteo.com/v1/forecast'
      + '?latitude=' + p.lat + '&longitude=' + p.lon
      + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation'
      + '&hourly=temperature_2m,precipitation_probability'
      + '&forecast_days=2&timezone=auto';
    const r = await fetch(u);
    if (!r.ok) throw new Error('weather ' + r.status);
    const j = await r.json();
    const c = j.current;
    const now = new Date(j.current.time);
    const hour = now.getHours();
    let idx = hour + 6;
    const arrT = j.hourly.time.map(t => new Date(t).getTime());
    while (idx < arrT.length && arrT[idx] < arrT[hour]) idx++;
    const eveningT = j.hourly.temperature_2m[idx] != null ? j.hourly.temperature_2m[idx] : c.temperature_2m;
    const eveningP = j.hourly.precipitation_probability[idx] != null ? j.hourly.precipitation_probability[idx] : 0;
    return {
      temp: Math.round(c.temperature_2m),
      feels: Math.round(c.apparent_temperature),
      code: c.weather_code,
      wind: Math.round(c.wind_speed_10m),
      precipNow: c.precipitation || 0,
      precipProb: j.hourly.precipitation_probability[hour] != null ? j.hourly.precipitation_probability[hour] : 0,
      eveningTemp: Math.round(eveningT),
      eveningPrecip: eveningP,
      hour
    };
  }

  async function usePlace(p, { silent } = {}) {
    showErr('');
    try {
      $('wmeta').textContent = 'Загружаю погоду…';
      const w = await fetchWeather(p);
      state.place = p;
      state.weather = w;
      state.updatedAt = Date.now();
      saveState();
      renderWeather();
      renderOutfit();
    } catch (e) {
      if (!silent) showErr('Не получилось получить погоду: ' + (e.message === 'city' ? 'город не найден' : e.message));
      renderWeather();
    }
  }

  function renderWeather() {
    const w = state.weather;
    if (!w) {
      $('wtemp').textContent = '—°';
      $('wemoji').textContent = '🌐';
      $('wmeta').textContent = state.place ? 'Погода недоступна офлайн' : 'Введи город или нажми GPS';
      $('upd').hidden = true;
      return;
    }
    const [t, e] = wmo(w.code);
    $('wtemp').innerHTML = w.temp + '°';
    $('wemoji').textContent = e;
    const bits = [];
    bits.push(t);
    bits.push((state.place ? state.place.name + (state.place.country ? ', ' + state.place.country : '') : '—'));
    bits.push('ощущается ' + w.feels + '°');
    bits.push('ветер ' + w.wind + ' м/с');
    $('wmeta').textContent = bits.join(' · ');
    const upd = $('upd');
    upd.hidden = false;
    const d = new Date(state.updatedAt);
    upd.textContent = '↻ Обновлено ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function renderOutfit() {
    const w = state.weather;
    if (!w) {
      $('outfitCard').hidden = true;
      $('emptyCard').hidden = false;
      return;
    }
    const owned = new Set(state.owned);
    state.outfit = WardrobeCore.pickOutfit(w, { evening: state.evening, owned, scenario: state.scenario, tripExtra: state.tripExtra });
    $('hl').textContent = state.outfit.headline + (state.place ? ' — ' + state.place.name : '');
    $('tripAdd').hidden = state.scenario !== 'trip';
    const gs = $('groups');
    gs.innerHTML = '';
    for (const g of state.outfit.groups) {
      const gt = document.createElement('div');
      gt.className = 'gtitle';
      gt.textContent = g.title;
      gs.appendChild(gt);
      const row = document.createElement('div');
      row.className = 'items';
      for (const it of g.items) {
        const el = document.createElement('label');
        el.className = 'item' + (it.missing ? ' miss' : '');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = state.done.has(it.name);
        cb.addEventListener('change', () => {
          if (cb.checked) state.done.add(it.name); else state.done.delete(it.name);
          el.classList.toggle('done', cb.checked);
        });
        const nm = document.createElement('span');
        nm.className = 'nm';
        nm.textContent = it.emoji + ' ' + it.name;
        el.appendChild(cb);
        el.appendChild(nm);
        if (it.why) {
          const wi = document.createElement('button');
          wi.type = 'button';
          wi.className = 'whya';
          wi.title = 'Зачем это';
          wi.textContent = 'ⓘ';
          wi.addEventListener('click', (ev) => {
            ev.preventDefault();
            showWhy(it);
          });
          el.appendChild(wi);
        }
        if (it.missing) {
          const tag = document.createElement('span');
          tag.className = 'mtag';
          tag.textContent = '✚';
          tag.title = 'Добавить в мой гардероб';
          tag.addEventListener('click', (ev) => {
            ev.preventDefault();
            if (!state.owned.includes(it.name)) {
              state.owned.push(it.name);
              saveState();
              renderOutfit();
            }
          });
          el.appendChild(tag);
        }
        row.appendChild(el);
        if (state.done.has(it.name)) el.classList.add('done');
      }
      gs.appendChild(row);
    }
    const ul = $('notes');
    ul.innerHTML = '';
    for (const s of state.outfit.notes) {
      const li = document.createElement('li');
      li.textContent = '• ' + s;
      ul.appendChild(li);
    }
    $('outfitCard').hidden = false;
    $('emptyCard').hidden = true;
  }

  function showWhy(it) {
    const row = $('whyRow');
    const box = $('whyBox');
    box.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = it.emoji + ' ' + it.name + ' — ';
    box.appendChild(b);
    box.appendChild(document.createTextNode(it.why));
    row.hidden = false;
  }

  async function share() {
    if (!state.outfit) return;
    const place = state.place ? state.place.name : '';
    const txt = WardrobeCore.shareText(state.outfit, place);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ЦЕЛЬ Гардероб', text: txt });
        return;
      }
    } catch (e) { /* cancelled */ }
    try {
      await navigator.clipboard.writeText(txt);
      const b = $('shareBtn');
      const t = b.textContent;
      b.textContent = 'Скопировано ✓';
      setTimeout(() => { b.textContent = t; }, 1600);
    } catch (e) { /* ignore */ }
  }

  function openOwn() {
    $('ownTa').value = state.owned.join(', ');
    $('ownDlg').showModal();
  }

  let acTimer = null;
  let acItems = [];

  function closeAc() {
    $('ac').hidden = true;
    acItems = [];
  }

  function renderAc() {
    const box = $('ac');
    box.innerHTML = '';
    if (!acItems.length) { box.hidden = true; return; }
    acItems.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ac-i' + (i === 0 ? ' sel' : '');
      const sub = [p.admin1, p.country].filter(Boolean).join(', ');
      b.innerHTML = '<span class="ac-n"></span>' + (sub ? '<span class="ac-s"></span>' : '');
      b.querySelector('.ac-n').textContent = p.name;
      if (sub) b.querySelector('.ac-s').textContent = sub;
      b.addEventListener('click', () => {
        $('city').value = p.name;
        closeAc();
        usePlace(p);
      });
      box.appendChild(b);
    });
    box.hidden = false;
  }

  async function acQuery(q) {
    try {
      acItems = await geocodeList(q);
      renderAc();
    } catch (e) { closeAc(); }
  }

  async function reverseName(lat, lon) {
    try {
      const u = 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=ru';
      const r = await fetch(u);
      if (!r.ok) throw new Error('rev ' + r.status);
      const j = await r.json();
      const name = j.city || j.locality || j.principalSubdivision;
      if (!name) throw new Error('rev empty');
      return { name, country: j.countryName || '', lat, lon };
    } catch (e) {
      return { name: 'Моё место', country: '', lat, lon };
    }
  }

  function tickRefresh() {
    if (state.place && !document.hidden) {
      usePlace(state.place, { silent: true });
    }
  }

  function bind() {
    const city = $('city');
    city.addEventListener('input', () => {
      const q = city.value.trim();
      if (acTimer) clearTimeout(acTimer);
      if (q.length < 2) { closeAc(); return; }
      acTimer = setTimeout(() => acQuery(q), 250);
    });
    city.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { closeAc(); return; }
      if (ev.key === 'Enter') {
        ev.preventDefault();
        if (!$('ac').hidden && acItems.length) {
          const p = acItems[0];
          city.value = p.name;
          closeAc();
          usePlace(p);
        } else {
          acQuery(city.value.trim());
        }
      }
    });
    document.addEventListener('click', (ev) => {
      if (!ev.target.closest('.place')) closeAc();
    });
    $('goGeo').addEventListener('click', () => {
      if (!navigator.geolocation) { showErr('Геолокация не поддерживается'); return; }
      showErr('');
      closeAc();
      $('wmeta').textContent = 'Определяю местоположение…';
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const p = await reverseName(pos.coords.latitude, pos.coords.longitude);
          usePlace(p);
        },
        (err) => { showErr('Геолокация: ' + err.message); renderWeather(); },
        { timeout: 10000 }
      );
    });
    $('upd').addEventListener('click', () => {
      if (state.place) usePlace(state.place);
    });
    setInterval(tickRefresh, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', tickRefresh);
    $('tNow').addEventListener('click', () => {
      state.evening = false;
      $('tNow').classList.add('on');
      $('tEve').classList.remove('on');
      renderOutfit();
    });
    $('tEve').addEventListener('click', () => {
      state.evening = true;
      $('tEve').classList.add('on');
      $('tNow').classList.remove('on');
      renderOutfit();
    });
    document.querySelectorAll('#scen button').forEach(b => {
      b.classList.toggle('on', b.dataset.sc === state.scenario);
      b.addEventListener('click', () => {
        state.scenario = b.dataset.sc;
        document.querySelectorAll('#scen button').forEach(x => x.classList.toggle('on', x === b));
        saveState();
        renderOutfit();
      });
    });
    $('whyX').addEventListener('click', () => { $('whyRow').hidden = true; });
    const addTrip = () => {
      const inp = $('tripInp');
      const v = inp.value.trim();
      if (!v) return;
      if (!state.tripExtra.includes(v)) state.tripExtra.push(v);
      inp.value = '';
      saveState();
      renderOutfit();
    };
    $('tripAddBtn').addEventListener('click', addTrip);
    $('tripInp').addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); addTrip(); }
    });
    $('shareBtn').addEventListener('click', share);
    $('ownBtn').addEventListener('click', openOwn);
    $('ownCancel').addEventListener('click', () => $('ownDlg').close());
    $('ownSave').addEventListener('click', () => {
      state.owned = $('ownTa').value.split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
      saveState();
      $('ownDlg').close();
      renderOutfit();
    });
  }

  async function init() {
    loadState();
    bind();
    renderWeather();
    if (state.place) {
      await usePlace(state.place, { silent: true });
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const p = await reverseName(pos.coords.latitude, pos.coords.longitude);
          usePlace(p, { silent: true });
        },
        () => renderWeather(),
        { timeout: 8000 }
      );
    }
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  init();
})();
