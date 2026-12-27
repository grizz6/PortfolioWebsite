// The stamps on About. Their order here does not matter: js/deck.js shuffles them on every load, so any of them can land
// on any of the four pictures. `lines` is how the title breaks on the stamp, and `text` stands under it there. The rest is
// what you read below the heading when a stamp comes to the front.
export const stamps = [
  {
    id: "swe", lines: ["Software & Data", "Engineer"], text: "Aaran Tech, 2021 to 2023",
    when: "Aaran Tech, remote, Feb 2021 to Jun 2023",
    points: [
      "Built the Django backend of an online store: catalog, orders and stock.",
      "Replaced manual Excel cleaning with a daily Python pipeline that feeds client dashboards and sales reports.",
      "Built a FastAPI service that suggests products from what shoppers click."
    ],
    tools: "Python, Django, FastAPI, PostgreSQL, AWS, Docker"
  },
  {
    id: "ra", lines: ["Research", "Assistant"], text: "Webster University, 2024 to 2025",
    when: "Webster University, ecology lab, Feb 2024 to Dec 2025",
    points: [
      "Turned 10,000+ records kept in different formats into one clean dataset.",
      "Answered questions from 30+ researchers with weekly analyses in R.",
      "Caught a calculation error before any findings were shared, and mentored undergraduates in R."
    ],
    tools: "R, tidyverse, mixed-effects models, cross-validation"
  },
  {
    id: "ms", lines: ["MS in Data", "Analytics"], text: "Webster University, 2026",
    when: "Webster University, St. Louis, May 2026",
    points: [
      "Machine learning, predictive analytics, time series, data warehousing and visualization.",
      "Two of the course projects are on this site: Mortgage Payback and Software Mailing.",
      "Before that, a B.Sc. (Hons) in Computing from London Metropolitan University, 2022."
    ],
    tools: "R, Python, SQL"
  },
  {
    id: "off", lines: ["Off screen"], text: "Hikes, gym, runs, photos and music",
    when: "When I’m not at my laptop",
    points: [
      "Usually out on a hike, at the gym or on a run.",
      "Taking photos along the way.",
      "There’s always music playing."
    ]
  }
];
