// The five objects, by the name in data/projects.js.
import { radar } from "./radar.js";
import { filings } from "./filings.js";
import { homes } from "./homes.js";
import { mail } from "./mail.js";
import { hours } from "./hours.js";

// each object, how far it is turned to its best side, the camera's angle and height on its own page, and
// how tall it stands and how far back, to fit it between the words on a tall screen
export const OBJECTS = {
  radar: { make: radar, turn: 0, pitch: 0.72, aim: 0.3, high: 0.5, back: 1.5 },
  filings: { make: filings, turn: -0.22, pitch: 0.42, aim: 0.6, high: 2.3, back: 0.6 },
  homes: { make: homes, turn: 0.55, pitch: 0.62, aim: 0.22, high: 0.5, back: 1.7 },
  mail: { make: mail, turn: 0, pitch: 0.46, aim: 0.62, high: 1.7, back: 0.7 },
  hours: { make: hours, turn: 0, pitch: 0.6, aim: 0.42, high: 1.4, back: 1.5 }
};
