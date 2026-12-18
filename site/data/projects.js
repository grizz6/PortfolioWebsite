// The projects, in the order they appear on the Work poster and in "Next project".
// To add or swap a project, edit this list. Each one needs:
//   slot   which of the Work poster's five blocks it fills: lead, top, tall, mid or corner
//   block  what its block on the Work poster shows
//   poster its own full-screen poster
//   words  the words that line the tunnel on the way to its poster
export const projects = [
  {
    id: "cr",
    title: "Complaint Radar",
    slot: "lead",
    block: {
      tone: "black",
      caption: "Macro F1 from a linear SVM, the best of five classifiers on CFPB data. Lead project, 2026.",
      figure: ["0.726"],
      tags: ["Python", "AWS", "FastAPI", "React", "Tableau"], tagsLabel: "Tools"
    },
    poster: {
      field: "red",
      titleLines: ["Complaint Radar"],
      figure: ["0.726"], figureColor: "#000",
      circle: "background:#000;width:58vh;height:58vh;right:-10vh;top:28vh",
      kicker: "Lead project, 2026",
      caption: "Macro F1 from a linear SVM, the best of five classifiers compared on CFPB data across 11 products.",
      desc: "Classifies consumer finance complaints by product. A daily AWS pipeline covers 19.8 million complaints, served through a FastAPI classifier, a Tableau dashboard and a React site, with 104 tests in CI.",
      tags: ["Python", "AWS", "FastAPI", "React", "Tableau"], tagsLabel: "Tools",
      links: [
        { label: "Live site", href: "https://complaint-radar-site.onrender.com" },
        { label: "Code", href: "https://github.com/grizz6/complaint-radar" }
      ]
    },
    words: ["Complaint Radar", "0.726", "Macro F1", "19.8 million", "104 tests", "FastAPI", "Tableau"]
  },
  {
    id: "ec",
    title: "E-commerce Analytics Platform",
    slot: "top",
    block: {
      tone: "white",
      figure: ["In progress"],
      tags: ["Python", "SQL"], tagsLabel: "Tools"
    },
    poster: {
      field: "black",
      titleLines: ["E-commerce", "Analytics Platform"],
      figure: ["In", "progress"],
      circle: "width:44vh;height:44vh;left:44vw;top:46vh",
      kicker: "Selected work, in progress",
      desc: "This project is in progress.",
      tags: ["Python", "SQL"], tagsLabel: "Tools",
      links: [{ label: "Code", href: "https://github.com/grizz6/ecommerce-analytics-platform" }]
    },
    words: ["E-commerce", "Analytics", "Platform", "In progress", "Python", "SQL"]
  },
  {
    id: "mp",
    title: "Mortgage Payback Analysis",
    slot: "tall",
    block: {
      tone: "black",
      caption: "AUC",
      figure: ["0.84", "to 0.90"], vertical: true,
      tags: ["Machine learning", "Finance"], tagsLabel: "Topics"
    },
    poster: {
      field: "white",
      titleLines: ["Mortgage Payback", "Analysis"],
      figure: ["0.84", "to 0.90"],
      circle: "width:70vh;height:70vh;left:-16vh;bottom:-34vh",
      kicker: "Selected work",
      caption: "AUC across four models.",
      desc: "Predicts loan default with logistic, mixed-effects, random forest and gradient boosting models, balanced with ROSE.",
      tags: ["Machine learning", "Finance"], tagsLabel: "Topics",
      links: []
    },
    words: ["Mortgage", "Payback", "AUC 0.84 to 0.90", "ROSE", "Random forest", "Gradient boosting"]
  },
  {
    id: "sm",
    title: "Software Mailing Analysis",
    slot: "mid",
    block: {
      tone: "white",
      caption: "Test AUC, after 2,000 catalog customers were split into 3 segments.",
      segs: true,
      figure: ["0.92"],
      tags: ["Clustering", "Classification"], tagsLabel: "Topics"
    },
    poster: {
      field: "red",
      titleLines: ["Software Mailing", "Analysis"],
      figure: ["0.92"],
      segs: true,
      kicker: "Selected work",
      figs: [["2,000", "customers"], ["3", "segments"], ["0.92", "test AUC"]],
      desc: "Segmented 2,000 catalog customers into 3 groups with k-means and hierarchical clustering, then predicted buyers with logistic regression at a test AUC of 0.92.",
      tags: ["Clustering", "Classification"], tagsLabel: "Topics",
      links: []
    },
    words: ["Software Mailing", "2,000 customers", "3 segments", "k-means", "AUC 0.92"]
  },
  {
    id: "nc",
    title: "911 Calls Analysis",
    slot: "corner",
    block: {
      tone: "black",
      caption: "of 99,492 calls were EMS",
      figure: ["49%"],
      tags: ["Python", "pandas"], tagsLabel: "Tools"
    },
    poster: {
      field: "black",
      titleLines: ["911 Calls Analysis"],
      figure: ["49%"],
      circle: "width:96vh;height:96vh;left:24vw;top:-48vh",
      kicker: "Selected work",
      figs: [["99,492", "emergency calls"], ["49%", "were EMS"], ["3 to 5 PM", "EMS peak"]],
      desc: "Explored emergency calls with pandas and seaborn.",
      tags: ["Python", "pandas"], tagsLabel: "Tools",
      links: [{ label: "Code", href: "https://github.com/grizz6/Python-mini-projects" }]
    },
    words: ["911 Calls", "99,492", "EMS 49%", "3 to 5 PM", "pandas", "seaborn"]
  }
];
