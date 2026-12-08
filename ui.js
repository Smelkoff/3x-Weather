function uvLabel(uv) {
  if (uv < 3) return 'Низкий';
  if (uv < 6) return 'Умеренный';
  if (uv < 8) return 'Высокий';
  return 'Очень высокий';
}

function renderCitiesBar() {
  const bar = document.getElementById('cities-bar');
  bar.innerHTML = STATE.cities.map(c =>
    `<div class="chip ${c.id===STATE.activeId?'active':''}" onclick="selectCity('${c.id}')">${c.gps?'📍 ':''}${c.name}</div>`
  ).join('');
}

window.selectCity = async function(id) {
  STATE.activeId = id;
  saveCities();
  renderCitiesBar();
  await loadWeather();
};

function renderServiceView(key) {
  const d = STATE.data[key], cur = d.current;
  const [desc, ico, fx] = wmoInfo(cur.weather_code);
  STATE.fxType = fx;
  const dMin = Math.round(d.daily.temperature_2m_min[0]);
  const dMax = Math.round(d.daily.temperature_2m_max[0]);
  const hIdx = new Date().getHours();
  const uv = (d.hourly.uv_index && d.hourly.uv_index[hIdx] != null) ? d.hourly.uv_index[hIdx] : 0;
  const visKm = (d.hourly.visibility && d.hourly.visibility[hIdx] != null) ? (d.hourly.visibility[hIdx] / 1000).toFixed(1) : '10.0';
  const gusts = cur.wind_gusts_10m != null ? cur.wind_gusts_10m.toFixed(1) : cur.wind_speed_10m.toFixed(1);

  let hourlyHtml = '';
  for (let i = hIdx; i < Math.min(hIdx + 24, d.hourly.time.length); i++) {
    const hr = d.hourly.time[i].slice(11,16);
    const [, hIco] = wmoInfo(d.hourly.weather_code[i]);
    const pop = d.hourly.precipitation_probability[i];
    hourlyHtml += `<div class="h-item"><span style="color:var(--muted)">${i===hIdx?'Сейчас':hr}</span><span style="font-size:20px">${hIco}</span><span style="font-size:11px;color:#7dd3fc;height:14px">${pop>15?pop+'%':''}</span><b>${fmtT(d.hourly.temperature_2m[i])}</b></div>`;
  }

  const allMin = Math.min(...d.daily.temperature_2m_min);
  const allMax = Math.max(...d.daily.temperature_2m_max);
  const span = Math.max(1, allMax - allMin);
  let dailyHtml = '';
  for (let i = 0; i < 7; i++) {
    const dt = new Date(d.daily.time[i]);
    const name = i === 0 ? 'Сегодня' : dt.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'});
    const [, dIco] = wmoInfo(d.daily.weather_code[i]);
    const pop = d.daily.precipitation_probability_max[i];
    const mn = Math.round(d.daily.temperature_2m_min[i]);
    const mx = Math.round(d.daily.temperature_2m_max[i]);
    dailyHtml += `<div class="day-row" onclick="openDaySheet(${i}, '${key}')"><div class="day-name">${name}</div><div class="day-ico">${dIco}</div><div class="day-pop">${pop>10?pop+'%':''}</div><div class="day-bar-wrap"><span class="t-min">${fmtT(mn)}</span><div class="bar-bg"><div class="bar-fill" style="left:${((mn-allMin)/span)*100}%;width:${Math.max(8,((mx-mn)/span)*100)}%"></div></div><span class="t-max">${fmtT(mx)}</span></div></div>`;
  }

  return `<div class="hero anim-in" style="animation-delay:0s"><div class="hero-temp">${fmtT(cur.temperature_2m)}</div><div class="hero-desc">${ico} ${desc}</div><div class="hero-hl">Макс. ${fmtT(dMax)}, мин. ${fmtT(dMin)} • Ощущается ${fmtT(cur.apparent_temperature)}</div></div>
    <div class="card anim-in" style="animation-delay:.05s"><div class="sec-title"><span>Почасовой прогноз (24 ч)</span></div><div class="hourly-row">${hourlyHtml}</div></div>
    <div class="card anim-in" style="animation-delay:.1s"><div class="sec-title"><span>Прогноз на 7 дней</span><span>Нажмите на день ↗</span></div>${dailyHtml}</div>
    <div class="grid-2 anim-in" style="animation-delay:.15s">
      <div class="stat-box"><div class="stat-lbl">☀️ УФ-индекс</div><div class="stat-val">${uv.toFixed(1)}</div><div class="stat-sub">${uvLabel(uv)}</div><div class="uv-bar"><div class="uv-dot" style="left:${Math.min(100,uv*9)}%"></div></div></div>
      <div class="stat-box"><div class="stat-lbl">💨 Ветер и порывы</div><div class="stat-val">${cur.wind_speed_10m.toFixed(1)} м/с</div><div class="stat-sub">Порывы до ${gusts} м/с</div></div>
      <div class="stat-box"><div class="stat-lbl">👁️ Видимость</div><div class="stat-val">${visKm} км</div><div class="stat-sub">${visKm>=10?'Ясная видимость':'Ограниченная'}</div></div>
      <div class="stat-box"><div class="stat-lbl">💧 Влажность</div><div class="stat-val">${cur.relative_humidity_2m}%</div><div class="stat-sub">Точка комфорта</div></div>
      <div class="stat-box"><div class="stat-lbl">🌡️ Давление</div><div class="stat-val">${Math.round(cur.surface_pressure*0.75006)} мм</div><div class="stat-sub">рт. ст.</div></div>
      <div class="stat-box"><div class="stat-lbl">📡 Модель</div><div class="stat-val" style="font-size:15px">${MODELS[key].id.split('_')[0].toUpperCase()}</div><div class="stat-sub">${MODELS[key].name}</div></div>
    </div>`;
}
function renderSummaryView() {
  const keys = ['apple','gismeteo','yandex'], hIdx = new Date().getHours();
  const temps = keys.map(k => STATE.data[k].current.temperature_2m);
  const feels = keys.map(k => STATE.data[k].current.apparent_temperature);
  const avgT = avg(temps), spread = Math.max(...temps) - Math.min(...temps);
  const conf = Math.max(55, Math.min(99, Math.round(100 - spread * 8)));
  STATE.fxType = wmoInfo(STATE.data.apple.current.weather_code)[2];

  const devRows = keys.map((k, idx) => {
    const diff = temps[idx] - avgT;
    const str = Math.abs(diff) < 0.2 ? 'В среднем' : (diff > 0 ? `+${diff.toFixed(1)}° теплее` : `${diff.toFixed(1)}° холоднее`);
    return `<div class="dev-row"><div style="display:flex;align-items:center;gap:8px"><span style="width:10px;height:10px;border-radius:50%;background:${MODELS[k].color}"></span><b>${MODELS[k].name}</b></div><div><b style="margin-right:8px">${fmtT(temps[idx])}</b><span class="badge">${str}</span></div></div>`;
  }).join('');

  const allMin = Math.min(...STATE.data.apple.daily.temperature_2m_min);
  const allMax = Math.max(...STATE.data.apple.daily.temperature_2m_max);
  const span = Math.max(1, allMax - allMin);
  const dayLabels = [];
  let daysHtml = '';
  for (let i = 0; i < 7; i++) {
    const dt = new Date(STATE.data.apple.daily.time[i]);
    const shortD = i === 0 ? 'Сег' : dt.toLocaleDateString('ru-RU',{weekday:'short'});
    dayLabels.push(shortD);
    const name = i === 0 ? 'Сегодня' : dt.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'});
    const mn = Math.round(avg(keys.map(k => STATE.data[k].daily.temperature_2m_min[i])));
    const mx = Math.round(avg(keys.map(k => STATE.data[k].daily.temperature_2m_max[i])));
    const pop = Math.round(avg(keys.map(k => STATE.data[k].daily.precipitation_probability_max[i])));
    const [, dIco] = wmoInfo(STATE.data.apple.daily.weather_code[i]);
    daysHtml += `<div class="day-row" onclick="openDaySheet(${i}, 'summary')"><div class="day-name">${name}</div><div class="day-ico">${dIco}</div><div class="day-pop">${pop>10?pop+'%':''}</div><div class="day-bar-wrap"><span class="t-min">${fmtT(mn)}</span><div class="bar-bg"><div class="bar-fill" style="left:${((mn-allMin)/span)*100}%;width:${Math.max(8,((mx-mn)/span)*100)}%"></div></div><span class="t-max">${fmtT(mx)}</span></div></div>`;
  }

  const daySliceAvg = (fn) => Array.from({length:7}, (_, d) => avg(keys.map(k => {
    const arr = fn(STATE.data[k], d);
    return avg(arr);
  })));

  const hum7 = daySliceAvg((m, d) => m.hourly.relative_humidity_2m.slice(d*24, d*24+24));
  const press7 = daySliceAvg((m, d) => m.hourly.surface_pressure.slice(d*24, d*24+24).map(v => v * 0.75006));
  const vis7 = daySliceAvg((m, d) => (m.hourly.visibility?.slice(d*24, d*24+24) || [10000]).map(v => v / 1000));
  const wind7 = Array.from({length:7}, (_, d) => avg(keys.map(k => STATE.data[k].daily.wind_speed_10m_max[d])));
  const gust7 = Array.from({length:7}, (_, d) => avg(keys.map(k => STATE.data[k].daily.wind_gusts_10m_max?.[d] ?? STATE.data[k].daily.wind_speed_10m_max[d])));
  const uv7 = Array.from({length:7}, (_, d) => avg(keys.map(k => STATE.data[k].daily.uv_index_max?.[d] ?? 0)));

  return `<div class="hero anim-in" style="padding-bottom:12px"><div style="font-size:11.5px;color:#7dd3fc;font-weight:600;letter-spacing:.6px;margin-bottom:4px">КОНСЕНСУС 3 СЕРВИСОВ • ТОЧНОСТЬ ${conf}%</div><div class="hero-temp">${fmtT(avgT)}</div><div class="hero-hl">Ощущается как ${fmtT(avg(feels))} • Разброс ${spread.toFixed(1)}°</div></div>
    <div class="card anim-in" style="animation-delay:.05s"><div class="sec-title"><span>Отклонение сервисов сейчас</span></div>${devRows}</div>
    <div class="card anim-in" style="animation-delay:.1s"><div class="sec-title"><span>Сравнение на 24 часа</span><span id="scrub-val" style="color:#fff">Нажмите на график</span></div>
      <div class="seg-btns"><button class="seg-btn ${STATE.metric==='temp'?'active':''}" onclick="setMetric('temp')">Темп °</button><button class="seg-btn ${STATE.metric==='pop'?'active':''}" onclick="setMetric('pop')">Осадки %</button><button class="seg-btn ${STATE.metric==='wind'?'active':''}" onclick="setMetric('wind')">Ветер м/с</button></div>
      ${buildChartSvg(hIdx)}</div>
    <div class="card anim-in" style="animation-delay:.15s"><div class="sec-title"><span>Сводка по дням недели</span><span>Детали ↗</span></div>${daysHtml}</div>
    <div class="anim-in" style="animation-delay:.2s">
      ${buildWeekChart('w_wind', '💨 Макс. ветер и порывы (7 дней)', `${wind7[0].toFixed(1)} / ${gust7[0].toFixed(1)} м/с`, wind7, '#38bdf8', ' м/с', dayLabels, 0, null, gust7)}
      ${buildWeekChart('w_press', '🌡️ Атмосферное давление (7 дней)', `${Math.round(press7[0])} мм`, press7, '#a78bfa', ' мм', dayLabels, 730, 780, null, 760)}
      ${buildWeekChart('w_hum', '💧 Влажность воздуха (7 дней)', `${Math.round(hum7[0])}%`, hum7, '#34d399', '%', dayLabels, 0, 100)}
      ${buildWeekChart('w_uv', '☀️ Макс. УФ-индекс (7 дней)', `${uv7[0].toFixed(1)} (${uvLabel(uv7[0])})`, uv7, '#fbbf24', '', dayLabels, 0, 11)}
      ${buildWeekChart('w_vis', '👁️ Видимость (7 дней)', `${vis7[0].toFixed(1)} км`, vis7, '#60a5fa', ' км', dayLabels, 0, 25)}
    </div>`;
}
function buildChartSvg(hIdx) {
  const keys = ['apple','gismeteo','yandex'];
  const field = STATE.metric === 'temp' ? 'temperature_2m' : (STATE.metric === 'pop' ? 'precipitation_probability' : 'wind_speed_10m');
  const len = 24, series = {};
  keys.forEach(k => series[k] = STATE.data[k].hourly[field].slice(hIdx, hIdx + len));
  const avgS = Array.from({length:len}, (_,i) => avg(keys.map(k => series[k][i])));
  const allVals = [...avgS, ...series.apple, ...series.gismeteo, ...series.yandex];
  const minV = STATE.metric === 'pop' ? 0 : Math.floor(Math.min(...allVals) - 1);
  const maxV = STATE.metric === 'pop' ? 100 : Math.ceil(Math.max(...allVals) + 1);
  const rng = Math.max(1, maxV - minV), W = 320, H = 132, L = 28, R = 8, T = 10, B = 20;
  const pW = W - L - R, pH = H - T - B;
  const toX = i => L + (i / (len - 1)) * pW;
  const toY = v => T + pH - ((v - minV) / rng) * pH;
  const toPath = arr => arr.map((v, i) => `${i===0?'M':'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
  const midV = Math.round((minV + maxV) / 2);
  const unit = STATE.metric === 'temp' ? '°' : (STATE.metric === 'pop' ? '%' : '');
  const fmtAx = v => STATE.metric === 'temp' ? (v > 0 ? `+${v}°` : `${v}°`) : `${v}${unit}`;

  let grid = '';
  [minV, midV, maxV].forEach(val => {
    const y = toY(val).toFixed(1);
    grid += `<line x1="${L}" y1="${y}" x2="${W-R}" y2="${y}" class="svg-grid"/>
      <text x="${L-4}" y="${Number(y)+3}" text-anchor="end" class="svg-axis">${fmtAx(val)}</text>`;
  });
  [0, 6, 12, 18, 23].forEach(idx => {
    const x = toX(idx).toFixed(1);
    const lbl = idx === 0 ? 'Сейчас' : STATE.data.apple.hourly.time[hIdx + idx].slice(11,16);
    grid += `<text x="${x}" y="${H-4}" text-anchor="middle" class="svg-axis">${lbl}</text>`;
  });

  window._chartMeta = { hIdx, len, series, avgS, L, pW, T, pH };
  return `<svg id="sum-svg" viewBox="0 0 ${W} ${H}" style="width:100%;height:142px;overflow:visible;touch-action:pan-y" onpointermove="scrubChart(event)" onpointerdown="scrubChart(event)">
    ${grid}
    <path d="${toPath(series.apple)}" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="4,3"/>
    <path d="${toPath(series.gismeteo)}" fill="none" stroke="#34d399" stroke-width="1.6" stroke-dasharray="4,3"/>
    <path d="${toPath(series.yandex)}" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="4,3"/>
    <path d="${toPath(avgS)}" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
    <line id="scrub-line" x1="0" y1="${T}" x2="0" y2="${T+pH}" stroke="rgba(255,255,255,.7)" stroke-width="1.5" visibility="hidden"/>
  </svg>
  <div style="display:flex;justify-content:center;gap:14px;font-size:11px;margin-top:6px;color:var(--muted)">
    <span><b style="color:#fff">━</b> Среднее</span><span><b style="color:#38bdf8">┅</b> Apple</span><span><b style="color:#34d399">┅</b> Gismeteo</span><span><b style="color:#fbbf24">┅</b> Яндекс</span>
  </div>`;
}

window.scrubChart = function(e) {
  const m = window._chartMeta; if (!m) return;
  const rect = document.getElementById('sum-svg').getBoundingClientRect();
  const relX = ((e.clientX - rect.left) / rect.width) * 320;
  const idx = Math.round(Math.max(0, Math.min(1, (relX - m.L) / m.pW)) * (m.len - 1));
  const x = m.L + (idx / (m.len - 1)) * m.pW;
  const line = document.getElementById('scrub-line');
  line.setAttribute('x1', x); line.setAttribute('x2', x); line.setAttribute('visibility', 'visible');
  const hr = STATE.data.apple.hourly.time[m.hIdx + idx].slice(11,16);
  const f = v => STATE.metric === 'temp' ? fmtT(v) : Math.round(v) + (STATE.metric==='pop'?'%':' м/с');
  document.getElementById('scrub-val').textContent = `${hr} • Ср:${f(m.avgS[idx])} (A:${f(m.series.apple[idx])} G:${f(m.series.gismeteo[idx])} Я:${f(m.series.yandex[idx])})`;
};

window._wCharts = {};
function buildWeekChart(id, title, defVal, arr, color, unit, labels, fMin, fMax, arr2, refVal) {
  const all = arr2 ? [...arr, ...arr2] : arr;
  const minV = fMin != null ? Math.min(fMin, Math.floor(Math.min(...all))) : Math.floor(Math.min(...all) - 2);
  const maxV = fMax != null ? Math.max(fMax, Math.ceil(Math.max(...all))) : Math.ceil(Math.max(...all) + 2);
  const rng = Math.max(1, maxV - minV), W = 320, H = 96, L = 30, R = 10, T = 8, B = 18;
  const pW = W - L - R, pH = H - T - B;
  const toX = i => L + (i / 6) * pW;
  const toY = v => T + pH - ((v - minV) / rng) * pH;
  const path = arr.map((v, i) => `${i===0?'M':'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
  const area = `${path} L${toX(6).toFixed(1)},${T+pH} L${toX(0).toFixed(1)},${T+pH} Z`;
  const path2 = arr2 ? arr2.map((v, i) => `${i===0?'M':'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ') : '';

  let grid = '';
  [minV, Math.round((minV + maxV) / 2), maxV].forEach(v => {
    const y = toY(v).toFixed(1);
    grid += `<line x1="${L}" y1="${y}" x2="${W-R}" y2="${y}" class="svg-grid"/><text x="${L-4}" y="${Number(y)+3}" text-anchor="end" class="svg-axis">${v}</text>`;
  });
  if (refVal != null && refVal > minV && refVal < maxV) {
    const ry = toY(refVal).toFixed(1);
    grid += `<line x1="${L}" y1="${ry}" x2="${W-R}" y2="${ry}" stroke="rgba(251,191,36,.45)" stroke-width="1" stroke-dasharray="3,2"/>`;
  }
  labels.forEach((lbl, i) => {
    grid += `<text x="${toX(i).toFixed(1)}" y="${H-3}" text-anchor="middle" class="svg-axis">${lbl}</text>`;
  });
  const dots = arr.map((v, i) => `<circle cx="${toX(i).toFixed(1)}" cy="${toY(v).toFixed(1)}" r="3" fill="${color}"/>`).join('');

  window._wCharts[id] = { arr, arr2, unit, labels, L, pW, T, pH, color };
  return `<div class="w-card">
    <div class="w-head"><span class="w-title">${title}</span><span class="w-val" id="val_${id}">${defVal}</span></div>
    <svg id="svg_${id}" viewBox="0 0 ${W} ${H}" style="width:100%;height:102px;overflow:visible;touch-action:pan-y" onpointerdown="scrubWeek(event,'${id}')" onpointermove="scrubWeek(event,'${id}')">
      ${grid}
      <path d="${area}" fill="${color}" opacity=".16"/>
      ${path2 ? `<path d="${path2}" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="3,3"/>` : ''}
      <path d="${path}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>
      ${dots}
      <line id="ln_${id}" x1="0" y1="${T}" x2="0" y2="${T+pH}" stroke="#fff" stroke-width="1.4" visibility="hidden"/>
    </svg>
  </div>`;
}

window.scrubWeek = function(e, id) {
  const m = window._wCharts[id]; if (!m) return;
  const rect = document.getElementById('svg_' + id).getBoundingClientRect();
  const relX = ((e.clientX - rect.left) / rect.width) * 320;
  const idx = Math.round(Math.max(0, Math.min(1, (relX - m.L) / m.pW)) * 6);
  const x = m.L + (idx / 6) * m.pW;
  const ln = document.getElementById('ln_' + id);
  ln.setAttribute('x1', x); ln.setAttribute('x2', x); ln.setAttribute('visibility', 'visible');
  const v = m.arr[idx];
  const vStr = id === 'w_press' || id === 'w_hum' ? Math.round(v) + m.unit : v.toFixed(1) + m.unit;
  const extra = m.arr2 ? ` (порывы ${m.arr2[idx].toFixed(1)} м/с)` : '';
  document.getElementById('val_' + id).textContent = `${m.labels[idx]}: ${vStr}${extra}`;
};

window.setMetric = m => { STATE.metric = m; render(); };

window.openDaySheet = function(dayIdx, mode) {
  const keys = ['apple','gismeteo','yandex'], base = mode === 'summary' ? STATE.data.apple : STATE.data[mode];
  const dt = new Date(base.daily.time[dayIdx]);
  const title = dayIdx === 0 ? 'Сегодня' : dt.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  let rows = '';
  for (let h = 0; h < 24; h += 3) {
    const idx = dayIdx * 24 + h, hr = base.hourly.time[idx].slice(11,16);
    if (mode === 'summary') {
      const tAvg = fmtT(avg(keys.map(k => STATE.data[k].hourly.temperature_2m[idx])));
      rows += `<div class="dev-row"><span style="width:48px;color:var(--muted)">${hr}</span><b>Ср: ${tAvg}</b><span style="font-size:12px;color:var(--muted)"> ${fmtT(STATE.data.apple.hourly.temperature_2m[idx])} • G ${fmtT(STATE.data.gismeteo.hourly.temperature_2m[idx])} • Я ${fmtT(STATE.data.yandex.hourly.temperature_2m[idx])}</span></div>`;
    } else {
      const [, ico] = wmoInfo(base.hourly.weather_code[idx]), pop = base.hourly.precipitation_probability[idx];
      rows += `<div class="dev-row"><span style="width:48px;color:var(--muted)">${hr}</span><span>${ico} <b>${fmtT(base.hourly.temperature_2m[idx])}</b></span><span style="font-size:12px;color:#7dd3fc">${pop>10?'💧'+pop+'%':''}</span><span style="font-size:12px;color:var(--muted)">💨 ${base.hourly.wind_speed_10m[idx].toFixed(1)} м/с</span></div>`;
    }
  }
  const cmpBlock = mode === 'summary' ? `<div class="card" style="margin-bottom:12px"><div class="sec-title"><span>Прогноз сервисов на день</span></div>${keys.map(k => `<div class="dev-row"><b>${MODELS[k].name}</b><span>${fmtT(STATE.data[k].daily.temperature_2m_min[dayIdx])} ... <b>${fmtT(STATE.data[k].daily.temperature_2m_max[dayIdx])}</b> • 💧${STATE.data[k].daily.precipitation_probability_max[dayIdx]}%</span></div>`).join('')}</div>` : '';
  document.getElementById('sheet-body').innerHTML = `<div class="grabber"></div><div class="sheet-head"><div style="font-size:20px;font-weight:700;text-transform:capitalize">${title}</div><button class="icon-btn" onclick="closeSheet()">✕</button></div>${cmpBlock}<div class="card"><div class="sec-title"><span>Подробно по часам</span></div>${rows}</div>`;
  document.getElementById('sheet-bg').classList.add('open');
};

function openSettings() {
  const listHtml = STATE.cities.map(c => `<div class="dev-row"><span>${c.gps?'📍 ':''}<b>${c.name}</b></span>${c.gps?'<span class="badge">Авто GPS</span>':`<button class="badge" style="border:none;color:#fca5a5;cursor:pointer" onclick="delCity('${c.id}')">Удалить</button>`}</div>`).join('');
  document.getElementById('sheet-body').innerHTML = `<div class="grabber"></div><div class="sheet-head"><div style="font-size:20px;font-weight:700">Города и локация</div><button class="icon-btn" onclick="closeSheet()">✕</button></div><div style="margin-bottom:14px"><input class="inp" placeholder="Введите город (Сочи, Казань)..." oninput="searchCity(this.value)"><div id="search-res"></div></div><div class="card"><div class="sec-title"><span>Сохранённые локации</span></div>${listHtml}</div>`;
  document.getElementById('sheet-bg').classList.add('open');
}

let searchTimer;
window.searchCity = function(q) {
  clearTimeout(searchTimer);
  const box = document.getElementById('search-res');
  if (q.trim().length < 2) { box.innerHTML = ''; return; }
  searchTimer = setTimeout(async () => {
    const gh = 'geocoding-api.' + 'open-meteo.' + 'com';
    const gu = 'https://' + gh + '/v1/search?name=' + encodeURIComponent(q) + '&count=5&language=ru&format=json';
    const r = await fetch(gu);
    const j = await r.json();
    box.innerHTML = !j.results ? '<div style="padding:10px;color:var(--muted)">Ничего не найдено</div>' : j.results.map(it => `<div class="res-item" onclick="addCity('${it.name}',${it.latitude},${it.longitude})"><div><b>${it.name}</b> <span style="font-size:12px;color:var(--muted)">${it.admin1||''} ${it.country||''}</span></div><span class="badge">+ Добавить</span></div>`).join('');
  }, 350);
};

window.addCity = (name, lat, lon) => { const id = 'c_' + Date.now(); STATE.cities.push({ id, name, lat, lon }); STATE.activeId = id; saveCities(); renderCitiesBar(); closeSheet(); loadWeather(); };
window.delCity = id => { STATE.cities = STATE.cities.filter(c => c.id !== id); if (STATE.activeId === id) STATE.activeId = STATE.cities[0].id; saveCities(); renderCitiesBar(); openSettings(); loadWeather(); };
window.closeSheet = () => document.getElementById('sheet-bg').classList.remove('open');
document.getElementById('sheet-bg').onclick = e => { if (e.target.id === 'sheet-bg') closeSheet(); };
document.getElementById('btn-settings').onclick = openSettings;
document.getElementById('btn-refresh').onclick = loadWeather;

document.querySelectorAll('.tab-btn').forEach((btn, idx) => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('dock-pill').style.transform = `translateX(${idx * 100}%)`;
    STATE.tab = btn.dataset.tab;
    render();
  };
});

(function initSwipes() {
  const tabs = ['summary', 'apple', 'gismeteo', 'yandex'];
  let sx = 0, sy = 0, ignore = false;
  document.addEventListener('touchstart', e => {
    if (document.getElementById('sheet-bg').classList.contains('open') || e.target.closest('.cities-bar, .hourly-row, svg')) { ignore = true; return; }
    ignore = false; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (ignore) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      const next = tabs.indexOf(STATE.tab) + (dx < 0 ? 1 : -1);
      if (next >= 0 && next < tabs.length) document.querySelector(`.tab-btn[data-tab="${tabs[next]}"]`).click();
    }
  }, { passive: true });
})();

let lastFetchTs = Date.now();
const origLoad = loadWeather;
window.loadWeather = async function() { lastFetchTs = Date.now(); return origLoad(); };
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - lastFetchTs > 15 * 60 * 1000) loadWeather();
});

window.render = function() {
  if (!STATE.data) return;
  document.getElementById('app-view').innerHTML = STATE.tab === 'summary' ? renderSummaryView() : renderServiceView(STATE.tab);
};

makeAppIcon();
renderCitiesBar();
loadWeather();
