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

The dashboard creates one daily record through the GitHub Contents API. It reads
the current revision before an update and only fills missing information on a
matching day. The hosted site reads main directly, with the Pages copy as fallback.
Local HTTP previews use the working tree.

The Process games workflow converts manual uploads, validates all daily files
and regenerates both indexes when games change, on manual dispatch and daily.
A failed push retries from the latest main. Tests also run separately on pushes
and pull requests. Neither workflow needs a personal token or external server.

## Geography

The map uses museum countries, inferred countries or approximate cultural areas.
The Game date view connects your saved pin to a representative origin. The
displayed distance is the game's actual recorded miss. Study compares countries
using modern borders and compares periods using date midpoints. Only groups
with two or more matching misses count as repeated mistakes.

Museum details come from [The Met Collection API](https://metmuseum.github.io/).
Cleveland records link directly to the museum. Missing metadata does not
invalidate the link or score.
