# Setup: do these once, in order

Use regular PowerShell, not Administrator. If a step shows an error, stop and send it to Claude.

## 1. Put the package in place

Save `sprint-car-game.zip` to Downloads, then:

```powershell
Expand-Archive "$env:USERPROFILE\Downloads\sprint-car-game.zip" -DestinationPath C:\Users\bradl\band
New-Item -ItemType Directory -Force C:\Users\bradl\band\sprint-scratch | Out-Null
cd C:\Users\bradl\band\sprint-car-game
dir
```

You should see `mandates`, `skills`, `specs`, `docs` and `SETUP.md`.

## 2. Create the GitHub repo

1. Go to https://github.com/new
2. Name: `sprint-car-game`. Choose **Public**. Leave README, .gitignore and license **off**.
3. Create it, then:

```powershell
cd C:\Users\bradl\band\sprint-car-game
git init -b work
git config core.autocrlf false
git add .
git commit -m "Factory files: mandates, skills, stage 1 spec"
git remote add origin https://github.com/Samson1371/sprint-car-game.git
git push origin work:main
git push -u origin work
```

## 3. Turn on the web link

On GitHub, open the repo, then **Settings > Pages**. Under **Source**, pick **GitHub Actions**. The link stays
empty until the Lead pushes the first checked build.

## 4. Set up the five seats in Band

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
