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
4. Select the `extension` folder from your local checkout. Alternatively, open your fork on GitHub, choose **Code → Download ZIP**, extract it and select the `extension` folder containing `manifest.json`.
5. Open your own Scores page. Click the extension icon in the browser toolbar, check the repository and choose **Connect**. Approve site access. Scores stays open with your current results. Use **Disconnect** to remove the connection. Only one score tracker can be connected at a time.

### 2. Connect Scores to GitHub

If Scores says **You are all set!**, continue to step 3.

Otherwise, follow the [step-by-step GitHub token guide](../docs/github-token.md).
Choose only the repository that will store your scores and give **Contents**
read and write access. Enter the token on your own Scores page only.

### 3. Save your first game

Leave the completed scoreboard open. On Scores, leave the box empty and click
**Submit**. If capture fails, check the warning and retry while the game is still open.

### Recover past games

1. Leave Anthropeum open. Click **Check all past games** on Scores. This
   read-only scan shows how many games can be updated.
2. With GitHub connected, the scan also compares games with your saved scorecards.
3. Click **Save changes** to publish the matching rounds, including
   guesses, to GitHub. Leave Scores open until the update finishes.

Compact records contain scores, guesses, errors and artifact IDs. The score
tracker matches numeric IDs against the Met catalog for Archive, Study and
Gallery. Older imports work without uploading again. Unmatched rounds keep
their stats. Compact records lack territory shapes and answer pins.

## Update the extension

Pull your updated fork or replace your local extension folder with the one from the latest repository ZIP.

1. Open `chrome://extensions` or `edge://extensions`.
2. Find **Anthropeum score capture** and click **Reload** (the circular arrow).
3. Refresh Scores and click **Connect** in the extension if needed.

If capture stops working after a game update, you can still paste a scorecard.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Score only** or no **Submit** button | Open your own hosted Scores page. Reload the extension, refresh Scores and clear the scorecard box. |
| Past games button missing | Open Scores without anything after the final slash in your project URL. Open **Anthropeum score capture** in the toolbar and click **Connect**. |
| Automatic capture failed before building a scorecard | Nothing was saved. Keep the completed scoreboard open and retry **Submit**. |
| Score saved but round details are missing | Retry today with the box empty, or paste the same card and click **Retry archive only**. This keeps the original card and adds missing details. |

## Other ways to save

- **Past games** — Paste the three-line scorecard into Scores. Only today's game can capture round details.
- **Manual GitHub upload** — Upload a scorecard named `M_D` (for example, `12_2`) to the repository root. The workflow reads the date and year from the card and rejects duplicates.
- **Local testing** — Local previews are read-only. Connect the extension on your published Scores page.
