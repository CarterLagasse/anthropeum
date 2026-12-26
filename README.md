# Anthropeum Scores

My daily [Anthropeum](https://anthropeum.com) scores.

**[Open the dashboard](https://carterlagasse.github.io/anthropeum/)**

Add new scores through the website, or push a day's result to the repo root as `M_D`.

## Museum links

[Browse the collection](https://carterlagasse.github.io/anthropeum/collection.html)
from any device. Viewing released days requires no extension or account.
GitHub stores the score and a separate collection/YYYY/YYYY-MM-DD.json
record containing only the date and ten museum URLs in round order.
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

Leave the completed daily scoreboard open. Paste the share text into the
dashboard and click **Add score + archive**. If you see **Add score** alone,
the extension is not connected or the date is outside today in local time.

After a successful score submission the dashboard checks GitHub for that date.
If the link file is absent, the extension matches the total and ten tile colors,
opens the completed round panels, reads the museum links and returns them to
the dashboard. The original expanded row is restored. The extension makes no
requests to game data directories. The dashboard checks the URLs and uploads
a complete record to GitHub. Wait for the museum upload confirmation.

Scores and links are separate writes. If capture or upload fails, keep the
scoreboard open and paste the same share text again today. **Retry archive only**
will leave your score unchanged. Existing files are never overwritten.
A red dashboard alert distinguishes a missing or mismatched scoreboard,
unreadable round details, missing or duplicate links, extension errors and
GitHub failures. A layout warning means capture failed and the site may
have changed. These checks run during capture, not as a background monitor.
The warning contains no artifact details. No link cache or offline upload queue is kept. Past scores do not trigger capture.
The game does not expose a separate date in each round, so use the matching
daily result. GitHub Actions cannot access your browser tabs.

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
