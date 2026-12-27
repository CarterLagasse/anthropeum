# Anthropeum score capture

In chrome://extensions or edge://extensions, enable Developer mode and choose
**Load unpacked**. Select this repository's `extension` directory, which contains
manifest.json. If migrating from local-museum-extension, remove the old entry first.
After future pulls, use **Reload** on this extension and refresh the dashboard.
There is no copy or build step.

Capture runs on request from the hosted dashboard or its permitted local file
URL. For the file URL, enable Allow access to file URLs. Use the hosted page
for normal submissions. No GitHub token is sent to the extension.

The extension checks the ten scores on the open scoreboard against today's
completed game, reads the expanded comparison statistics and visits each
round panel for its museum URL. It restores the original selection. It does
not maintain a local archive. If a page changes, keep the scoreboard open
and run **Check capture without saving** to see the diagnostic.

## Save and retry

Connect Scores to this repository with a GitHub token that has Contents read
and write access. Use **Check capture without saving** to verify capture
without uploading anything.

Only today's game can trigger capture. If automatic capture fails before a
card can be built, nothing is saved. If a pasted card was saved without
details, submit again today to add them without replacing the original card.

For manual uploads, put a share card named `M_D` in the repository root.
The workflow reads the date and year from the card and rejects duplicates.
