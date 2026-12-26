# Anthropeum Scores

My daily [Anthropeum](https://anthropeum.com) scores.

**[Open the dashboard](https://carterlagasse.github.io/anthropeum/)**

Add new scores through the website, or push a day's result to the repo root as `M_D`.

## Personal museum link archive

### Save a score and collect museum links together

1. Run python build_capture.py to package the extension. In chrome://extensions
   or edge://extensions enable Developer mode, then Load unpacked and select
   local-museum-extension. Reload an existing installation after rebuilding.
   For a local dashboard also enable Allow access to file URLs in Details.
2. Refresh the dashboard in the same browser profile. Leave the completed
   daily scoreboard open on https://anthropeum.com/ in another tab.
3. Paste the share message and click **Add score + archive**. If you see
   **Add score** alone, only the normal GitHub score upload is connected.
   Even the local dashboard writes real scores to GitHub when submitted.
4. For today only (browser local time), after GitHub accepts the score, the extension finds a completed scoreboard
   matching the total and ten tile colors, expands the rounds and stores ten
   distinct museum URLs under the pasted date. It opens the private collection
   and loads museum details. Existing dates stay intact. The scoreboard does
   not independently confirm the pasted date, so use the matching share text.

If capture fails, paste the same result again today and choose **Retry archive
only**. The date, total, tile sequence and percentile must match. Existing
links are left alone. Past and future scores never trigger automatic capture.
Older duplicate scores stay blocked. You can still enter past links manually.

The dashboard bridge runs only on the project dashboard URLs listed in the
manifest. It sends the date, score and tile colors, never the GitHub token.
Host permission for Anthropeum lets the extension inspect the other tab.
The extension makes no direct game data requests. Opening normal panels may
load resources. If a scoreboard changes or cannot be matched, the score remains
saved. To retry links only, click the extension on the completed scoreboard
and verify the date. From another site the toolbar button opens the archive.
Removing the extension deletes its storage. This archive is separate from the
local HTML file and GitHub Pages. GitHub Actions cannot read browser tabs.

### Local paste option

Open collection.html as a local file. Use **Add museum links on this device**
to enter a date and ten distinct Met or Cleveland object URLs in round order, one per line.
The local preview accepts today's links. Dates and links stay in localStorage
for that browser and file location. Clearing site data or moving the file can
lose access. No local entries are sent to GitHub. Gallery, Catalog and Timeline
share a search field. The sample game is fictional.

For Met links, the browser requests each selected object's metadata directly from
[The Met Collection API](https://metmuseum.github.io/). Cleveland records link directly to the original museum page. The Met receives
object IDs. Public-domain thumbnails load from the museum when available.
The page keeps details in memory and shows a link if the API fails. No images,
titles or descriptions go into the archive. The museum may omit location or
date fields. The timeline uses the beginning of each dated range.

### Optional public archive

GitHub Pages shows only released days in the repo. Anything committed to a
public repo is public, including the links. Local entries stay separate.
The Met API cannot identify which objects appeared in a daily game.
The score share text has no object IDs. Anthropeum's
[robots file](https://anthropeum.com/robots.txt) excludes its game data paths.
The scheduled job makes no requests there.

The optional Released collection workflow is inactive without ARCHIVE_FEED,
an Actions secret for an authorized HTTPS source of dated link lists.
It requests /YYYY-MM-DD.json (64 KiB maximum, no redirects). Only two keys
are accepted. The date must be YYYY-MM-DD and links must be an ordered array
of ten unique Met collection URLs or Cleveland /art/ACCESSION URLs.
See example() in test_archive.py for a generated fixture. The importer checks
the link format and uniqueness. Museum availability is checked at viewing time.
No daily link feed or exact game reset time has been verified.

### Scheduling and safeguards

The provisional schedule is 12:17 UTC and 18:17 UTC (second attempt).
Only the previous calendar day in UTC-12 can be imported by the workflow.
At 12:00 UTC yesterday has ended in every civil time zone. This conservative
cutoff may delay publication beyond the game reset. The browser checks it too.
The workflow has no current-day override. No unreleased files belong in this repo.

Run Actions > Released collection > Run workflow on main for a manual retry.
Each run tries up to three reads with backoff, verifies all ten rounds, then
writes collection/YYYY/YYYY-MM-DD.json and collection/dates.json. Existing days
are checked without fetching again. Invalid or incomplete data stops publication.
The job retries push conflicts with the score workflow. It does not backfill
missed days. Verify Pages deployment settings before enabling live publication.
The workflow commits files to main and has no separate Pages deployment step.

### Local tests

Run these commands from the repo root. No network or credentials are needed.

    python -B -m unittest test_archive
    node test_collection.cjs
    node test_capture.cjs
    node test_submission.cjs

The Python tests cover release boundaries, retries, preservation, malformed data
and blocked game hosts. The Node checks use a simulated DOM and feed for tab
switching, filtering, escaping and exclusion of future dates. To inspect the
hosted layout locally run python -m http.server 8000 --bind 127.0.0.1 and visit
http://127.0.0.1:8000/collection.html#preview.
