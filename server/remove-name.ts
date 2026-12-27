import { campusDate } from "./daily.ts";
import { FirestoreStore } from "./store.ts";

/** Take a name off today's leaderboard and the all-time one: npm run remove-name -- "Name" */
const name = process.argv[2];
if (!name) {
  console.log('Add the name exactly as it appears: npm run remove-name -- "Name"');
} else {
  const removed = await new FirestoreStore().removeName(campusDate(Date.now()), name);
  console.log(removed ? `Removed "${name}".` : `Nobody called "${name}" is on today's or the all-time board.`);
}
