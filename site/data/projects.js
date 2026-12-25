// The projects. The lead comes first; js/deck.js shuffles the others on every load.
// To add or swap a project, edit this list. Each one needs:
//   lines    its name, broken the way it should stand on its page; `title` is the name in full
//   ask      the question behind it
//   lead     true for the one project that always stands in front when you arrive
//   figure   its number, and `caption` what the number is
//   say      one short line for its page
//   view     its object on the table (js/objects) and what you can do with it (js/views.js)
//   ground   the colour of its page, and `dark` whether that is dark enough for light text
//   block    its block on Work: the colour, the words on it, and the question
//   words    what runs along the ribbons on the way to its page
//   links    where to see the real thing
export const projects = [
  {
    id: "cr", lead: true, view: "radar", ground: "#17080b", dark: true,
    title: "Complaint Radar", lines: ["Complaint", "Radar"],
    ask: "What is everyone complaining about?",
    figure: "0.726", caption: "Macro F1, the best of five classifiers",
    say: "The biggest pile isn’t always the biggest problem.",
    tags: ["Python", "AWS", "FastAPI", "React", "Tableau"],
    block: ["#17080b", "#f8f1ee", "#f7a328"],
    words: ["Complaint Radar", "0.726", "Macro F1", "19.8 million", "11 products", "FastAPI", "Tableau"],
    links: [
      { label: "Open the live site", href: "https://complaint-radar-site.onrender.com" },
      { label: "See the dashboard", href: "https://public.tableau.com/views/ComplaintRadar_17972048001850/Theradar" }
    ]
  },
  {
    id: "fq", view: "filings", ground: "#eeb3a3", dark: false,
    title: "Filings Q&A", lines: ["Filings Q&A"],
    ask: "What are big companies worried about?",
    figure: "92.5%", caption: "of tests found the right passage",
    say: "Every answer points to the line it came from.",
    tags: ["Python", "FastAPI", "Postgres", "pgvector", "Gemini", "Streamlit"],
    block: ["#f0b3a2", "#17090b", "#74101f"],
    words: ["Filings Q&A", "92.5%", "30 companies", "Risk factors", "Gemini", "pgvector", "Every claim cited"],
    links: [{ label: "Try the live app", href: "https://filings.streamlit.app" }]
  },
  {
    id: "mp", view: "homes", ground: "#6a0d1b", dark: true,
    title: "Mortgage Payback Analysis", lines: ["Mortgage", "Payback"],
    ask: "Who won’t pay it back?",
    figure: "0.84 to 0.90", caption: "AUC across four models",
    say: "Speak up a little sooner, catch a lot more.",
    tags: ["Machine learning", "Finance"],
    block: ["#4c0812", "#f8f1ee", "#f7a328"],
    words: ["Mortgage", "Payback", "AUC 0.84 to 0.90", "Mixed effects", "Bagging", "Gradient boosting"],
    links: [{ label: "Read the report", href: "files/mortgage-payback.pdf" }]
  },
  {
    id: "sm", view: "mail", ground: "#efe8e4", dark: false,
    title: "Software Mailing Analysis", lines: ["Software", "Mailing"],
    ask: "Who’s going to say yes?",
    figure: "0.92", caption: "Test AUC for predicting who buys",
    say: "Mail fewer people, and the right ones.",
    tags: ["Clustering", "Classification"],
    block: ["#efe4de", "#17090b", "#74101f"],
    words: ["Software Mailing", "2,000 customers", "3 segments", "k-means", "AUC 0.92"],
    links: [{ label: "Read the report", href: "files/software-mailing.pdf" }]
  },
  {
    id: "nc", view: "hours", ground: "#17080b", dark: true,
    title: "911 Calls Analysis", lines: ["911 Calls"],
    ask: "When do people call 911?",
    figure: "49%", caption: "of 99,492 calls were EMS",
    say: "Ambulances at noon, traffic at five, in Montgomery County, Pennsylvania.",
    tags: ["Python", "pandas"],
    block: ["#f2a02c", "#17090b", "#74101f"],
    words: ["911 Calls", "99,492", "EMS 49%", "3 to 5 PM", "pandas", "seaborn"],
    links: []
  }
];
