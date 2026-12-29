# Anthropeum score capture

## Save today's game

1. Finish the game and leave the **completed scoreboard** open.
2. Open [Scores](https://carterlagasse.github.io/anthropeum/) in another tab in the same browser profile.
3. **Leave the scorecard box empty** and click **Submit**.

The extension opens all ten rounds for you, reads the scorecard, stats, guesses
and museum links, then restores your selected round. Scores saves the game to
GitHub. The extension keeps no local archive.

**Game records are public immediately**, including your guesses. The hosted
archive and gallery hide today's details until you choose to reveal them.

## First-time setup

### 1. Install the extension (for additional statistics)

1. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. If you have the old `local-museum-extension` entry, remove it.
3. Turn on **Developer mode** and click **Load unpacked**.
4. Select the **`extension` folder** inside your local copy of this repo.
   It's the folder containing `manifest.json`.

### 2. Connect Scores to GitHub

1. Open or refresh [Scores](https://carterlagasse.github.io/anthropeum/) and scroll to **GitHub token**.
   If a token is already saved, skip this step and the next two.
2. [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new).
   Select only the `anthropeum` repository and set **Contents** to **Read and write**.
3. Paste the token into **GitHub token** on Scores and click **Save token**.
   Scores stores it in this browser and never sends it to the extension.

### 3. Check that it works

With today's completed scoreboard open, click **Check capture without saving**
on Scores. This tests whether the extension can read the game without uploading
anything. Click **Submit** when you're ready to save.

### Check location capture

**Check capture without saving** reports how many outlines, territory labels and map
results were verified. An inside guess counts as verified. A miss needs a
boundary pin that matches the recorded distance. Missing pins may appear as hollow estimates on the daily map.
You can submit the same game again today to fill gaps.

### Recover past games

1. Leave Anthropeum open and click **Check all past games** on Scores. This
   read-only scan reports the compact record count and earliest available date.
2. With GitHub connected, the scan also compares games with your saved scorecards.
3. Click **Save missing details** to publish the matching rounds, including
   guesses, to GitHub. Leave Scores open until the update finishes.

Compact records contain scores, guesses and errors. They lack museum links,
territory shapes and answer pins. Games recovered without links appear in
Archive only. Full records can also supply territory labels and dates.

## Update after a git pull

1. Open `chrome://extensions` or `edge://extensions`.
2. Find **Anthropeum score capture** and click **Reload** (the circular arrow).
3. Refresh the Scores tab.

Compatability with old extension versions cannot be guaranteed. Whenever there are updates to the Anthropeum scoring page, I will push out an updated version. Copy and pasting the score card will always work. 

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Score only** or no **Submit** button | Use the hosted [Scores](https://carterlagasse.github.io/anthropeum/) page. Reload the extension, refresh Scores and clear the scorecard box. |
| Automatic capture failed before building a scorecard | Nothing was saved. Keep the completed scoreboard open and run **Check capture without saving** for details. |
| Score saved but round details are missing | Retry today with the box empty, or paste the same card and click **Retry archive only**. This keeps the original card and adds missing details. |

## Other ways to save

- **Past games** — Paste the three-line scorecard into Scores. Only today's game can capture round details.
- **Manual GitHub upload** — Upload a scorecard named `M_D` (for example, `12_2`) to the repository root. The workflow reads the date and year from the card and rejects duplicates.
- **Local testing** — Capture doesn't run on localhost. To use a local file, enable **Allow access to file URLs** in the extension's settings and open the repo's `anthropeum/index.html` directly.
