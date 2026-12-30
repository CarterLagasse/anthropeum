# Maintaining a personal score tracker

Each player owns one fork. The original project publishes updates from its own main branch. Players save games only to their own forks. Use the standard GitHub Pages project URL and the main branch. Custom domains and user sites at the root of a domain are unsupported.

## Setup

Follow the [README](../README.md). Initialization runs once on a fresh fork. It checks the confirmation, skips backing up inherited games, removes the inherited game files, rebuilds empty indexes and changes the repository in `tracker.js`. Initialize before submitting anything. A fork inherits public Git history, including past game files. Initialization and reset leave that history intact.

### Publish the setup page once

1. In your fork, enable **Actions**. Under **Settings → Pages**, choose **Deploy from a branch → main → / (root)** and click **Save**.
2. Open **Actions → Publish Score Tracker → Run workflow**. Select `main` and click **Run workflow** to confirm. Save **Update Score Tracker** for after initialization.
3. Wait for **pages build and deployment** to finish. **Publish Score Tracker** can finish first, while the site still shows a 404. After deployment, open **Settings → Pages → Visit site**.

Initialization and later score changes trigger publishing automatically.

### Initialize your fork

The first deployment serves the public checkout, including inherited files. The dashboard redirects to setup before loading any scores. Setup verifies the fork with GitHub before enabling the token field. The button sends a [repository dispatch](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event) to your fork with its name as confirmation. GitHub receives the token in the authorization header. The workflow receives only the fork name in the payload. Select the browser storage checkbox to reuse the token on Scores.

For manual setup without entering a token, open **Actions → Initialize Score Tracker → Run workflow**, select main and enter the exact owner/repository. Both paths trigger a new deployment on success.

If setup fails, check Actions and Pages are enabled, main permits the workflow to push, and no manual scorecard uploads are pending. Run **Publish Score Tracker** manually to retry a deployment after initialization. For branch sites, the workflow [requests a Pages rebuild](https://docs.github.com/en/rest/pages/pages#request-a-github-pages-build) after automated commits. Existing forks using the GitHub Actions Pages source can keep using that deployment method.

## Missing scores after a refresh

If your games are in `data/games` but Scores is empty or outdated, open **Actions → Process games**. Click **Enable workflow** if prompted, then **Run workflow** on main. Wait for publishing to finish and refresh Scores. You do not need to upload the games again.

## Appearance

Open **••• → Theme** on any dashboard page. Choose Light, Dark or System and pick an accent color. Your choice stays in this browser for this score tracker. Score tile colors stay the same.

## Get updates

Initialized forks check upstream every Monday at 11:37 UTC by default. The workflow commits only when application files change. Automatic updates mean you trust upstream code with your site, browser token and future workflow runs.

Save the scoring token on Scores, then open **••• → Automatic updates**. Switching it off stops weekly checks. Switching it on also requests an immediate update. This setting is committed to `update-settings.json` in the fork and applies across devices. Before the first switch change, the repository variable `TRACKER_AUTO_UPDATE=false` can override the default.

**••• → Check for updates** immediately requests a check and applies available application changes even if weekly checks are off. Follow progress in **Update history**. To run without a saved token, use **Actions → Update Score Tracker → Run workflow** on main. A successful update triggers **Publish Score Tracker**. If a concurrent push wins, rerun the update. There is no force push.

- Updates copy the three HTML pages, README, assets, extension, scripts, tests, docs and shared data/reference files from one upstream main revision. The commit records its hash. Edits to these files can be overwritten. Files removed upstream stay in your fork.
- Games, generated indexes, tracker.js, workflows and repository settings stay local to the fork. Workflow upgrades require a separate review and manual copy of the relevant YAML files.
- An unpacked extension still needs a [local update](../extension/README.md#update-the-extension). GitHub cannot refresh files on your computer.

## Backup and reset

**••• → Download backup** downloads the current main branch. Store the ZIP somewhere safe. To start over, open **Reset personal data**, run **Reset Score Tracker** on main and type the exact owner/repository. It keeps your repository configuration, token and extension connection. It clears game files and regenerates empty indexes. It does not clear Anthropeum's browser history.

Reset Score Tracker verifies a ZIP and uploads it as the **tracker-backup** run artifact before pushing. Download it from the workflow summary within 14 days or sooner if your repository limits retention. To restore a reset, extract the backup, copy the desired files from `data/games` to the same paths in your fork and commit them to main. Keep your current tracker.js. **Process games** rebuilds indexes.
