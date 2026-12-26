// What it is like outside, in Washington DC, at this moment: how high the sun stands, what the season has done to the trees, and
// the weather. The first two are worked out from the clock. The weather is asked for, first here and then there, and when neither
// answers it is what this day of the year usually brings. The neighbourhood on Projects follows it, see js/gl/town.js.
import { clamp, hash, lerp, smooth } from "./util.js";

const LAT = 38.9, LON = -77.04, RAD = Math.PI / 180, DAY = 864e5, HOUR = 36e5;
const ASK = [
  [`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,snow_depth`, fromMeteo],
  ["https://api.weather.gov/stations/KDCA/observations/latest", fromService]
];
const WAIT = 4000, FRESH = 15 * 6e4;     // how long an answer may take, and how long it is good for

// To see it at another time, or in other weather: ?at=2026-04-02T19:10&sky=rain
const wish = new URLSearchParams(location.search), KINDS = { clear: [0.05], cloudy: [0.9], fog: [0.8, 0, 0, 1], rain: [1, 0.7], storm: [1, 1], snow: [1, 0, 0.7, 0, 0.12] };

/* ---------- the clock there ---------- */
const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
// what the clocks on the walls say, as if it were the time in Greenwich
const wall = (ms) => { const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
const start = Date.now(), asked = wish.get("at") && Date.parse(wish.get("at") + (/T\d\d:\d\d/.test(wish.get("at")) ? "Z" : "T12:00Z"));
const shift = asked ? asked - (wall(asked) - asked) - start : 0;
const time = () => Date.now() + shift;

// how high the sun is, and which way: 0 is north, 90 east
function sun(ms) {
  const d = (ms - Date.UTC(2000, 0, 1, 12)) / DAY, g = (357.529 + 0.98560028 * d) * RAD, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, tip = 23.439 * RAD;
  const right = Math.atan2(Math.cos(tip) * Math.sin(L), Math.cos(L)), up = Math.asin(Math.sin(tip) * Math.sin(L)), turn = ((18.697374558 + 24.06570982441908 * d) * 15 + LON) * RAD - right, lat = LAT * RAD;
  const high = Math.asin(Math.sin(lat) * Math.sin(up) + Math.cos(lat) * Math.cos(up) * Math.cos(turn));
  return { high: high / RAD, way: Math.atan2(-Math.sin(turn) * Math.cos(up), Math.sin(up) * Math.cos(lat) - Math.cos(up) * Math.sin(lat) * Math.cos(turn)) / RAD };
}

/* ---------- the seasons ---------- */
// By the day of the year: how many leaves are on the trees, how many lie below them, how many flowers there are, how green the
// grass is, and which colours the trees have.
const YEAR = [
  [0, 0, 0.22, 0, 0.12, "bare"], [68, 0, 0.12, 0.05, 0.25, "bare"], [80, 0.3, 0.05, 0.35, 0.55, "blossom"], [89, 0.95, 0.12, 0.7, 0.75, "blossom"], [99, 0.8, 0.75, 0.9, 0.9, "blossom"], [113, 0.9, 0.2, 1, 1, "fresh"],
  [140, 1, 0, 1, 1, "fresh"], [168, 1, 0, 1, 0.92, "summer"], [250, 1, 0, 0.8, 0.72, "summer"], [276, 0.97, 0.12, 0.5, 0.66, "turning"], [300, 0.92, 0.5, 0.35, 0.5, "autumn"], [316, 0.72, 0.95, 0.2, 0.42, "autumn"],
  [332, 0.3, 1, 0.06, 0.3, "rust"], [346, 0.06, 0.6, 0, 0.2, "rust"], [366, 0, 0.22, 0, 0.12, "bare"]
];
function season(day) {
  const k = YEAR.findIndex((y) => y[0] > day), b = YEAR[k], a = YEAR[k - 1], u = (day - a[0]) / (b[0] - a[0]), mix = (i) => lerp(a[i], b[i], u);
  return { leaves: mix(1), fallen: mix(2), flowers: mix(3), green: mix(4), trees: a[5], next: b[5], on: smooth(u) };
}

/* ---------- the weather ---------- */
// clouds, rain, snow and fog from 0 to 1, how much snow lies, the wind in km/h, and how warm it is
const make = ([cloud = 0, rain = 0, snow = 0, fog = 0, deep = 0], wind = 9, warm = null) => ({ cloud, rain, snow, fog, lies: clamp(Math.max(deep / 0.06, snow * 0.8)), wind: clamp((wind - 3) / 32), warm });

// the numbers for weather that all weather services share
const RAIN = { 51: 0.25, 53: 0.35, 55: 0.5, 56: 0.3, 57: 0.5, 61: 0.4, 63: 0.7, 65: 1, 66: 0.4, 67: 0.8, 80: 0.45, 81: 0.75, 82: 1, 95: 0.85, 96: 1, 99: 1 }, SNOW = { 71: 0.4, 73: 0.7, 75: 1, 77: 0.35, 85: 0.5, 86: 0.95 };
function fromMeteo({ current: c }) {
  const n = c.weather_code, rain = RAIN[n] || 0, snow = SNOW[n] || 0;
  if (!Number.isFinite(n)) throw new Error("no weather");
  return make([Math.max(Number.isFinite(c.cloud_cover) ? c.cloud_cover / 100 : [0.03, 0.2, 0.5, 0.95][n] ?? 0.9, rain || snow ? 0.8 : 0), rain, snow, n === 45 || n === 48 ? 1 : 0, c.snow_depth || 0], c.wind_speed_10m ?? 9, c.temperature_2m ?? null);
}
const COVER = { SKC: 0, CLR: 0, FEW: 0.2, SCT: 0.45, BKN: 0.8, OVC: 1, VV: 1 };
function fromService({ properties: p }) {
  const say = `${p.textDescription || ""} ${(p.presentWeather || []).map((w) => `${w.intensity || ""} ${w.weather || ""}`).join(" ")}`.toLowerCase(), hard = /heavy/.test(say) ? 1 : /light/.test(say) ? 0.4 : 0.7;
  if (!say.trim() && !(p.cloudLayers || []).length) throw new Error("no weather");
  const snow = /snow|flurr|sleet|ice pellets/.test(say) ? hard : 0, rain = !snow && /rain|drizzle|shower|thunder/.test(say) ? hard : 0;
  const cloud = (p.cloudLayers || []).length ? Math.max(...p.cloudLayers.map((l) => COVER[l.amount] ?? 0.5)) : /overcast|^cloudy/.test(say) ? 1 : /mostly cloudy/.test(say) ? 0.8 : /partly/.test(say) ? 0.45 : 0.05;
  const v = (q) => (q && Number.isFinite(q.value) ? q.value : null);
  return make([Math.max(cloud, rain || snow ? 0.8 : 0), rain, snow, /fog(?!\/mist)/.test(say) ? 1 : /mist|haze/.test(say) ? 0.35 : 0], v(p.windSpeed) ?? 9, v(p.temperature));
}

// how many days in a hundred it rains, snows, or is just grey, month by month; every six hours have weather of their own
const USUAL = [[17, 8, 32], [16, 8, 30], [24, 2, 26], [26, 0, 24], [27, 0, 22], [24, 0, 16], [24, 0, 14], [22, 0, 14], [20, 0, 18], [20, 0, 20], [21, 1, 28], [20, 4, 32]];
function usual(ms) {
  const w = wall(ms), [rain, snow, grey] = USUAL[new Date(w).getUTCMonth()], n = hash(Math.floor(w / DAY), 5) * 100, k = 0.35 + 0.6 * hash(Math.floor(w / DAY * 4), 9);
  return make(n < rain ? [1, k] : n < rain + snow ? [1, 0, k, 0, 0.05] : n < rain + snow + grey ? [0.7 + 0.3 * k] : [0.35 * k], 4 + 20 * k);
}

const KEY = "sky";
let weather = null, until = 0;
async function ask() {
  const kind = KINDS[wish.get("sky")];
  if (kind) return make(kind, wish.get("sky") === "storm" ? 34 : 12);
  if (asked) return usual(time());
  try { const [at, w] = JSON.parse(sessionStorage.getItem(KEY)); if (Date.now() - at < FRESH) return w; } catch (err) { /* nothing kept */ }
  for (const [address, read] of ASK) {
    try {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), WAIT);
      const got = await fetch(address, { signal: stop.signal, credentials: "omit", referrerPolicy: "no-referrer" }).finally(() => clearTimeout(t));
      if (!got.ok) continue;
      const w = read(await got.json());
      try { sessionStorage.setItem(KEY, JSON.stringify([Date.now(), w])); } catch (err) { /* then not */ }
      return w;
    } catch (err) { /* the next one */ }
  }
  return usual(time());
}
let asking = null;
// looks out of the window; the answer is kept for a quarter of an hour
export function look() {
  if (weather && Date.now() < until) return Promise.resolve();
  asking = asking || ask().then((w) => { weather = w; until = Date.now() + FRESH; asking = null; });
  return asking;
}

// how it is now. `dark` says whether words have to be light
export function outside() {
  const ms = time(), w = wall(ms), at = new Date(w), day = (w - Date.UTC(at.getUTCFullYear(), 0, 1)) / DAY, { high, way } = sun(ms), air = weather || usual(ms);
  const hour = at.getUTCHours() + at.getUTCMinutes() / 60;
  return { high, way, hour, morning: hour < 12.5, day, month: at.getUTCMonth(), ...season(day), ...air, dark: high < DARK, sleep: hour > 23.4 || hour < 5.2, cold: air.warm === null ? [0, 1, 2, 10, 11].includes(at.getUTCMonth()) : air.warm < 11 };
}
const DARK = -1.2;                       // how low the sun is by then
