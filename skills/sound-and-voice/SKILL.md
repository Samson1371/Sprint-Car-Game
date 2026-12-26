---
name: sound-and-voice
description: Engine sound, track ambience and pre-recorded crew chief lines. Use for any audio work.
---

# Sound and voice

**Engine**
- A race V8 with no muffler: loud, uneven, angry. Pitch follows engine speed. **Tone follows load:** open
  throttle is harsh and full, lifting is popping and crackling.
- Best source: the owner's own recording of a friend's car, with that team's permission. Until then,
  build it in the browser with Web Audio or make loops with a tool whose license allows it.
- Use several short loops at different engine speeds and crossfade them. Check loops for clicks.
- Rivals use a cheaper version with distance and direction. Limit how many play at once.

**World:** dirt hitting the car, tire scrub, wall hits, crowd, announcer murmur, push truck.

**Crew chief**
- Short, plain radio calls, the way a real one talks: "Car high." "Right rear's going away."
- **All lines are recorded ahead of time** and shipped as files. The game never calls a voice service.
- Use a stock or designed voice that the plan allows in a published game. Never clone a real person
  without his written OK.
- Leave at least 4 seconds between calls. Urgent calls cut off routine ones. Show captions.

**Files:** convert with FFmpeg and trim silence.
`ffmpeg -i in.wav -af loudnorm=I=-16:TP=-1.5 -c:a libopus -b:a 96k out.webm`
Also ship an `.m4a` or `.mp3` copy for browsers that need it.

**Mix:** engine first, crew chief always clear (dip the engine a little under him), crowd last. Give
master, engine and voice their own volume settings.
