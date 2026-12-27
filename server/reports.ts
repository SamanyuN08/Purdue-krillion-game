import { FirestoreStore } from "./store.ts";

/** Print what players reported, most common first. Run with `npm run reports`. */
const reports = await new FirestoreStore().getReports();
const rows = Object.entries(reports).flatMap(([prompt, counts]) =>
  Object.entries(counts).map(([report, count]) => ({ prompt, report, count })),
);
if (rows.length === 0) console.log("No reports yet.");
for (const { prompt, report, count } of rows.sort((a, b) => b.count - a.count)) {
  console.log(`${String(count).padStart(4)}  ${prompt}  ${report}`);
}
