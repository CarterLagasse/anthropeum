# Anthropeum score capture

## Save today's game

1. Finish the game and leave the **completed scoreboard** open.
2. Open your Scores page in another tab in the same browser profile.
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
4. Select the `extension` folder from your local checkout. For a fork, you can also download `extension.zip` from your published site by adding `extension.zip` to the end of its project URL. Extract it and select the folder containing `manifest.json`.
5. Open your own Scores page. Click the extension icon in the browser toolbar, check the repository and choose **Connect**. Approve site access. Your tab reloads. Use **Disconnect** to remove the connection. Only one tracker can be connected at a time.

### 2. Connect Scores to GitHub

If Scores says **A token is saved in this browser**, continue to step 3.

Otherwise, follow the [step-by-step GitHub token guide](../docs/github-token.md).
Choose only the repository that will store your scores and give **Contents**
read and write access. Enter the token on your own Scores page only.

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

1. Leave Anthropeum open. Select **Include missing past games without a scorecard** if you want new dates too. This starts checked. Uncheck it to limit recovery to games you already saved. Click **Check all past games** on Scores. This
   read-only scan reports the compact record count and earliest available date.
2. With GitHub connected, the scan also compares games with your saved scorecards.
3. Click **Save changes** to publish the matching rounds, including
   guesses, to GitHub. Leave Scores open until the update finishes.

Compact records contain scores, guesses and errors. They lack museum links,
territory shapes and answer pins. Games recovered without links appear in
Archive only. Full records can also supply territory labels and dates.

## Update the extension

Pull your updated fork or extract its latest extension ZIP into the same folder.

1. Open `chrome://extensions` or `edge://extensions`.
2. Find **Anthropeum score capture** and click **Reload** (the circular arrow).
3. Refresh Scores and click **Connect** in the extension if needed.

If capture stops working after a game update, you can still paste a scorecard.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Score only** or no **Submit** button | Open your own hosted Scores page. Reload the extension, refresh Scores and clear the scorecard box. |
| Automatic capture failed before building a scorecard | Nothing was saved. Keep the completed scoreboard open and run **Check capture without saving** for details. |
| Score saved but round details are missing | Retry today with the box empty, or paste the same card and click **Retry archive only**. This keeps the original card and adds missing details. |

## Other ways to save

- **Past games** — Paste the three-line scorecard into Scores. Only today's game can capture round details.
- **Manual GitHub upload** — Upload a scorecard named `M_D` (for example, `12_2`) to the repository root. The workflow reads the date and year from the card and rejects duplicates.
- **Local testing** — Local previews are read-only. Connect the extension on your published Scores page.
