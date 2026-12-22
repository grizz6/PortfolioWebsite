// The projects. Their order here does not matter: js/deck.js shuffles them on every load.
// To add or swap a project, edit this list. Each one needs:
//   ask    the question behind it, shown large beside the Work heading
//   lead   true if it may fill the large block on Work; the blocks are dealt anew on every load
//   block  what its block on the Work poster shows; `long` is the caption for the large block
//   poster its own full-screen poster
//   words  the words that line the tunnel on the way to its poster
// A poster's circle is placed with CSS: `circle` on wide screens, `circleTall` on screens taller
// than they are wide (falls back to `circle`).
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
      field: "accent",
      titleLines: ["Complaint Radar"],
      figure: ["0.726"], figureColor: "var(--on)",
      circle: "background:var(--disc);width:58vh;height:58vh;right:-12vh;top:-20vh",
      circleTall: "background:var(--disc);width:min(70vw,34vh);height:min(70vw,34vh);right:calc(min(70vw,34vh) * -0.35);top:calc(min(70vw,34vh) * -0.45)",
      kicker: "Selected work, 2026",
      caption: "Macro F1 from a linear SVM, the best of five classifiers compared on CFPB data across 11 products.",
      desc: "Classifies consumer finance complaints by product. A daily AWS pipeline covers 19.8 million complaints, served through a FastAPI classifier, a Tableau dashboard and a React site, all tested in CI.",
      tags: ["Python", "AWS", "FastAPI", "React", "Tableau"], tagsLabel: "Tools",
      links: [
        { label: "Live site", href: "https://complaint-radar-site.onrender.com" },
        { label: "Dashboard", href: "https://public.tableau.com/views/ComplaintRadar_17972048001850/Theradar" },
        { label: "Code", href: "https://github.com/grizz6/complaint-radar" }
      ]
    },
    words: ["Complaint Radar", "0.726", "Macro F1", "19.8 million", "11 products", "FastAPI", "Tableau"]
  },
  {
    id: "fq",
    title: "Filings Q&A",
    ask: "What are big companies worried about?",
    lead: true,
    block: {
      caption: "of tests found the right passage",
      long: "of test questions found the passage with the answer in it, across the annual reports of 30 large US companies.",
      figure: ["92.5%"],
      tags: ["Python", "FastAPI", "Postgres", "Gemini", "Streamlit"], tagsLabel: "Tools"
    },
    poster: {
      field: "black",
      titleLines: ["Filings Q&A"],
      figure: ["92.5%"],
      circle: "width:44vh;height:44vh;right:-10vh;top:-14vh",
      circleTall: "width:min(70vw,34vh);height:min(70vw,34vh);right:calc(min(70vw,34vh) * -0.35);top:calc(min(70vw,34vh) * -0.45)",
      kicker: "Selected work, 2026",
      caption: "of 40 test questions found the passage with the answer in it.",
      desc: "Ask what 30 large US companies say about the risks they face. The answer comes only from their annual reports, and each claim links to the passage behind it. When a report doesn’t cover the question, the app says so: it turned down all 10 test questions that had no answer.",
      tags: ["Python", "FastAPI", "Postgres", "pgvector", "Gemini", "Streamlit"], tagsLabel: "Tools",
      links: [
        { label: "Live app", href: "https://filings.streamlit.app" },
        { label: "Code", href: "https://github.com/grizz6/filings-qa" }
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
      field: "white",
      titleLines: ["Mortgage Payback", "Analysis"],
      figure: ["0.84", "to 0.90"],
      circle: "width:28vh;height:28vh;right:var(--gx);top:30vh",
      circleTall: "width:44vw;height:44vw;right:-14vw;bottom:-12vw",
      kicker: "Selected work",
      caption: "AUC across four models.",
      desc: "Predicts loan default with logistic, mixed-effects, bagging and gradient boosting models. Lowering the cutoff from 0.50 to 0.35 raised their sensitivity to defaults to 0.78 to 0.82.",
      tags: ["Machine learning", "Finance"], tagsLabel: "Topics",
      links: [
        { label: "Report (PDF)", href: "files/mortgage-payback.pdf" },
        { label: "Code", href: "https://github.com/grizz6/Academic-Project---Webster-University/tree/main/Project%203" }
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
      field: "accent",
      titleLines: ["Software Mailing", "Analysis"],
      figure: ["0.92"],
      segs: true,
      kicker: "Selected work",
      figs: [["2,000", "customers"], ["3", "segments"], ["0.92", "test AUC"]],
      desc: "Segmented 2,000 catalog customers into 3 groups with k-means and hierarchical clustering, then predicted buyers with logistic regression at a test AUC of 0.92.",
      tags: ["Clustering", "Classification"], tagsLabel: "Topics",
      links: [
        { label: "Report (PDF)", href: "files/software-mailing.pdf" },
        { label: "Code", href: "https://github.com/grizz6/Academic-Project---Webster-University/tree/main/Project%202" }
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
      field: "black",
      titleLines: ["911 Calls Analysis"],
      figure: ["49%"],
      circle: "width:96vh;height:96vh;left:24vw;top:-48vh",
      circleTall: "width:110vw;height:110vw;left:20vw;top:-52vw",
      kicker: "Selected work",
      figs: [["99,492", "emergency calls"], ["49%", "were EMS"], ["3 to 5 PM", "busiest hours"]],
      desc: "Explored emergency calls in Montgomery County, Pennsylvania, from December 2015 to August 2016 with pandas and seaborn.",
      tags: ["Python", "pandas"], tagsLabel: "Tools",
      links: [{ label: "Code", href: "https://github.com/grizz6/Python-mini-projects/tree/main/911%20Call%20data" }]
    },
    words: ["911 Calls", "99,492", "EMS 49%", "3 to 5 PM", "pandas", "seaborn"]
  }
];
