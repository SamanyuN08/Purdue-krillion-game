# Purdue-krillion-game

Purdue based krillion game

**Boillion** is a daily Purdue trivia game where the rarest right answer wins. You get seven prompts and 25 seconds each. Obvious answers barely move the pressure gauge, and answers few other players think of can add up to 100 psi.

![A scored answer beside the pressure gauge](docs/screenshot.png)

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev
```

Open the address Vite prints, usually http://localhost:5173. Local games are kept in memory and reset when the server restarts.

```bash
npm test        # answer lists, matching, scoring and full games over HTTP
npm run build   # type-check and build the page
```

## How it works

React and TypeScript in the browser, Express on the server, Firestore for storage.

- **The server runs the game.** The browser never receives answer lists or upcoming prompts, and the 25-second limit is checked on the server.
- **Rarity comes from players.** Each prompt starts with estimated popularity worth 50 players. Every daily answer is added to the count, so the estimates matter less as more people play.
- **Scores compare with the most popular answer.** That keeps a 9-answer prompt and a 92-answer prompt on the same scale.
- **Matching is forgiving but not loose.** Nicknames, building codes, last names and small typos work. Words under five letters must be exact, and a guess that is equally close to two answers is rejected.
- **Everyone gets the same seven prompts.** A date-seeded shuffle picks them, and no prompt repeats until the full set has been used. The day changes at midnight in West Lafayette.

| Path | What's there |
| --- | --- |
| `server/data/prompts.ts` | Prompts and accepted answers |
| `server/match.ts` | Turning a guess into an answer |
| `server/scoring.ts` | Rarity and tiers |
| `server/game.ts` | Game rules and timing |
| `server/store.ts` | Memory and Firestore storage |
| `web/src` | The page |

To add a prompt, add an entry in `server/data/prompts.ts`. The tests catch duplicates and nicknames that point to two answers.

## Deploy to Google Cloud Run

You need a Google Cloud project with billing turned on and the [gcloud CLI](https://cloud.google.com/sdk/docs/install).

```bash
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com firestore.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud firestore databases create --location=us-central1
gcloud run deploy boillion --source . --region us-central1 --allow-unauthenticated \
  --max-instances 2 --set-env-vars STORE=firestore
```

If the app can't save games, give the Cloud Run service account the Cloud Datastore User role.

## Known limits

- The daily game is once per browser. Clearing site data allows a second try.
- Popularity estimates are hand-set until enough people play.
- Campus dining changes often, so that list needs checking each semester.

## Sources

Answer lists were compiled in December 2026 from [University Residences](https://housing.purdue.edu/my-housing/options/residence-halls/index.html), the [Purdue building list](https://www.purdue.edu/auxiliary-services/documents/wl-building-list.pdf), [Purdue Dining](https://dining.purdue.edu/residentialdining/locations/index.html), [Purdue traditions](https://www.purdue.edu/purdue/about/traditions.php), [Purdue Admissions](https://admissions.purdue.edu/majors/), [Purdue Athletics](https://purduesports.com/mens-basketball-nba-draft-picks) and Wikipedia's lists of [Purdue people](https://en.wikipedia.org/wiki/List_of_Purdue_University_people), [presidents](https://en.wikipedia.org/wiki/List_of_presidents_of_Purdue_University) and [NFL draft picks](https://en.wikipedia.org/wiki/List_of_Purdue_Boilermakers_in_the_NFL_draft). Coaches, varsity sports, Indiana colleges and some nicknames were filled in from general knowledge and still need a source check.

Inspired by [Krillion](https://krillion.io). Fan-made, and not affiliated with or endorsed by Krillion or Purdue University.
