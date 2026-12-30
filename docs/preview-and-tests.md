# Local preview and tests

Run commands from the repository root with Python 3.13 and Node.js 22 or later.

## Preview the site

```sh
python scripts/preview.py
```

The server opens [Scores](http://127.0.0.1:8000/) and serves only site files.
Press Ctrl+C to stop it. The preview reads local JSON and shows today's game
automatically.

Open [the fork initialization preview](http://127.0.0.1:8000/assets/setup/index.html) to inspect the disabled initialization form. Open [the setup preview](http://127.0.0.1:8000/?setup) to see a new score tracker without changing your games. Local previews are read-only. Submission and capture require the configured GitHub Pages Scores URL.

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
node tests/test_connection.cjs
node tests/test_collection.cjs
node tests/test_setup.cjs
node tests/test_updates.cjs
node tests/test_submission.cjs
```

## Territory preview

Open `http://127.0.0.1:8000/archive.html?demo=territories` while running the
preview server. This local-only view uses fictional scores and four modern
borders to test all location score colors without opening a daily game.
