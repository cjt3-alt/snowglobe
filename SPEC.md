# Snowglobe: build spec

A globe of the world's ski resorts. Spin it, search it, fly into a mountain in 3D, and see what the snow is doing: base depth, last 24/48/72 hours, and the forecast.

Written for Claude Code. "Snowglobe" is a working title. Facts marked **[tested]** were checked against the live source on 2026-12-22. Anything marked **[verify]** needs a check before you rely on it. **[built]** marks findings from building M0 and M1 on 2026-12-22.

---

## Start here (updated 2026-12-27)

**The app is being rebuilt around one pinned mountain: read section 14 first.** Sections 2, 7 and the app part of 5.4 describe the globe, which is parked in `app/parked`.

**Where it stands:** the app works on the owner's PC. M0 to M3 are done, M4 is built and its three-day check is due, M5 is merged into `main`. When this was last checked (2026-12-23), M5 had not been tried with live data or on a phone. Five pull requests are merged and no branch on GitHub from before 2026-12-27 has unmerged work.

| Milestone | Status |
|---|---|
| M0 Data | Done |
| M1 Globe | Done, not yet tried on a real phone |
| M2 Search and flight | Done, not yet tried on a real phone |
| M3 Snow panel | Done. Stake redrawn and merged 2026-12-23 (7.4) |
| M4 Automatic updates | Ran hourly from 2026-12-23. Off since 2026-12-27: the owner has it run once on days the project is opened (5.5) |
| M5 Finish | **Built and merged 2026-12-23. Not yet tried with live data or on a phone.** It has: phone sheet fix, favorites, "Most new snow" list, shake, falling snow, about page, accessibility and speed pass, end-to-end test, side-by-side compare. Installable app dropped |

### Next steps, in order
1. **Judge M4, on the laptop.** Make sure it runs from `main`, then look at `npm run status` and `pipeline/out/runs.jsonl`: did the updates run three days unattended inside the call budget, and is daily history being saved?
2. ~~Redesign the snow stake (7.4).~~ Done and merged into `main` 2026-12-23.
3. ~~Look at the phone sheet.~~ Done, see the build log.
4. **Try it on a real phone:** globe smoothness, tapping dots, dragging the sheet.
5. **Try M5** on the laptop with live data: favorites, "Most new snow" list, shake, falling snow, about page and compare. See "Not tested in the cloud" below.
6. **Choose from the proposals in section 13.**
7. **After a few weeks:** decide on modeled depth from `pipeline/out/depth-comparison.jsonl` (section 12).

**Online since 2026-12-27** at https://cjt3-alt.github.io/snowglobe/, with GitHub Pages in place of the tabled Cloudflare plan. The laptop uploads it after each update (5.6). The repository is public.

**Being rebuilt since 2026-12-27** around one pinned resort, for North America. Section 14 has what was agreed and where it stands. It wins where older sections differ.

### Waiting for the owner
Nothing right now.

### Not tested in the cloud
The cloud machine has no graphics card and is not a phone. Map tiles were blocked while this was built; the owner allowed them at the end, so the globe, the list highlight, shake and falling snow got one look over the real map. These still need the laptop and a phone:
- Smoothness: the 50 frames a second goal, and whether the snow and the shake slow a phone down.
- Real touch: dragging the sheet, tapping dots, and phone shake on an iPhone and an Android phone.
- A real screen reader. Only automatic checks and keyboard use were tested.
- Safari and Firefox. Only Chromium was used.
- The snow list, search and Shake with all 3,801 real resorts. The samples have 8.

### Running it
Run these in the project folder. On the owner's laptop, its path is in their own copy of this file:

| Command | Does |
|---|---|
| `npm run dev` | Opens the app at http://localhost:5173 |
| `npm run status` | Age of the data, calls used, recent problems |
| `npm run update` | Refreshes whatever is due now |
| `npm run upload` | Laptop only. Puts the site online, and from then on every `update` does too. `npm run upload -- --off` stops that (5.6) |
| `npm run schedule` / `npm run unschedule` | Turns the hourly updates on or off |
| `npm run season` | Laptop only, once. Fills the season's missing days from November 1 for the US and Canada (14.3) |
| `npm run sample` | In a fresh clone without data: loads 8 sample resorts, frozen on 2026-12-23. Never overwrites real data |
| `npm test` and `npm run typecheck` | Checks the code |
| `npm run build` | Builds the app into `app/dist` |
| `npm run resorts` / `geo` / `snow` | Single pipeline steps, laptop only. `update` runs them when due |
| `npm run e2e` | Clicks through the built app in a browser, on the sample resorts. On Windows it uses the installed Edge (not tried yet) |

**Working in the cloud:** the code is in a public GitHub repository. A cloud session uses `npm install`, `npm run sample`, `npm run dev`. Never run `update`, `upload`, `season`, `snow`, `geo`, `resorts` or `schedule` there: the weather service refuses shared cloud addresses, the resort files are a download of about 300 MB, allowed once a day, and the owner's laptop does that job. The short rules for any session are in `CLAUDE.md`.

### Build log
- **Dec 22, M0.** Built the list of 3,801 resorts with permanent addresses, worldwide snow estimates and 108 matches to real snow sensors. Compared Alta and Snowbird with their own sites: sensors were close but low, and the weather model caught about a quarter of Alta's storm.
- **Dec 22, M1.** Painted globe with every resort colored by snowfall over 24, 48 or 72 hours or the next 72, a legend, hover cards, inches or cm.
- **Dec 23, M2.** Search, the flight into a 3D mountain with runs and lifts, a web address per resort, and Back.
- **Dec 23, decision.** Modeled snow depth was typically off by about half, so it is hidden unless a sensor backs it.
- **Dec 23, M3.** Snow stake, past 3 days and next 7, conditions, freezing level, mountain facts, sources, draggable phone sheet. Compared with live resort pages: Mammoth and Niseko matched, St. Anton was far too low.
- **Dec 23, M4.** Hourly Windows task that refreshes only what is due, counts every weather call, keeps the last good data on failure and catches up after sleep. The first live run found that Scandinavian forecasts have no freezing level, which is now handled. 65 tests pass.
- **Dec 23, daily history (A3).** Every update now saves finished days for each resort. Nothing in the app shows it yet.
- **Dec 23, decisions.** Updates run on this PC for now. The installable app is out. The stake gets a more realistic drawing.
- **Dec 23, phone sheet fixed.** The blank area was real: the page behind the sheet was about 15,000 px tall, hidden but still scrollable, so a script could slide the whole app up. Wheel scrolling, tabbing and focus did not trigger it in Chromium, but other things that scroll to an item, such as find-in-page, might have. Now nothing outside the panel can scroll. Tabbing into a lowered sheet also opens it to half, so the focused link is visible.
- **Dec 23, favorites.** A star button in the resort panel. Favorites are kept in this browser under the resort's stable key, and come first in the search box before you type. Search rows now also show how old each reading is.
- **Dec 23, "Most new snow" list.** The top 20 for the chosen time window, everywhere or in one country or region. Every row has its source and age. Pointing at a row rings its dot in red. On a wide screen it sits at the right; on a phone it opens from a button in the legend.
- **Dec 23, shake.** The Shake button stirs up snow inside the globe, then flies to a random resort with 6 in or more in the last 72 hours, or one of the top 20 if there is none. On a phone, "Use phone shake" is a separate button, so an iPhone only asks for permission after that tap. Tested with made-up motion readings, **not with a real phone in hand.**
- **Dec 23, falling snow.** Light snow drifts over the mountain when the latest weather there says it is snowing, and the panel says "Snowing at the summit" (or mid-mountain) so the reason is visible. Checked with St. Anton (snowing) and Niseko (cloudy, no flakes).
- **Dec 23, about page.** At `/about`, linked from the legend and from the sources in every resort panel. Explains Reported, Station and Modeled in plain words, why most resorts show no depth, how fresh the numbers are, credits, the safety line and what is stored in the browser.
- **Dec 23, accessibility and speed.** Results and what is left are at the end of section 8. Fixed: closing a resort returns the focus to the row you came from, a phone keyboard no longer pops up on Back, the legend no longer covers the search box on a sideways phone, the title fits 320 px screens, green run names are darker, and a resort's own dot no longer covers its runs. Loading is about a quarter faster.
- **Dec 23, end-to-end test.** `npm run e2e` opens the built app in a real browser at desktop and phone size, searches "alta", presses Enter, checks the depth and its source, and goes back. It also checks favorites, the blank-sheet fault, and that no weather service is called. All of it passes in the cloud.
- **Dec 23, looked at over the real map.** That showed one fault, now fixed and tested: pointing at a list row with the mouse did not ring its dot.
- **Dec 23, compare two resorts.** "Compare" beside the local time in a resort panel, then pick the second one. Same numbers, side by side, each with its source and age.
- **Dec 23, stake redesign.** Two drawings now: a storm table where only new snow is known, and a tall ground stake where a sensor gives the depth. Numbers are painted on the board, and the snow has a cut side showing the last three days. Checked in inches and cm at desktop and phone width. 71 tests pass.
- **Dec 23, taller ground stake.** More board above the snow, and a cutaway down to the ground. Also fixed: a depth like "127 cm" broke onto two lines above the stake. The storm table is unchanged. 72 tests pass.
- **Dec 23, first screen (proposals B1, A2 and B5).** The resort panel opens with a one-sentence answer, new snow leads when there is some, and conditions, mountain facts and sources are folded below. See 2.3. Merged into `main`.
- **Dec 23, small fixes (section 13 C).** Clearer day labels, shorter station names, plainer freezing level, a plain zero and a shorter phone legend.
- **Dec 23, my mountain (A1).** Mark one favorite and the app opens there. See 2.3. Merged into `main`. 93 tests pass.
- **Dec 27, spec corrected.** Checked against `main` and the five merged pull requests. Added `CLAUDE.md`. No app or pipeline code changed.
- **Dec 27, when it snows (A6).** See 2.3 and 5.3. Alta's sample blocks come from the saved real download; the other seven samples have none, which is how an older file looks. Not yet seen with live data.
- **Dec 27, ready for GitHub Pages.** The app works under `/snowglobe/`, and `npm run upload` builds and uploads it (5.6). The late-data banner now waits 26 h, and the about page says once a day, because updates run once a day. The about page also links the weather data's license and says who can see a visitor's internet address. 113 tests pass, and the browser test also runs on a copy served the way GitHub does. The first upload with real data followed the same day, with 3,808 resorts. 10 new resort addresses were added to `slugs.json`.
- **Dec 27, My mountain and first visit.** Built on a branch (14.4 to 14.6). The hour-by-hour view is tested on one saved morning at Alta, not yet on live data.
- **Dec 27, data for the rebuild.** Overnight snow, an hour-by-hour view, season history, three heights and a switch to North America (14). The switch is off, so the live site is unchanged. Tested on saved downloads, not yet with live data.

