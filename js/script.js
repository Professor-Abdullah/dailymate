"use strict";

/* =====================================================
   DailyMate
   Part 1: Remember my name (document.cookie)
   Part 2: Today's weather (Open-Meteo API)
   ===================================================== */

/* ---------- Part 1: Cookies ---------- */

const COOKIE_NAME = "dailymate_username";
const COOKIE_MAX_AGE_SECONDS = 3600; // exactly 1 hour

const greetingEl = document.getElementById("greeting");
const welcomeSubEl = document.getElementById("welcome-sub");
const nameForm = document.getElementById("name-form");
const nameInput = document.getElementById("name-input");
const nameMessage = document.getElementById("name-message");
const forgetBtn = document.getElementById("forget-btn");
const todayLabel = document.getElementById("today-label");

// Save the name in a cookie that expires after 1 hour, available on the whole site
function setNameCookie(name) {
  document.cookie =
    `${COOKIE_NAME}=${encodeURIComponent(name)}; max-age=${COOKIE_MAX_AGE_SECONDS}; path=/; SameSite=Lax`;
}

// document.cookie returns "a=1; b=2", so split it and look for our cookie
function getNameCookie() {
  const cookies = document.cookie.split("; ");
  for (const cookie of cookies) {
    const separatorIndex = cookie.indexOf("=");
    const key = cookie.slice(0, separatorIndex);
    if (key === COOKIE_NAME) {
      try {
        return decodeURIComponent(cookie.slice(separatorIndex + 1));
      } catch {
        return "";
      }
    }
  }
  return "";
}

// A cookie is removed by giving it an expiry of 0 seconds (same path as when it was set)
function deleteNameCookie() {
  document.cookie = `${COOKIE_NAME}=; max-age=0; path=/; SameSite=Lax`;
}

function getTimeOfDayGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function showMessage(text, type) {
  nameMessage.textContent = text;
  nameMessage.className = `form-message ${type || ""}`;
}

// Re-draw the welcome section from the current cookie value
function renderWelcome() {
  const savedName = getNameCookie();
  if (savedName) {
    greetingEl.textContent = `Welcome back, ${savedName}!`;
    welcomeSubEl.textContent = `${getTimeOfDayGreeting()}. Here is your day at a glance.`;
    forgetBtn.hidden = false;
  } else {
    greetingEl.textContent = `${getTimeOfDayGreeting()}!`;
    welcomeSubEl.textContent = "Tell us your name and we'll remember it for an hour.";
    forgetBtn.hidden = true;
  }
}

nameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();

  if (!name) {
    showMessage("Please enter your name first.", "error");
    nameInput.focus();
    return;
  }

  setNameCookie(name);
  if (getNameCookie() !== name) {
    showMessage("Your browser blocked cookies, so the name could not be saved.", "error");
    return;
  }
  nameInput.value = "";
  renderWelcome(); // update immediately, no refresh needed
  showMessage("Saved! I'll remember you for the next hour.", "success");
});

forgetBtn.addEventListener("click", () => {
  deleteNameCookie();
  renderWelcome();
  showMessage("Your name has been forgotten.", "success");
});

nameInput.addEventListener("input", () => showMessage(""));

/* ---------- Part 2: Weather ---------- */

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_CITY = "Lahore";

const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const loadingEl = document.getElementById("weather-loading");
const errorEl = document.getElementById("weather-error");
const contentEl = document.getElementById("weather-content");

