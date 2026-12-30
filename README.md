# Anthropeum

Track your scores, browse past games and study your guesses on your own GitHub Pages site.

## Start your own score tracker

1. **Fork** the original repository. Keep the default branch named `main`.
2. In your fork, open **Actions** and enable workflows when prompted. Open **Update Score Tracker** and click **Enable workflow** if prompted for weekly updates.
3. Open **Settings → Pages**. Under **Build and deployment**, select **Deploy from a branch**, choose **main** and **/ (root)**, then click **Save**. Once published, open **Visit site** on that page. No manual workflow run is needed.
4. Verify the fork name. Enter a [fine-grained token](docs/github-token.md) for this fork with **Contents → Read and write**. Click **Initialize my score tracker** and confirm. This clears inherited games from main without creating a backup. Git history stays intact. The dashboard opens after deployment.
5. Follow the [extension setup](extension/README.md#first-time-setup). To bring in games from this browser, open Anthropeum and choose **Check all past games** on Scores. Review the count before saving.

**Initialized forks check for updates automatically every Monday.** For an immediate update, click **••• → Check for updates**. Use **Automatic updates** in the same menu to change the weekly schedule. Avoid **Sync fork**, which can bring the original player's games back. [Turn off weekly updates or review what changes](docs/forks.md#get-updates).

## Save a game

Leave the completed scoreboard open, go to your Scores tab and click **Submit**
with the box empty. You can also paste a three-line scorecard without the extension.

Each day gets one JSON file in `data/games/YYYY/`. **Games and guesses are public immediately.** The hosted archive and gallery hide today's details until you choose to reveal them.

## Repository guide

- [Create and connect a GitHub token](docs/github-token.md)
- [Local preview and tests](docs/preview-and-tests.md)
- [Game format and validation](docs/data-format.md)
- [Site architecture and workflows](docs/architecture.md)
- [Extension setup and updates](extension/README.md)
