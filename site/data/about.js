// The four photo slots on the About poster, left to right. To change a photo, drop the file in
// site/photos/ and update its entry here. A slot whose photo is missing, or that has no file,
// shows its red and black shape instead.
export const photos = [
  { file: "photos/blackburn-park.webp", alt: "A bench under bare trees in Blackburn Park at sunset", caption: "Blackburn Park, St. Louis" },
  { file: "photos/library-of-congress.webp", alt: "The Library of Congress facade glowing in late sun", caption: "Library of Congress, Washington, DC" },
  { file: "photos/manhattan-bridge.webp", alt: "The Manhattan Bridge framed between brick buildings, with a crowd below", caption: "Manhattan Bridge from DUMBO, New York" },
  { file: "photos/gateway-arch.webp", alt: "The Gateway Arch rising against a clear blue sky", caption: "Gateway Arch, St. Louis" }
];

// The toolkit beside the timeline, one row per kind of work.
export const toolkit = [
  { kind: "Data", items: ["Python", "SQL", "R", "pandas", "PostgreSQL", "BigQuery", "Snowflake", "dbt", "Tableau", "Power BI"] },
  { kind: "ML and AI", items: ["scikit-learn", "XGBoost", "statsmodels", "RAG", "LLM APIs", "MLflow"] },
  { kind: "Engineering", items: ["Django", "FastAPI", "React", "TypeScript", "Docker", "AWS", "GitHub Actions"] }
];
