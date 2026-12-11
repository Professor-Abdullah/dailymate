# DailyMate — Your Daily Companion

DailyMate is a small daily dashboard. It greets you by name (saved in a browser cookie) and shows today's real weather for any city using the free Open-Meteo API.

## Features

- Remember your name with a cookie that lasts exactly one hour
- Personalised message such as "Welcome back, Ali!", updated instantly
- Option to forget the saved name
- City search (defaults to Lahore, Pakistan)
- Current temperature, today's high and low, feels-like, humidity, wind, sunrise and sunset
- Weather condition and icon from WMO weather codes
- Scrollable hourly forecast for today
- Date and time based on the selected city's local time
- Loading indicator and friendly error messages
- Responsive layout for desktop, tablet and mobile

## Technologies

HTML5, CSS3, vanilla JavaScript (ES6+), `document.cookie`, Open-Meteo Geocoding and Forecast APIs. No frameworks, no backend, no API keys.

## Folder structure

```
dailymate/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── script.js
├── README.md
└── .gitignore
```

## How the cookie works

- **Save:** `document.cookie = "dailymate_username=Ali; max-age=3600; path=/; SameSite=Lax"`. `max-age=3600` makes the cookie expire after one hour. `path=/` makes it available on every page of the site. The name is passed through `encodeURIComponent` so special characters are safe.
- **Read:** `document.cookie` returns all cookies as one string, so the script splits it and finds `dailymate_username`. This runs on every page load and shows "Welcome back, Ali!".
- **Forget:** the same cookie is set again with `max-age=0`, which makes the browser delete it.
- `localStorage` and `sessionStorage` are not used.

Cookies need the page to be served over `http://` or `https://`. They do not work reliably when opening `index.html` directly as a `file://` page, so use a local server.

## How the Open-Meteo integration works

1. The city name is sent to the Geocoding API: `https://geocoding-api.open-meteo.com/v1/search?name=Lahore&count=1`. It returns the place name, country, latitude and longitude.
2. Those coordinates are sent to the Forecast API: `https://api.open-meteo.com/v1/forecast` with `current`, `hourly` and `daily` variables, `timezone=auto` and `forecast_days=1`.
3. Because of `timezone=auto`, all times are in the city's own time zone, so the date, "now" hour, sunrise and sunset are correct for that city.
4. The WMO `weather_code` is mapped to a text description and an icon in `describeWeather()` in `js/script.js`.
5. Unknown cities, network failures and bad API responses show an error message instead of breaking the page.

## Run locally

Use any static server from the project folder, for example:

```
python -m http.server 8000
```

or

```
npx serve .
```

Then open `http://localhost:8000`. In VS Code you can also use the Live Server extension.

## Deployment (Vercel)

1. Push the project to GitHub.
2. On [vercel.com](https://vercel.com), choose **Add New → Project** and import the repository.
3. Framework Preset: **Other**. Leave the build command and output directory empty.
4. Click **Deploy**.

## Attribution

Weather data by [Open-Meteo.com](https://open-meteo.com/), used under the CC BY 4.0 license for non-commercial use.
