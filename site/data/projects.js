// The projects, in the order they appear on the Work poster and in "Next project".
// To add or swap a project, edit this list. Each one needs:
//   ask    the question behind it, shown large beside the Work heading
//   slot   which of the Work poster's five blocks it fills: lead, top, tall, mid or corner
//   block  what its block on the Work poster shows
//   poster its own full-screen poster
//   words  the words that line the tunnel on the way to its poster
// A poster's circle is placed with CSS: `circle` on wide screens, `circleTall` on screens taller
// than they are wide (falls back to `circle`).
export const projects = [
  {
    id: "cr",
    title: "Complaint Radar",
    ask: "What is everyone complaining about?",
    slot: "lead",
    block: {
      tone: "black",
      caption: "Macro F1 from the best of five classifiers, served through an API and fed by a daily AWS pipeline.",
      figure: ["0.726"],
      tags: ["Python", "AWS", "FastAPI", "React", "Tableau"], tagsLabel: "Tools"
    },
    poster: {
      field: "accent",
      titleLines: ["Complaint Radar"],
      figure: ["0.726"], figureColor: "var(--on)",
      circle: "background:var(--disc);width:58vh;height:58vh;right:-12vh;top:-20vh",
      circleTall: "background:var(--disc);width:min(70vw,34vh);height:min(70vw,34vh);right:calc(min(70vw,34vh) * -0.35);top:calc(min(70vw,34vh) * -0.45)",
      kicker: "Lead project, 2026",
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
    id: "ec",
    title: "E-commerce Analytics Platform",
    ask: "What do people do before they buy?",
    slot: "top",
    block: {
      tone: "white",
      figure: ["In progress"],
      tags: ["Python", "SQL", "dbt"], tagsLabel: "Tools"
    },
    poster: {
      field: "black",
      titleLines: ["E-commerce", "Analytics Platform"],
      figure: ["In", "progress"],
      circle: "width:44vh;height:44vh;right:-10vh;top:-14vh",
      circleTall: "width:min(70vw,34vh);height:min(70vw,34vh);right:calc(min(70vw,34vh) * -0.35);top:calc(min(70vw,34vh) * -0.45)",
      kicker: "Selected work, in progress",
      desc: "An analytics engineering pipeline on the Google Analytics 4 sample store: 4,295,584 events extracted from BigQuery, loaded into Snowflake, modelled with dbt and scheduled with Airflow. The dashboards are still to come.",
      tags: ["Python", "SQL", "BigQuery", "Snowflake", "dbt", "Airflow"], tagsLabel: "Tools",
      links: [
        { label: "Docs site", href: "https://grizz6.github.io/ecommerce-analytics-platform/" },
        { label: "Code", href: "https://github.com/grizz6/ecommerce-analytics-platform" }
      ]
    },
    words: ["E-commerce", "Analytics", "Platform", "In progress", "BigQuery", "Snowflake", "dbt"]
  },
  {
    id: "mp",
    title: "Mortgage Payback Analysis",
    ask: "Who won’t pay it back?",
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
    slot: "mid",
    block: {
      tone: "white",
      caption: "Test AUC, after 2,000 catalog customers were split into 3 segments.",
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
