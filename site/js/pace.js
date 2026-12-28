// Keeps the frames even. It finds out how often the screen shows a new picture, says which of those times get one, and how
// many pixels a picture may have, so that the graphics card is done with it in time.
const LEAST = 0.6, STEP = 0.85;          // never fewer than this share of the pixels, side by side, and how much a step takes off
const ENOUGH = 0.66;                     // the part of the time between two pictures that drawing one may take
const SEEN = 40;                         // how many pictures it looks at before it decides

const KEY = "share", stored = () => { try { return parseFloat(localStorage.getItem(KEY)) || 1; } catch (err) { return 1; } };
const store = (v) => { try { localStorage.setItem(KEY, v.toFixed(3)); } catch (err) { /* then not */ } };

export function pacer(gl) {
  // Some browsers can tell how long the graphics card took, a few pictures later. Elsewhere those that come late have to do.
  const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2"), asked = [], free = [];
  let on = null, card = 0, told = 0;
  const gaps = new Float32Array(SEEN), sorted = new Float32Array(SEEN);
  let n = 0, beat = 1000 / 60, seen = 0, late = 0, sum = 0, first = null, kept = false, at = Math.min(1, stored() / 0.93);
  const again = () => { seen = late = sum = card = told = 0; };
  const listen = () => {
    if (!ext) return;
    const lost = gl.getParameter(ext.GPU_DISJOINT_EXT);
    while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = asked.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      free.push(q);
      if (!lost && ms > 0.05 && ms < 400) { card += ms; told++; }
    }
  };
  const less = (by) => { at = Math.max(LEAST, at * by); store(at); again(); return true; };
  const p = {
    get share() { return at; },
    get beat() { return beat; },
    // the time between two pictures: on a screen that shows more than about 60 a second, every second or third of its turns
    get every() { return beat * Math.max(1, Math.floor(17.6 / beat)); },
    turn(gap) {
      if (gap < 250) gaps[n++ % SEEN] = gap;
      if (n % SEEN === 0 && n) { sorted.set(gaps); sorted.sort(); beat = Math.min(34, Math.max(4, sorted[SEEN >> 2])); }
    },
    begin() { if (ext && !on && asked.length < 6) gl.beginQuery(ext.TIME_ELAPSED_EXT, (on = free.pop() || gl.createQuery())); },
    end() { if (on) { gl.endQuery(ext.TIME_ELAPSED_EXT); asked.push(on); on = null; } },
    again,
    // after each picture, `gap` ms after the last; true when the next one gets another number of pixels
    judge(gap) {
      listen();
      seen++;
      sum += gap;
      if (gap > p.every * 1.5) late++;
      if (told >= 14) {
        const ms = card / told, room = Math.min(17, p.every) * ENOUGH;
        if (ms > room && at > LEAST) return less(Math.min(0.94, Math.max(0.7, Math.sqrt(room * 0.85 / ms))));
        if (seen >= SEEN) again();
        return false;
      }
      if (seen < SEEN || told) return false;
      const mean = sum / seen, bad = late / seen;
      if (kept || (mean <= 21 && bad < 0.12)) { again(); return false; }
      first = first || { mean, bad };
      if (at > LEAST) return less(STEP);
      // The fewest are no better than all of them were, so it is not the pixels: a laptop or a phone that saves its battery
      // shows 30 pictures a second, whatever it is given. Then it gets them all back.
      again();
      if (mean < first.mean * 0.9 || bad < first.bad * 0.6) return false;
      kept = true;
      at = 1;
      store(1);
      return true;
    }
  };
  return p;
}
