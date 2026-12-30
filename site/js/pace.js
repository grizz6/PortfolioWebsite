// Keeps the frames even. It finds out how often the screen shows a new picture, says which of those times get one, and how
// many pixels a picture may have, so that the graphics card is done with it in time. Every page has a share of its own, for
// some take far more work than others.
import { touchUI } from "./state.js";

const LEAST = touchUI ? 0.62 : 0.55;     // never fewer than this share of the pixels, side by side
const STEP = 0.84, LEAP = 0.66;          // how much a step takes off, at the least and at the most, where nobody can tell how long the card took
const ENOUGH = 0.6, SPARE = 0.36;        // the part of the time between two pictures that drawing one may take, and below which it may get more pixels
const TOLD = 8, SEEN = 14;              // how many pictures it looks at before it decides, with and without a clock on the card
const WORK = { home: 1, about: 0.65, projects: 1.7, project: 0.75, contact: 1.7 };        // what a picture of each takes, next to one of Home

// Where the fewest pixels are not enough either: shadows then move in every third picture, and the fur has fewer layers.
// `mirror`: whether this picture is one that draws reflections.
export const thrift = { on: false, mirror: true };

const KEY = "shares", stored = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; } };
const store = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (err) { /* then not */ } };

// `first` is the share where a page starts that nothing is known about
export function pacer(gl, first = 1) {
  // Some browsers can tell how long the graphics card took, a few pictures later. Elsewhere those that come late have to do.
  const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2"), asked = [], free = [], gaps = new Float32Array(40), sorted = new Float32Array(40);
  const was = stored(), pages = {};
  let on = null, card = 0, told = 0, n = 0, beat = 1000 / 60, seen = 0, late = 0, sum = 0;
  let now = null, kept = false, half = false, calm = false, took = 0;       // took: how long a picture of Home would take the card with all its pixels
  thrift.on = false;

  const again = () => { seen = late = sum = card = told = 0; };
  const listen = () => {
    if (!ext) return;
    const lost = gl.getParameter(ext.GPU_DISJOINT_EXT);
    while (asked.length && gl.getQueryParameter(asked[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, of } = asked.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      free.push(q);
      if (!lost && of === now && ms > 0.05 && ms < 400) { card += ms; told++; }
    }
  };
  const give = (v) => {
    now.at = Math.min(1, Math.max(LEAST, v));
    was[now.name] = +now.at.toFixed(3);
    store(was);
    again();
    return true;
  };
  const p = {
    get share() { return now ? now.at : first; },
    get beat() { return beat; },
    // The time between two pictures. A screen that shows more than about 60 a second gets them at every second or third of its
    // turns, or at every one if the card is quick enough; and at half as many where they would come at uneven times.
    get every() { return beat * (half ? 2 : now && now.quick ? 1 : Math.max(1, Math.floor(17.6 / beat))); },
    get calm() { return calm; },         // whether it has once found everything as it should be
    turn(gap) {
      if (gap < 250) gaps[n++ % gaps.length] = gap;
      if (n && n % gaps.length === 0) { sorted.set(gaps); sorted.sort(); beat = Math.min(34, Math.max(4, sorted[gaps.length >> 2])); }
    },
    begin() { if (ext && !on && asked.length < 6) gl.beginQuery(ext.TIME_ELAPSED_EXT, (on = { q: free.pop() || gl.createQuery(), of: now }).q); },
    end() { if (on) { gl.endQuery(ext.TIME_ELAPSED_EXT); asked.push(on); on = null; } },
    again,
    // from now on it is this page; true when it gets another number of pixels than the one before
    page(name) {
      const before = p.share;
      again();
      if (!pages[name]) {
        const last = now, room = Math.min(17, beat * 2) * ENOUGH * 0.85;
        let at = was[name];
        if (!at) at = took ? Math.sqrt(room / (took * WORK[name])) : last && last.at < 1 ? last.at * Math.sqrt(WORK[last.name] / WORK[name]) : Math.min(first, Math.sqrt(1.2 / WORK[name]));
        pages[name] = { name, at: Math.min(1, Math.max(LEAST, at)), ups: 0, quick: false, slow: false, first: null };
      }
      now = pages[name];
      return p.share !== before;
    },
    // After each picture, `gap` ms after the last; true when the next one gets another number of pixels. It is `clean` if
    // nothing but drawing was done meanwhile.
    judge(gap, clean) {
      listen();
      if (told >= TOLD) {
        const ms = card / told, room = Math.min(17, p.every) * ENOUGH, { at } = now;
        took = ms / (at * at) / WORK[now.name];
        if (now.quick && ms > beat * ENOUGH) { now.quick = false; now.slow = true; again(); return false; }
        if (ms > room) {
          if (now.ups) now.ups = 9;      // it had been given too much: no more of that
          if (at > LEAST) return give(at * Math.max(0.65, Math.min(0.95, Math.sqrt(room * 0.85 / ms))));
          if (thrift.on && ms > p.every * 0.92) half = true;
          thrift.on = true;
          again();
          return false;
        }
        calm = true;
        if (at < 1 && now.ups < 3 && ms < p.every * SPARE) { now.ups++; return give(at * Math.min(1.25, Math.sqrt(room * 0.8 / ms))); }
        if (beat < 12 && at === 1 && !now.slow && !half && ms < beat * 0.45) now.quick = true;
        again();
        return false;
      }
      if (!clean) return false;
      seen++;
      sum += gap;
      if (gap > p.every * 1.5) late++;
      if (seen < SEEN) return false;
      const mean = sum / seen, bad = late / seen;
      if (now.quick && bad > 0.08) { now.quick = false; now.slow = true; }
      if (told || kept || half || (mean <= 21 && bad < 0.1)) { calm = true; if (!told) again(); else seen = late = sum = 0; return false; }
      const before = now.first = now.first || { mean, bad };
      if (now.at > LEAST) return give(now.at * Math.max(LEAP, Math.min(STEP, Math.sqrt(17 / mean))));
      if (!thrift.on) { thrift.on = true; again(); return false; }
      calm = true;
      if (mean < before.mean * 0.9 || bad < before.bad * 0.6) { half = bad > 0.25; again(); return false; }
      // The fewest are no better than all of them were, so it is not the pixels: a laptop or a phone that saves its battery
      // shows 30 pictures a second, whatever it is given. Then it gets them all back.
      kept = true;
      thrift.on = false;
      return give(1);
    }
  };
  return p;
}
