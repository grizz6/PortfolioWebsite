// The wind, one for everything that moves in it: letters, smoke, leaves. It depends on nothing but the time.

// A sum of slow waves that never meet in the same way twice, squared, so that gusts stand out from the calm.
const WAVES = [[0.4, 0, 0], [0.27, 0.83, 4.1], [0.2, 0.52, 2.2], [0.13, 1.37, 0.6]];      // how strong, how fast, where it starts
// how strong it is, from 0 to 1. It blows to the right
export const wind = (t) => WAVES.reduce((s, [a, w, p]) => s + a * Math.cos(w * t + p), 0) ** 2;
