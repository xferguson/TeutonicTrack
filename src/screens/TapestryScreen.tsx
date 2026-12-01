import '../tapestry/tapestry.css';
import { events } from '../app/events';
import type { Thread } from '../contracts/content';
import { activeLangs } from '../settings/store';
import { loadError, loaded, rows, saveError, startTapestry } from '../tapestry/store';
import { summarise, type TapestryRow } from '../tapestry/rows';

// Weave rows from the moment the app starts, not only while this screen is open.
startTapestry(events, () => activeLangs.value);

const ROW_HEIGHT = 10;
const GAP = 2;
const WIDTH = 100;

function Row({ row, y }: { row: TapestryRow; y: number }) {
  const band = WIDTH / row.langs.length;
  return (
    <g class="row" transform={`translate(0 ${y})`}>
      {row.langs.map((code, i) => (
        <rect class={`band lang-${code}`} x={i * band} y={0} width={band} height={ROW_HEIGHT} />
      ))}
      <line class="stitch" x1={0} x2={WIDTH} y1={ROW_HEIGHT / 2} y2={ROW_HEIGHT / 2} />
    </g>
  );
}

export function TapestryScreen({ threads }: { threads: readonly Thread[] }) {
  const list = rows.value;
  const gloss = (id: string) => threads.find((t) => t.id === id)?.gloss;
  const height = list.length * (ROW_HEIGHT + GAP) - GAP;
  return (
    <section class="tapestry" aria-label="Tapestry">
      <h2>Tapestry</h2>
      {loadError.value && <p role="alert">Your saved tapestry could not be read, so new rows will not be saved: {loadError.value}</p>}
      {saveError.value && <p role="alert">Could not save your tapestry. New rows will be lost when you close the app.</p>}
      {!loaded.value ? (
        <p class="muted">Loading…</p>
      ) : list.length === 0 ? (
        <p class="muted">
          Nothing woven yet. Open the Loom and place each word in its language; when a round is complete, it becomes
          the first row of your tapestry.
        </p>
      ) : (
        <>
          <svg
            class="cloth"
            viewBox={`0 0 ${WIDTH} ${height}`}
            role="img"
            aria-label={summarise(list, gloss)}
            preserveAspectRatio="xMidYMin meet"
          >
            {list.map((row, i) => (
              <Row key={row.threadId} row={row} y={i * (ROW_HEIGHT + GAP)} />
            ))}
          </svg>
          <p class="muted">
            {list.length} {list.length === 1 ? 'row' : 'rows'} woven, one for each thread you have completed.
          </p>
        </>
      )}
    </section>
  );
}
