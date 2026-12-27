# Snowglobe

Pick your ski mountain and see its new snow, forecast and season. For the resorts of the United States and Canada. Every number shows where it came from and how old it is.

Informational only. Not for avalanche or safety decisions.

## Run it

```
npm install
npm run sample
npm run dev
```

This opens the app at http://localhost:5173 with 8 sample resorts. `SPEC.md` describes how everything works.

## Data

- Resorts, runs and lifts: [OpenSkiMap](https://openskimap.org), from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [Skimap.org](https://skimap.org), with place names from [Who's On First](https://whosonfirst.org). The resort files here (`app/sample-data`, `pipeline/data`) are made from it and are available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).
- Weather: [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), added up into totals.
- Snow stations: USDA NRCS, SNOTEL network.
- The shape of the mountains: © [Mapterhorn](https://mapterhorn.com/attribution).
