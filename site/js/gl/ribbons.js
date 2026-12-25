// The ribbons of the cat, wound into a swirl: seven glossy bands that run in from all sides and never meet.
// The marble is wrapped in them (js/gl/marble.js), and the way to the next page is a storm of the same ones
// (js/gl/storm.js), so that falling into the marble is falling into its swirl.
export const INKS = ["#1a090c", "#b51d33", "#1a090c", "#f7a328", "#1a090c", "#f2b8a8", "#8d1226"];

// `along` is the logarithm of the distance from the middle, `round` the angle. The result counts ribbons:
// the whole part says which one it is, the rest where you are across it.
export const SWIRL = `
  const float ARMS=7.,PITCH=1.15,TAU=6.2831853;
  uniform vec3 uInk[7];
  float swirl(float along,float round){ return round*ARMS/TAU+along*PITCH; }
  vec3 inkOf(float n){ return uInk[int(mod(n,ARMS)+.5)%7]; }\n`;
