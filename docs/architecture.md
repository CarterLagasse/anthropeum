# Site architecture

The three HTML entry points stay at the repository root for GitHub Pages.
CSS lives under `assets/css`. Each page loads classic scripts in dependency
order, without a frontend build step.

- `assets/js/shared` provides formatting, data loading, score colors and tab switching.
- `assets/js/scores` contains statistics, charts, dashboard rendering and GitHub submission.
- `assets/js/archive` contains the map, museum lookups, filters, analysis, Study and gallery.
- `data/reference` defines region membership, cultural areas, eras and medium patterns.
  The first matching medium pattern wins. Era starts are inclusive.
- `assets/js/vendor/world.js` contains simplified public-domain [Natural Earth](https://www.naturalearthdata.com/) boundaries and label points.
- `extension` reads completed results in the browser. Only Scores handles GitHub writes.

## Publishing

See [fork maintenance](forks.md) for initialization, selective updates, backups and Pages deployment. The repository-specific tracker.js stays outside the application update paths.

The dashboard creates one daily record through the GitHub Contents API. It reads
the current revision before an update and only fills missing information on a
matching day. The hosted site reads main directly, with the Pages copy as fallback.
Local HTTP previews use the working tree.

The Process games workflow converts manual uploads, validates all daily files
and regenerates the score, archive and gallery indexes when games change, on manual dispatch and daily.
A failed push retries from the latest main. Tests also run separately on pushes
and pull requests. Neither workflow needs a personal token or external server.

## Geography

The daily map shows saved guesses. A line ends at the boundary point rendered
by the game for that guess when available. Otherwise, a hollow diamond marks
an estimate at the recorded distance in the direction of a representative
location. Estimates are display-only. Inside guesses and misses without a
known direction have no line.
Overview coordinates still represent estimated countries or cultural areas.
Study and Gallery prefer game labels and dates, with museum metadata as fallback.
Study uses modern borders for guesses and date midpoints for periods.

The extension reads completed results from browser storage. To read the rendered
map's review properties it runs the scoreboard collector in the page's main
JavaScript world. It checks round number, score, guess and distance before
returning a pin. This depends on Results Atlas and React internals and may stop
working if the page changes. Scores independently checks the distance before
upload. The extension simplifies the already displayed territory polygons
on a coordinate grid. It makes no requests for geographic files. Each game
keeps its own outlines so a later change to a territory cannot alter an older
map. The GitHub token stays on the dashboard.

Historical analysis uses a small [catalog subset](data-format.md#historical-import-through-december-28-2026).
Gallery and newly linked objects use [The Met Collection API](https://metmuseum.github.io/).
Cleveland records link directly to the museum. Missing metadata does not
invalidate the link or score.
