# Setup

For current developer setup, supported Node versions, controls and validation commands, see [README.md](README.md).
Clone this existing repository rather than creating or reinitializing it. To publish from a fork, configure its
**Settings > Pages > Source** as **GitHub Actions**, and allow the workflow to deploy to the `github-pages` environment.

## Historical stage 1 handoff

The following is retained as a record of the original Band setup and playtest process. Seat names, paths, UI labels,
stage instructions and handoff expectations may no longer be current; these are not required to run the game.

### Set up the five seats in Band

First update Band: **Settings > General > Version & CLI > Check for updates**, then **Install update**.

Close anything still running from the last job. For each seat, replace its Instructions with the whole file:

| Seat | Instructions | Skills to check |
|---|---|---|
| Lead | `mandates\lead.md` | stage-planning, playtest-handoff |
| Developer | `mandates\developer.md` | three-rapier-setup, sprint-car-handling, wreck-and-damage, code-structure |
| **Artist (new)** | `mandates\artist.md` | look-guide, blender-pipeline, sound-and-voice, asset-log |
| Reviewer | `mandates\reviewer.md` | code-structure, look-guide, asset-log |
| Verifier | `mandates\verifier.md` | browser-play-test, crash-bots, frame-rate-test |

For every seat:
- Runtime **Claude Code**, effort **high**, and the model on the mandate's `Model:` line. If you pick a
  different model, change that line in the file too.
- Working directory: `C:\Users\bradl\band\sprint-car-game`

**Skills:** go to **Settings > Skills > Add source > Folder**, enter `C:\Users\bradl\band\sprint-car-game\skills`,
pick **Review**, check that 13 skills show, then **Add source**. Then in each seat's **Skills** tab, turn on **Override Band skills** and check only the ones in the table.

**Echo Five:** these seats now have game mandates. Before you go back to Echo Five, put its mandates back, or
make separate seats for the game.

Restart all five seats and make sure each one shows ready.

## 5. Quick test before the real job

Make a room called `sprint-test`, add all five seats, and send:

```
@bradley121388/lead Roll call. Ask each seat to reply with its role, the skills it can see, and its working folder. Then report to me. Build nothing.
```

All five should answer with the right skills. Send Claude anything that looks off.

## 6. Start stage 1

Make a new room called `sprint-stage-1`, add the five seats, and paste the message from `JOB-STAGE-1.md`.

Keep the laptop plugged in and awake: **Settings > System > Power**, set sleep to **Never** when plugged in.

## 7. When the Lead posts READY TO PLAY

1. Open the link on the gaming PC in Chrome or Edge.
2. Drive for a while before you change anything.
3. Press **F2** to tune the feel, then copy your settings.
4. Set quality to **High**, press **F8**, and copy the report.
5. Paste your settings, the report and your notes to the Lead. Plain words are fine.
6. Reply **GO** only when it's fun. If it isn't, say why and let the band fix it.

After GO, save the room log (**Download > Download full session**) into `docs\rooms\room-1.json`. Read it for
anything private before it goes on GitHub. It's good proof of how you used AI.
