import { useEffect, useMemo, useRef } from 'react';
import { ago } from '../../lib/format.ts';
import { useStore } from '../../store.ts';

export function About() {
  const { resorts, snow } = useStore();
  const sensors = useMemo(() => (snow ? [...snow.byKey.values()].filter((s) => s.depth.kind === 'station' && s.depth.value !== null).length : 0), [snow]);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (useStore.getState().moved) title.current?.focus({ preventScroll: true }); }, []);
  return (
    <main className="about">
      <h1 ref={title} tabIndex={-1}>About Snowglobe</h1>
      <p className="lead">Everything about the snow on your mountain, for the ski resorts of the United States and Canada. Every number says where it comes from.</p>

      <h2>Three kinds of snow number</h2>
      <p>There is no free feed of what resorts report. So every number here says which kind it is, who it came from and how old it is. The kinds are never mixed into one figure.</p>
      <dl>
        <dt>Reported</dt>
        <dd>The resort’s own published figure, usually called the base depth. These feeds need a paid license, so <b>Snowglobe has no reported snow yet</b>. For a few resorts it shows the open lifts and trails from the resort’s own page, with the time. For the rest it links to the resort’s own lift report, or to its website where we have no direct link.</dd>
        <dt>Station</dt>
        <dd>A real sensor in the snow near the resort, run by the US government. It is the best number here, and it exists only in the western United States{resorts && snow && <>: right now {sensors} of {resorts.length.toLocaleString('en-US')} resorts have a depth reading from one</>}. The sensor may stand lower, higher or on another slope than the runs. New snow is worked out from how much the depth rose, and snow settles, so it tends to run low.</dd>
        <dt>Modeled</dt>
        <dd>A weather model’s estimate for the mountain, not a measurement. It covers every resort, so most numbers here are this kind. The model sees the land in squares a mile or more wide, so it can miss a storm on one ridge. All forecasts are modeled.</dd>
      </dl>
      <h3>Why many resorts show no snow depth</h3>
      <p>We compared modeled depth with real sensors at 104 resorts on December 22, 2026. It was typically off by about half, and usually too low. So modeled depth is left out, and the page says there is no reliable depth.</p>
      <h3>When something is missing</h3>
      <p>No reading is shown as no reading, never as 0. A 0 means the sensor or the model said no snow.</p>
      <h3>How fresh it is</h3>
      <p>Snow numbers and forecasts are refreshed together, up to four times a day and sometimes less often. Each number shows its own age. When they are more than about a day old, the page says so.{snow && <> Weather was last updated {ago(snow.generatedAt)}.</>}</p>

      <h3>What the bars look like</h3>
      <p>Bars with cut lines are modeled: an estimate or a forecast. Solid bars were measured by a sensor.</p>

      <h2>The mountain pictures and marks</h2>
      <p>Each picture is drawn by a script from the real shape of the mountain, with heights stretched about 1.7 times, as painted trail maps do, and more on low hills. Dark areas are slopes in shade, not forest. The red lines are the lifts on the map. The color of the sky stands for the region.</p>
      <p>The square marks are our own drawings of the mountains. They are not the resorts’ logos.</p>

      <h2>Before you go</h2>
      <p><strong>Informational only. Not for avalanche or safety decisions.</strong> Check the resort’s own report before you travel, and your local avalanche center before you leave the marked runs.</p>
      <p>Snowglobe is independent and not connected with any resort. Resort names belong to their owners. Runs and lifts come from a map made by volunteers, so some are missing or out of date, and a lift shown here may not be running.</p>

      <h2>Where it all comes from</h2>
      <ul>
        <li><b>Weather:</b> <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>. We add up its hourly snowfall into the totals shown here. Its data is shared under the <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> license.</li>
        <li><b>Snow stations:</b> USDA Natural Resources Conservation Service (NRCS), SNOTEL network.</li>
        <li><b>Resorts, runs and lifts:</b> <a href="https://openskimap.org">OpenSkiMap</a>, built from <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> and <a href="https://skimap.org">Skimap.org</a>, with place names from <a href="https://whosonfirst.org">Who’s On First</a>. The data is available under the <a href="https://opendatacommons.org/licenses/odbl/">Open Database License (ODbL)</a>, and so are the resort files made from it for this site.</li>
        <li><b>The shape of the mountains:</b> <a href="https://mapterhorn.com/attribution">© Mapterhorn</a>.</li>
      </ul>

      <h2>Your privacy</h2>
      <p>There is no account. Your mountain, the others you keep or compare, and your choice of inches or cm are saved in this browser only. Clearing the browser’s data removes them. Snowglobe itself collects nothing about you. The site is hosted by GitHub, which can see your internet address, as any website can. Nothing is loaded from anyone else.</p>
    </main>
  );
}