---

## 0. How to use this spec

- Build one milestone at a time (section 11). Stop at each "Done when" and show it running before starting the next.
- Four rules override everything else:
  1. **Never show a snow number without its source and age.** See section 3.
  2. **Never scrape OnTheSnow or OpenSnow. Read a resort's own website only if it is on the allowed list in 4.5.1.** Otherwise use the licensed route in 4.5 or leave the field empty.
  3. **The browser never calls a weather API.** Scheduled scripts fetch data and write files. The browser reads files.
  4. **Missing data is shown as missing.** Never fill it with 0 or a guess.
- If a source behaves differently from this spec, trust the source, tell me, and update this file.

---

## 1. Product

**User:** someone who skis and is asking "where is it good right now?" or "how is my mountain doing?"

**The goal, in the owner's words (2026-12-23):** "an aesthetically beautiful and useful app for someone who wants updates on snow conditions at a specific ski resort". Ideas for getting closer to it are in section 13.

**The three things it must do well**
1. Show at a glance where on Earth it has snowed in the last 72 hours.
2. Get from typing "alta" to looking at Alta in 3D in under 5 seconds.
3. Give a trustworthy snow picture of one resort on one screen.

**In v1:** globe, search, resort view with 3D terrain, runs and lifts, snow panel, "most new snow" list, favorites saved on the device, inches/cm toggle, shareable URLs.

**Not in v1:** accounts, native apps, lift ticket prices, trip booking, user reports, avalanche forecasts, push alerts.

**Website, not native app.** MapLibre's globe works on the web but not in MapLibre Native, so a native build would lose the core idea. Make it responsive. **An installable app (PWA) is out for now (decided 2026-12-23).**

---

## 2. Screens and behavior

### 2.1 Globe (home, `/`)
- Opens centered on the user's hemisphere by time zone (no location prompt), rotating slowly. Rotation stops permanently on first interaction.
- One dot per resort. **Color = snow in the last 72 h. Size = resort size (lift count).**
- Low zoom shows only tier 1 resorts (section 5.3). Tier 2 appears from about zoom 4, tier 3 from about zoom 6.
- Do not use numbered cluster bubbles; they hide the snow pattern. Thin the dots by tier instead.
- Hover (desktop) or first tap (mobile): name, region, 72 h total, source label. Click or second tap: fly in.
- Window control: `24h | 48h | 72h | Next 3 days`. Recolors dots without refetching.
- "Most new snow" list: top 20 for the selected window, filterable by country/region. Hovering a row highlights its dot.
  - **[built]** Always open from 1,000 px wide. Below that a button in the legend opens it as the bottom sheet. Resorts with no reading are left out, and an empty list says whether there was no snow or no reading. A highlighted dot shows even when its tier is hidden at that zoom, but a resort on the far side of the globe stays out of sight.

### 2.2 Search
- Opens with `/` or `Cmd/Ctrl+K`, or a tap on the search field.
- Entirely client-side over `resorts.json`. Matches name, region and country; tolerates typos and missing accents ("chamonix", "niseko", "st anton").
- Rank: exact core name (ignoring words like "ski area"), exact prefix, then resort size, then fuzzy score. Without the first rule "alta" opens Alta Badia in Italy, which has 59 lifts to Alta's 11 **[built]**. Favorites first when the query is empty, in the order they were added, then the 8 with the most new snow **[built]**.
- Each row: name, region, 72 h total with its source and age. Arrow keys and Enter work. Results are a proper ARIA combobox.

### 2.3 Resort (`/r/:slug`)
- Camera flies from space to the mountain: about 3.5 s, ending near pitch 60, bearing facing the slope (see 6.4).
- Runs drawn in the local difficulty colors, lifts as lines with end markers, names at close zoom.
- Snow panel: right side on desktop (about 400 px), draggable bottom sheet on mobile (peek / half / full). Only the panel's own content scrolls: the page uses `overflow: clip`, because `hidden` can still be scrolled by a script **[built]**.

**Snow panel, top to bottom**
1. Name, region, local time, favorite button **[built]**: beside "Back to the globe", so it stays in reach when the phone sheet is lowered. A favorite can be made **my mountain**: a fresh visit to `/` then opens there, with the globe one step back. Links to other pages, and reloading the globe, stay where they are. It is saved in this browser as a stable key, comes first in search, and is cleared when the star is taken away **[built]**.
2. **The answer, in one sentence**, built only from the numbers: "16 in of new snow in 3 days. No snow until Friday, then about 6 in by Sunday." The line under it says which part is sensor and which is modeled. It says "no snow" and not "dry", because the forecast files hold no rain. A day counts as snowy from 1 cm; below that it is "little or no snow". It stops at the first day with no forecast (`app/src/lib/answer.ts`) **[built]**.
3. **The big number.** With 1 in (2.54 cm) or more in 72 h, new snow leads and depth is second. Otherwise depth leads. Where there is no depth, new snow always leads. Each has its own source label **[built]**.
4. **Snow stake** (section 7.4): depth plus 24/48/72 h.
5. Past 3 days and next 7 days as one continuous bar strip, with "now" marked. Past solid, forecast hatched.
   - Below it, **"When it snows"**: the next 48 hours in 4-hour blocks of local time, with snow, temperature, wind and strongest gusts at mid-mountain, always modeled. A sentence says how much, until when, and in which hours most of it falls (the shortest stretch with at least 60%). The first block is the one we are in, so it can include hours that have passed. A missing value shows "n/a", and with any snow value missing there is no total. A file without blocks, or with only old ones, says so (`app/src/lib/times.ts`) **[built]**.
6. Links: official website. Always include "Check the resort's own report before you travel."
7. Folded, each with one line saying what is inside. "Snowing at the summit" stays visible there, because it explains the falling snow:
   - Summit and mid-mountain conditions: temperature, wind, gusts, freezing level against the resort's own elevation range.
   - Mountain facts: vertical, summit and low elevation, lift count, run kilometers by difficulty.
   - Sources, with the time each was updated.

### 2.4 States to design
- Loading: the globe renders at once; dots fade in when the snow data arrives.
- Weather older than 26 h (updates run about once a day since 2026-12-27, so this means one was missed): banner "Snow data last updated [time]".
- No snow data for a resort: hollow dot, panel says "No snow reading for this resort yet".
- Off-season hemisphere: show the resort normally with "Likely closed for the season" only when a real source says closed. Do not infer it.
- WebGL2 unavailable: render the list, search and snow panel without a map.

### 2.5 Compare (`/compare/:slug/:slug`) [built]
- Opened from a resort panel. The second resort is picked with the same search. The address can be shared.
- Depth, new snow, forecast, temperature, wind, summit, vertical, lifts and run length, side by side, on one page over the map.
- No winner is marked. When one number is from a station and the other is modeled, a line says the difference may come from the method.

---

## 3. The data honesty model (read before building anything)

There is no free, worldwide, legal feed of what resorts report. So the app has three kinds of number, and they must never be blended:

| Label in UI | Meaning | Source | Coverage |
|---|---|---|---|
| **Reported** | The resort's own published figure | Licensed API (4.5), or an allowed resort's own site (4.5.1) | None yet |
| **Station** | Physical sensor near the resort | SNOTEL (4.3) | Western US |
| **Modeled** | Weather model estimate | Open-Meteo (4.2) | Worldwide |

**Display rules**
- Pick the best available per field: Reported, then Station, then Modeled. Show the label beside the number, always.
- Call it **"Snow depth"** for Station and Modeled. Reserve **"Base depth"** for Reported. A sensor in a meadow and a groomed base with snowmaking are different things.
- **Decided 2026-12-23: modeled depth is not shown or published.** Where no sensor or resort report exists the panel says "no reliable snow depth". The rest of this bullet applies only if that is reversed after the M4 comparison.
- Modeled depth is the weakest number in the app: model grid cells are kilometers wide and ignore snowmaking and grooming. Round it (nearest 5 in / 10 cm) and prefix with `~`.
- Station rows name the station, distance, and elevation: "Atwater station, 8,750 ft, 0.4 mi away".
- Never compute 72 h snowfall as `depth now − depth 72 h ago`. Snow settles, so that undercounts (see 4.3).

