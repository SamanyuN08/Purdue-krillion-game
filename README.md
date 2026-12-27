# Purdue-krillion-game

Purdue based krillion game

**Boilerkrillion** is a daily Purdue trivia game where the rarest right answer wins. You get seven prompts and 25 seconds each. Points drive a pixel art train, the Boiler Express, from Neon Cactus to the CoRec. Obvious answers barely move it, and the rarest ones score 100 and ring the bell.

**Play it at [boilerkrillion.com](https://boilerkrillion.com)**

![The Boiler Express waiting outside Neon Cactus at night](docs/screenshot.png)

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
- **Rarity comes from players.** Each prompt starts with estimates, where the most obvious answers count as if 40 players had said them. Every daily answer is added to the count, so the estimates matter less as more people play.
- **Scores compare with the most popular answer.** That keeps a 9-answer prompt and a 92-answer prompt on the same scale.
- **The leaderboard is optional.** Players can post a finished daily score under a nickname. It shows today's best scores and total points of all time. Names go through a word filter, and other players never see player IDs.
- **Matching is forgiving but not loose.** Nicknames, building codes, last names and small typos work. Words under five letters must be exact, and a guess that is equally close to two answers is rejected.
- **Everyone gets the same seven prompts.** The order is fixed in advance, every game has at least one Purdue prompt, and nothing repeats until all 154 have been used, which takes 22 days. The day changes at midnight in West Lafayette.

| Path | What's there |
| --- | --- |
| `server/data/prompts.ts` | The first 63 prompts, all about Purdue, Indiana and the Big Ten |
| `server/data/batch-2.ts` | 91 more, on sports, Indiana and what Purdue students study |
| `server/data/index.ts` | The batches, in release order |
| `server/daily.ts` | Which prompts run on which day |
| `server/data/clubs.ts` | Student organizations from BoilerLink |
| `server/match.ts` | Turning a guess into an answer |
| `server/scoring.ts` | Rarity and tiers |
| `server/game.ts` | Game rules and timing |
| `server/store.ts` | Memory and Firestore storage |
| `web/src` | The page |
| `web/src/scene` | The campus and train, drawn in code on a canvas |

To add prompts, write a new batch file with a multiple of seven prompts and add it to the end of the list in `server/data/index.ts`. Days that are already scheduled stay the same. The tests catch duplicates and nicknames that point to two answers.

Players can flag a missing answer or a score that looks off. The game saves the prompt and the text they typed, with no player ID. Run `npm run reports` with access to the project's Firestore to read them.

To take a name off the leaderboard, run `npm run remove-name -- "Name"` with the same access.

## Deploy to Google Cloud Run

You need a Google Cloud project with billing turned on and the [gcloud CLI](https://cloud.google.com/sdk/docs/install).

```bash
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com firestore.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud firestore databases create --location=us-central1

# Let Cloud Run's account build the app and use the database
PROJECT=$(gcloud config get-value project)
NUMBER=$(gcloud projects describe $PROJECT --format='value(projectNumber)')
ACCOUNT=serviceAccount:$NUMBER-compute@developer.gserviceaccount.com
gcloud projects add-iam-policy-binding $PROJECT --member=$ACCOUNT --role=roles/run.builder --condition=None
gcloud projects add-iam-policy-binding $PROJECT --member=$ACCOUNT --role=roles/datastore.user --condition=None

gcloud run deploy boilerkrillion --source . --region us-central1 --allow-unauthenticated \
  --max-instances 2 --set-env-vars STORE=firestore
```

New permissions can take a couple of minutes to apply. If the deploy fails with a 403, wait and run the last command again. Pushing to GitHub doesn't update the live site, so run that command again after each change.

## Known limits

- The daily game is once per browser. Clearing site data allows a second try, so the leaderboard can be gamed until the game has sign-in.
- Popularity estimates are hand-set until enough people play.
- Campus dining and local restaurants change often, so those prompts also accept places that have closed.
- Open-ended prompts, such as traditions and local food, can still reject a fair answer. Add it to that prompt's file in `server/data`.

## Sources

The game has 154 prompts and more than 14,000 accepted answers, compiled in December 2026. The first batch came from:

- **Campus:** [University Residences](https://housing.purdue.edu/my-housing/options/residence-halls/index.html), the [building list](https://www.purdue.edu/auxiliary-services/documents/wl-building-list.pdf), [campus landmarks](https://www.purdue.edu/brand-studio/toolbox/campus-landmarks/), [Purdue Memorial Union](https://www.purdue.edu/operations/pmu/visit/maps-and-directions/) and [Purdue Food Co.](https://www.purdue.edu/operations/blog/2026/08/21/purdue-food-co-shares-membership-savings-and-dining-updates/)
- **Traditions and slang:** [Purdue](https://www.purdue.edu/purdue/about/traditions.php), [Purdue for Life](https://www.purdueforlife.org/graduate-gateway-2/bucket-list/), [Purdue Alumnus](https://www.purduealumnus.org/150-things-to-love-about-purdue/features/9/), the [Exponent](https://www.purdueexponent.org/purdue-traditions-and-other-oddities/article_707f1832-a0f6-50d4-aa01-c5f7b96527d2.html), [Hammer and Rails](https://www.hammerandrails.com/2014/8/4/5965603/the-top-25-things-to-do-at-purdue-before-you-graduate) and [Odyssey](https://www.theodysseyonline.com/purdue-universitys-unofficial-glossary)
- **Majors:** [Purdue Admissions](https://admissions.purdue.edu/academics/majors/) and [Purdue Polytechnic](https://polytechnic.purdue.edu/degrees)
- **Student organizations:** [BoilerLink](https://boilerlink.purdue.edu/organizations), Purdue's official directory, plus Purdue pages on Instagram, the [College of Science](https://www.purdue.edu/science/careers/build_professional_profile/purdue_science_student_orgs.html), [Mechanical Engineering](https://engineering.purdue.edu/ME/Undergraduate/StudentOrganizations), [Aeronautics and Astronautics](https://engineering.purdue.edu/AAE/academics/undergraduate/student-organizations) and [arts groups](https://admissions.purdue.edu/studentlife/arts.php)
- **Greek life and co-ops:** [IFC](https://purdue.edu/fscl/councils/ifc/chapters.html), [Panhellenic](https://www.purdue.edu/fscl/councils/pha/chapters.php), [NPHC](https://purdue.edu/fscl/councils/nphc/chapters.php), [MGC](https://www.purdue.edu/fscl/councils/mgc/chapters.html) and [cooperative houses](https://www.purdue.edu/fscl/councils/cooperatives/houses.php)
- **Sports:** [Purdue Olympians](https://purduesports.com/olympians), [NBA draft picks](https://purduesports.com/mens-basketball-nba-draft-picks), and Wikipedia on [NFL draft picks](https://en.wikipedia.org/wiki/List_of_Purdue_Boilermakers_in_the_NFL_draft), [football coaches](https://en.wikipedia.org/wiki/List_of_Purdue_Boilermakers_head_football_coaches) and [Purdue athletics](https://en.wikipedia.org/wiki/Purdue_Boilermakers)
- **People:** Wikipedia's lists of [alumni](https://en.wikipedia.org/wiki/List_of_Purdue_University_people), [faculty](https://en.wikipedia.org/wiki/List_of_Purdue_University_faculty) and [presidents](https://en.wikipedia.org/wiki/List_of_presidents_of_Purdue_University)
- **Bowls, quarterbacks and rosters:** [bowl games](https://en.wikipedia.org/wiki/List_of_Purdue_Boilermakers_bowl_games), [Cradle of Quarterbacks](https://purduesports.com/cradle-of-quarterbacks), [2026-27 basketball](https://en.wikipedia.org/wiki/2026%E2%80%9327_Purdue_Boilermakers_men%27s_basketball_team) and [2026 football](https://en.wikipedia.org/wiki/2026_Purdue_Boilermakers_football_team)
- **Lafayette and Indiana:** [Home of Purdue](https://www.homeofpurdue.com/things-to-do/attractions/), [cities](https://en.wikipedia.org/wiki/List_of_cities_in_Indiana), and famous Hoosiers from [Visit Indiana](https://visitindiana.in.gov/about-indiana/famous-hoosiers) and [Wikipedia](https://en.wikipedia.org/wiki/List_of_people_from_Indiana)
- **Local food:** a Google Maps check of the area, [Restaurantji](https://www.restaurantji.com/in/west-lafayette/), [Downtown West Lafayette](https://downtownwestlafayetteneighborhood.org/downtown-west-lafayette-s-ultimate-dining-guide-where-locals-love-to-eat-sip-and-savor/) and [L. N. Shah's guide](https://lnshah.com/purdue/2024/04/06/eating-out-restaurants/)

Courses, student apps, former Indiana teams, some apartments, streets, Big Ten cities and stadiums, most older basketball players and quarterbacks, much of what Indiana is known for, and some nicknames, building codes, closed restaurants and slang were added from general knowledge and still need a check by someone on campus.

The second batch was written from general knowledge, apart from the [2026 Indy 500](https://racer.com/2026/05/24/rosenqvist-storms-through-last-lap-shootout-to-claim-indy-500-glory) and [2026 Heisman](https://www.heisman.com/articles/ohio-state-wide-receiver-jeremiah-smith-wins-2026-heisman-trophy/) winners. Tests check the size of its short, fixed lists, such as moonwalkers and Greek letters.

Inspired by [Krillion](https://krillion.io). Fan-made, and not affiliated with or endorsed by Krillion or Purdue University.