// Simple line icons (inline SVG, so no image files are needed)
const SVG_OPEN = '<svg viewBox="0 0 48 48" fill="none" stroke="#3f6590" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const ICON_PARTS = {
  sun: '<circle cx="24" cy="24" r="8"/><path d="M24 6v4M24 38v4M6 24h4M38 24h4M11.3 11.3l2.8 2.8M33.9 33.9l2.8 2.8M11.3 36.7l2.8-2.8M33.9 14.1l2.8-2.8"/>',
  moon: '<path d="M38 28.5A15 15 0 0 1 19.5 10 15 15 0 1 0 38 28.5z"/>',
  cloud: '<path d="M14 36a8 8 0 0 1-.8-16A11 11 0 0 1 34 17.5 9.5 9.5 0 0 1 35 36z"/>',
  smallSun: '<circle cx="17" cy="15" r="5"/><path d="M17 5v2M7 15h2M9.9 7.9l1.4 1.4M24.1 7.9l-1.4 1.4"/>',
  smallMoon: '<path d="M26 17a8 8 0 0 1-10-9.5A8 8 0 1 0 26 17z"/>',
  smallCloud: '<path d="M18 40a7 7 0 0 1-.7-14A9.5 9.5 0 0 1 35.5 24A7.5 7.5 0 0 1 36 40z"/>',
  fog: '<path d="M8 18h32M12 26h28M8 34h32"/>',
  drizzle: '<path d="M16 12a8 8 0 0 0-.5 16h17A7 7 0 0 0 33 14a10 10 0 0 0-17-2z"/><path d="M18 34v3M26 34v3M34 34v3"/>',
  rain: '<path d="M16 10a8 8 0 0 0-.5 16h17A7 7 0 0 0 33 12a10 10 0 0 0-17-2z"/><path d="M17 32l-2 6M25 32l-2 6M33 32l-2 6"/>',
  snow: '<path d="M16 10a8 8 0 0 0-.5 16h17A7 7 0 0 0 33 12a10 10 0 0 0-17-2z"/><path d="M17 33v6M14 36h6M29 33v6M26 36h6"/>',
  thunder: '<path d="M16 8a8 8 0 0 0-.5 16h17A7 7 0 0 0 33 10a10 10 0 0 0-17-2z"/><path d="M26 24l-6 9h6l-3 8"/>'
};
function makeIcon(...parts) {
  return SVG_OPEN + parts.map((p) => ICON_PARTS[p]).join("") + "</svg>";
}

// WMO weather interpretation codes -> text label + icon (day / night variants)
function describeWeather(code, isDay = 1) {
  const day = isDay === 1;
  const sunOrMoon = day ? "sun" : "moon";
  const table = {
    0: ["Clear sky", makeIcon(sunOrMoon)],
    1: ["Mainly clear", makeIcon(sunOrMoon)],
    2: ["Partly cloudy", makeIcon(day ? "smallSun" : "smallMoon", "smallCloud")],
    3: ["Overcast", makeIcon("cloud")],
    45: ["Fog", makeIcon("fog")],
    48: ["Depositing rime fog", makeIcon("fog")],
    51: ["Light drizzle", makeIcon("drizzle")],
    53: ["Moderate drizzle", makeIcon("drizzle")],
    55: ["Dense drizzle", makeIcon("drizzle")],
    56: ["Light freezing drizzle", makeIcon("drizzle")],
    57: ["Dense freezing drizzle", makeIcon("drizzle")],
    61: ["Slight rain", makeIcon("rain")],
    63: ["Moderate rain", makeIcon("rain")],
    65: ["Heavy rain", makeIcon("rain")],
    66: ["Light freezing rain", makeIcon("rain")],
    67: ["Heavy freezing rain", makeIcon("rain")],
    71: ["Slight snow", makeIcon("snow")],
    73: ["Moderate snow", makeIcon("snow")],
    75: ["Heavy snow", makeIcon("snow")],
    77: ["Snow grains", makeIcon("snow")],
    80: ["Slight rain showers", makeIcon("rain")],
    81: ["Moderate rain showers", makeIcon("rain")],
    82: ["Violent rain showers", makeIcon("rain")],
    85: ["Slight snow showers", makeIcon("snow")],
    86: ["Heavy snow showers", makeIcon("snow")],
    95: ["Thunderstorm", makeIcon("thunder")],
    96: ["Thunderstorm with slight hail", makeIcon("thunder")],
    99: ["Thunderstorm with heavy hail", makeIcon("thunder")]
  };
  return table[code] || ["Unknown conditions", makeIcon("cloud")];
}

// Helper: fetch JSON and throw a readable error if the request fails
async function fetchJson(url) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("Network error. Please check your internet connection and try again.");
  }
  if (!response.ok) {
    throw new Error("The weather service is not responding right now. Please try again later.");
  }
  return response.json();
}

// Step 1: city name -> latitude / longitude (Open-Meteo Geocoding API)
async function findCity(cityName) {
  const url = `${GEOCODING_URL}?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
  const data = await fetchJson(url);
  if (!data.results || data.results.length === 0) {
    throw new Error(`We couldn't find a city called "${cityName}". Check the spelling and try again.`);
  }
  return data.results[0];
}

// Step 2: coordinates -> weather (Open-Meteo Forecast API).
// timezone=auto makes all times be in the selected city's local time.
async function fetchWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
    hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
    daily: "temperature_2m_max,temperature_2m_min,sunrise,sunset",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    timezone: "auto",
    forecast_days: 1
  });
  return fetchJson(`${FORECAST_URL}?${params}`);
}