```ts
type SourceKind = 'reported' | 'station' | 'modeled';

interface Reading {
  value: number | null;      // always metric internally: cm, m, °C, km/h
  kind: SourceKind;
  sourceName: string;        // "Open-Meteo", "SNOTEL 1308 Atwater"
  observedAt: string;        // ISO 8601 UTC
  elevationM?: number;
  note?: string;
}
```

---

## 4. Data sources

### 4.1 Resorts, runs, lifts: OpenSkiData (the OpenSkiMap dataset)

Daily rebuild from OpenStreetMap and Skimap.org. Page: https://openskidata.org

| File | URL | Size [tested] |
|---|---|---|
| Ski areas | `https://tiles.openskimap.org/geojson/ski_areas.geojson` | 21 MB |
| Runs | `https://tiles.openskimap.org/geojson/runs.geojson` | 872 MB |
| Lifts | `https://tiles.openskimap.org/geojson/lifts.geojson` | 128 MB |
| Build info | `https://tiles.openskimap.org/metadata.json` | tiny |

**Rules from the publisher**
- Automated downloads at most once per day. Check `metadata.json` first. Weekly is plenty here.
- **Do not use their hosted vector tiles.** Host your own output.
- The schema can change. Validate with Zod and fail loudly. TypeScript types: npm `openskidata-format` (16.1.0 matches the current data).
- Free to use, including commercially. ODbL applies: if you redistribute a modified database, share it under ODbL. Attribution in section 10.

**What is in it [tested]**
- 12,394 ski areas in total; 4,780 are named, operating and downhill.
- **3,801** remain after requiring at least 1 lift and 50 m of vertical. That is the v1 set.
- Largest countries in the set: US 445, Japan 444, Austria 287, Switzerland 285, Germany 232, Italy 231, Czechia 231, France 228, Canada 200.
- Those resorts link to about 101,000 downhill run segments and 24,000 lifts.

**Traps**
- **The `id` field is a hash that changes between builds.** Do not key on it. Build your own stable key: OSM source id (`way/531009607`), falling back to Skimap id. 476 of the 3,801 have no OSM id.
- Geometry can be Point, Polygon or MultiPolygon. Compute a center for all three.
- `runs.geojson` is too big for `JSON.parse`. It holds one feature per line, with key order varying: stream it line by line and parse each line. Commas sit on lines of their own **[built]**.
- `skiAreas[].properties.id` on runs and lifts is that same per-build hash, so **ski areas, runs and lifts must come from one build** **[built]**. The pipeline refuses to mix them.
- A run can belong to several resorts (`properties.skiAreas[]`). Copy it to each.
- Runs are segments. One named trail can be several features; dedupe labels by name.
- Neighboring or linked areas appear both singly and merged (for example the Alta Badia / Sella Ronda region). Keep an `overrides.json` for renames, merges and exclusions.
- Elevations are meters. Coordinates carry a third (elevation) value; drop it before shipping.

### 4.2 Snowfall, depth and forecast, worldwide: Open-Meteo

```
GET https://api.open-meteo.com/v1/forecast
  ?latitude=40.5884,40.5884
  &longitude=-111.6386,-111.6386
  &elevation=2909,3217
  &hourly=snowfall,snow_depth,temperature_2m,wind_speed_10m,wind_gusts_10m,freezing_level_height,weather_code
  &past_days=3&forecast_days=8
  &timezone=UTC
```

- `forecast_days=8`, because 7 UTC days fall short of 7 local days in the Americas **[built]**.
- Some regional models lack a variable. In Scandinavia `freezing_level_height` comes back all null with the unit `"undefined"`. Accept that only when every value is null **[built]**.
- Comma-separated coordinates return an **array** of results; a single coordinate returns an **object**. Handle both.
- `snowfall` is cm in the preceding hour. **`snow_depth` is meters.** Convert to cm at the boundary.
- `elevation` adjusts the reading to a height. It also **picks a different grid cell** whose terrain is closer to that height, so it changes snowfall and depth too. Alta at 2,909 m and 3,217 m came back from two cells about 4 km apart, with 13.4 and 14.2 cm in 72 h **[built]**.
- Last 72 h = sum of the 72 hourly `snowfall` values ending at the last completed hour. Do not use daily sums; they follow calendar days. Same method for 24 and 48.
- If any hour in the window is null, record how many. Return null if more than 10% are missing.

**Limits (free tier): non-commercial only; 600 calls/min, 5,000/hour, 10,000/day, 300,000/month.** More than 10 variables or more than 2 weeks counts as extra calls; the request above stays under both. The pricing page does not say how multi-location requests count, so **budget each location as one call**.

**Refresh plan that fits**

| Tier | Resorts | Elevations | Runs/day | Calls/day |
|---|---|---|---|---|
| 1 (10+ lifts) | 622 | mid + summit | 2 | 2,488 |
| 2 (3 to 9 lifts) | 1,891 | mid | 2 | 3,782 |
| 3 (1 to 2 lifts) | 1,288 | mid | 1 | 1,288 |
| **Total** | **3,801** | | | **7,558** |

About 227,000 a month. Send 50 locations per request and cap at 400 locations a minute.

> **Hosting trap [tested].** The free limit appears to be counted by IP address. My first ever request, from a shared cloud server, was refused with "Daily API request limit exceeded". GitHub Actions, Vercel and Cloudflare Workers also share IPs, so expect the same. Run the weather job from a machine with its own IP (your laptop for development, a small VPS in production) or use a paid plan.
>
> **[built]** From a home connection the request works. The real response is saved in `pipeline/fixtures/openmeteo-alta-multi.json`.

**If this ever earns money** (ads, subscriptions, affiliate links), a paid Open-Meteo plan is required. Keep the host and key in environment variables so it is a config change.

### 4.3 Real sensors, western US: SNOTEL via the NRCS AWDB API

US government data, no key needed **[tested]**.

```
# all active stations with snow depth (919)
GET https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/stations
    ?stationTriplets=*:*:SNTL&elements=SNWD&activeOnly=true

# readings; duration can be HOURLY or DAILY
GET https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data
    ?stationTriplets=1308:UT:SNTL,766:UT:SNTL
    &elements=SNWD,WTEQ&duration=DAILY
    &beginDate=2026-12-18&endDate=2026-12-22
```

- `SNWD` = snow depth, `WTEQ` = snow water equivalent, both in **inches**. Station `elevation` is in **feet**. Convert both.
- Response shape: `[{ stationTriplet, data: [{ stationElement, values: [{ date, value }] }] }]`.
- Timestamps use each station's `dataTimeZone` offset, not UTC.
- Hourly values are not quality controlled and jitter (a live sample read 42, 41, 42, 42, 42). Use the median of the last 3 hours, and reject jumps over 60 cm in an hour.
- Batch about 50 stations per request, refresh every 3 hours.
- **A DAILY value for date D is the reading at the end of D**, and today has none **[built]**. During a storm it can be 24 h behind: Atwater read 42 in daily while the live sensor read 50. Use HOURLY for everything shown.
- **Raw hourly `WTEQ` has false jumps at midnight** (8.8, then 9.8, then 8.8), because that one reading is quality controlled **[built]**. The 3-hour median removes them.

**Matching stations to resorts:** nearest station within 10 km whose elevation is between the resort's low point minus 150 m and summit plus 150 m. That covers **110 of 183** western US resorts [tested]. Save the match in a reviewable file and allow overrides: a close station can still be on the wrong side of a ridge.

**New snow from a station:** sum only the positive day-to-day increases in depth over the window. Step back 24 h at a time from the latest hourly reading, so the windows match "last 24/48/72 h". Label it "Station estimate"; settling makes it run low. When `WTEQ` rises but depth does not, trust that snow fell and add a note.

**Example [tested]:** Snowbird station 766 read 35, 33, 28, 32 in for Dec 18 to 21. Net change is −3 in, although at least 4 in fell. This is why the rule in section 3 exists. Use it as a unit test.

### 4.4 Snow on the ground, seen from space: NASA GIBS

Optional overlay for low zoom. No key **[tested]**.

```
https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_NDSI_Snow_Cover/default/{YYYY-MM-DD}/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png
```

- Tile order is `z/y/x`. Maximum zoom 8. Use yesterday's date (UTC); today is incomplete.
- Clouds and polar night leave gaps. Caption it "Satellite snow cover, gaps are cloud".
- `MODIS_Terra_NDSI_Snow_Cover` and `VIIRS_SNPP_NDSI_Snow_Cover` returned 404 for current dates. Use the NOAA-20 or NOAA-21 layer.

### 4.5 Resort-reported base depth, lifts and trails open: license needed

The real "base depth" and "lifts open" figures come from these. **Build the adapter and leave it switched off.**

| Provider | Provides | Access |
|---|---|---|
| OnTheSnow / Mountain News partner API | Base/mid/summit depth, 7 days of snowfall (cm), lifts, runs, status, webcams. 50 resorts per call, 5,000 requests/day by default | Contact sales |
| OpenSnow API | Base depth, 24 h snow, lifts and runs open, forecasts | Commercial partners only, custom quote, "Powered by OpenSnow" required |

