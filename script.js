(() => {
  'use strict';

  const API_BASE = ''; // same origin as backend

  // ---- DOM refs ------------------------------------------------------
  const searchForm = document.getElementById('searchForm');
  const searchInput = document.getElementById('searchInput');
  const suggestionsEl = document.getElementById('suggestions');
  const unitToggle = document.getElementById('unitToggle');

  const emptyState = document.getElementById('emptyState');
  const errorState = document.getElementById('errorState');
  const errorMessage = document.getElementById('errorMessage');
  const loadingState = document.getElementById('loadingState');
  const dashboard = document.getElementById('dashboard');

  const locationName = document.getElementById('locationName');
  const locationMeta = document.getElementById('locationMeta');
  const localTime = document.getElementById('localTime');
  const dialTicks = document.getElementById('dialTicks');
  const conditionIcon = document.getElementById('conditionIcon');
  const currentTemp = document.getElementById('currentTemp');
  const conditionLabel = document.getElementById('conditionLabel');
  const feelsLike = document.getElementById('feelsLike');
  const readHumidity = document.getElementById('readHumidity');
  const readWind = document.getElementById('readWind');
  const readPressure = document.getElementById('readPressure');
  const readSunset = document.getElementById('readSunset');
  const hourlyStrip = document.getElementById('hourlyStrip');
  const dailyLedger = document.getElementById('dailyLedger');
  const lastUpdated = document.getElementById('lastUpdated');
  const locationButton = document.getElementById('locationButton');
  const profileSwitcher = document.getElementById('profileSwitcher');
  const riskBadge = document.getElementById('riskBadge');
  const insightSummary = document.getElementById('insightSummary');
  const signalList = document.getElementById('signalList');
  const recommendation = document.getElementById('recommendation');
  const airStatus = document.getElementById('airStatus');
  const aqiValue = document.getElementById('aqiValue');
  const pm25Value = document.getElementById('pm25Value');
  const pm10Value = document.getElementById('pm10Value');
  const ozoneValue = document.getElementById('ozoneValue');
  const airNote = document.getElementById('airNote');
  const placeImage = document.getElementById('placeImage');
  const placeImagePlaceholder = document.getElementById('placeImagePlaceholder');
  const placeTitle = document.getElementById('placeTitle');
  const placeDescription = document.getElementById('placeDescription');
  const countryFacts = document.getElementById('countryFacts');
  const locationMap = document.getElementById('locationMap');
  const mapTitle = document.getElementById('mapTitle');
  const mapLink = document.getElementById('mapLink');
  const mapPanel = document.getElementById('mapPanel');
  const mapToggle = document.getElementById('mapToggle');
  const mapClose = document.getElementById('mapClose');
  const heroImage = document.getElementById('heroImage');
  const weatherHero = document.getElementById('weatherHero');
  const heroFallback = document.getElementById('heroFallback');
  const heroLocation = document.getElementById('heroLocation');
  const heroTime = document.getElementById('heroTime');
  const heroConditionIcon = document.getElementById('heroConditionIcon');
  const heroTemp = document.getElementById('heroTemp');
  const heroCondition = document.getElementById('heroCondition');
  const heroFeels = document.getElementById('heroFeels');
  const heroHumidity = document.getElementById('heroHumidity');
  const heroWind = document.getElementById('heroWind');
  const heroDaylight = document.getElementById('heroDaylight');
  const heroLandmark = document.getElementById('heroLandmark');
  const weatherEffects = document.getElementById('weatherEffects');
  const heroSceneIcon = document.getElementById('heroSceneIcon');
  const quickFeels = document.getElementById('quickFeels');
  const quickHumidity = document.getElementById('quickHumidity');
  const quickWind = document.getElementById('quickWind');
  const quickAir = document.getElementById('quickAir');
  const dayBriefTitle = document.getElementById('dayBriefTitle');
  const dayBriefText = document.getElementById('dayBriefText');
  const bestWindow = document.getElementById('bestWindow');

  // ---- State -----------------------------------------------------------
  let currentUnit = 'celsius';
  let currentPlace = null; // { name, admin1, country, latitude, longitude, timezone }
  let suggestionResults = [];
  let activeSuggestionIndex = -1;
  let debounceHandle = null;
  let currentProfile = 'outdoor';

  // Instant fallback locations keep the app useful when the external city
  // lookup is slow or unavailable. Normal searches still use live geocoding.
  const FALLBACK_PLACES = [
    { name: 'Delhi', placeType: 'City', admin1: 'National Capital Territory of Delhi', country: 'India', latitude: 28.65195, longitude: 77.23149, timezone: 'Asia/Kolkata' },
    { name: 'Mumbai', placeType: 'City', admin1: 'Maharashtra', country: 'India', latitude: 19.07598, longitude: 72.87765, timezone: 'Asia/Kolkata' },
    { name: 'London', placeType: 'City', admin1: 'England', country: 'United Kingdom', latitude: 51.50853, longitude: -0.12574, timezone: 'Europe/London' },
    { name: 'New York', placeType: 'City', admin1: 'New York', country: 'United States', latitude: 40.71427, longitude: -74.00597, timezone: 'America/New_York' },
    { name: 'Tokyo', placeType: 'City', admin1: 'Tokyo', country: 'Japan', latitude: 35.6895, longitude: 139.69171, timezone: 'Asia/Tokyo' },
    { name: 'Bihar', placeType: 'State', admin1: '', country: 'India', latitude: 25.9641, longitude: 85.2722, timezone: 'Asia/Kolkata' },
    { name: 'Uttar Pradesh', placeType: 'State', admin1: '', country: 'India', latitude: 26.8467, longitude: 80.9462, timezone: 'Asia/Kolkata' },
    { name: 'Madhya Pradesh', placeType: 'State', admin1: '', country: 'India', latitude: 22.9734, longitude: 78.6569, timezone: 'Asia/Kolkata' },
    { name: 'Rajasthan', placeType: 'State', admin1: '', country: 'India', latitude: 27.0238, longitude: 74.2179, timezone: 'Asia/Kolkata' },
  ];

  // ---- Icons (inline SVG, minimal line-icon set keyed by condition) ----
  const ICONS = {
    clear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8" stroke-linecap="round"/></svg>`,
    cloudy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 17a4 4 0 010-8 5 5 0 019.6-1.5A3.8 3.8 0 0119 17H7z" stroke-linejoin="round"/></svg>`,
    overcast: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 15a3.5 3.5 0 010-7 4.5 4.5 0 018.7-1.3A3.3 3.3 0 0118 14H5z"/><path d="M4 19h16" stroke-linecap="round"/></svg>`,
    fog: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 9h16M4 13h16M6 17h12M8 21h8"/></svg>`,
    drizzle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 13a3.5 3.5 0 010-7 4.5 4.5 0 018.7-1.3A3.3 3.3 0 0119 12H6z"/><path d="M8 17v2M12 17v2M16 17v2" stroke-linecap="round"/></svg>`,
    rain: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 12a3.5 3.5 0 010-7 4.5 4.5 0 018.7-1.3A3.3 3.3 0 0119 11H6z"/><path d="M7 16l-1.5 3M12 16l-1.5 3M17 16l-1.5 3" stroke-linecap="round"/></svg>`,
    snow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 11a3.5 3.5 0 010-7 4.5 4.5 0 018.7-1.3A3.3 3.3 0 0119 10H6z"/><path d="M8 16v4M8 18l-1.5 1M8 18l1.5 1M12 16v4M12 18l-1.5 1M12 18l1.5 1M16 16v4M16 18l-1.5 1M16 18l1.5 1" stroke-linecap="round"/></svg>`,
    storm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 11a3.5 3.5 0 010-7 4.5 4.5 0 018.7-1.3A3.3 3.3 0 0119 10H6z"/><path d="M12 15l-2.5 4h2.8L11 23" stroke-linejoin="round" stroke-linecap="round"/></svg>`,
  };
  // Curated weather photography for the main visual. Animation overlays keep
  // the scene responsive to the exact live condition.
  const WEATHER_SCENES = {
    clear: 'assets/weather-scenes/clear.jpg',
    cloudy: 'assets/weather-scenes/cloudy.jpg',
    overcast: 'assets/weather-scenes/cloudy.jpg',
    fog: 'assets/weather-scenes/cloudy.jpg',
    drizzle: 'assets/weather-scenes/rain.jpg',
    rain: 'assets/weather-scenes/rain.jpg',
    storm: 'assets/weather-scenes/storm.jpg',
    snow: 'assets/weather-scenes/cloudy.jpg',
  };
  const iconMarkup = (key) => ICONS[key] || ICONS.clear;

  // ---- Utility: state switching ----------------------------------------
  function showState(name) {
    emptyState.hidden = name !== 'empty';
    errorState.hidden = name !== 'error';
    loadingState.hidden = name !== 'loading';
    dashboard.hidden = name !== 'dashboard';
  }

  function formatTimeInZone(isoLike, timezone) {
    try {
      const d = new Date(isoLike);
      return new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit', minute: '2-digit', timeZone: timezone,
      }).format(d);
    } catch {
      return '—';
    }
  }

  function formatDayLabel(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    const isToday = d.toDateString() === today.toDateString();
    if (isToday) return 'Today';
    return new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
  }

  // ---- Dial tick drawing -------------------------------------------------
  function drawDialTicks() {
    dialTicks.innerHTML = '';
    const cx = 150, cy = 150, rOuter = 138, rInnerMinor = 122, rInnerMajor = 116;
    const totalTicks = 60;
    for (let i = 0; i < totalTicks; i++) {
      const angle = (i / totalTicks) * 2 * Math.PI - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const rInner = isMajor ? rInnerMajor : rInnerMinor;
      const x1 = cx + rOuter * Math.cos(angle);
      const y1 = cy + rOuter * Math.sin(angle);
      const x2 = cx + rInner * Math.cos(angle);
      const y2 = cy + rInner * Math.sin(angle);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x1.toFixed(2));
      line.setAttribute('y1', y1.toFixed(2));
      line.setAttribute('x2', x2.toFixed(2));
      line.setAttribute('y2', y2.toFixed(2));
      line.setAttribute('class', 'dial-tick' + (isMajor ? ' major' : ''));
      dialTicks.appendChild(line);
    }
  }

  // ---- Geocode suggestions ------------------------------------------------
  async function fetchSuggestions(query) {
    if (!query || query.trim().length < 2) {
      hideSuggestions();
      return;
    }
    try {
      const r = await fetch(`${API_BASE}/api/geocode?q=${encodeURIComponent(query)}`);
      if (!r.ok) throw new Error('City search unavailable');
      const data = await r.json();
      // Put known state/country-sized regions first, even when the same word
      // is also used by many villages around the world (for example Bihar).
      const regionalMatches = fallbackPlaces(query);
      const liveMatches = data.results || [];
      const seen = new Set();
      suggestionResults = [...regionalMatches, ...liveMatches].filter((place) => {
        const key = `${place.name}|${place.admin1}|${place.country}|${Number(place.latitude).toFixed(3)}|${Number(place.longitude).toFixed(3)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      renderSuggestions();
    } catch {
      suggestionResults = fallbackPlaces(query);
      renderSuggestions();
    }
  }

  function fallbackPlaces(query) {
    const normalized = query.trim().toLowerCase();
    return FALLBACK_PLACES.filter((place) =>
      `${place.name} ${place.admin1} ${place.country}`.toLowerCase().includes(normalized)
    );
  }

  function renderSuggestions() {
    if (!suggestionResults.length) {
      hideSuggestions();
      return;
    }
    activeSuggestionIndex = -1;
    suggestionsEl.innerHTML = suggestionResults
      .map((p, i) => {
        const place = [p.admin2, p.admin1, p.country].filter(Boolean).join(', ');
        const coordinates = `${Number(p.latitude).toFixed(2)}, ${Number(p.longitude).toFixed(2)}`;
        return `<button type="button" class="suggestion-item" data-index="${i}">
          <span class="s-name"><span class="s-type">${escapeHtml(p.placeType || 'Place')}</span>${escapeHtml(p.name)}</span>
          <span class="s-place">${escapeHtml(place || 'Location details unavailable')}</span>
          <span class="s-coordinates">${escapeHtml(p.timezone || 'Local time unknown')} · ${coordinates}</span>
        </button>`;
      })
      .join('');
    suggestionsEl.hidden = false;

    suggestionsEl.querySelectorAll('.suggestion-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.index);
        selectPlace(suggestionResults[idx]);
      });
    });
  }

  function hideSuggestions() {
    suggestionsEl.hidden = true;
    suggestionsEl.innerHTML = '';
    suggestionResults = [];
    activeSuggestionIndex = -1;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  function selectPlace(place) {
    currentPlace = place;
    // Keep the chosen place visible so users can confirm which duplicate name
    // they selected before looking at its weather.
    searchInput.value = [place.name, place.admin1, place.country].filter(Boolean).join(', ');
    hideSuggestions();
    // Move the map marker immediately; the weather card follows as soon as
    // the forecast request completes.
    updateLocationMap();
    loadWeather();
  }

  function selectedPlaceLabel(place) {
    return [place.name, place.admin1, place.country].filter(Boolean).join(', ').toLocaleLowerCase();
  }

  // ---- Weather fetch + render -------------------------------------------
  async function loadWeather() {
    if (!currentPlace) return;
    showState('loading');
    try {
      const params = new URLSearchParams({
        lat: currentPlace.latitude,
        lon: currentPlace.longitude,
        unit: currentUnit,
      });
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const r = await fetch(`${API_BASE}/api/weather?${params.toString()}`, { signal: controller.signal })
        .finally(() => clearTimeout(timeout));
      if (!r.ok) {
        // Some Windows installations block Node's outbound connection while
        // allowing the browser through. In that case get the same public,
        // CORS-enabled forecast directly so the app remains usable.
        const directData = await fetchWeatherDirectly();
        renderWeather(directData);
        showState('dashboard');
        loadIntelligence();
        loadPlaceContext();
        return;
      }
      const data = await r.json();
      renderWeather(data);
      showState('dashboard');
      loadIntelligence();
      loadPlaceContext();
    } catch (err) {
      // Keep the front end visible while offline or when a network policy
      // blocks the provider. Live data replaces this preview automatically as
      // soon as the connection works again.
      try {
        const directData = await fetchWeatherDirectly();
        renderWeather(directData);
      } catch {
        renderWeather(buildPreviewWeather());
      }
      showState('dashboard');
      loadIntelligence();
      loadPlaceContext();
    }
  }

  function buildPreviewWeather() {
    const now = new Date();
    const isoHour = (offset) => {
      const date = new Date(now.getTime() + offset * 3600000);
      return date.toISOString().slice(0, 13) + ':00';
    };
    const celsius = currentUnit !== 'fahrenheit';
    const base = celsius ? 29 : 84;
    const unit = celsius ? 'celsius' : 'fahrenheit';
    const daily = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now.getTime() + index * 86400000).toISOString().slice(0, 10);
      return { date, max: base + 2 + (index % 3), min: base - 5 + (index % 2), precipitationProbability: 20 + index * 4, sunrise: `${date}T05:45`, sunset: `${date}T18:50`, label: index === 2 ? 'Light rain' : 'Partly cloudy', icon: index === 2 ? 'rain' : 'cloudy' };
    });
    return {
      preview: true, timezone: currentPlace.timezone || 'Asia/Kolkata', unit, windUnit: celsius ? 'kmh' : 'mph',
      current: { time: isoHour(0), temperature: base, apparentTemperature: base + 3, humidity: 68, pressure: 1008, windSpeed: celsius ? 12 : 7, windDirection: 110, isDay: true, label: 'Partly cloudy', icon: 'cloudy' },
      hourly: Array.from({ length: 24 }, (_, index) => ({ time: isoHour(index), temperature: base + Math.round(Math.sin(index / 3) * 3), precipitationProbability: Math.min(70, 10 + index * 3), label: 'Partly cloudy', icon: index > 11 ? 'rain' : 'cloudy' })),
      daily, airQuality: null,
    };
  }

  async function fetchWeatherDirectly() {
    const windUnit = currentUnit === 'fahrenheit' ? 'mph' : 'kmh';
    const params = new URLSearchParams({
      latitude: currentPlace.latitude, longitude: currentPlace.longitude,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,is_day',
      hourly: 'temperature_2m,weather_code,precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
      temperature_unit: currentUnit, wind_speed_unit: windUnit, timezone: 'auto', forecast_days: '7',
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: controller.signal })
      .finally(() => clearTimeout(timeout));
    if (!response.ok) throw new Error('Weather provider is temporarily unavailable.');
    const raw = await response.json();
    const description = (code) => {
      if (code === 0 || code === 1) return ['Clear sky', 'clear'];
      if (code === 2) return ['Partly cloudy', 'cloudy'];
      if (code === 3) return ['Overcast', 'overcast'];
      if (code === 45 || code === 48) return ['Fog', 'fog'];
      if (code >= 51 && code <= 57) return ['Drizzle', 'drizzle'];
      if (code >= 61 && code <= 67 || code >= 80 && code <= 82) return ['Rain', 'rain'];
      if (code >= 71 && code <= 77 || code >= 85 && code <= 86) return ['Snow', 'snow'];
      if (code >= 95) return ['Thunderstorm', 'storm'];
      return ['Weather conditions', 'clear'];
    };
    const nowIndex = Math.max(raw.hourly.time.findIndex((time) => time === raw.current.time), 0);
    const currentDesc = description(raw.current.weather_code);
    return {
      timezone: raw.timezone, unit: currentUnit, windUnit,
      current: { time: raw.current.time, temperature: raw.current.temperature_2m, apparentTemperature: raw.current.apparent_temperature, humidity: raw.current.relative_humidity_2m, pressure: raw.current.surface_pressure, windSpeed: raw.current.wind_speed_10m, windDirection: raw.current.wind_direction_10m, isDay: raw.current.is_day === 1, label: currentDesc[0], icon: currentDesc[1] },
      hourly: raw.hourly.time.slice(nowIndex, nowIndex + 24).map((time, i) => { const index = nowIndex + i; const d = description(raw.hourly.weather_code[index]); return { time, temperature: raw.hourly.temperature_2m[index], precipitationProbability: raw.hourly.precipitation_probability[index], label: d[0], icon: d[1] }; }),
      daily: raw.daily.time.map((date, index) => { const d = description(raw.daily.weather_code[index]); return { date, max: raw.daily.temperature_2m_max[index], min: raw.daily.temperature_2m_min[index], precipitationProbability: raw.daily.precipitation_probability_max[index], sunrise: raw.daily.sunrise[index], sunset: raw.daily.sunset[index], label: d[0], icon: d[1] }; }),
      airQuality: null,
    };
  }

  async function loadIntelligence() {
    if (!currentPlace) return;
    riskBadge.textContent = 'Analysing';
    try {
      const params = new URLSearchParams({ lat: currentPlace.latitude, lon: currentPlace.longitude, profile: currentProfile });
      const response = await fetch(`${API_BASE}/api/intelligence?${params}`);
      if (!response.ok) throw new Error('Intelligence service unavailable');
      renderIntelligence(await response.json());
    } catch {
      riskBadge.textContent = 'Offline';
      insightSummary.textContent = 'Weather intelligence will return when forecast data is available.';
      signalList.innerHTML = '';
      recommendation.textContent = '';
    }
  }

  function renderIntelligence(data) {
    riskBadge.textContent = `${data.level} · ${data.score}/100`;
    riskBadge.dataset.level = data.level.toLowerCase();
    insightSummary.textContent = `Your ${data.focus} outlook is ${data.level.toLowerCase()} risk for the next 12 hours.`;
    signalList.innerHTML = data.signals.map((signal) => `<div class="signal-item"><span>✦</span>${escapeHtml(signal)}</div>`).join('');
    recommendation.innerHTML = `<span>SMART MOVE</span>${escapeHtml(data.recommendation)}`;
  }

  function renderWeather(data) {
    const unitSymbol = data.unit === 'fahrenheit' ? '°F' : '°C';
    const windUnitLabel = data.windUnit === 'mph' ? 'mph' : 'km/h';

    locationName.textContent = currentPlace.name;
    locationMeta.textContent = [currentPlace.admin1, currentPlace.country].filter(Boolean).join(', ') +
      `  ·  ${currentPlace.latitude.toFixed(2)}, ${currentPlace.longitude.toFixed(2)}`;
    localTime.textContent = formatTimeInZone(data.current.time, data.timezone) + ' local';

    drawDialTicks();
    conditionIcon.innerHTML = iconMarkup(data.current.icon);
    currentTemp.textContent = `${Math.round(data.current.temperature)}${unitSymbol}`;
    conditionLabel.textContent = data.current.label;
    feelsLike.innerHTML = `<span>${Math.round(data.current.apparentTemperature)}${unitSymbol}</span>`;

    readHumidity.textContent = `${Math.round(data.current.humidity)}%`;
    readWind.textContent = `${Math.round(data.current.windSpeed)} ${windUnitLabel}`;
    readPressure.textContent = `${Math.round(data.current.pressure)} hPa`;
    readSunset.textContent = formatTimeInZone(data.daily[0].sunset, data.timezone);
    renderAirQuality(data.airQuality);
    renderQuickWeather(data, unitSymbol, windUnitLabel);
    updateLocationMap();
    document.body.dataset.daytime = data.current.isDay ? 'day' : 'night';
    renderHero(data, unitSymbol, windUnitLabel);

    // Hourly strip
    hourlyStrip.innerHTML = data.hourly
      .map((h, i) => `
        <div class="hour-card">
          <span class="hour-time">${i === 0 ? 'Now' : formatTimeInZone(h.time, data.timezone)}</span>
          <span class="hour-icon">${iconMarkup(h.icon)}</span>
          <span class="hour-temp">${Math.round(h.temperature)}°</span>
          <span class="hour-precip">${h.precipitationProbability}%</span>
        </div>
      `)
      .join('');

    // Daily ledger, scaled bars relative to the week's min/max
    const allMax = data.daily.map((d) => d.max);
    const allMin = data.daily.map((d) => d.min);
    const weekMax = Math.max(...allMax);
    const weekMin = Math.min(...allMin);
    const span = Math.max(weekMax - weekMin, 1);

    dailyLedger.innerHTML = data.daily
      .map((d) => {
        const leftPct = ((d.min - weekMin) / span) * 100;
        const widthPct = ((d.max - d.min) / span) * 100;
        return `
        <div class="day-row">
          <span class="day-name">${formatDayLabel(d.date)}</span>
          <span class="day-icon">${iconMarkup(d.icon)}</span>
          <span class="day-bar-track">
            <span class="day-bar-fill" style="left:${leftPct.toFixed(1)}%; width:${Math.max(widthPct, 4).toFixed(1)}%;"></span>
          </span>
          <span class="day-range"><span class="max">${Math.round(d.max)}°</span> / ${Math.round(d.min)}°</span>
        </div>`;
      })
      .join('');

    lastUpdated.textContent = data.preview
      ? 'Preview data — connect to the internet for live weather'
      : `Updated ${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())}`;
  }

  function updateLocationMap() {
    const latitude = Number(currentPlace.latitude);
    const longitude = Number(currentPlace.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    const type = currentPlace.placeType || '';
    const span = /state|region|country/i.test(type) ? 1.35 : .12;
    const west = longitude - span;
    const east = longitude + span;
    const south = latitude - span * .7;
    const north = latitude + span * .7;
    const label = [currentPlace.name, currentPlace.admin1, currentPlace.country].filter(Boolean).join(', ');
    mapTitle.textContent = label || 'Selected location';
    locationMap.src = `https://www.openstreetmap.org/export/embed.html?bbox=${west}%2C${south}%2C${east}%2C${north}&layer=mapnik&marker=${latitude}%2C${longitude}`;
    mapLink.href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=11/${latitude}/${longitude}`;
  }

  function renderQuickWeather(data, unitSymbol, windUnitLabel) {
    quickFeels.textContent = `${Math.round(data.current.apparentTemperature)}${unitSymbol}`;
    quickHumidity.textContent = `${Math.round(data.current.humidity)}%`;
    quickWind.textContent = `${Math.round(data.current.windSpeed)} ${windUnitLabel}`;
    const aqi = data.airQuality?.usAqi;
    quickAir.textContent = aqi == null ? 'Not available' : aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : 'Poor';
    const nextHours = data.hourly.slice(0, 12);
    const calm = nextHours.filter((hour) => hour.precipitationProbability < 25);
    const best = calm[0] || nextHours[0];
    const hour = best ? formatTimeInZone(best.time, data.timezone) : 'Today';
    const rainy = nextHours.some((hour) => hour.precipitationProbability >= 55);
    dayBriefTitle.textContent = rainy ? 'Plan for rain later today.' : 'A good day for your plans.';
    dayBriefText.textContent = rainy
      ? `Rain is possible later. Your clearest nearby window is around ${hour}; carry an umbrella if you will be out after that.`
      : `Conditions look comfortable for most plans. The next low-rain window begins around ${hour}.`;
    bestWindow.innerHTML = `<span>BEST WINDOW</span><strong>${hour}</strong>`;
  }

  function renderHero(data, unitSymbol, windUnitLabel) {
    heroLocation.textContent = [currentPlace.name, currentPlace.country].filter(Boolean).join(', ');
    heroTime.textContent = `${formatTimeInZone(data.current.time, data.timezone)} local`;
    heroConditionIcon.innerHTML = iconMarkup(data.current.icon);
    heroTemp.textContent = `${Math.round(data.current.temperature)}${unitSymbol}`;
    heroCondition.textContent = data.current.label;
    heroFeels.textContent = `Feels like ${Math.round(data.current.apparentTemperature)}${unitSymbol}`;
    heroHumidity.textContent = `Humidity ${Math.round(data.current.humidity)}%`;
    heroWind.textContent = `Wind ${Math.round(data.current.windSpeed)} ${windUnitLabel}`;
    heroDaylight.textContent = data.current.isDay ? `Sunset ${formatTimeInZone(data.daily[0].sunset, data.timezone)}` : `Night · Sunrise ${formatTimeInZone(data.daily[0].sunrise, data.timezone)}`;
    renderWeatherEffects(data.current.icon, data.current.isDay);
  }

  function renderWeatherEffects(condition, isDay) {
    weatherHero.dataset.condition = condition;
    heroImage.src = WEATHER_SCENES[condition] || WEATHER_SCENES.cloudy;
    heroImage.alt = `${condition} weather scene`;
    heroImage.hidden = false;
    heroFallback.hidden = true;
    heroImage.onerror = () => { heroImage.hidden = true; heroFallback.hidden = false; };
    weatherEffects.dataset.condition = condition;
    weatherEffects.dataset.daytime = isDay ? 'day' : 'night';
    heroSceneIcon.innerHTML = iconMarkup(condition);
    heroSceneIcon.dataset.condition = condition;
    if (condition === 'rain' || condition === 'drizzle' || condition === 'storm') {
      const drops = Array.from({ length: condition === 'storm' ? 48 : 30 }, (_, index) =>
        `<i class="rain-drop" style="--x:${(index * 37) % 100}%;--delay:-${(index % 15) / 4}s;--duration:${.65 + (index % 6) / 10}s"></i>`
      ).join('');
      weatherEffects.innerHTML = `${condition === 'storm' ? '<i class="lightning"></i>' : ''}${drops}`;
    } else if (condition === 'clear') {
      weatherEffects.innerHTML = '<i class="sun-halo"></i><i class="sun-ray ray-one"></i><i class="sun-ray ray-two"></i>';
    } else if (condition === 'cloudy' || condition === 'overcast' || condition === 'fog') {
      weatherEffects.innerHTML = '<i class="cloud cloud-one"></i><i class="cloud cloud-two"></i>';
    } else {
      weatherEffects.innerHTML = '';
    }
  }

  function renderAirQuality(air) {
    if (!air || air.usAqi == null) {
      airStatus.textContent = 'Unavailable';
      airNote.textContent = 'Air-quality data is unavailable for this location right now.';
      return;
    }
    const aqi = Math.round(air.usAqi);
    const grade = aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : aqi <= 150 ? 'Sensitive groups' : aqi <= 200 ? 'Unhealthy' : 'Very unhealthy';
    airStatus.textContent = grade;
    airStatus.dataset.grade = grade.toLowerCase().replaceAll(' ', '-');
    aqiValue.textContent = aqi;
    pm25Value.textContent = Math.round(air.pm25 ?? 0);
    pm10Value.textContent = Math.round(air.pm10 ?? 0);
    ozoneValue.textContent = Math.round(air.ozone ?? 0);
    airNote.textContent = aqi <= 50 ? 'Air is clear for most people.' : aqi <= 100 ? 'Most people can continue normal outdoor activity.' : 'Consider reducing prolonged outdoor exertion.';
  }

  async function loadPlaceContext() {
    if (!currentPlace) return;
    try {
      const params = new URLSearchParams({ place: currentPlace.name, country: currentPlace.country || '' });
      const response = await fetch(`${API_BASE}/api/place-context?${params}`);
      if (response.ok) {
        renderPlaceContext(await response.json());
        return;
      }
      throw new Error('Context unavailable');
    } catch {
      // The landmark is a visual feature, so resolve it directly in the
      // browser as a backup when the local server cannot reach Wikipedia.
      try {
        renderPlaceContext(await fetchPlaceContextDirectly());
      } catch {
        placeTitle.textContent = currentPlace.name;
        placeDescription.textContent = `Weather view for ${currentPlace.name}, ${currentPlace.country || 'your selected location'}.`;
        placeImage.hidden = true;
        placeImagePlaceholder.hidden = false;
        heroImage.hidden = true;
        heroFallback.hidden = false;
        heroLandmark.textContent = `Discover ${currentPlace.name}`;
        countryFacts.innerHTML = '';
      }
    }
  }

  async function fetchPlaceContextDirectly() {
    const queries = [currentPlace.name, currentPlace.country].filter(Boolean);
    for (const query of queries) {
      const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`);
      if (!response.ok) continue;
      const article = await response.json();
      if (article.thumbnail?.source) {
        return {
          image: article.thumbnail.source,
          imageAlt: article.title,
          description: article.extract,
          country: null,
        };
      }
    }
    throw new Error('No landmark image available');
  }

  function renderPlaceContext(data) {
    placeTitle.textContent = data.country?.officialName || currentPlace.name;
    placeDescription.textContent = data.description || `Explore current conditions in ${currentPlace.name}.`;
    if (data.image) {
      placeImage.src = data.image;
      placeImage.alt = data.imageAlt;
      placeImage.hidden = false;
      placeImagePlaceholder.hidden = true;
    } else {
      placeImage.hidden = true;
      placeImagePlaceholder.hidden = false;
    }
    heroLandmark.textContent = data.imageAlt ? `Discover ${data.imageAlt}` : `Weather for ${currentPlace.name}`;
    const facts = data.country ? [
      ['Capital', data.country.capital], ['Population', data.country.population ? new Intl.NumberFormat().format(data.country.population) : '—'],
      ['Region', data.country.region], ['Languages', data.country.languages], ['Currency', data.country.currencies],
    ] : [];
    countryFacts.innerHTML = facts.map(([label, value]) => `<div class="country-fact"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('');
  }

  // ---- Event wiring ------------------------------------------------------
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceHandle);
    const q = searchInput.value;
    debounceHandle = setTimeout(() => fetchSuggestions(q), 300);
  });

  searchInput.addEventListener('keydown', (e) => {
    const items = suggestionsEl.querySelectorAll('.suggestion-item');
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeSuggestionIndex = Math.min(activeSuggestionIndex + 1, items.length - 1);
      updateActiveSuggestion(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeSuggestionIndex = Math.max(activeSuggestionIndex - 1, 0);
      updateActiveSuggestion(items);
    } else if (e.key === 'Enter' && activeSuggestionIndex >= 0) {
      e.preventDefault();
      selectPlace(suggestionResults[activeSuggestionIndex]);
    } else if (e.key === 'Escape') {
      hideSuggestions();
    }
  });

  function updateActiveSuggestion(items) {
    items.forEach((el, i) => el.classList.toggle('is-active', i === activeSuggestionIndex));
    items[activeSuggestionIndex]?.scrollIntoView({ block: 'nearest' });
  }

  searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (!q) return;
    // The input shows a readable label after a user selects a result. If they
    // press the search button again, reload that same selected location rather
    // than attempting to geocode the formatted label as a new place name.
    if (currentPlace && q.toLocaleLowerCase() === selectedPlaceLabel(currentPlace)) {
      loadWeather();
      return;
    }
    // Never silently choose the first match: a village name can exist in many
    // countries. Enter opens the disambiguation list for an explicit choice.
    if (suggestionResults.length) { renderSuggestions(); return; }
    // No cached suggestions yet (e.g. fast Enter) — fetch and show matches.
    await fetchSuggestions(q);
    if (suggestionResults.length === 1) selectPlace(suggestionResults[0]);
    else if (suggestionResults.length) renderSuggestions();
    else {
      errorMessage.textContent = `No matches for "${q}". Try a different spelling.`;
      showState('error');
    }
  });

  document.addEventListener('click', (e) => {
    if (!searchForm.contains(e.target)) hideSuggestions();
  });

  unitToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('.unit-btn');
    if (!btn || btn.classList.contains('is-active')) return;
    unitToggle.querySelectorAll('.unit-btn').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    currentUnit = btn.dataset.unit;
    if (currentPlace) loadWeather();
  });

  profileSwitcher.addEventListener('click', (e) => {
    const button = e.target.closest('.profile-btn');
    if (!button) return;
    currentProfile = button.dataset.profile;
    profileSwitcher.querySelectorAll('.profile-btn').forEach((btn) => btn.classList.toggle('is-active', btn === button));
    loadIntelligence();
  });

  locationButton.addEventListener('click', () => {
    if (!navigator.geolocation) {
      errorMessage.textContent = 'Location services are not available in this browser.';
      showState('error');
      return;
    }
    showState('loading');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        currentPlace = { name: 'Current location', admin1: '', country: '', latitude: coords.latitude, longitude: coords.longitude };
        searchInput.value = 'Current location';
        loadWeather();
      },
      () => { errorMessage.textContent = 'Location access was not granted. Search for a city instead.'; showState('error'); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  mapToggle.addEventListener('click', () => {
    mapPanel.classList.add('is-expanded');
    document.body.classList.add('map-explorer-open');
  });
  mapClose.addEventListener('click', () => {
    mapPanel.classList.remove('is-expanded');
    document.body.classList.remove('map-explorer-open');
  });

  // ---- Init ---------------------------------------------------------------
  showState('empty');
  // Give visitors a working, visual first screen while still allowing any city search.
  currentPlace = FALLBACK_PLACES[0];
  searchInput.value = currentPlace.name;
  loadWeather();
})();
