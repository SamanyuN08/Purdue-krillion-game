import { createApp } from "./app.ts";
import { FirestoreStore, MemoryStore } from "./store.ts";

const useFirestore = process.env.STORE === "firestore";
const port = Number(process.env.PORT ?? 8080);

createApp(useFirestore ? new FirestoreStore() : new MemoryStore()).listen(port, () => {
  console.log(`Boillion is on http://localhost:${port} (saving to ${useFirestore ? "Firestore" : "memory"})`);
});
