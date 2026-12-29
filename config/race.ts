/** The heat race. Metres, seconds. */
export const raceConfig = {
  laps: 5,
  countdown: 3,
  /** Grid spots: metres behind the finish line, and out from the inside edge. The player starts last. */
  grid: {
    bots: [{ back: 7, out: 6.5 }, { back: 12, out: 10.5 }, { back: 17, out: 6.5 }],
    player: { back: 22, out: 10.5 },
  },
  /**
   * The cars raced against, fastest first off the grid. `line` is the groove each likes. Speeds are metres a second.
   * The test driver laps at about 34 and 24.5.
   */
  bots: [
    { straight: 25, turn: 18, line: 10.5 },
    { straight: 28.5, turn: 20.5, line: 6 },
    { straight: 31.5, turn: 22.5, line: 8 },
  ],
  bot: {
    gainSpeed: 8,
    loseSpeed: 12,
    /** Metres a second it can move across the track. */
    sideways: 2.6,
    /** It looks this far ahead for a car to go around, and goes this far to one side of it. */
    lookAhead: 11,
    room: 2.7,
    /** Closer behind than this, in line, it can only go as fast as the car in front. */
    follow: 4.6,
    /** The groove it stays inside, out from the inside edge. */
    leastOut: 3,
    mostOut: 13.5,
    /** Radians the tail hangs out in the turns. */
    slide: 0.28,
    /** Share of full speed once it has taken the flag. */
    coolDown: 0.55,
  },
  /** Each car bumps as two circles, this far fore and aft of its middle. */
  contact: { ahead: 0.85, radius: 0.9, bounce: 0.25, playerShare: 0.6, hitSpeed: 1.5, hitGap: 0.4 },
} as const
