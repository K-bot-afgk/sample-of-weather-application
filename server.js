const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const APP_VERSION = '3.7';
const weatherCache = new Map();
const geocodeCache = new Map();
const contextCache = new Map();
const WEATHER_CACHE_TTL = 10 * 60 * 1000;
const SEARCH_CACHE_TTL = 60 * 60 * 1000;
const dataDirectory = path.join(__dirname, 'data');
const favoritesFile = path.join(dataDirectory, 'favorites.json');

function readFavorites() {
  try { return JSON.parse(fs.readFileSync(favoritesFile, 'utf8')); }
  catch { return []; }
}

function writeFavorites(favorites) {
  fs.mkdirSync(dataDirectory, { recursive: true });
  fs.writeFileSync(favoritesFile, JSON.stringify(favorites, null, 2));
}

function getCached(cache, key, ttl) {
  const item = cache.get(key);
  if (!item || Date.now() - item.savedAt > ttl) return null;
  return item.payload;
}

function parseCoordinates(lat, lon) {
  const latitude = Number(lat);
  const longitude = Number(lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

async function fetchWithRetry(url, attempts = 3) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (response.ok) return response;
      lastError = new Error(`Upstream error: ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }
  throw lastError || new Error('Forecast request failed');
}

app.use(cors());
app.use(express.json());
// The supplied project keeps its client files beside this server file.
app.get(['/server.js', '/package.json', '/package-lock.json'], (_req, res) => res.status(404).end());
app.use(express.static(__dirname));

// ---- WMO weather code -> { label, icon key } -----------------------------
// https://open-meteo.com/en/docs (WMO Weather interpretation codes)
const WMO = {
  0: ['Clear sky', 'clear'],
  1: ['Mainly clear', 'clear'],
  2: ['Partly cloudy', 'cloudy'],
  3: ['Overcast', 'overcast'],
  45: ['Fog', 'fog'],
  48: ['Depositing rime fog', 'fog'],
  51: ['Light drizzle', 'drizzle'],
  53: ['Moderate drizzle', 'drizzle'],
  55: ['Dense drizzle', 'drizzle'],
  56: ['Light freezing drizzle', 'drizzle'],
  57: ['Dense freezing drizzle', 'drizzle'],
  61: ['Slight rain', 'rain'],
  63: ['Moderate rain', 'rain'],
  65: ['Heavy rain', 'rain'],
  66: ['Light freezing rain', 'rain'],
  67: ['Heavy freezing rain', 'rain'],
  71: ['Slight snow', 'snow'],
  73: ['Moderate snow', 'snow'],
  75: ['Heavy snow', 'snow'],
  77: ['Snow grains', 'snow'],
  80: ['Slight rain showers', 'rain'],
  81: ['Moderate rain showers', 'rain'],
  82: ['Violent rain showers', 'rain'],
  85: ['Slight snow showers', 'snow'],
  86: ['Heavy snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'],
  96: ['Thunderstorm, slight hail', 'storm'],
  99: ['Thunderstorm, heavy hail', 'storm'],
};
function describeCode(code) {
  return WMO[code] ? { label: WMO[code][0], icon: WMO[code][1] } : { label: 'Unknown', icon: 'clear' };
}

// ---- GET /api/geocode?q=City -----------------------------------------
app.get('/api/geocode', async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Missing query parameter "q".' });
  if (q.length > 120) return res.status(400).json({ error: 'Search query is too long.' });
  const cacheKey = q.toLocaleLowerCase();
  const cached = getCached(geocodeCache, cacheKey, SEARCH_CACHE_TTL);
  if (cached) return res.json({ ...cached, cached: true });

  try {
    // Return more than one match: village names are often shared by places in
    // different countries, states, and districts.
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Geocoding upstream error: ${r.status}`);
    const data = await r.json();
    let results = (data.results || []).map((p) => ({
      name: p.name,
      placeType: 'City / town',
      admin2: p.admin2 || '',
      admin1: p.admin1 || '',
      country: p.country || '',
      countryCode: p.country_code || '',
      latitude: p.latitude,
      longitude: p.longitude,
      timezone: p.timezone,
    }));
    // Open-Meteo focuses primarily on settlements. Combine it with
    // OpenStreetMap's global place index, which also covers states, countries,
    // districts, and villages. This prevents a state such as Bihar being
    // hidden behind villages that happen to share its name.
    {
      const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=10&addressdetails=1&q=${encodeURIComponent(q)}`;
      const fallback = await fetch(fallbackUrl, {
        headers: { 'User-Agent': 'AtmosAI-WeatherApp/2.2 (local learning project)' },
      });
      if (fallback.ok) {
        const places = await fallback.json();
        const secondary = places.map((p) => ({
          name: p.name || p.display_name.split(',')[0],
          placeType: p.type === 'administrative' || p.addresstype === 'state' ? 'State / region' : p.type === 'country' || p.addresstype === 'country' ? 'Country' : p.type === 'village' ? 'Village' : p.type === 'town' ? 'Town' : p.type === 'city' ? 'City' : 'Place',
          admin2: p.address?.county || p.address?.city_district || '',
          admin1: p.address?.state || p.address?.province || p.address?.region || '',
          country: p.address?.country || '',
          countryCode: (p.address?.country_code || '').toUpperCase(),
          latitude: Number(p.lat), longitude: Number(p.lon),
          timezone: '',
        }));
        const keyFor = (p) => `${p.name}|${p.admin1}|${p.country}|${p.latitude.toFixed(3)}|${p.longitude.toFixed(3)}`;
        const merged = [...secondary, ...results];
        const unique = new Map();
        merged.forEach((place) => { if (!unique.has(keyFor(place))) unique.set(keyFor(place), place); });
        const exact = q.toLocaleLowerCase();
        results = [...unique.values()]
          .sort((a, b) => Number(b.name.toLocaleLowerCase() === exact) - Number(a.name.toLocaleLowerCase() === exact))
          .slice(0, 10);
      }
    }
    const payload = { results };
    geocodeCache.set(cacheKey, { savedAt: Date.now(), payload });
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Could not reach geocoding service.' });
  }
});

// ---- GET /api/weather?lat=&lon=&unit=celsius|fahrenheit ---------------
app.get('/api/weather', async (req, res) => {
  const { lat, lon } = req.query;
  const unit = req.query.unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
  const windUnit = unit === 'fahrenheit' ? 'mph' : 'kmh';
  const coordinates = parseCoordinates(lat, lon);

  if (!coordinates) return res.status(400).json({ error: 'Provide valid latitude and longitude.' });

  const cacheKey = `${coordinates.latitude.toFixed(3)}|${coordinates.longitude.toFixed(3)}|${unit}`;
  const freshCache = getCached(weatherCache, cacheKey, WEATHER_CACHE_TTL);
  if (freshCache) return res.json({ ...freshCache, cached: true });
  try {
    const params = new URLSearchParams({
      latitude: coordinates.latitude.toString(),
      longitude: coordinates.longitude.toString(),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,is_day',
      hourly: 'temperature_2m,weather_code,precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
      temperature_unit: unit,
      wind_speed_unit: windUnit,
      timezone: 'auto',
      forecast_days: '7',
    });
    const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
    const airParams = new URLSearchParams({
      latitude: coordinates.latitude.toString(), longitude: coordinates.longitude.toString(),
      current: 'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,sulphur_dioxide,us_aqi,european_aqi',
      timezone: 'auto',
    });
    const [r, airResponse] = await Promise.all([
      fetchWithRetry(url),
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${airParams.toString()}`).catch(() => null),
    ]);
    const data = await r.json();
    const airData = airResponse?.ok ? await airResponse.json() : null;

    const currentDesc = describeCode(data.current.weather_code);

    // Trim hourly to the next 24 entries from "now"
    const nowIdx = data.hourly.time.findIndex((t) => t === data.current.time) || 0;
    const hourlySlice = (arr) => arr.slice(Math.max(nowIdx, 0), Math.max(nowIdx, 0) + 24);

    const hourly = hourlySlice(data.hourly.time).map((t, i) => {
      const idx = Math.max(nowIdx, 0) + i;
      const d = describeCode(data.hourly.weather_code[idx]);
      return {
        time: t,
        temperature: data.hourly.temperature_2m[idx],
        precipitationProbability: data.hourly.precipitation_probability[idx],
        label: d.label,
        icon: d.icon,
      };
    });

    const daily = data.daily.time.map((t, idx) => {
      const d = describeCode(data.daily.weather_code[idx]);
      return {
        date: t,
        max: data.daily.temperature_2m_max[idx],
        min: data.daily.temperature_2m_min[idx],
        precipitationProbability: data.daily.precipitation_probability_max[idx],
        sunrise: data.daily.sunrise[idx],
        sunset: data.daily.sunset[idx],
        label: d.label,
        icon: d.icon,
      };
    });

    const payload = {
      timezone: data.timezone,
      unit,
      windUnit,
      current: {
        time: data.current.time,
        temperature: data.current.temperature_2m,
        apparentTemperature: data.current.apparent_temperature,
        humidity: data.current.relative_humidity_2m,
        pressure: data.current.surface_pressure,
        windSpeed: data.current.wind_speed_10m,
        windDirection: data.current.wind_direction_10m,
        isDay: data.current.is_day === 1,
        label: currentDesc.label,
        icon: currentDesc.icon,
      },
      airQuality: airData?.current ? {
        usAqi: airData.current.us_aqi,
        europeanAqi: airData.current.european_aqi,
        pm25: airData.current.pm2_5,
        pm10: airData.current.pm10,
        ozone: airData.current.ozone,
        nitrogenDioxide: airData.current.nitrogen_dioxide,
      } : null,
      hourly,
      daily,
    };
    weatherCache.set(cacheKey, { savedAt: Date.now(), payload });
    res.json(payload);
  } catch (err) {
    console.error(err);
    const cached = weatherCache.get(cacheKey);
    if (cached) {
      return res.json({ ...cached.payload, cached: true, cachedAt: cached.savedAt });
    }
    res.status(502).json({ error: 'Could not reach forecast service.' });
  }
});

