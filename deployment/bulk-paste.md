# Bulk paste release — December 8, 2026

- Repository: https://github.com/peppeg2020/Make-a-List
- Starting branch: `main`.
- Exact baseline: `e004fb7adf63dd9ce0053bc815c6344005baf46b`.
- Recovery branch, local and GitHub: `backup/before-bulk-paste-2026-12-08`.
- Work used a clean, separate clone. Existing exported app files were not edited.

Paste newline-separated text into the existing Add a new item input. Multiline
paste immediately adds one unchecked normal card per nonempty trimmed line,
keeping line order and duplicates. CRLF, LF and CR separators are supported.
Single-line paste still waits for Enter or +. Existing text selections are
replaced as in ordinary paste. New cards go above existing items as before.

## Verification before release

`node --test tests/bulk-paste.test.mjs backup-server/*.test.mjs`: 21 passed.
Coverage includes blank lines, CRLF/LF/CR, emoji, punctuation, duplicates, unique
IDs, unchanged existing items/photos, selection replacement, single entry,
local-storage save/load, and delegation to the existing IndexedDB/backup path.

Chrome against the local app: pasted mixed CRLF/LF and blank lines; confirmed
four unchecked cards in source order with emoji and literal markup characters.
Confirmed single-line paste waits for submission, Enter adds one card, + adds
one card, blank paste adds none, and check-off still moves a card to Completed.
Reloaded and reopened the list: all cards, order and completion persisted through
the actual browser storage path. Test data used only the local development origin.
All styles and the entire detail/card rendering code match the baseline exactly.

## Rollback

Prefer `git revert <bulk-paste-change-commit>` on current main, followed by
`git push origin main`, then verify the existing GitHub Pages deployment.
This undoes the feature without resetting later history or deleting user lists.
To recover the exact prior source separately, check out the recovery branch or
baseline SHA above. Do not clear browser storage: cards use the original schema.
