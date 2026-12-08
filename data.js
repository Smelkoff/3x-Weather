const STATE = {
  tab: 'summary',
  metric: 'temp',
  cities: JSON.parse(localStorage.getItem('w3_cities') || '[{"id":"gps","name":"Рядом","gps":true},{"id":"msk","name":"Москва","lat":55.7558,"lon":37.6173},{"id":"spb","name":"Санкт-Петербург","lat":59.9343,"lon":30.3351}]'),
  activeId: localStorage.getItem('w3_active') || 'msk',
  data: null,
  fxType: 'none'
};

const MODELS = {
  apple: { id: 'ecmwf_ifs', name: 'Apple', color: '#38bdf8' },
  gismeteo: { id: 'icon_seamless', name: 'Gismeteo', color: '#34d399' },
  yandex: { id: 'gfs_seamless', name: 'Яндекс', color: '#fbbf24' }
};

const WMO = {
  0:['Ясно','☀️','none'],1:['Преимущ. ясно','🌤️','none'],2:['Перем. облачность','⛅','none'],3:['Пасмурно','☁️','none'],
  45:['Туман','🌫️','none'],48:['Изморозь','🌫️','none'],51:['Морось','🌦️','rain'],53:['Морось','🌦️','rain'],55:['Сильная морось','🌧️','rain'],
  61:['Небольшой дождь','🌦️','rain'],63:['Дождь','🌧️','rain'],65:['Ливень','🌧️','rain'],66:['Ледяной дождь','🌧️','rain'],67:['Ледяной дождь','🌧️','rain'],
  71:['Небольшой снег','🌨️','snow'],73:['Снег','❄️','snow'],75:['Снегопад','❄️','snow'],77:['Снежные зёрна','❄️','snow'],
  80:['Ливневый дождь','🌦️','rain'],81:['Сильный ливень','🌧️','rain'],82:['Шквал с дождём','⛈️','rain'],
  85:['Снежный заряд','🌨️','snow'],86:['Сильный снегопад','❄️','snow'],95:['Гроза','⛈️','rain'],96:['Гроза с градом','⛈️','rain'],99:['Сильная гроза','⛈️','rain']
};

const wmoInfo = c => WMO[c] || ['Облачно','☁️','none'];
const avg = arr => arr.reduce((s, v) => s + v, 0) / arr.length;
const fmtT = v => { const r = Math.round(v); return r > 0 ? `+${r}°` : `${r}°`; };

function makeAppIcon() {
  const c = document.createElement('canvas'); c.width = 180; c.height = 180;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 180, 180);
  g.addColorStop(0, '#0f2350'); g.addColorStop(1, '#2563eb');
  x.fillStyle = g; x.fillRect(0, 0, 180, 180);
  x.fillStyle = '#fbbf24'; x.beginPath(); x.arc(118, 58, 28, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.9)';
  x.beginPath(); x.arc(68, 96, 26, 0, Math.PI * 2); x.arc(96, 88, 32, 0, Math.PI * 2); x.arc(124, 98, 22, 0, Math.PI * 2); x.fill();
  x.fillRect(66, 96, 60, 26);
  ['#fff', '#38bdf8', '#fc3f1d'].forEach((col, i) => {
    x.fillStyle = col; x.beginPath(); x.arc(66 + i * 24, 146, 8, 0, Math.PI * 2); x.fill();
  });
  const url = c.toDataURL('image/png');
  const el = document.getElementById('app-icon'); if (el) el.href = url;
  const fav = document.getElementById('fav-icon'); if (fav) fav.href = url;
}

function saveCities() {
  localStorage.setItem('w3_cities', JSON.stringify(STATE.cities));
  localStorage.setItem('w3_active', STATE.activeId);
}

