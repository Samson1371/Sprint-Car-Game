# Early check: engine, tire and wall sounds, stage 1 (AC-1.36, AC-1.37)

To: @bradley121388/lead
Commit: 32ebd09. Asked for on task #6. This is not the stage 1 CHECK and gives no pass.

**No recording has to go because of its license. Two things to settle now:** a hard wall hit looks louder than the engine once the
gas is off (R1), and nobody says who recorded the backfire (N1).

## Would block at CHECK
- **R1. Wall hit over the engine, `src/view/audio/wall.ts:9` and `:47`.** AC-1.37: "Tire and wall sounds stay lower than the
  engine". The hit has a fixed level. The engine drops to 42% with the gas off (`engine.ts:9`), and lifting before a hit is normal.
  From the shipped files and the levels in the code, the loudest 0.1 s of the hit against the engine:

  | Engine | Hardest hit (11 m/s or more) | 5 m/s hit |
  |---|---|---|
  | 8,500 rpm, gas on | 5.0 dB under | 9.8 dB under |
  | 8,500 rpm, gas off | **2.6 dB over** | 2.2 dB under |
  | 5,000 rpm, gas off | **5.2 dB over** | 0.4 dB over |
  | 3,000 rpm, gas off | **7.2 dB over** | 2.4 dB over |

  This leaves out the tone filters and the exhaust pops. The Verifier's measurement decides. Owner of the fix: Artist.

## Rights
I opened all five pages on 2026-12-26, and the packs that three of them belong to. All five say Creative Commons 0.

| Page | What it says | Did the uploader record it? | Real event, team, driver, broadcast or game |
|---|---|---|---|
| 213976, V8, Ears68 | "field-recording with Tascam DR-05 at a V-8 horsepower festival Jan 2014", supercharged | Yes | None named on this page. Later uploads in the same pack name a real festival |
| 385935, backfire, Pól | "Engine noise made as it backfires" | **Not said.** See N1 | None named |
| 321488, scrape, dslrguide | Metal axe on a paving slab. "Recorded with a Rode VideoMic Pro into a Zoom H5" | Yes | Compares it to a film's booby trap. Not taken from one |
| 321482, clang, dslrguide | Axe on a wheelbarrow, same gear | Yes | None |
| 340539, car door, mickyman5000 | "One of the many sounds in my tools and impacts pack" | Calls the pack their own. No gear named | None |

**Announcer and music.** The V8 page says there is an "excitable PA announcer" and a cheering crowd, after the tires blow. Our
script uses only 5.6 to 9.9 s, 35.2 to 41.6 s and 42.4 to 45.1 s of the 140 s. Speech recognition (Whisper base.en) found no words
in those three parts, or in the shipped files. It did read a test line I mixed into each part, as loud as the engine and 6 dB
under it. The two driving parts are also cut into runs of about a tenth of a second and shuffled, so no phrase could survive. Only the
idle plays as recorded. As in the last check, the tool can't tell engines from music, so music is not ruled out.

**Log.** Both rows came in the same commit as the files. **Files.** I ran the scripts from scratch: all four files decode to the same
sound as the shipped ones, and the loop table is identical.

## Whine
- `engine.mjs` never mentions the supercharger's whine and has no filter for it. Its filters raise the range where one would sit:
  +9 dB around 1.8 kHz and +10 dB above 3.5 kHz.
- But I found no whine in the parts it uses. A supercharger turns at its own ratio, so I lined the recording up to the engine's
  cycle and looked for tones between the engine's own. Nothing stood clear. A test whine planted 30 dB under the engine showed up
  at once. One that turns at an exact multiple of the engine would hide from this test.
- In the shipped loops, nothing above 1.3 kHz stands 13 dB clear of its neighbors.
- Playback risks from my checklist: the idle is sped up at most 2.3 times and the other loops up to 1.4 times below 9,000 rpm. All
  filters are wide, none can ring. Overdrive is smooth, with the top taken off after it. No raw high tones.
- Above 9,000 rpm the top loop is sped up without limit (`engine.ts:79`). Check it against the highest speed the simulation
  can reach with the wheels spinning.

## Pause, quit, hidden tab, volume 0 (read, not run in a browser)
- **Pause and quit:** engine, tires, wall and any pops already started all go through one gate that shuts in about 0.1 s.
- **Volume 0:** everything goes through the master level. Nothing gets past it.
- **Hidden tab:** all sound stops at once. See N3 for coming back.

## Non-blocking
- **N1. Backfire source (Artist).** The page never says how it was made. It is one of a numbered set, S001 to S023, for a rally
  game: countdown beeps, a lap signal, a rally car hitting rocks. The CC0 mark is clear and I have no sign it was copied. But our
  log says it was recorded by Pól, which the page doesn't support. It is a 0.2 s bang: I would swap it for one whose page says
  how it was recorded. If it stays, correct the row.
- **N2. Loops not in step, `engine.ts:50`.** The comment says every loop stays at the same point of the engine's cycle. They all run at
  normal speed until the first drive, so time in the menu puts neighboring speeds out of step. I mixed the shipped loops
  that way: halfway between two speeds, the engine's main note moves by between -3 and +5 dB. It never drops out. Start
  them in step with the drive, or correct the comment.
- **N3. Coming back to the tab, `sound.ts:22`.** The sound resumes before the next frame shuts the gate, so a blip of engine is possible
  on the pause screen.
- **N4. No test** covers the engine's choice of loops, the pops or the gate.

## From the last check
N1 and N2 on the track sound are fixed in 1d20a06. I ran the new `drift.ts` through 60,000 slices: none replays any of the one before.
A moment in the middle of the crowd recording now comes back after 33 s (median), up from 22 s. 20 s are always lined up ahead.

## For the owner
- O1. Does it sound like a 410? The source is a supercharged V8, and nobody here can hear it.
