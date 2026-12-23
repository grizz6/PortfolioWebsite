// What you can do with each object on its project's page, and what the page says about it.
//   label, options   the row of choices; an option can have the colour it stands for
//   later            the choice it moves to by itself shortly after you arrive
//   pick(choice)     the piece that is picked when a choice is made, for objects whose pieces can be picked
//   out(choice, picked)    the words under the choices, as HTML
//   name(value)      what the tip beside the pointer says about a piece
import { answers } from "../data/answers.js";
import { banks } from "../data/banks.js";
import { calls } from "../data/calls.js";
import { esc, num, nth } from "./util.js";

const place = (key) => { const o = [...banks].sort((a, b) => b[key] - a[key]); return banks.map((b) => o.indexOf(b)); };
const BY_COUNT = place("complaints"), BY_SIZE = place("rate");

const sum = calls.EMS.map((n, h) => n + calls.Traffic[h] + calls.Fire[h]);
const KINDS = [["calls", sum], ["ambulance calls", calls.EMS], ["traffic calls", calls.Traffic], ["fire calls", calls.Fire]];
const clock = (h) => (h === 0 ? "Midnight" : h === 12 ? "Noon" : (h % 12) + (h < 12 ? " AM" : " PM"));
const busiest = (list) => list.indexOf(Math.max(...list));

const CAUGHT = [[69, 10], [81, 19]];   // out of 100 who stop paying, and out of 100 who pay; the bagged trees in the report

const key = (items) => `<span class="key">${items.map(([colour, text]) => `<span><i style="background:${colour}"></i>${esc(text)}</span>`).join("")}</span>`;
const PEOPLE = [
  "2,000 people on a software catalog’s mailing list. One envelope is ten of them.",
  "They fall into three groups, by how long and how active they’ve been." + key([["#fffaf6", "1,092 long-time"], ["#e79a86", "516 gone quiet"], ["#ffab30", "392 active"]]),
  "Shown one buyer and one who isn’t, the model picks the buyer 92 times in 100." + key([["#ffab30", "1,000 bought"], ["#fffaf6", "1,000 didn’t"]])
];

export const VIEWS = {
  radar: {
    label: "Rank the banks by",
    options: [{ name: "Most complaints" }, { name: "For their size" }],
    later: 1,
    pick: (choice, picked) => (picked >= 0 ? picked : banks.findIndex((b) => b.name === "Capital One")),
    out: (choice, i) => `<b>${esc(banks[i].name)}</b> ${nth(BY_COUNT[i] + 1)} for credit card complaints (${num(banks[i].complaints)}), ${nth(BY_SIZE[i] + 1)} for its size.`,
    name: (i) => banks[i].name
  },
  filings: {
    label: "Ask about",
    options: answers.map((a) => ({ name: a.chip })),
    out: (i) => `<b class="q">${esc(answers[i].q)}</b> ${esc(answers[i].a)}`
  },
  homes: {
    label: "When the model speaks up",
    options: [{ name: "Flag at 50% risk" }, { name: "Flag at 35% risk" }],
    later: 1,
    out: (i) => `Catches <b class="n">${CAUGHT[i][0]}</b> of every 100 people who stop paying, with ${CAUGHT[i][1]} false alarms for every 100 who don’t.`
  },
  mail: {
    label: "Sort the list",
    options: [{ name: "Everyone" }, { name: "Three groups" }, { name: "Who buys" }],
    later: 1,
    out: (i) => PEOPLE[i]
  },
  hours: {
    label: "Kind of call",
    options: [{ name: "All calls" }, { name: "Ambulance", colour: "#a81c33" }, { name: "Traffic", colour: "#ffab30" }, { name: "Fire", colour: "#efb6a6" }],
    pick: (choice) => busiest(KINDS[choice][1]),
    out: (choice, h) => `<b>${clock(h)}</b> ${num(KINDS[choice][1][h])} ${KINDS[choice][0]}${h === busiest(KINDS[choice][1]) ? ", the busiest hour" : ""}.`,
    name: clock
  }
};
