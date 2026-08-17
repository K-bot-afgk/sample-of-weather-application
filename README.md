# Station — a full-stack weather app

A weather app with a real Node/Express backend and a vanilla HTML/CSS/JS
frontend, styled like a night-observatory instrument panel. No API key
needed — it uses [Open-Meteo](https://open-meteo.com), which is free and
keyless for geocoding and forecasts.

## Structure

```
weather-app/
├── backend/
│   ├── server.js       Express server: geocoding + forecast proxy, serves the frontend
│   └── package.json
└── frontend/
    ├── index.html
    ├── style.css
    └── script.js
```

## Run it

```bash
cd backend
npm install
npm start
```

Then open **http://localhost:3000** — the backend also serves the frontend,
so there's nothing else to start.

## How it works

- **Backend** (`server.js`)
  - `GET /api/geocode?q=<city>` — looks up matching places (name, region, country, coordinates).
  - `GET /api/weather?lat=&lon=&unit=celsius|fahrenheit` — fetches current conditions, next 24 hours, and a 7-day forecast, and translates Open-Meteo's numeric weather codes into plain labels + icon keys.
  - Serves the `frontend/` folder as static files.
- **Frontend**
  - Type ahead in the search box → debounced calls to `/api/geocode` → pick a suggestion.
  - Picking a place calls `/api/weather`, which draws the circular dial (current temperature + condition), the readouts (humidity, wind, pressure, sunset), the 24-hour strip, and the 7-day log.
  - °C/°F toggle re-fetches with the new unit.
  - Handles empty, loading, and error states.

## Notes

- No API key or `.env` needed — Open-Meteo's endpoints are public.
- If you deploy this, just make sure the host running `server.js` has outbound internet access to `api.open-meteo.com` and `geocoding-api.open-meteo.com`.
