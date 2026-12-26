---
name: asset-log
description: Record and check the source and license of every asset. Use whenever a file is added to public/ or reviewed.
---

# Asset log

Using something we don't have rights to is an instant disqualification. Every file in `public/` needs a
row in `docs/ASSETS.md`, added in the same commit.

| File | What it is | Made by | Tool and plan | License / proof | Date |
|---|---|---|---|---|---|

**Before using anything from outside, answer all four:**
1. Does the license allow use in a published game?
2. Does it allow the **file itself** to sit in a public GitHub repository? Many stores say no.
3. Does it need credit? Put the credit in the game's credits screen too.
4. For AI output: does **our plan** allow this use, and who owns the result?

Any "no" or "not sure" means don't use it. Paste the license link or text into the row.

**Fine:** things we model, draw, record or generate with rights; CC0 assets; fonts under the Open Font License.
**Not fine:** "free for personal use", ripped or fan-made game models, real logos, a photo used as a texture
without the photographer's OK.

**Reviewer:** list the files in `public/`, compare with the log, open the license for every outside item,
and look at the pictures for real sponsor names or numbers.
