# Snowglobe

Everything about the snow on one ski mountain you pick, for the resorts of the United States and Canada. `SPEC.md` is the full design: read "Start here" first, then the section you are working on. If the code and the spec disagree, say so and fix the spec.

## Commands

| Command | Does |
|---|---|
| `npm install` | First step in a fresh clone |
| `npm run sample` | Loads 8 frozen sample resorts. Never overwrites real data |
| `npm run dev` | App at http://localhost:5173 |
| `npm test`, `npm run typecheck` | Run both before every commit |
| `npm run e2e` | Browser tests on the built app and the sample resorts |
| `npm run build` | Builds into `app/dist` |
| `npm run status` | Age of the data and calls used. Only means something on the owner's laptop |

## Never run in a cloud session

`npm run update`, `upload`, `season`, `prints`, `snow`, `geo`, `resorts`, `schedule` or `unschedule`.

They belong to the owner's laptop, which updates the data when the owner opens the project for the day. `upload` puts the website online from there. The weather service refuses shared cloud addresses, and the resort files are a download of about 300 MB, allowed once a day. In the cloud, use the sample resorts and the saved responses in `pipeline/fixtures/`.

## Data rules

1. Never show a snow number without its source (Reported, Station or Modeled) and its age.
2. Missing data is shown as missing. Never 0, never a guess.
3. Never mix sources in one figure. Modeled snow depth is not shown or published.
4. The browser never calls a weather service. The pipeline writes files and the app reads them.
5. Never scrape OnTheSnow or OpenSnow. Read a resort's own site only if it is on the allowed list in SPEC.md 4.5.1, and follow the rules there.
6. Values are metric inside the code (cm, m, °C, km/h). Convert only at the edges, with `packages/shared/src/units.ts`.
7. New snow is never "depth now minus depth before", because snow settles.
8. Never change a slug in `pipeline/data/slugs.json`: they are public addresses. Never use OpenSkiMap's `id` as a key: it changes with every build.
9. Never delete or edit `pipeline/state/`. It holds the snow history, exists only on the laptop and cannot be downloaded again.
10. Tests use fixtures, never the network.

## Working here

- Work on a branch. Ask the owner before opening or merging a pull request.
- The app is being rebuilt around one pinned resort. SPEC.md section 14 has what was agreed, the look and how to go live, and wins over older sections.
- `app/parked` is the old globe. It is type-checked and tested but not built. Don't delete it.
- Build from SPEC.md section 13 only when the owner names the item.
- The site is online with GitHub Pages (SPEC.md 5.6). This repository is public, so everything pushed here can be read by anyone at once. No personal details, laptop paths or keys, in files or commit messages.
- The history was restarted on 2026-12-27. Never push from a clone made before 19:10 UTC that day; make a fresh one.
- Addresses in the app go through `app/src/lib/base.ts`, because the site lives under `/snowglobe/`.
- When something is built or decided, update SPEC.md in the same change.
