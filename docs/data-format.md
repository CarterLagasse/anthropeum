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

Resubmitting a matching completed game fills missing fields only. Recovery of
past games requires all ten saved scores, guesses and errors to match the
existing GitHub record. It cannot recover rendered boundary pins from storage.
