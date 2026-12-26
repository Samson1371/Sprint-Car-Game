/** What counts as a hit or a scrape, for sound and dust. These change nothing about how the car moves. */
export const contactConfig = {
  /** Metres a second into something before it counts as a hit. */
  hitSpeed: 1.2,
  /** Seconds between two hits, so one bounce along the wall isn't ten. */
  hitGap: 0.2,
  /** A hit this many times as fast as the last one counts at once, so a tap never hides the crash right after it. */
  clearlyHarder: 1.5,
  /** Newtons against the wall, and metres a second along it, that make a full scrape. */
  fullScrape: { force: 5000, speed: 12 },
  /** The lightest touch still scrapes this much of a full one, at speed. */
  leastScrape: 0.08,
  /** Seconds a full scrape takes to fade out. */
  scrapeFade: 0.15,
} as const