const roundTemp = (value) => `${Math.round(value)}°C`;

// API times look like "2025-06-01T14:00" (already local to the city), so read them as text
const timePart = (isoString) => isoString.split("T")[1];

function formatTime(isoString) {
  const [hours, minutes] = timePart(isoString).split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function formatHourLabel(isoString) {
  const hours = Number(timePart(isoString).split(":")[0]);
  return `${hours % 12 || 12} ${hours >= 12 ? "PM" : "AM"}`;
}

function formatLocalDate(isoString) {
  const [year, month, day] = isoString.split("T")[0].split("-").map(Number);
  // UTC is used only so the date text is not shifted by the visitor's own timezone
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC"
  });
}

const setText = (id, text) => { document.getElementById(id).textContent = text; };

function renderWeather(place, weather) {
  const { current, daily, hourly } = weather;
  const [label, icon] = describeWeather(current.weather_code, current.is_day);

  const placeName = [place.name, place.admin1 && place.admin1 !== place.name ? place.admin1 : null, place.country]
    .filter(Boolean).join(", ");

  setText("location-name", placeName);
  setText("local-date", formatLocalDate(current.time));
  setText("temp-current", roundTemp(current.temperature_2m));
  setText("condition-text", label);
  setText("temp-max", roundTemp(daily.temperature_2m_max[0]));
  setText("temp-min", roundTemp(daily.temperature_2m_min[0]));
  setText("feels-like", roundTemp(current.apparent_temperature));
  setText("humidity", `${current.relative_humidity_2m}%`);
  setText("wind", `${Math.round(current.wind_speed_10m)} km/h`);
  setText("sunrise", formatTime(daily.sunrise[0]));
  setText("sunset", formatTime(daily.sunset[0]));
  setText("local-time", formatTime(current.time));
  document.getElementById("condition-icon").innerHTML = icon;

  // Hourly forecast: highlight the current hour, dim hours that have passed
  const currentHour = current.time.slice(0, 13);
  const hourlyList = document.getElementById("hourly-list");
  hourlyList.innerHTML = "";

  hourly.time.forEach((time, index) => {
    const [hourLabel, hourIcon] = describeWeather(hourly.weather_code[index], hourly.is_day[index]);
    const hourKey = time.slice(0, 13);
    const item = document.createElement("li");
    item.className = "hour" + (hourKey === currentHour ? " now" : hourKey < currentHour ? " past" : "");
    item.setAttribute("aria-label", `${formatHourLabel(time)}: ${roundTemp(hourly.temperature_2m[index])}, ${hourLabel}`);

    const rainChance = hourly.precipitation_probability[index];
    item.innerHTML = `
      <p class="hour-time">${hourKey === currentHour ? "Now" : formatHourLabel(time)}</p>
      ${hourIcon}
      <p class="hour-temp">${Math.round(hourly.temperature_2m[index])}°</p>
      <p class="hour-rain">${rainChance > 0 ? rainChance + "%" : ""}</p>`;
    hourlyList.appendChild(item);
  });

  // Scroll the row so the current hour is in view
  const nowItem = hourlyList.querySelector(".now");
  if (nowItem) hourlyList.scrollLeft = Math.max(0, nowItem.offsetLeft - hourlyList.offsetLeft - 8);
}

let latestRequestId = 0; // ignore results of older searches if the user searches again quickly

async function loadWeatherForCity(cityName) {
  const requestId = ++latestRequestId;
  errorEl.hidden = true;
  loadingEl.hidden = false;

  try {
    const place = await findCity(cityName);
    const weather = await fetchWeather(place.latitude, place.longitude);
    if (requestId !== latestRequestId) return;
    contentEl.hidden = false; // show first so the hourly row can measure its scroll position
    renderWeather(place, weather);
  } catch (error) {
    if (requestId !== latestRequestId) return;
    errorEl.textContent = error.message;
    errorEl.hidden = false;
  } finally {
    if (requestId === latestRequestId) loadingEl.hidden = true;
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const cityName = cityInput.value.trim();
  if (cityName.length < 2) {
    errorEl.textContent = "Please type a city name (at least 2 characters).";
    errorEl.hidden = false;
    return;
  }
  loadWeatherForCity(cityName);
});

/* ---------- Start ---------- */

todayLabel.textContent = new Date().toLocaleDateString("en-US", {
  weekday: "long", month: "long", day: "numeric"
});
renderWelcome();            // reads the cookie on every page load
loadWeatherForCity(DEFAULT_CITY);
