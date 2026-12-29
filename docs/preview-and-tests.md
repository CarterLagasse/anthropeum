# Local preview and tests

Run commands from the repository root with Python 3.13 and Node.js 22 or later.

## Preview the site

```sh
python scripts/preview.py
```

The server opens [Scores](http://127.0.0.1:8000/) and serves only site files.
Press Ctrl+C to stop it. The preview reads local JSON and shows today's game
automatically.

**Submitting a card with a connected token writes to the real GitHub repository.**
Automatic capture is available on the hosted dashboard and the permitted local
file URL. It is unavailable on localhost.

If you pulled a game before GitHub Actions finished, rebuild the indexes from
the daily records and refresh the page.

```sh
python -B scripts/build_indexes.py
```

## Run the tests

```sh
python -B -m unittest discover -s tests
node tests/test_analytics.cjs
node tests/test_capture.cjs
node tests/test_collection.cjs
node tests/test_submission.cjs
```

## Territory preview

Open `http://127.0.0.1:8000/archive.html?demo=territories` while running the
preview server. This local-only view uses fictional scores and four modern
borders to test all location score colors without opening a daily game.