// Country/state context: facts from REST Countries and a relevant landmark or
// regional image from Wikipedia. Both services are optional, so weather keeps
// working even if either source is temporarily unavailable.
app.get('/api/place-context', async (req, res) => {
  const place = (req.query.place || '').trim();
  const country = (req.query.country || '').trim();
  if (!place && !country) return res.status(400).json({ error: 'Missing place or country.' });
  if (place.length > 120 || country.length > 120) return res.status(400).json({ error: 'Place query is too long.' });
  const cacheKey = `${place}|${country}`.toLocaleLowerCase();
  const cached = getCached(contextCache, cacheKey, SEARCH_CACHE_TTL);
  if (cached) return res.json({ ...cached, cached: true });
  const wikiSearches = [place, country].filter(Boolean);
  try {
    const countryRequest = country
      ? fetch(`https://restcountries.com/v3.1/name/${encodeURIComponent(country)}?fullText=true`).catch(() => null)
      : Promise.resolve(null);
    const countryResponse = await countryRequest;
    const countryData = countryResponse?.ok ? (await countryResponse.json())[0] : null;
    let article = null;
    for (const query of wikiSearches) {
      const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`).catch(() => null);
      if (response?.ok) { article = await response.json(); break; }
    }
    const callingCode = countryData?.idd?.root
      ? `${countryData.idd.root}${(countryData.idd.suffixes || [''])[0]}`
      : null;

    const payload = {
      image: article?.thumbnail?.source || null,
      imageAlt: article?.title || place || country,
      description: article?.extract || null,
      country: countryData ? {
        flag: countryData.flags?.svg || countryData.flags?.png || null,
        flagEmoji: countryData.flag || null,
        officialName: countryData.name?.official || country,
        commonName: countryData.name?.common || country,
        capital: countryData.capital?.[0] || '—',
        population: countryData.population || null,
        area: countryData.area || null,
        region: countryData.region || '',
        subregion: countryData.subregion || '',
        languages: Object.values(countryData.languages || {}).join(', ') || '—',
        currencies: Object.values(countryData.currencies || {}).map((item) => `${item.name}${item.symbol ? ` (${item.symbol})` : ''}`).join(', ') || '—',
        callingCode: callingCode || '—',
        drivingSide: countryData.car?.side === 'right' ? 'Right-hand traffic' : countryData.car?.side === 'left' ? 'Left-hand traffic' : '—',
        timezones: (countryData.timezones || []).join(', ') || '—',
        demonym: countryData.demonyms?.eng?.m || '—',
        startOfWeek: countryData.startOfWeek ? countryData.startOfWeek[0].toUpperCase() + countryData.startOfWeek.slice(1) : '—',
        unMember: typeof countryData.unMember === 'boolean' ? (countryData.unMember ? 'UN member state' : 'Not a UN member state') : null,
        mapsUrl: countryData.maps?.googleMaps || null,
      } : null,
    };
    contextCache.set(cacheKey, { savedAt: Date.now(), payload });
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Could not load location context.' });
  }
});

// Explainable alert feed: the UI can show these as high-priority cards.
app.get('/api/alerts', async (req, res) => {
  const coordinates = parseCoordinates(req.query.lat, req.query.lon);
  if (!coordinates) return res.status(400).json({ error: 'Provide valid latitude and longitude.' });
  try {
    const params = new URLSearchParams({
      latitude: coordinates.latitude.toString(), longitude: coordinates.longitude.toString(),
      current: 'apparent_temperature,weather_code,wind_speed_10m',
      hourly: 'apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,uv_index',
      timezone: 'auto', forecast_days: '2',
    });
    const source = await fetchWithRetry(`https://api.open-meteo.com/v1/forecast?${params}`);
    const data = await source.json();
    const start = Math.max(data.hourly.time.findIndex((time) => time === data.current.time), 0);
    const hours = Array.from({ length: 24 }, (_, offset) => start + offset).filter((index) => index < data.hourly.time.length);
    const maxRain = Math.max(...hours.map((index) => data.hourly.precipitation_probability[index] || 0));
    const maxWind = Math.max(...hours.map((index) => data.hourly.wind_speed_10m[index] || 0));
    const maxFeels = Math.max(...hours.map((index) => data.hourly.apparent_temperature[index]));
    const maxUv = Math.max(...hours.map((index) => data.hourly.uv_index[index] || 0));
    const storm = hours.some((index) => data.hourly.weather_code[index] >= 95);
    const alerts = [];
    if (storm) alerts.push({ severity: 'high', type: 'storm', title: 'Thunderstorm watch', message: 'Thunderstorm conditions are possible within the next 24 hours. Avoid exposed areas when lightning is active.' });
    if (maxRain >= 65) alerts.push({ severity: 'medium', type: 'rain', title: 'Rain likely', message: `Rain probability reaches ${Math.round(maxRain)}% today. Carry rain protection for outdoor plans.` });
    if (maxFeels >= 39) alerts.push({ severity: 'high', type: 'heat', title: 'Heat stress risk', message: `It may feel like ${Math.round(maxFeels)}°C. Drink water, seek shade, and reduce midday exertion.` });
    else if (maxFeels >= 33) alerts.push({ severity: 'medium', type: 'heat', title: 'Hot conditions', message: `It may feel like ${Math.round(maxFeels)}°C. Plan breaks and carry water outdoors.` });
    if (maxWind >= 40) alerts.push({ severity: 'medium', type: 'wind', title: 'Strong wind', message: `Wind may reach ${Math.round(maxWind)} km/h. Secure loose items and use sheltered routes.` });
    if (maxUv >= 7) alerts.push({ severity: 'medium', type: 'uv', title: 'High UV', message: `UV may reach ${Math.round(maxUv)}. Use sunscreen and cover exposed skin.` });
    res.json({ alerts, generatedAt: new Date().toISOString(), timezone: data.timezone });
  } catch (error) {
    console.error(error);
    res.status(502).json({ error: 'Could not generate weather alerts.' });
  }
});

// Small project-level saved-location store. It is intentionally limited and
// has no account/authentication layer yet, so it is suitable for a demo app.
app.get('/api/favorites', (_req, res) => res.json({ favorites: readFavorites() }));

app.post('/api/favorites', (req, res) => {
  const { name, admin1 = '', country = '', latitude, longitude } = req.body || {};
  const coordinates = parseCoordinates(latitude, longitude);
  if (!name || typeof name !== 'string' || name.trim().length > 120 || !coordinates) {
    return res.status(400).json({ error: 'Provide a location name and valid coordinates.' });
  }
  const favorites = readFavorites();
  const exists = favorites.some((item) => Math.abs(item.latitude - coordinates.latitude) < .001 && Math.abs(item.longitude - coordinates.longitude) < .001);
  if (exists) return res.status(409).json({ error: 'This location is already saved.' });
  if (favorites.length >= 30) return res.status(400).json({ error: 'You can save up to 30 locations.' });
  const favorite = { id: crypto.randomUUID(), name: name.trim(), admin1: String(admin1).slice(0, 120), country: String(country).slice(0, 120), latitude: coordinates.latitude, longitude: coordinates.longitude, savedAt: new Date().toISOString() };
  favorites.push(favorite);
  writeFavorites(favorites);
  res.status(201).json({ favorite });
});

app.delete('/api/favorites/:id', (req, res) => {
  const favorites = readFavorites();
  const next = favorites.filter((item) => item.id !== req.params.id);
  if (next.length === favorites.length) return res.status(404).json({ error: 'Saved location not found.' });
  writeFavorites(next);
  res.status(204).end();
});

// Convert the live forecast into transparent, personalised guidance. This is
// an explainable local intelligence layer, so it works without an AI key.
app.get('/api/intelligence', async (req, res) => {
  const { lat, lon, profile = 'outdoor' } = req.query;
  const coordinates = parseCoordinates(lat, lon);
  if (!coordinates) return res.status(400).json({ error: 'Provide valid latitude and longitude.' });
  try {
    const params = new URLSearchParams({
      latitude: coordinates.latitude.toString(), longitude: coordinates.longitude.toString(),
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
      hourly: 'apparent_temperature,precipitation_probability,weather_code,wind_speed_10m',
      timezone: 'auto', forecast_days: '2',
    });
    const upstream = await fetchWithRetry(`https://api.open-meteo.com/v1/forecast?${params}`);
    const data = await upstream.json();
    const nowIndex = Math.max(data.hourly.time.findIndex((time) => time === data.current.time), 0);
    const next = Array.from({ length: 12 }, (_, i) => nowIndex + i).filter((i) => i < data.hourly.time.length);
    const maxRain = Math.max(...next.map((i) => data.hourly.precipitation_probability[i] || 0));
    const maxWind = Math.max(...next.map((i) => data.hourly.wind_speed_10m[i] || 0));
    const maxFeels = Math.max(...next.map((i) => data.hourly.apparent_temperature[i]));
    const minFeels = Math.min(...next.map((i) => data.hourly.apparent_temperature[i]));
    const isStorm = next.some((i) => data.hourly.weather_code[i] >= 95);
    const score = Math.min(100, Math.round(8 + Math.max(0, maxFeels - 27) * 4 + Math.max(0, 10 - minFeels) * 4 + maxRain * .46 + Math.max(0, maxWind - 20) * 1.2 + (isStorm ? 25 : 0)));
    const level = score >= 70 ? 'High' : score >= 40 ? 'Elevated' : 'Low';
    const focus = { commute: 'commute', outdoor: 'outdoor plans', wellness: 'wellbeing' }[profile] || 'outdoor plans';
    const signals = [];
    if (isStorm) signals.push('Thunderstorm activity is possible in the next 12 hours.');
    else if (maxRain >= 60) signals.push(`Rain probability climbs to ${maxRain}% within 12 hours.`);
    else signals.push(`The next 12 hours look mostly ${describeCode(data.current.weather_code).label.toLowerCase()}.`);
    if (maxWind >= 30) signals.push(`Wind may reach ${Math.round(maxWind)} km/h.`);
    if (maxFeels >= 32) signals.push(`It may feel as warm as ${Math.round(maxFeels)}°C.`);
    if (minFeels <= 8) signals.push(`The apparent temperature may fall to ${Math.round(minFeels)}°C.`);
    if (signals.length === 1) signals.push(`Humidity is currently ${data.current.relative_humidity_2m}%.`);
    const recommendation = profile === 'commute'
      ? (maxRain >= 45 || isStorm ? 'Leave with rain protection and allow extra travel time.' : maxWind >= 30 ? 'Secure loose items and consider a sheltered route.' : 'Good conditions for a normal commute.')
      : profile === 'wellness'
        ? (maxFeels >= 32 ? 'Prioritise shade, water, and a lighter schedule during the warmest hours.' : minFeels <= 8 ? 'Layer up for early hours and keep a warm drink nearby.' : 'A comfortable window for a walk or fresh-air break.')
        : (maxRain >= 45 || isStorm ? 'Choose an indoor backup plan or bring waterproof layers.' : maxWind >= 30 ? 'Outdoor plans are possible, but avoid exposed areas.' : 'A favourable window for time outside.');
    res.json({ score, level, focus, signals: signals.slice(0, 3), recommendation });
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Could not generate weather intelligence.' });
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true, version: APP_VERSION }));

app.listen(PORT, () => {
  console.log(`Weather app server running at http://localhost:${PORT}`);
});
