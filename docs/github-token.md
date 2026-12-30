# Connect Scores to GitHub

Scores uses a fine-grained personal access token to save game files in one
GitHub repository. You can browse the site without a token.

**Check the destination first.** Open your own Pages site.
On the setup page, confirm the repository name before clicking **Initialize my tracker**. You can save the token for scoring by checking the box. On Scores, check that **Saving to** names your fork. Never enter a token on someone else's site.

## Create the token

1. Sign in to GitHub with the account that owns the score repository.
2. Open [New fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
   To get there manually, click your profile picture and choose **Settings** →
   **Developer settings** → **Personal access tokens** → **Fine-grained tokens**
   → **Generate new token**.
3. Enter a **Token name** such as `Anthropeum Scores`.
4. Set **Resource owner** to the account that owns the repository. For a
   repository under your personal account, choose your GitHub username.
5. Choose an **Expiration** you can remember to renew, such as 90 days.
6. Under **Repository access**, choose **Only select repositories**. Open
   **Select repositories** and select just your score repository.
7. Under **Permissions**, click **Add permissions**. Find **Contents** under
   repository permissions and set its access level to **Read and write**.
8. Review the selection. You should see one repository, **Contents** with read
   and write access, and automatic **Metadata** read access. Leave all other
   permissions off, including Actions, Pages and Workflows.
9. Click **Generate token**. Complete any sign-in check and copy the token
   before leaving the page. Keep it private. Never commit it or share it in chat.

## Save it in Scores

1. Open your own Scores page in the browser profile you use to play.
2. Scroll to **GitHub token** at the bottom, paste the token into the password
   field and click **Save token**.
3. Look for **A token is saved in this browser.** Scores stores it in this
   browser's local storage. The extension never receives it.

**Check capture without saving** tests the extension only. The first real
submission tests writing a file. Game records, including guesses, are public
immediately when saved to a public repository.

## Troubleshooting

- **Repository missing from the list** — Check the resource owner and the
  account you're signed into.
- **GitHub rejected the token** — Check whether it expired or was revoked.
  Create a replacement and use **Remove token from this browser** before saving it.
- **Can't write to the repository** — Verify the repository selection and
  **Contents → Read and write**. Check the dashboard destination before
  granting any more access.
- **Token exposed** — Revoke it in [GitHub's fine-grained token settings](https://github.com/settings/personal-access-tokens).
  Removing the browser copy alone leaves the token active on GitHub.

See GitHub's [token setup guide](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
and [file creation permissions](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents).