Docs: https://partner.docs.onthesnow.com and https://opensnow.com/api/

`liftie` (open source, about 200 resorts) reads lift status by scraping resort sites, and its public site blocked an automated request. Do not depend on it.

```ts
interface ReportedProvider {
  name: string;
  fetchReports(resortKeys: string[]): Promise<Map<string, ReportedSnow>>;
}
```
Ship `NullReportedProvider`. A real one should slot in with no UI changes.

#### 4.5.1 Reading a resort's own website

**Decided by the owner 2026-12-27:** we may read a resort's status page if the resort permits it, or if no website terms could be found for it. Before that, the rule was never to scrape a resort site. 27 resorts in the US and Canada were checked that day. No stated terms is not the same as permission, so a resort may still object.

| Status | Resorts |
|---|---|
| **Allowed:** no terms found | Revelstoke, Banff Sunshine, Telluride, Mt. Hood Meadows, Lake Louise, Jay Peak, SilverStar |
| **Allowed once its linked copyright PDF is read** and found not to forbid it | Taos |
| **Not allowed without permission:** its site refused our reader with HTTP 403 on the first visit, 2026-12-27 | Whiteface |
| **Not allowed:** its robots.txt shuts out about 80 named bots | Mad River Glen |
| **Not allowed:** mentions terms that could not be found | Sun Valley |
| **Not allowed without written permission:** the terms forbid it | Vail Resorts, Alterra and Boyne resorts, Killington, Jackson Hole, Alta, Aspen Snowmass, Sun Peaks |
| **Not allowed without written permission:** they advertise a feed to AI agents, but POWDR's terms bar automated access and reuse | POWDR resorts: Copper, Snowbird, Mt. Bachelor, Eldora |
| **Not allowed until checked** | Every other resort |

Rules for a reader:
- **Check first.** Before building one, look again for terms and read robots.txt. Check both again each season. If terms that forbid it appear, or the resort asks us to stop, turn the reader off and go back to a link.
- **Facts only:** lift and trail names, open or closed, groomed, counts and times. Never copy photos, maps, logos or written reports.
- **Read lightly.** Only the public status page, no more often than the page changes, and slower if robots.txt asks for a delay. Never get around a login, a block or bot protection, and never call a hidden or undocumented endpoint.
- **A refusal is a no.** HTTP 401, 403, 429 or 451 means the site is left alone for the rest of that day. If it refuses again the next day, take it off the list and keep the link. Never try again under another name or as a browser.
- **Label it Reported,** name the resort, link to its page and show the page's own update time. If the page gives none, say when we read it and that the resort shows no update time.
- **Fail to missing.** If the page changes, or a count does not add up, show nothing and link to the resort. Never show a closed lift as open.
- The pipeline does the reading, never the browser. Tests use saved pages.

**Built 2026-12-27: Revelstoke** (`pipeline/sources/resortSites.ts`). Its site answered the first real run that day. The pipeline calls itself `ski-status-reader/1.0`. A Whiteface reader is built too but paused: a plain request for the public page got HTTP 403, and we found no fault in the request.
- **When:** `npm run update` reads each page at most once an hour from 5 am to 6 pm resort time, or once if that day has not been tried yet. Not from June to October. One request, no retries.
- **Where it goes:** `open` in `detail/{slug}.json`, an `OpenReport` (`packages/shared/src/open.ts`). Null or missing means link only. The app must pass it through `openToday`, which drops a report that is not about today or was not read today, resort time.
- **When it fails:** a page that cannot be understood, or refuses us, clears the report. After a network error the last one stays, with its own time, until its day ends. Either way the run records it as `pageErrors`, which `npm run status` lists. It does not make the update count as failed.
- **Whiteface (paused):** open lifts and open trails must match the counts at the top of the page, and so must the number of lifts. The page counts the scenic gondola ride as an open lift beside the gondola itself. We count that gondola once, so we can say 6 of 11 where the page says 7 of 11. Its list has 100 trails and its headline says 97; the total shown is the page's. Terrain parks are left out, because they repeat trails.
- **Revelstoke:** the page lists sections of runs, so one run can appear in several, and three chairs but not the gondola. Totals are therefore null. "Marginal" counts as open and keeps its own status. The update time has no time zone, so it is passed on as written **[verify]** which zone it is.
- **Terms checked again before building:** Whiteface's only policy is a privacy policy, a PDF that sets no rule on using the site's content. Revelstoke's "Privacy & Terms of Use" link opens a privacy policy with no terms of use in it. Neither robots.txt closes the page. Next check: autumn 2027.

### 4.6 Map layers

| Layer | Source | Notes |
|---|---|---|
| Terrain and hillshade | `https://tiles.mapterhorn.com/tilejson.json` | Free, no key. Terrarium encoding, 512 px. The TileJSON has no `maxzoom`, so set it: 12 worldwide. z13 and z14 also exist at Vail [tested] |
| Water, borders, place names | `https://tiles.openfreemap.org/planet` | Free, no key, OpenStreetMap data |
| Satellite (optional toggle) | `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg` | 2016 mosaic, CC BY 4.0, commercial use allowed. Later years (`s2cloudless-2024_3857`) are non-commercial only |

These are volunteer or shared services. Fine for launch; plan to self-host (PMTiles on object storage) if traffic grows.

---

## 5. Architecture

### 5.1 Shape
```
 scheduled scripts (Node)                static files              browser
 ┌───────────────────────┐
 │ weekly:  resorts      │──► resorts.json, geo/{slug}.json ─┐
 │ 2x/day:  weather      │──► snow.json, detail/{slug}.json ─┼─► Vite + React + MapLibre
 │ every 3h: stations    │──► merged into the same files ────┘
 └───────────────────────┘
```
No database server and no backend API in v1. Scripts keep state in one local SQLite file and publish JSON. It is cheap, fast and hard to break.

### 5.2 Stack
- **Vite, React 19, TypeScript (strict)**, single-page app.
- **MapLibre GL JS 6.x** used directly through one small wrapper. Skip `react-map-gl`; it adds risk against v6 for little gain.
- **MiniSearch** for search, **Zustand** for UI state, **Zod** at every data boundary, **Vitest** and **Playwright** for tests.
- Plain CSS with custom properties. No component library; it would fight the design.
- Hosting: GitHub Pages, fed from the owner's laptop (5.6). The weather job runs there because it needs its own IP (4.2).

**MapLibre v6 differs from most examples online:**
- ESM only, no default export: `import { Map, setWorkerUrl } from 'maplibre-gl'`.
- WebGL2 is required.
- Vite needs the worker set once:
```ts
import { Map, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
setWorkerUrl(workerUrl);
```

### 5.3 Published files

**`resorts.json`**: everything the globe and search need. Trimmed to name, position, elevations, lift count and region it is about 345 KB, 125 KB gzipped [tested].
```ts
interface ResortIndex {
  key: string;            // "way/531009607", stable
  slug: string;           // "vail-us-co"
  name: string;
  alt?: string;           // full mapped name, when it adds a local script or second name
  center: [lng: number, lat: number];
  country: string;        // "US"
  region: string | null;  // "Colorado"
  locality: string | null; // nearest town
  minM: number; maxM: number;
  lifts: number;
  tier: 1 | 2 | 3;        // 10+ lifts | 3 to 9 | 1 to 2
}
```

**`snow.json`**: small, refreshed often, keyed by resort. Includes `generatedAt`.
```ts
interface SnowSummary {
  key: string;
  new24: Reading; new48: Reading; new72: Reading;
  next72: Reading;
  depth: Reading;
}
```

**`detail/{slug}.json`**: loaded on open. The same summary as the globe, forecast for 7 local calendar days, mid conditions, summit conditions (tier 1 only), time zone and station details. `forecast.blocks` holds about 76 hours in blocks cut at 0, 4, 8, 12, 16 and 20 local time, so a day-old file still covers the next 48. It is optional, because older files and saved weather lack it; each resort gets it at its next weather refresh **[built]**. Resort facts (run length by difficulty, website) are in `geo/{slug}.json`, which changes weekly. The hourly past is not shipped, because the strip uses the same 24/48/72 h layers as the stake **[built]**.

**`geo/{slug}.json`**: runs and lifts for one resort with only name, ref, difficulty and lift type. Vail, one of the largest, is 236 KB raw and 60 KB gzipped [tested], so no tile server is needed. After simplifying lines to 2 m it is 108 KB raw and 23 KB gzipped; all 3,801 files total 39 MB and the largest (Dolomiti Superski) is 774 KB raw **[built]**.

**Slugs** are `name-country-region`, ASCII-folded. Resolve collisions with the locality name. **Once published, never change a slug**: store them in a committed `slugs.json`.

Write files to a temporary name and then swap, so readers never see half a file. If a run fails or covers under 90% of resorts, keep the previous file.

