# Anthropeum

Track your scores, browse past games and study your guesses on your own GitHub Pages site.

## Start your own tracker

1. **Fork** this repository into your personal GitHub account. Keep the default branch named `main`. Start from the original project so initialization can recognize the inherited data.
2. Open **Actions** in your fork and enable workflows. Under **Settings → Pages**, choose **GitHub Actions** as the source.
3. Run **Actions → Publish Tracker → Run workflow** on `main` once. When it finishes, open your URL under **Settings → Pages**, normally `https://USERNAME.github.io/REPOSITORY/`.
4. Verify the fork name. Enter a [fine-grained token](docs/github-token.md) for this fork with **Contents → Read and write**. Click **Initialize my tracker** and confirm. This clears inherited games from main without creating a backup. Git history stays intact. The dashboard opens after deployment.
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
