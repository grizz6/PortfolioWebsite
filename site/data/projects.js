// The projects. The lead comes first; js/deck.js shuffles the others on every load.
// To add or swap a project, edit this list. Each one needs:
//   ask    the question behind it, shown beside the Work heading and on its page
//   lead   true for the one project that always has the large block on Work
//   block  what its block on the Work poster shows; `long` is the caption for the large block
//   poster its own page: `view` is its picture to play with (one of js/views), `lines` its name,
//          `say` one short line, and `links` where to see the real thing
//   words  the words that line the tunnel on the way to its page
export const projects = [
  {
    id: "cr",
    title: "Complaint Radar",
    ask: "What is everyone complaining about?",
    lead: true,
    block: {
      caption: "Macro F1, the best of five classifiers",
      long: "Macro F1 from the best of five classifiers, served through an API and fed by a daily AWS pipeline.",
      figure: ["0.726"],
      tags: ["Python", "AWS", "FastAPI", "React", "Tableau"], tagsLabel: "Tools"
    },
    poster: {
      field: "black", view: "radar",
      lines: ["Complaint", "Radar"],
      say: "The biggest pile isn’t always the biggest problem.",
      tags: ["Python", "AWS", "FastAPI", "React", "Tableau"], tagsLabel: "Tools",
      links: [
        { label: "Open the live site", href: "https://complaint-radar-site.onrender.com" },
        { label: "See the dashboard", href: "https://public.tableau.com/views/ComplaintRadar_17972048001850/Theradar" }
      ]
    },
    words: ["Complaint Radar", "0.726", "Macro F1", "19.8 million", "11 products", "FastAPI", "Tableau"]
  },
  {
    id: "fq",
    title: "Filings Q&A",
    ask: "What are big companies worried about?",
    block: {
      caption: "of tests found the right passage",
      figure: ["92.5%"],
      tags: ["Python", "FastAPI", "Postgres", "Gemini", "Streamlit"], tagsLabel: "Tools"
    },
    poster: {
      field: "white", view: "filings",
      lines: ["Filings Q&A"],
      say: "Every answer points to the line it came from.",
      tags: ["Python", "FastAPI", "Postgres", "pgvector", "Gemini", "Streamlit"], tagsLabel: "Tools",
      links: [
        { label: "Try the live app", href: "https://filings.streamlit.app" }
      ]
    },
    words: ["Filings Q&A", "92.5%", "30 companies", "Risk factors", "Gemini", "pgvector", "Every claim cited"]
  },
  {
    id: "mp",
    title: "Mortgage Payback Analysis",
    ask: "Who won’t pay it back?",
    block: {
      caption: "AUC across four models",
      figure: ["0.84", "to 0.90"],
      tags: ["Machine learning", "Finance"], tagsLabel: "Topics"
    },
    poster: {
      field: "accent", view: "cutoff",
      lines: ["Mortgage Payback Analysis"],
      say: "Speak up a little sooner, catch a lot more.",
      tags: ["Machine learning", "Finance"], tagsLabel: "Topics",
      links: [
        { label: "Read the report", href: "files/mortgage-payback.pdf" }
      ]
    },
    words: ["Mortgage", "Payback", "AUC 0.84 to 0.90", "Mixed effects", "Bagging", "Gradient boosting"]
  },
  {
    id: "sm",
    title: "Software Mailing Analysis",
    ask: "Who’s going to say yes?",
    block: {
      caption: "Test AUC for predicting who buys",
      segs: true,
      figure: ["0.92"],
      tags: ["Clustering", "Classification"], tagsLabel: "Topics"
    },
    poster: {
      field: "white", view: "mailing",
      lines: ["Software", "Mailing", "Analysis"],
      say: "Mail fewer people, and the right ones.",
      tags: ["Clustering", "Classification"], tagsLabel: "Topics",
      links: [
        { label: "Read the report", href: "files/software-mailing.pdf" }
      ]
    },
    words: ["Software Mailing", "2,000 customers", "3 segments", "k-means", "AUC 0.92"]
  },
  {
    id: "nc",
    title: "911 Calls Analysis",
    ask: "When do people call 911?",
    block: {
      caption: "of 99,492 calls were EMS",
      figure: ["49%"],
      tags: ["Python", "pandas"], tagsLabel: "Tools"
    },
    poster: {
      field: "black", view: "hours",
      lines: ["911 Calls Analysis"],
      say: "Ambulances at noon, traffic at five, in Montgomery County, Pennsylvania.",
      tags: ["Python", "pandas"], tagsLabel: "Tools",
      links: []
    },
    words: ["911 Calls", "99,492", "EMS 49%", "3 to 5 PM", "pandas", "seaborn"]
  }
];