### 5.4 Repo layout
```
/app
  src/map/        createMap.ts style.ts camera.ts flight.ts dots.ts resort.ts
  src/features/   about/ compare/ globe/ leaderboard/ resort/ search/ shake/
  src/components/ SnowStake.tsx SnowStrip.tsx SourceLabel.tsx Page.tsx AboutLink.tsx
  src/lib/        data.ts answer.ts favorites.ts search.ts stake.ts format.ts, others
  src/            App.tsx router.ts store.ts styles.css
  e2e/            alta.e2e.ts
  sample-data/    8 resorts in the US and Canada, frozen 2026-12-27, with their pictures
  public/data/    what the app reads (not in git)
/packages/shared  Zod schemas, types, unit conversion (units.ts)
/pipeline
  cli.ts schedule.ts state.ts http.ts
  sources/    openskidata.ts openmeteo.ts snotel.ts reported.ts
  steps/      update.ts due.ts buildResorts.ts buildGeo.ts matchStations.ts buildSnow.ts history.ts publish.ts site.ts
  data/       overrides.json slugs.json station-overrides.json
  fixtures/   real saved API responses
  test/       unit tests
  state/ out/ cache/   laptop only (not in git)
SPEC.md  CLAUDE.md
```

### 5.5 Pipeline behavior
- Retry on 429 and 5xx with backoff, 4 attempts. Treat a daily-limit error as final: stop and keep old data.
- Log every run: resorts attempted, succeeded, failed, calls used, duration.
- `npm run snow` takes `--limit 20`, `--region US-UT` and `--only slug,slug`, so development never burns the daily quota.
- Tests run against `fixtures/`, never the network.

**Schedule [built 2026-12-23].** Since 2026-12-27 the hourly task is off: the owner has the update run once when the project is opened for the day. The task stays ready.
- One command, `npm run update`, works out what is due and does only that. Windows Task Scheduler runs it hourly at :07 on the owner's PC (`npm run schedule`, `npm run unschedule`). A laptop sleeps, so nothing depends on a fixed time: whatever was missed is caught up at the next check. The task never wakes the PC.
- Due after: tiers 1 and 2, 11.5 h; tier 3, 23.5 h; stations, 2.5 h; resorts, runs and lifts, 7 days (about 300 MB, skipped on metered connections).
- `pipeline/state/state.sqlite` holds the latest readings, a lock, and every Open-Meteo call including retries. Our ceilings are 4,500 an hour, 9,000 a day and 280,000 a month over rolling windows. At a ceiling the run stops and the next check continues with the most overdue resorts.
- `generatedAt` in `snow.json` is the age that 90% of tier 1 and 2 weather beats, not the publish time. Otherwise a station update would hide failed weather.
- Sensor readings over 6 h old are dropped and the field falls back to Modeled, or to no depth.
- **Daily history** (tables `history` and `forecast_log` in the same file): new snow and depth for each finished local day, kept forever, station and modeled in separate rows and never blended. Sensors also store snow water. It uses downloads we already make, so it costs no calls.
  - Each weather download reaches back three days and each sensor download five, so a laptop that is off for a day or two still fills in. Longer gaps stay empty.
  - A day's depth is the reading at local midnight. Unknown stays null.
  - Modeled depth is stored only to judge the model later (section 12). Never show it.
  - At resorts with a sensor, the first forecast of each day is kept to compare with what fell.
  - This cannot be downloaded again, unlike the rest of `state.sqlite`. Do not delete that file. It exists only on the owner's laptop.
- `npm run status` shows age, calls used and recent problems. Task Scheduler itself always reports success, because the hidden window swallows the exit code.
- Modeled and Station depth are compared daily in `pipeline/out/depth-comparison.jsonl`.

### 5.6 The website [built, online since 2026-12-27]
`https://cjt3-alt.github.io/snowglobe/`, served by GitHub Pages from the `gh-pages` branch. On GitHub's free plan that needs a public repository.

- **The laptop uploads.** `npm run upload` builds the app for `/snowglobe/`, adds the data and pushes both to `gh-pages`. After the first time, every `npm run update` that published ends with the same upload. There is no GitHub Action, so no keys are stored anywhere: git uses the laptop's own sign-in.
- **One commit, replaced every time.** `gh-pages` never has a history, so the repository does not grow. It is pushed from its own git folder, `pipeline/cache/site.git`. This is the only branch the upload writes to.
- **Only finished data goes up.** Files are copied by name and checked: the resort list, snow, detail and geo files, nothing from `state/`. Under 90% complete, or sample data, is refused. Modeled depth is removed again on the way.
- **A failed upload never fails the update.** The old site stays, `npm run status` says why, and the next update tries again.
- **The app comes from `main`.** The upload refuses another branch or uncommitted app changes. New app code goes online with the first upload after `git pull`.
- **Links.** GitHub Pages has no fallback page, so each resort and `/about` get a copy of `index.html`. Compare pages and unknown addresses get the app through `404.html`: they work, but answer with status 404, so other sites may not preview them.
- **Browser storage** is shared by all sites at `cjt3-alt.github.io`, so saved names start with `snowglobe:` there.
- **Limits, checked 2026-12-27:** 1 GB per site, about 100 GB of traffic a month, about 10 uploads an hour. The first upload was 11,155 files and 54 MB.

**Settings:** the repository is public, and Settings, Pages is set to "Deploy from a branch", `gh-pages`, `/ (root)`.

---

## 6. Map implementation

### 6.1 Projection
Set `projection: { type: 'globe' }` in the style. MapLibre moves to a flat projection by itself as you zoom in. Do not build a separate Three.js globe: swapping engines mid-flight would ruin the best moment in the app.

### 6.2 Layer order (bottom to top)
1. Background
2. `color-relief` from the terrain source (elevation tint, section 7.2)
3. Hillshade
4. Water, then faint borders
5. Snow cover overlay (optional, fades out by zoom 8)
6. Runs: polygons at low opacity, then lines
7. Lifts
8. Resort dots
9. Labels

Use separate source entries for terrain and hillshade, as MapLibre recommends for quality.

### 6.3 Dots
- One GeoJSON source, one `circle` layer. Put snow values in feature state or merge them into the data once loaded; recolor with a paint expression when the window changes.
- Draw larger totals on top (`circle-sort-key`).
- Never use DOM markers for these. 3,801 of them will stutter.

### 6.4 Flight and terrain
- Enable terrain only in resort view, and only after the camera passes about zoom 10.5, or just before landing for areas so large they land further out. Zoom 9 is the fastest part of the flight, and starting terrain there caused stalls of up to 0.3 s **[built]**. Exaggeration 1.2: enough drama without lying about the slope.
- Preload the resort's `geo` and `detail` files on hover or when a search row is highlighted, so data is there on landing.
- Landing bearing: average the direction from the top to the bottom of the downhill runs, then look back up the hill at it.
- Landing zoom: fit the resort bounds inside the area the panel does not cover.
- Escape, the back button and the logo all return to the globe at the previous camera position.
- `prefers-reduced-motion`: jump instead of flying, no rotation, no falling snow.

### 6.5 Run colors
Use the data's own `runConvention` per resort; Europe, North America and Japan differ. `getRunColorName` in `openskidata-format` handles the mapping. Show a small legend. North American runs also get a shape (circle, square, diamond), so color is never the only signal.

---

## 7. Visual design

### 7.1 Direction: a painted trail map inside a snow globe
Hand-painted resort trail maps are bright: white slopes, blue shadows, dark spruce, a big winter sky. That is the look. The screen should feel like a cold clear morning, and the globe like an object you could pick up.

**Avoid:** dark space background with stars, neon glow, glass-blur cards, purple gradients, rows of identical stat cards, emoji, pill badges on everything. This should look nothing like a crypto dashboard.

### 7.2 Color

| Token | Hex | Use |
|---|---|---|
| `--sky` | `#C6D8E3` | Page background behind the globe |
| `--snow` | `#F6F9FA` | Panel surface, high terrain |
| `--shade` | `#A9BFCE` | Hillshade shadows, dividers |
| `--spruce` | `#24403A` | Low terrain accents, secondary text |
| `--ink` | `#12222B` | Main text |
| `--patrol` | `#C8321F` | **Selection and "now" only** |

Elevation tint: muted spruce-gray low, through pale stone, to near-white high. Keep it low contrast; the dots are the data.

**Snow scale.** Pale land means more snow = deeper blue. Steps, not a gradient, so people can read a value off the legend:

| Last 72 h | Color |
|---|---|
| No data | hollow ring, `#6F8592` |
| 0 | `#8FA1AC` |
| Under 2 in (5 cm) | `#8DB9D6` |
| 2 to 6 in (5 to 15 cm) | `#4F93C4` |
| 6 to 12 in (15 to 30 cm) | `#1F66A8` |
| 12 to 24 in (30 to 60 cm) | `#143F86` |
| Over 24 in (60 cm) | `#0B1F57` |

Give every dot a 1 px `--snow` outline. Always show the legend. Check the steps with a color-blindness simulator.

### 7.3 Type
- **National Park** (`@fontsource-variable/national-park`) for resort names, headings and the big numbers. It is modeled on routed wooden park signs, which is exactly the right accent.
- **Atkinson Hyperlegible Next** (`@fontsource-variable/atkinson-hyperlegible-next`) for everything else. Readable at small sizes and in sun glare.
- Both have variable weights and tabular figures [tested]. Set `font-variant-numeric: tabular-nums` on all data.
- Scale: 13 / 15 / 18 / 24 / 36 / 64 px. The 64 is for one number per screen.
- Sentence case everywhere. No all-caps labels.

### 7.4 Signature element: the snow stake

**Status: redrawn 2026-12-23, then the ground stake was made taller with a cutaway. The owner had it merged the same day [built].** The idea stayed, and so did the numbers and side labels. The brief below is kept for reference.

