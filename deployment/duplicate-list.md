# Duplicate this List — release notes

Open any list, tap its top-right **•••** menu, then **Duplicate this List**.
Choose a name and tap **Duplicate**. The default name adds “(copy)”. The new
list opens immediately with every item unchecked, including items completed
in the source. Cancel creates nothing.

Every text card, photo, caption and list icon is retained. The underlying manual
item order is preserved; items formerly shown in the Completed section return
to that order because all cards in the copy are now unchecked. IDs and dates
are fresh. Photo arrays and other nested data are copied independently. The
source list, including its timestamps and progress, is left unchanged.
Styles, card rendering, sizes, colors, and existing operations are unchanged.
This feature uses the existing local save and cloud backup paths; it does not
introduce device syncing.

## Recovery baseline

- Starting branch: `main`, clean working tree.
- Exact prior commit: `2f5ac3c43aa4b2fbe5ae61dadd66b1baa61aab69`.
- Recovery branch, local and on GitHub:
  `backup/before-duplicate-list-2026-12-08`.
- Original exported app folder was not edited.

## Verification

- `node --test tests/*.test.mjs backup-server/*.test.mjs`: 29 passing tests.
- New tests cover completed and pending cards, emoji, multiple and legacy
  photos, photo-only cards, item order, original timestamps, independent edits,
  unique IDs, cancellation, blank names, missing sources, empty lists, repeated
  submission, save/load, and existing IndexedDB/automatic backup delegation.
- Chrome at 390 × 844: inspected the exact menu label and naming dialog;
  canceled without creating a list; named and duplicated a seven-card list
  containing a real photo and mixed completion states. All seven copied cards
  started unchecked and all text/photos matched. Edited and checked a copy
  card, reloaded, and confirmed the copy persisted and the source remained
  unchanged. Temporary browser size override was reset afterwards.
- All styles and detail/card rendering code match the prior version exactly.
- Physical iPhone/Safari testing and real cloud-account backup were not performed.

## Rollback

Revert the feature commit on current `main` with `git revert <feature-commit>`,
then `git push origin main`. Verify the GitHub Pages deployment completes.
The recovery branch above retains the exact old source. Saved lists and
copies use the original schema, so reverting requires no storage reset.
