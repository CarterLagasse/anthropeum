# Daily game records

Each UTF-8 file under `data/games/YYYY/` is named by its game date.
The following example is fictional.

```json
{
  "version": 1,
  "date": "2024-02-29",
  "score": 70000,
  "percentile": 12,
  "tiles": "GGGGGGGGGG",
  "scorecard": "Anthropeum.com · Feb 29 2024\n🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩\n70,000 · top 12% of players today",
  "vsAverage": null,
  "rounds": []
}
```

Parsing JSON restores actual line breaks in `scorecard`. Pasted cards preserve
the submitted text. Blank submissions construct the share format from the
completed game and the displayed top percentage. A retry keeps the stored card
and percentile even if the live ranking has changed.

When importing a missing date from completed browser history, ten validated rounds
supply the total and tiles. Both `scorecard` and `percentile` are null until a
matching card is pasted in Scores. Unknown finishes are excluded from percentile
statistics and difficulty calculations. A matching card preserves the rounds.

An empty array marks a score-only day. A detailed game has ten rounds. Each
includes the one-based round number, museum (`met` or `cleveland`), museumId,
url, score, locationScore, timeScore, distanceKm, yearError, vsAverage and
guess with lat, lng and year. Year is the start of the 250-year guess window.
Comparisons are signed point differences. Missing comparisons use null.

Validation checks the date, path, card fields, ordered tiles, distinct museum
URLs and IDs, coordinate ranges, component totals and daily total. The archive
index includes only dates with complete round arrays. Scores includes both kinds.
Original scorecards and round data stay in the daily files.

## Optional round answers

A round may include an `answer` object. Missing fields are omitted. Earlier
records without this object remain valid.

- `polity` and `culture` are the game's territory and culture labels.
- `beginYear` and `endYear` are the inclusive game date range.
- `inside` records whether the guess was inside the territory.
- `pin` contains `lat` and `lng` for the boundary point shown for this miss.
  It is specific to the guess. Its great-circle distance from the guess must
  match `distanceKm` within 100 metres using a 6,371 km Earth radius.

- `outline` stores up to 200 simplified polygons per round, capped at 20,000
  characters. Each polygon is one string of space-separated longitude,latitude
  pairs in hundredths of a degree. Semicolons separate outer rings and holes.
  Outlines are display-only. Scoring and pin validation use the game's values.

## Past games

Recovery scans full records and the browser's `anthropeum:archive:v1` object.
Recovery includes missing games even without
a scorecard. The scan is read-only until you confirm the save. Scores recomputes
streaks, totals, averages and charts from all confirmed dates immediately.
Existing cards must match the date, total, tile bands and component scores.
When rounds exist, guesses and errors must match as well. History cannot restore rendered boundary pins or territory outlines.

Each unresolved round retains a string `artifactId` with null `url`, `museum`
and `museumId`. Other rounds on the same day can have verified museum links.
Archive and Gallery use `dates.json` for all detailed games, including earlier
imports with no stored links. The legacy `gallery.json` index lists only games
with at least one stored link.

The score tracker checks numeric artifact IDs against a snapshot of
[the Met's object IDs](https://collectionapi.metmuseum.org/public/collection/v1/objects).
This assumes the game uses Met numbers for numeric IDs. A catalog match
confirms the object exists but cannot rule out overlapping museum IDs.
Existing scoreboard links take precedence. The site resolves older imports
when displaying them. Saving a recovery also writes matched links to the daily
files. Run `python scripts/build_met_ids.py` to refresh the shared directory
before a release. In `data/reference/met-ids.json`, each pair of hex digits
encodes eight consecutive IDs, lowest bit first.

## Historical import through December 28, 2026

The one-time import matched 133 scorecards by date, score and tile order. Ten
longitudes were wrapped to the equivalent point within ±180°. The game supplied
the guesses, scores, errors and inside flags. No missing comparisons, boundary
pins or historical borders were inferred for storage.

All 30 previously linked round IDs agreed with the Met object numbers. The
import used this correspondence only for IDs in the Met's public catalog.
Of 1,330 rounds, 1,328 have catalog matches, including the 30 original links.
One ID on November 27 and one on December 4 remained unlinked at import.

August 18 had no browser record. August 22 conflicted with the saved score.
Both remain score-only. Four dates without original scorecards were excluded.

`data/reference/historical-met.json` is a filtered, reformatted subset of
[The Met's CC0 Open Access catalog](https://github.com/metmuseum/openaccess).
It contains catalog labels, geography, material and dates keyed by object ID.
Archive and Study use these fields to avoid one network request per historical
object. Gallery loads live museum records for the selected day. No images or
descriptions are bundled. Catalog dates can differ from game dates. In 52
linked rounds the catalog date range does not reproduce the saved year error.
Always use the recorded error for performance statistics.