**How it was built** (`app/src/components/SnowStake.tsx`, scales in `app/src/lib/stake.ts`)
- The number painted in a block belongs to the mark at the top of that block. On the storm table a number the snow would partly cover is left off, because half a digit can be misread.
- **Ground stake cutaway:** the snow in front of the board is cut away like a pit wall, so the board can be read down to the soil. The buried part is tinted, with a white lip at the snow line. A number always sits whole, on the same side of the snow line as its mark; if there is no room for that, it is left off.
- The scale always leaves at least one whole block above the snow. On the ground the snow never passes about two thirds of the board, so Alta's 50 in stands on a 96 in stake numbered every 12 in, with a tick every 2 (200 cm, every 20, in metric).
- The snow line is level across the face of the stake, exactly at the reading. Tests read the number back off the drawing in both units, for both stakes. Drifts stay within 5 units of the picture, which is 390 units high for the ground stake and 270 for the table, and off to the sides.
- The picture takes the left side with the three days labeled beside it. When depth and new snow come from different sources, there are no layers or side labels, the picture fills the width, and the panel gives the new snow as text with its source.
- A small timber sign on the storm table says "Last 72 hours". If only the 72 h total is known, the table shows one layer labeled "Last 72 h".

**What was wrong with the first version**
- The pole is a thin outline with no color, thickness or shadow. It reads as a chart axis.
- The numbers sit outside the pole. On real stakes they are painted on it.
- The snow is flat rectangles with straight sides, floating beside the pole and not packed around it.
- There is no ground, table or background, so nothing says "outdoors" or gives a sense of size.
- "Old snow, depth unknown" on a dashed line is honest but looks like a drawing error.

**Real stakes to model it on** (looked at 2026-12-23)

| Real stake | What it looks like | What to take from it |
|---|---|---|
| Steamboat, "Champagne Powder Cam" | Two stakes on round white tables under a dark timber sign. Blue and white blocks alternate every 2 in, each with its number inside. One stake is "since 4:00 PM", the other "recent storm total" | Alternating painted blocks, numbers on the stake, the table, the sign |
| Keystone | Flat pale stake with a black number and tick at every inch, on a square white table. A red sign and a round dial thermometer stand behind. Lit at night against dark trees | Fine inch ticks, thick table edge, strong contrast with a dark background |
| Mt. Mansfield, Vermont | Tall, narrow red board with black numbers in feet, standing in the ground among snow-loaded firs. Stowe describes it as a 12 ft two-by-four at 3,900 ft, in use since 1954 | The look for total depth: tall, planted in the ground, trees for scale |
| Perisher, Australia | Clear blue-lit stake marked in cm up to about 60 | How a metric stake is marked |

