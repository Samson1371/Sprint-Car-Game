---
name: stage-planning
description: Turn a stage spec into acceptance criteria split between the Developer and Artist, with a car contract. Use when opening a stage or rewriting an AC.
---

# Stage planning

1. Read the spec once, start to end. Mark each sentence as a **requirement**, an **owner question**
   (feel or taste) or **background**.
2. One requirement becomes one AC:
   `AC-1.7 <name>. <what must be true, with the number> | build: Developer | check: Verifier | spec 4`
3. Copy numbers, orderings and limits word for word. Paraphrasing caused a wrong AC in our last run.
4. Give each AC one building seat. If both are needed, split it: the Developer supplies the state,
   the Artist shows it.
5. For anything that can blow up in cost (many cars, much dust, long searches), name the exact
   workload the limit applies to. An open-ended limit cost us three check rounds last time.
6. "Looks good" and "feels right" are not ACs. Write what can be checked (visible at 1280x720, no
   popping, matches the look guide's list) and give the rest to the owner.
7. Write the car contract next. Then send both BUILDs and both PREPs within a few minutes.

Good AC: "With no input the car comes to rest within 15 s from 20 m/s on flat clay."
Bad AC: "The car should handle realistically."