async function getCoords() {
  const city = STATE.cities.find(c => c.id === STATE.activeId) || STATE.cities[1];
  if (!city || city.gps) {
    return new Promise(res => {
      const t = setTimeout(() => res({ lat: 55.7558, lon: 37.6173, label: 'Москва' }), 1800);
      if (!navigator.geolocation) return res({ lat: 55.7558, lon: 37.6173, label: 'Москва' });
      navigator.geolocation.getCurrentPosition(
        p => { clearTimeout(t); res({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Рядом' }); },
        () => { clearTimeout(t); res({ lat: 55.7558, lon: 37.6173, label: 'Москва' }); },
        { timeout: 1800 }
      );
    });
  }
  return { lat: city.lat, lon: city.lon, label: city.name };
}

async function fetchModel(lat, lon, modelId) {
  const isEcmwf = modelId === 'ecmwf_ifs';
  const h = 'api.' + 'open-meteo.' + 'com';
  const cVars = 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_gusts_10m,surface_pressure';
  const hVars = isEcmwf
    ? 'temperature_2m,relative_humidity_2m,surface_pressure,weather_code,wind_speed_10m,visibility,uv_index'
    : 'temperature_2m,relative_humidity_2m,surface_pressure,precipitation_probability,weather_code,wind_speed_10m,visibility,uv_index';
  const dVars = isEcmwf
    ? 'weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max'
    : 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max';
  const url = `https://${h}/v1/forecast?latitude=${lat}&longitude=${lon}&models=${modelId}&current=${cVars}&hourly=${hVars}&daily=${dVars}&wind_speed_unit=ms&timezone=auto&forecast_days=7`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  if (isEcmwf) {
    j.hourly.precipitation_probability = j.hourly.temperature_2m.map(() => 0);
    j.daily.precipitation_probability_max = j.daily.temperature_2m_max.map(() => 0);
  }
  return j;
}

async function loadWeather() {
  const btn = document.getElementById('btn-refresh');
  if (btn) btn.classList.add('spin');
  document.getElementById('hdr-sub').textContent = 'Обновление моделей...';
  const loc = await getCoords();
  document.getElementById('hdr-city').textContent = loc.label;
  try {
    const [a, g, y] = await Promise.all([
      fetchModel(loc.lat, loc.lon, MODELS.apple.id),
      fetchModel(loc.lat, loc.lon, MODELS.gismeteo.id),
      fetchModel(loc.lat, loc.lon, MODELS.yandex.id)
    ]);
    STATE.data = { apple: a, gismeteo: g, yandex: y };
    const now = new Date();
    document.getElementById('hdr-sub').textContent = `Обновлено в ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    if (window.render) window.render();
  } catch (e) {
    document.getElementById('app-view').innerHTML = `<div class="card">Ошибка загрузки: ${e.message}</div>`;
  } finally {
    if (btn) setTimeout(() => btn.classList.remove('spin'), 600);
  }
}

(function initFx() {
  const c = document.getElementById('fx-canvas'), x = c.getContext('2d');
  let W, H, pts = [];
  const resize = () => { W = c.width = innerWidth; H = c.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  for (let i = 0; i < 65; i++) pts.push({ x: Math.random()*1000, y: Math.random()*1000, s: 1 + Math.random()*2.5, v: 2 + Math.random()*4 });
  function loop() {
    x.clearRect(0, 0, W, H);
    if (STATE.fxType !== 'none') {
      x.fillStyle = 'rgba(255,255,255,0.45)';
      x.strokeStyle = 'rgba(186,230,253,0.35)';
      x.lineWidth = 1.2;
      pts.forEach(p => {
        if (STATE.fxType === 'snow') {
          p.y += p.v * 0.45; p.x += Math.sin(p.y * 0.02) * 0.6;
          x.beginPath(); x.arc(p.x % W, p.y % H, p.s, 0, Math.PI * 2); x.fill();
        } else {
          p.y += p.v * 2.4; p.x -= 0.8;
          x.beginPath(); x.moveTo(p.x % W, p.y % H); x.lineTo((p.x % W) - 3, (p.y % H) + 12); x.stroke();
        }
      });
    }
    requestAnimationFrame(loop);
  }
  loop();
})();