Image searches: [resort stakes](https://www.bing.com/images/search?q=ski+resort+snow+stake+cam+powder), [Keystone](https://www.bing.com/images/search?q=keystone+snow+stake+cam+fresh+snow+night), [Mt. Mansfield](https://www.bing.com/images/search?q=mount+mansfield+snow+stake). Background: [UVM on the Mansfield stake](https://www.uvm.edu/water/mount-mansfield-snow-stakes), [Palisades Tahoe](https://blog.palisadestahoe.com/operations/how-we-report-snow/) (clears its stake at 5 am and 5 pm). Draw our own. Do not copy photos, logos or resort branding.

**The main idea: two stakes, because the real world has two**
1. **Ground stake, when a sensor or report gives real depth.** Modeled on Mansfield. A tall painted board planted in the snowpack, firs behind it, deep snow around it, the last three days as layers near the top.
2. **Storm table, when only new snow is known.** Modeled on Steamboat and Keystone. A short stake on a white table that gets wiped clean, with only the last 72 hours on it. A wiped table measures only new snow, so there is no old snow to explain and the dashed "depth unknown" line goes away. The note "No sensor near this resort, so there is no reliable snow depth" stays below. Outside the western US, nearly every resort gets this one.

**Drawing it**
- **Stake:** about 34 px wide with a lit face, a darker side edge and a soft shadow on the snow. Blocks alternate between two colors at each major mark, with the number painted inside and small ticks between. Use `--spruce` and `--snow`. Real ones are often red, but `--patrol` red is reserved for selection and "now".
- **Snow:** one mound that wraps the front of the stake and covers its base, with a rounded, slightly uneven top. White with cool blue shadows, not solid blue blocks. A small lip or dip where it meets the wood.
- **Layers:** a cutaway on one side of the mound, like the wall of a snow pit, with fine lines between the days. Newest is brightest. Side labels stay as they are.
- **Table:** white top with a visible front edge and legs, snow rounding over the rim.
- **Background:** two or three simple fir shapes in muted `--shade` with snow on the branches, so the stake stands out. No photo.
- **Certainty must still show.** Station or Reported: crisp snow edge. Modeled: softer edge with the dashed line kept as a thin overlay, plus the label.
- **The top of the snow must line up exactly with the scale.** Unevenness goes to the sides, never where the number is read. A drift or a dip must not suggest a different depth.
- **No snow:** the bare table or bare ground shows, with "0 in". **No reading:** no stake at all, only the text.

**Unchanged rules**
- The scale fits the depth, in the user's unit. Metric gets its own round marks, not converted inches.
- New snow and depth from different sources are never stacked together. Show the depth on the ground stake and the new snow as text with its own source.
- On load the snow settles once in about 600 ms, and not at all with reduced motion.
- SVG with a full text alternative: "Snow depth 50 in, station. 16 in of new snow in the last 72 hours, station."

*Done when:* Alta (ground stake, 50 in), St. Anton (storm table, 3 in), a resort with 0 in, one with 100 in or more, and one with no reading all look right in inches and cm, at desktop and phone width, and the owner likes it next to the photos.

### 7.5 The snow globe idea, used lightly
- A thin glass rim highlight around the globe at low zoom, plus a soft shadow beneath. No wooden base, no cartoon.
- **Shake it:** a button (and optionally phone shake, which needs iOS permission) sends a flurry around the globe, then lands on a random resort with 6+ inches in the last 72 hours. If none qualify, use the current top 20. **[built]** Never the same resort twice in a row. With reduced motion it goes straight there with no flurry. Phone shake works only while the globe is showing, needs three hard back-and-forth pushes within a second, and starts off on each visit.
- In resort view, light snow falls only if the current weather code says it is snowing there. Canvas overlay, at most 150 flakes, paused when the tab is hidden. **[built]** Counts snowfall, snow grains and snow showers at mid-mountain or summit, not freezing rain or thunderstorms. A weather reading over 6 h old does not count as "now", so between the twice-daily refreshes the snow stops. It switches itself off if the page stays below 30 frames a second for about 4 seconds, not counting the first 3.

### 7.6 Copy
- Plain and specific: "14 in since Saturday", not "Epic powder alert!"
- Say what is unknown: "No sensor near this resort. This is a model estimate."
- Units follow locale (US gets inches, feet, °F) with a manual override that persists.

### 7.7 Layout
- Desktop: globe fills the window. Search top left, window control and legend bottom left, "most new snow" list on the right, replaced by the resort panel when one is open.
- Mobile: search on top, globe full bleed, list or resort in the bottom sheet. The sheet must not steal map gestures.

---

## 8. Performance and accessibility

- Globe interactive within 2.5 s on a mid-range phone on 4G. JavaScript excluding MapLibre under 150 KB gzipped.
- 50+ fps while rotating on a 2022 mid-range phone. If the frame rate drops, turn off flakes first, then lower terrain exaggeration.
- Load `geo` and `detail` only on demand.
- Everything on the map is also reachable through search and the list, by keyboard, with visible focus.
- WCAG AA text contrast. Panel opening moves focus; closing returns it.

**Checked 2026-12-23 [built]**, in Chromium in the cloud, at 320, 375, 740, 1000 and 1280 px wide:
- **Automatic check (axe, WCAG 2.2 AA):** globe, list, search, resort, about and compare pages. One remark is left: it wants the scrolling search results to be focusable. They follow the arrow keys, which is the normal pattern, so it stays.
- **Contrast:** all text colors pass on the panels. Text over the map itself was not measured. The two palest steps of the snow scale are faint against the white legend; the words beside them carry the meaning.
- **JavaScript without MapLibre:** 130 KB gzipped, under the 150 KB limit. MapLibre is now a separate file (261 KB), so an app update does not download it again.
- **Loading:** about 2.9 s until the globe has its dots and controls, down from 3.9 s, with a made-up 3,801-resort world on a simulated 4G connection and a processor slowed four times. **That misses the 2.5 s goal**, but this machine also has no graphics card, so only a real phone can settle it. The gain came from fetching the data files at once and building the search index after the globe.
- **Falling snow** turns itself off on a slow device. Lowering the terrain exaggeration was not built, because it would not give the device any less to draw.

---

## 9. Tests that matter

- **Units:** meters to cm for `snow_depth`, inches to cm and feet to meters for SNOTEL, both display systems.
- **72 h window:** exact hour boundaries, time zones, a daylight saving change, missing hours.
- **Settling:** depths 35, 33, 28, 32 in must give 4 in new, not −3.
- **Null vs zero:** null never renders as "0 in".
- **Source priority:** Reported beats Station beats Modeled, per field.
- **Stable keys:** rebuild with changed `id` hashes; slugs and favorites still resolve.
- **Station matching:** Alta matches a station within range; a resort with none returns null.
- **End to end:** search "alta", press Enter, panel shows a depth with a source label, back returns to the globe. **[built]** `app/e2e/alta.e2e.ts`, on the frozen samples, so today's weather cannot break it.

**Sanity check:** once a week, compare Modeled with Station depth at the matched resorts and log the error. If modeled depth is typically off by more than 50%, hide it and show only snowfall.

**First result, 2026-12-22 [built]:** at 104 resorts with a matched station reading 10 cm or more, modeled depth was off by a median of 55%, and usually too low (median error −50%). 58 of the 104 were off by more than half. That is over the limit on day one. It is a single snapshot, comparing a mid-mountain model point with a sensor at another height, so confirm it over several weeks. Modeled depth has been hidden since 2026-12-23 (section 3).

---

## 10. Attribution and legal

Show in the map corner and on an `/about` page:
- © OpenStreetMap contributors (ODbL), Skimap.org, Who's On First
- © Mapterhorn (link https://mapterhorn.com/attribution)
- "Weather data by Open-Meteo.com" with a link, **next to the weather data itself**
- USDA NRCS SNOTEL; NASA GIBS when the overlay is on
- OpenFreeMap; EOX's required line when satellite is on

Also add: "Informational only. Not for avalanche or safety decisions." Do not use resort logos or their trail map artwork.

**[built]** The about page lies over the map, so closing it returns to exactly what was open. It leaves out NASA GIBS and EOX, because neither layer is in the app. It links the CC BY 4.0 license, because Open-Meteo asks for a link to it as well as credit. On GitHub Pages, `/about` and `/r/...` work through copies of `index.html` (5.6).

---

## 11. Milestones

**M0. Prove the data (start here).** Scripts only, no UI. Download ski areas, filter to the 3,801, build stable keys and slugs. Fetch Open-Meteo and SNOTEL for 20 Utah resorts and save fixtures.
*Done when:* a terminal table shows resort, 24/48/72 h, depth and source for 20 resorts, and Alta and Snowbird look believable against their own websites.

*Done 2026-12-22.* Only 19 Utah resorts pass the filter in 4.1, so the table has 19 rows. Compared by eye with the resorts' own pages that evening:

| | 24 h | 48 h | Depth |
|---|---|---|---|
| Alta, its own report (9 pm) | 12 in | storm total 12 in | 65 in base |
| Alta, Snowglobe (Station) | 8 in | 16 in | 50 in |
| Alta, Open-Meteo alone | 3 in | 5 in | ~45 in |
| Snowbird, its own report (4 pm) | 8 in | 15 in | 62 in base |
| Snowbird, Snowglobe (Station) | 7 in | 13 in | 41 in |

Stations are believable and mostly low, as their label says. **The model caught about a quarter of Alta's 24 h total.** That is one storm at one place, but most of the globe is Modeled, so check new snow as well as depth in the weekly comparison (section 9).

**M1. The globe.** Map shell, painted style, real dots, window control, legend, hover.
*Done when:* the full `resorts.json` renders smoothly on a phone and recolors instantly.

*Built 2026-12-22.* All 3,801 resorts have snow data; windows recolor in under 100 ms on a laptop. **Still to confirm on a real phone:** smoothness and tapping dots.

**M2. Search and flight.** Search, routes, camera, terrain, runs and lifts.
*Done when:* "alta" to a landed 3D view takes under 5 s, and the back button works.

*Built 2026-12-23.* First keystroke to landed took 3.9 s on a laptop, with terrain tiles complete 40 ms after landing. Back, Escape and the logo restore the previous globe view. The flight averages 30 to 40 fps on integrated graphics with a few stalls of 0.1 to 0.3 s; the globe itself spins at 60. **Not yet tried on a real phone.** M3 has since replaced its simple resort panel.

**M3. Snow panel.** Stake, strip, conditions, source labels, every state in 2.4.
*Done when:* a western US resort, an Alpine resort and a Japanese resort all read correctly and honestly.

*Built 2026-12-23.* The favorite button came with favorites in M5. Modeled new snow, compared by eye with the resorts' own live pages:

| | Resort | Snowglobe (Modeled) |
|---|---|---|
| Mammoth, 3 days | 12 in at Main Lodge | 11 in |
| Niseko, 24 h | 0 at all four summits | 0 |
| St. Anton, last snowfall (Tuesday) | 25 cm | 7 cm over 72 h |

Good at two, badly low at the third. The panel says a model estimate can miss a lot. No closed-season message is shown, because no source reports it.

**M4. Full pipeline.** All tiers on a schedule, safe publishing, run logs, stale-data banner.
*Done when:* it runs unattended for 3 days inside the call budget.

*Built 2026-12-23. The three days were up on 2026-12-26; the result is not recorded yet.* It runs on the owner's PC for now. A simulated three days at full size stayed inside every limit.

**M5. Finish.** "Most new snow" list, favorites, shake, falling snow, accessibility pass, about page. *Built and merged into `main` 2026-12-23 (pull request 2). Not yet tried with live data or on a phone.* The installable app (PWA) was dropped on 2026-12-23.

**Later:** licensed resort reports, season-to-date and "compared with normal" from SNOTEL history, ~~side-by-side compare~~ (built, 2.5), powder alerts, pass filters (Epic, Ikon), webcams.

---

## 12. Decisions still open

1. **Will it ever make money?** If yes, budget for paid Open-Meteo and use only the 2016 satellite layer.
2. **Is modeled depth good enough to show outside the western US?** Hidden for now (2026-12-23). Revisit with the M4 comparison.
3. **Is resort-reported data worth paying for?** Ask OnTheSnow and OpenSnow for quotes once M3 is demoable.

---

## 13. Proposals (2026-12-23)

**A3 is approved and built. A2, B1 and B5 are built and merged (see 2.3), section C is merged, A1 is built and merged (see 2.3), and A6 is built (see 2.3).** Everything else needs the owner to name it first. Pick by letter and number. **Cloud sessions: do not build from this section** unless the owner names an item.

**What prompted it.** The owner's goal: "an aesthetically beautiful and useful app for someone who wants updates on snow conditions at a specific ski resort." The app at that time, before A1, A2, B1 and B5, was strongest at "where in the world did it snow?". For someone following one mountain it had gaps:
- It opened on a globe that is half empty ocean, and their mountain was a search away every time. *Fixed by A1.*
- Nothing says what changed since they last looked.
- At Alta the biggest number was depth (50 in), which barely moves from day to day. The news, 16 in of new snow, was in small text under the stake. *Fixed by B1.*
- The forecast shows how much snow falls, but not when, how cold or how windy.
- Every section of the panel had the same weight, so it read as a report and not as an answer. *Fixed by A2 and B5.*

### A. More useful for one mountain

| | Proposal | Why | Needs |
|---|---|---|---|
| **A1** ✓ | **My mountain.** Mark one favorite as home. The app opens there, with the globe one tap away | Turns a search into a glance | Favorites (M5) |
| **A2** ✓ | **One-sentence answer** at the top, built only from the numbers: "16 in of new snow in 3 days. Dry until Friday, then about 6 in by Sunday." Forecast parts say they are modeled | The thing people came for, in two seconds | Nothing new |
| **A3** ✓ | **Keep history.** Built 2026-12-23, see 5.5 | A4 and A5, and a fair check of the forecast, depend on it | Done |
| **A4** | **Since your last visit:** "+9 in since Sunday morning" | Real updates, without accounts | A3 |
| **A5** | **Season chart:** depth and new snow by day, starting from the day we began recording | Shows whether the base is building | A3 |
| **A6** ✓ | **When it snows:** the next 48 hours in blocks of a few hours, with temperature and wind. Built 2026-12-27, see 2.3 and 5.3 | "Overnight, cold and calm" and "midday, windy" are different ski days | Done, not yet seen with live data |
| **A7** | **Rain or snow line** through the day against the resort's bottom and top | Best early warning for a wet day, above all in the Alps and Japan | Already downloaded. Blank in Scandinavia |
| **A8** | **Compared with normal:** "120% of usual for this date" at sensor resorts | Gives a depth number meaning | SNOTEL medians **[verify]**. Sensor resorts only |
| **A9** | **My list:** 3 to 5 favorites side by side, with new snow and next 3 days | Choosing where to go this weekend | Favorites (M5), compare |
| **A10** | **Morning email** for chosen resorts, only when snow passes an amount they set | True updates without opening the app | **Owner's decision.** Section 1 rules out alerts for v1. Needs a sending service and stored addresses |
| **A11** | **What's open** at the allowed resorts: lifts, trails and grooming, with the resort named and the update time. Every other resort keeps a link | Half of "where should I ski?" | One reader per resort, see 4.5.1. Revelstoke is read since 2026-12-27. Whiteface's site refused us; showing them is part of the rebuild (14) |

### B. More beautiful

| | Proposal | Detail |
|---|---|---|
| **B1** ✓ | **Lead with the news.** With 1 in or more of new snow in 72 h, that is the 64 px number and depth comes second. Otherwise depth leads | One rule, and the page changes with the weather |
| **B2** ★ | **Mountain light.** Tint sky, shadows and snow by the resort's local time: blue before dawn, gold at sunrise, clear at noon, pink alpenglow, moonlit night | The most beautiful change for the effort. Data colors and text contrast never change. No stars or neon (7.1) |
| **B3** | **Weather in the scene.** Falling snow is already in 7.5. Add low cloud when overcast and blowing snow off ridges in strong wind, from the current reading only | The view itself tells you the conditions |
| **B4** | **Fresh snow on the terrain.** The mountain whitens with new snow, and more ground shows when it is thin | Makes the number visible. Must read as an illustration, never as measured coverage |
| **B5** ✓ | **A panel that breathes.** Answer, stake and forecast first. Conditions, mountain facts and sources fold below, with more space and fewer rules. The source label by each number always stays visible | The first screen becomes one composed picture |
| **B6** | **A better first view.** Tilt the globe to the hemisphere in season and frame the ski regions. Slow sunlight across it | Less empty Atlantic, more mountains |
| **B7** | **Dots that glow softly where it is snowing now** | The globe feels alive. Off with reduced motion |
| **B8** | **Signpost details.** Resort name on a routed wooden sign, difficulty signs like the real ones, and the stake from 7.4 in the same style | One family of objects from a real ski hill |
| **B9** | **Share card:** a picture of the mountain, stake, date and source | A nice thing to send friends. No resort logos |

### C. Small fixes seen while looking
**All built and merged 2026-12-23:**
- The strip says "3 days ago", "2 days ago", "Last 24 h". These are 24-hour blocks counted back from now, so day names would be wrong.
- "The whole mountain is below freezing."
- "Atwater station, 0.9 mi away". It says "station" and not "sensor", to match the Station label and the example in section 3. The globe and the list leave out the distance, because it is only in the resort's own file. The full name, "SNOTEL 1308 Atwater", is under Sources.
- Digits come from National Park everywhere. Atkinson Hyperlegible Next has no plain zero.
- The phone legend's small print is shorter and links to the about page.

### Suggested order
1. ~~**A3**~~ Done 2026-12-23.
2. ~~**B1, A2 and B5**~~ Done 2026-12-23.
3. ~~**A1**~~ Done 2026-12-23.
4. ~~**A6**~~ Built 2026-12-27. Next: **B2**.

Everything else can wait until those are in and used for a week.

**Still true for all of these:** every number keeps its source and age, estimates look like estimates, missing data stays missing, and no text tells anyone a slope is safe.

---

## 14. The rebuild (agreed 2026-12-27)

### 14.1 What was agreed
- **Two uses:** choosing where to ski, for a day or a trip; and checking one mountain you are at, or going to soon.
- **Two tabs: My mountain** (one pinned resort with everything about it) and **Choose** (two to five resorts side by side, and the best snow this season by region). A first visit picks a mountain by search or from a list by state and province.
- **United States and Canada only for now.** Other resorts are parked: their addresses, saved weather and history are kept.
- **No globe or Map screen for now.** Its code is parked, not deleted.
- **What's open:** lifts, trails and grooming from the resort's own site where 4.5.1 allows it, with the resort's name and update time. Every other resort gets a link: straight to its lift and trail page for the 69 major resorts, to its website for the rest. Only Revelstoke is read so far. Whiteface's site refused us. No data provider is being asked yet.
- **Morning updates:** hourly on the laptop plus a 5 am wake-up, from the day My mountain goes live. Until then once a day.

### 14.2 Order
1. Data **[built]**. 2. My mountain and first visit **[built, live once merged and set up as in 14.6]**. 3. Choose **[built]**. 4. Better snow readings for the East, Canada and California. 5. Where the snow should be best.

### 14.3 The data
- **The switch** is `focus` in `pipeline/data/scope.json`. Off, everything works as before. On, only `countries` without `exclude` are updated and uploaded, every resort is read at base, middle and summit, and each is due after 5.5 h, so four times a day. That is 644 x 3 x 4 = 7,728 calls a day. It is turned on in the same change as My mountain, because every other resort leaves the site with it.
- `exclude` holds the second copy of Stratton, Vermont, which is mapped twice.
- **Overnight snow** (`summary.overnight`): from 4 pm yesterday to 8 am today, local time, or to the latest reading when it is earlier. From the sensor when it has the same night, otherwise modeled. The night that has just begun is not shown until midnight.
- **Hour by hour** (`hours` in the detail file): snow, temperature, wind and gusts from 4 pm yesterday to the end of tomorrow, per height. Always modeled.
- **Season** (`season/{slug}.json`, and a total in `summary.season`): finished days since November 1. Station and modeled days are separate lists, never one figure. Modeled depth is left out. A total with over 10% of its days missing is null. There is no season from July to October.
- `npm run season` fills the days before we began recording. Resorts with a sensor get daily SNOTEL values, which cost no weather calls. The others get past modeled snowfall, which Open-Meteo has for 92 days. We count more than one call per resort for that **[verify]**, about 2,700 in all, so run it at least an hour after a full update. It never changes a saved day, and running it again continues where it stopped.
- With the switch off, `overnight` and `season` are only in the detail files, and `snow.json` keeps its size.

### 14.4 The screens [built]
- **Look: block print**, picked by the owner on 2026-12-27. Six colors, each with one job: ink `#14303B`, paper `#F6FAFA`, shadow blue `#A3C8DA`, lift red `#C8321F` (only lifts, "now" and keyboard focus), secondary text `#3E5A66`, and the sky color of the region (`app/src/lib/region.ts`, eight regions). One type family, Alegreya Sans. Square corners, no shadows, no motion of its own. Only one huge number per screen. **Cut lines mean modeled, solid ink means measured.**
- **My mountain** (`/`, and `/r/{slug}` for any other): the picture with the name and a one-sentence answer; new snow; snow on the way; what's open; the lifts' day at 8, 10, 12, 2 and 4 (tomorrow's after 4 pm); the season since November 1; the other mountains you keep.
- **Which number leads:** last night, on the morning after it. Then the shortest of 24 hours, 2 days and 3 days that rounds to at least 1 inch. On a dry day, the 3 days with their 0. The others are listed below it.
- **Season chart:** the sensor's days where it knows at least 90% of them, otherwise the model's. No total with over 10% of the days missing.
- **What's open** follows 4.5.1: the resort's own report when it is about today, otherwise a link. `app/src/lib/reports.ts` holds the lift and trail pages, found and opened by hand: all 69 major resorts and Mad River Glen (the owner asked for direct links, 2026-12-27). The rest link to the resort's website, and the words beside the link say so. Resorts move these pages, so check them each fall.
- **First visit** ("Which mountain is yours?"): search, a state or province, or the 69 marks by region. Picking one makes it yours. `/all` is the same list later, behind the search button in the header.
- **Marks:** `app/src/marks`, our own drawings, never logos, always beside the name. Other resorts get a plain square in the region's color. **Before they go live, compare each with the resort's real logo.**
- **Choose** (`/choose`, the second tab): up to five mountains side by side, one band of its picture each, for a first and last day within the 7-day forecast. After 4 pm the first day starts as tomorrow. It begins with my mountain and the others you keep; changing it there is saved on its own. Bars share one scale. You pick the one number that sorts: snow on the way by the last night, new snow in 3 days, least wind, coldest, or snow this season. No score. One sentence names the first, only from numbers shown; equal rounded numbers are a tie, and a mountain without a reading goes last and is counted as missing.
- **The most snow** (lower on Choose): one of new in 3 days, coming in 3 days, since November 1, or on the ground (sensors only), for everywhere, a region, or within 100 or 200 miles of my mountain in a straight line. Solid bars are measured, cut bars modeled, and a line says they do not compare exactly. Hills under 4 lifts are left out until asked for.
- **Wind and temperature for each day** (`gustKmh`, `highC` in the forecast days): strongest gust and warmest hour from 8 am to 4 pm, at mid-mountain, from the weather already downloaded. Until an update has written them, Choose does not offer those two.
- `/compare/a/b` shows those mountains on Choose and leaves the reader's own list alone until they change something.
- Addresses outside the US and Canada open the list with a line that says why. Favorites and my mountain saved before the rebuild still work.

### 14.5 The mountain pictures [built]
- `npm run prints` draws them from Mapterhorn elevation tiles (zoom 12, kept in `pipeline/cache/elevation`) and the lifts in the geo file. Two per resort, wide and tall, about 80 KB together, plus `print/{slug}.json` with the lift lines and names to lay over them.
- The camera looks up the hill (`bearing` in the geo file), tries a few turns and heights, and takes the one that shows most of the lifts. Set a direction by hand in `pipeline/data/views.json`. Heights are stretched 1.7 times, up to 3 on low hills. Dark is shade, not forest.
- A resort is drawn once, and again only when its lifts, its view or `STYLE` in `steps/prints.ts` change. About 10 seconds each. Every update draws what is missing for up to 5 minutes. A resort without a picture shows its name on the region's color.

### 14.6 Going live, once the owner has said yes
On the laptop, after the merge: 1. `git pull --ff-only`, then `npm install` (new: `sharp` for the pictures, and the typeface). 2. `npm run prints`, about 644 resorts, 30 to 60 minutes on several cores **[verify]**. It can be stopped and started again. 3. `npm run update`, which also uploads the site. 4. `npm run schedule`: sets up the hourly task, which never wakes the PC, and a second one that wakes it at 5 am.

---

## Pick-up prompt for Claude Code

> Read "Start here" and section 13 of this file. On the laptop, run `npm run status` and tell me how the updates went and whether daily history is being saved. Then suggest which of the next steps to take first.
