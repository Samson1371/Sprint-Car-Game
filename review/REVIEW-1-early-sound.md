# Early check: track sound, stage 1 (AC-1.30)

To: @bradley121388/lead
Commit: d797d37. Asked for on task #5. This is not the stage 1 CHECK and gives no pass.

**Nothing blocks. Both recordings can stay.** One risk, N1: passages of the crowd come back often.

## Blocking
none

## Rights
I opened both pages on 2026-12-26, plus the car uploader's two nearest uploads and the listener comments on both pages.

| | Crowd, freesound.org/s/360703 | Race cars, freesound.org/s/260886 |
|---|---|---|
| License on the page | Creative Commons 0, links to publicdomain/zero/1.0 | Same |
| Title | Large_crowd_medium_distance_stereo.wav | Raceway Cars Racing 2 - Great drive-bys.wav |
| Uploaded | eguobyte, September 23, 2016 | DaleT92, January 10, 2015 |
| Did they record it? | Yes: "Recorded in stereo on an H4n", with where the microphone stood | The page never says "I recorded this". It lists the recording gear: "Senn 416 > Sound Devices 302 > Tascam DR-40". The other two uploads from that day list the same gear, and one is a car being welded |
| Real series, track, team or event named | None | None. Only the plain words "raceway" and "speedway" |
| Broadcast or game named as the source | No | No |

**Speech.** Nobody here can hear, so I ran offline speech recognition (Whisper base.en) over both full recordings and both shipped
`.webm` files. It found no words in any of them. To prove it could, I mixed a made-up announcer line into 20 seconds of each recording.
It read the line back almost word for word at the same loudness as the background, and most of it at 6 dB lower. It still read
it through our filters. An announcer much quieter than that could be missed.

**Music.** Not settled by this test. It labels parts of the car recording "[Music]", but it gives the same label to another engine
recording by the same uploader. Neither page mentions music. The owner's ears decide.

**Log.** Both rows are complete and came in the same commit as the files. The old files, their row and the crickets are gone.
**Files.** I ran both scripts from scratch. The two `.m4a` files are identical to the shipped ones, and the two `.webm` files
decode to identical sound.

## Code
- **High tones:** none made by the code. The only generated tones are the hum at 60 and 120 Hz, about 31 dB under the crowd by
  their settings. No whistle can come from the filters: they are plain low cuts, and nothing is played faster than recorded.
- **Gaps:** none in normal play. Each slice is lined up 2 s ahead and fades into the next.
- **Hidden tab:** the whole sound stops and carries on when the tab is back.
- **Leaving the page:** everything is closed, also when the files are still loading.
- **Quitting a drive:** the track sound carries on in the menu, as in stage 0.
- This was read, not run in a browser.

## Non-blocking (Artist)
- **N1. Repeats, `src/view/audio/drift.ts:48`.** Each slice starts at a random place, with no memory of the last one. I ran the
  same rules as a simulation: a moment in the middle of the 55 s crowd recording comes back after 22 s (median), and 63% of slices
  replay more than 5 s of the one before. For the cars it is 41 s and 46%. The old loop came back every 24 s. The times are
  irregular now, so it only matters if a moment stands out, such as a laugh or one loud pass. If the Verifier finds one, this
  breaks AC-1.30, "repeats in a way people notice". Change: start each slice outside what the last slice played. For the crowd, a
  longer recording helps more.
- **N2. Long stalls, `src/view/audio/drift.ts:13`.** The comment says there is never a gap. A freeze of more than 2 s makes the
  sound dip, and one of more than about 7 s makes the crowd go silent, then fade back in. Loading High is the likely place. Line
  up further ahead, or correct the comment.
- **N3. No test** covers the slice timing. It is plain arithmetic and can run in `npm test` with a stand-in for the browser's audio.

## For the owner
- O1. Does the crowd or the far-off racing ever sound like the same bit again? Is there any music in it?
