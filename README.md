# Anthropeum Scores

My daily [Anthropeum](https://anthropeum.com) scores.

**[Open the dashboard](https://carterlagasse.github.io/anthropeum/)**

Add new scores through the website, or push a day's result to the repo root as `M_D`.

## Museum links

[Browse the collection](https://carterlagasse.github.io/anthropeum/collection.html)
from any device. Viewing released days requires no extension or account.
GitHub stores the score and a separate collection/YYYY/YYYY-MM-DD.json
record containing the date, ten museum URLs in round order and, from extension 3.0 onward, round statistics.
These files are public immediately. The public site hides today's records until you choose
**Show today's collection**. They appear automatically the next day in your
browser's time zone. Download released links exports the visible dates.

### Setup for submitting scores

1. Run python build_capture.py. In chrome://extensions or edge://extensions
   enable Developer mode and load the local-museum-extension folder.
   For an existing installation, reload it after rebuilding. If an older
   installation holds links that were never uploaded, preserve those before
   switching versions. The capture-only extension cannot access old storage.
2. Refresh the updated score dashboard in the same browser profile.
   For local testing, enable Allow access to file URLs in extension details.
   The local score form also writes real scores to GitHub.
3. Connect the dashboard with a repository token with Contents read and write.
   Only the dashboard uses this token. The extension has no storage permission.

### After playing

Leave today's completed scoreboard open in the same browser profile. On the
dashboard, leave the score box blank and choose **Submit**. **Check capture
without saving** verifies the live capture without a token or GitHub writes.
Pasting a share card still works. Past dates never trigger capture.

Version 3.0 reads only the game's completed record for today's local date
(`anthropeum:played:v2:YYYY-MM-DD`), verifies all ten totals against the
open scoreboard and reads the original museum links in order. It opens
the Atlas overview and expands stats automatically, then restores the
previous selection. It uses no extension cache or direct game data requests.

Each `rounds[i]` corresponds to `links[i]`. It stores score, locationScore,
timeScore, distanceKm, yearError, and guess (lat, lng and year). These are
your public game guesses. The year is the start of the game's 250-year
window. The miss is the game's own error relative to the object's range.
Daily and round vsAverage values are signed point differences from the
displayed player averages at capture. Missing comparisons are null.
Older scoreboard layouts may lack comparisons. Automatic submission needs
a displayed top percentage or an already saved score with a percentile.

Scores and archives are separate writes. Submit again today to retry an
incomplete archive. A matching links-only record can gain statistics using
its GitHub revision. Existing scores and complete archives stay unchanged.
Retries preserve the original percentile even if the live ranking shifts.
A red alert reports capture or upload failures without listing artifacts.

### Publication

The Released collection workflow validates dated files and rebuilds
collection/dates.json on uploads, manual dispatch and daily at 12:17 and
18:17 UTC. Every validated upload is indexed immediately. The public viewer filters
future dates and waits for an explicit reveal before fetching today's links. It reads main directly and falls
back to the GitHub Pages copy. The gallery, catalog and timeline fetch
metadata and available public-domain thumbnails from
[The Met Collection API](https://metmuseum.github.io/). Cleveland works
link directly to their museum pages. If museum data is unavailable, the
original link remains visible. No artwork or descriptions are archived.

### Tests and local preview

    python -B -m unittest test_archive
    node test_capture.cjs
    node test_submission.cjs
    node test_collection.cjs

The tests use simulated browser and network responses. To test a pulled collection locally,
run python archive_daily.py --index-only followed by
python -m http.server 8000 --bind 127.0.0.1 and open
http://127.0.0.1:8000/collection.html. The loopback preview includes today's
real links automatically. A file opened directly reads the GitHub copy.
Use collection.html#preview for fictional data.

### Archive analytics

Open archive.html from a local HTTP server or GitHub Pages. Score and Archive
share the same repository. The gallery remains available through Browse gallery.
The archive reads all visible dates from collection/dates.json. On loopback
today is included automatically. On the public site it requires a reveal.

Scroll or pinch to zoom around the pointer and drag to pan. Map controls also support keyboard zoom.
Score colors change at 30%, 60% and 90% of the maximum for each metric.
The two timeline handles filter by museum date midpoint. Click a region or
country to inspect its rounds. Clear removes the map selection. Reset filters
also clears the date and category filters. Blind spots rank cumulative location
points lost. Game date opens My guesses. Select an artifact to isolate the line from the saved pin to its approximate museum-based origin. Distances are the game's recorded errors.

Museum metadata is looked up in memory through The Met Collection API.
If the museum cannot supply details, the round keeps its score and link.
Links-only days contribute to frequencies but have no score. Culture labels
and medium groupings use approximate rules in archive.js. Guessed countries
use point-in-polygon tests against modern borders. The time comparison uses
the midpoint of the game's 250-year window. Neither comparison changes scores.

world.js contains simplified public-domain Natural Earth 1:50m country
boundaries, label points and subregions from
https://github.com/nvkelso/natural-earth-vector/tree/master/geojson.
Run node test_analytics.cjs for the geographic and scoring tests.
