import { useMemo } from 'react';
import { Page } from '../../components/Page.tsx';
import { ago } from '../../../../src/lib/format.ts';
import { closePage } from '../../router.ts';
import { useStore } from '../../store.ts';

export function About() {
  const { resorts, snow } = useStore();
  const sensors = useMemo(() => (snow ? [...snow.byKey.values()].filter((s) => s.depth.kind === 'station' && s.depth.value !== null).length : 0), [snow]);
  return (
    <Page title="About Snowglobe" close={closePage}>
      <p className="lead">A globe of the world’s ski resorts, and an honest answer to “where has it snowed?”</p>

      <h2>Three kinds of snow number</h2>
      <p>There is no free, worldwide feed of what resorts report. So every number here says which kind it is, who it came from and how old it is. The kinds are never mixed into one figure.</p>
      <dl>
        <dt>Reported</dt>
        <dd>The resort’s own published figure, usually called the base depth. These feeds need a paid license, so <b>Snowglobe has none yet</b>. The resort’s own website is the place to look.</dd>
        <dt>Station</dt>
        <dd>A real sensor in the snow near the resort, run by the US government. It is the best number here, and it exists only in the western United States{resorts && snow && <>: right now {sensors} of {resorts.length.toLocaleString('en-US')} resorts have a depth reading from one</>}. The sensor may stand lower, higher or on another slope than the runs. New snow is worked out from how much the depth rose, and snow settles, so it tends to run low.</dd>
        <dt>Modeled</dt>
        <dd>A weather model’s estimate for the mountain, not a measurement. It covers the whole world, so most numbers here are this kind. The model sees the land in squares a mile or more wide, so it can miss a storm on one ridge. All forecasts are modeled.</dd>
      </dl>
      <h3>Why many resorts show no snow depth</h3>
      <p>We compared modeled depth with real sensors at 104 resorts on December 22, 2026. It was typically off by about half, and usually too low. So modeled depth is left out, and the page says there is no reliable depth.</p>
      <h3>When something is missing</h3>
      <p>No reading is shown as no reading, never as 0. A 0 means the sensor or the model said no snow.</p>
      <h3>How fresh it is</h3>
      <p>Snow numbers and forecasts are refreshed together, about once a day and sometimes less often. Each number shows its own age. When the weather is more than about a day old, a banner says so.{snow && <> Weather was last updated {ago(snow.generatedAt)}.</>}</p>

      <h2>Before you go</h2>
      <p><strong>Informational only. Not for avalanche or safety decisions.</strong> Check the resort’s own report before you travel, and your local avalanche center before you leave the marked runs.</p>
      <p>Snowglobe is not connected with any resort. Runs and lifts come from a map made by volunteers, so some are missing or out of date, and a lift shown here may not be running.</p>

      <h2>Where it all comes from</h2>
      <ul>
        <li><b>Weather:</b> <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>. We add up its hourly snowfall into the totals shown here. Its data is shared under the <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> license.</li>
        <li><b>Snow stations:</b> USDA Natural Resources Conservation Service (NRCS), SNOTEL network.</li>
        <li><b>Resorts, runs and lifts:</b> <a href="https://openskimap.org">OpenSkiMap</a>, built from <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> and <a href="https://skimap.org">Skimap.org</a>, with place names from <a href="https://whosonfirst.org">Who’s On First</a>. The data is available under the <a href="https://opendatacommons.org/licenses/odbl/">Open Database License (ODbL)</a>, and so are the resort files made from it for this site.</li>
        <li><b>Mountains and hill shading:</b> <a href="https://mapterhorn.com/attribution">© Mapterhorn</a>.</li>
        <li><b>Water, borders and place names:</b> <a href="https://openfreemap.org">OpenFreeMap</a>, from <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>.</li>
      </ul>

      <h2>Your privacy</h2>
      <p>There is no account. Your favorites, your mountain and your choice of inches or cm are saved in this browser only. Clearing the browser’s data removes them. Snowglobe itself collects nothing about you. The site is hosted by GitHub, and map pictures are loaded straight from Mapterhorn and OpenFreeMap, so those three can see your internet address, as any website can.</p>
    </Page>
  );
}
