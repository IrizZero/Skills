# Why each rule exists

The evidence behind the rules, without project detail.
Sources: a module built in PM style over several weeks in October and November 2026 (project A), a proof of concept run from 10 to 19 November 2026 with 78 logged lessons and one cost count (project B), a refactor of shared code under several modules run from 26 November 2026 (project C), and a later stage-by-stage refactor of shared code closed in December 2026 (project D).
A fifth source is a proof of concept on finding small defects in pictures, closed in December 2026 with 42 logged lessons (project E).
Add one line per new or changed rule at each close-out.

## The hard rules

| Rule | What taught it |
|---|---|
| The PM decides, it does not do | Project B, cost count: the PM alone was a quarter of a round's cost and 43 percent with its own readers. About half of the PM's cost was hands-on testing. 74 percent fell while its context was above 300,000 tokens. |
| Scope check at every gate | Project B: the owner asked for a graph. The PM added an alarm, its calibration and its blind tests, one natural step at a time. Most of two days, removed by the owner in one message. The same slip returned twice as designing a future goal and as an over-sized proof. |
| Look before you design | Project B: a stage briefed before the first real file arrived cost an extra session. A two-round debate was held about a map nobody had opened; it held nothing usable. A list of speed-ups written before measuring had two of five wrong and missed two of the three largest. |
| Measured or carried | Project B: speeds and height written into a spec from memory were true for one input of three. An accuracy measured on a round trip was quoted for a one-way use where it was two to four times worse. A threshold learned on made-up data was useless within five minutes on real data. |
| Ask which input is fair | Project B: the first input downloaded, the hardest one, was the base of three stages. The owner found the fairer pair by looking at all three once. |
| The tester is not the builder | Project B: a blind test passed ten of ten using the generator the tool was designed against. An independent test, asked for by the owner, found the real weakness. |
| Size the proof to the stage | Project B: twelve runs of about fifty minutes were planned for one setting; the owner cut them to ten minutes after they had started. |
| No prediction as fact | Project B: "this runs into tomorrow" took 32 minutes. "One cause left" met two new ones. A tool's limit was used as a reason to leave data out that the owner wanted. |
| One writer, at most 3 sessions | Project A, and an earlier burst of seven parallel sessions that spent tokens for little. |
| Parallel only for stages marked independent, tests again after each merge | Ordered by the owner on 2026-12-17: one stage's test run left everything else waiting. Published reports from teams running many agents: 20 agents without a planner did the work of 2 or 3, and late changes broke finished parts until tests were stricter. On trial, not yet measured here. |
| Stop rule in every brief | Project B: a session that stopped at a failed requirement and tuned nothing made the failure usable, twice. |

## Briefs, messages and sessions

| Rule | What taught it |
|---|---|
| Must-do items go in the brief | Projects A and B: messages to a working session were read after the point they were meant for. Once this cost a whole extra session. |
| One fresh session per large stage, two planned for a stage that may grow | Project B: a first stage filled half a session's window; two later stages stopped half done and each needed another owner turn. |
| Builder lists acceptance lines it cannot meet | Project B: this caught a real spec fault before any code. |
| Report sections "noticed" and "what I could not check" | Project B: "noticed" twice found the best evidence of the project. A builder's own browser check found six defects that no test found. |
| Count the stop clock back from the after-run steps | Project B: a long run ended minutes after its clock, with no time for its checks, and stayed unfinished. |

## Gates and tests

| Rule | What taught it |
|---|---|
| Proofs as checkable files | Project B: a gate became one comparison of hashes, where earlier gates had been the PM's own re-runs. |
| One cold review per round by another model family | Project B: it found a scoring rule that five build sessions and the PM had all treated as settled. |
| Ask how strict a match is | Same review: "found N of M" had been reported for two days on a rule where one shared pixel counted. |
| Read where a score has its values | Project B: a check printed "met" from six edge samples while the curve had no value where it mattered. |
| Debate with a look in between | Project B: reading fifty lines of code between two rounds settled what argument had not. |

## Talking to the owner, bookkeeping, cost

| Rule | What taught it |
|---|---|
| Report only at gates, 150 words, one decision | Project B: seven status reports got no reply, each on a very large context. Side questions inside long reports went unanswered. |
| Start sessions yourself, gate only where needed | Project C, 2026-12-01: the PM asked for a go before each builder of an already approved design, four times in one day. The owner asked it to start them itself and to gate only where it needs the owner. |
| One state page, rewritten, one fact in one place | Project B: one PM session made 73 writes and 32 commits; one result stood in five places. |
| The lessons file holds lessons only | Project B: the file grew past 200,000 characters, under a third of it lessons, and the rules stopped being updated from it. |
| Context ceilings in tokens, judgement below them | Projects A and B: the owner's standing half-window rule, and the cost count above. Project C, 2026-12: a PM asked the owner to pick a builder's stop percent, and the owner left context handling to the PM. The same start-up load read as 11 percent in one session and 33 percent in another, because the panel counts against the auto-compact setting. The builder ceiling sits just under where the app's own "Auto" setting compacts. Research read the same week shows quality falling as a slope, not at a point, so the ceilings are cost limits. |
| Terms defined, a round-end step, a rule for passing the ceiling mid-stage, "wait" with sessions running | Audit of 2026-12-03 with a paper test: a fresh reader given only this skill answered four of eight everyday PM situations clearly. These lines close the other four. |
| A night inside a stage, a blind test fixed before the build, the cost count as the PM's own work | Same audit, second paper test: three older pairs of lines pulled against each other. Each now names which one wins. |
| Brief templates for builder, tester and clerk | Same audit: every PM rebuilt the briefs by hand from a list of bullets, on the dearest model. Cost not measured. Projects A and B: a line missing from a brief once cost a whole extra session. |
| Skill changes proposed at project close only | Same audit: the skill said "project or round" where the owner's rule says project close. The owner can still order a change at any time, as on 2026-12-01 and 2026-12-03. |
| Check commit messages when written | Project B: a message that broke an owner rule was found only at push time and cost a rewrite of eight commits. |
| Count the cost at the end of each round | Project B: the count was run once, late. The questions set for the end of the trial were never answered. |

## Learning

| Rule | What taught it |
|---|---|
| The owner approves each change to this skill | Decided by the owner on 2026-11-19. A PM that edits its own rules unchecked can write rules that excuse its mistakes. |
| A size budget | Project B: rules that grow without limit stop being read. |

## Added at the close-out of project D (December 2026)

| Rule | What taught it |
|---|---|
| Read child and PM context with `get_usage` at each gate | Project D, 2026-12: four sessions passed their ceiling and each was found late. |
| One ceiling number per child, read before each long run | Project D, 2026-12: a child also stopped early on a second, lower number. |
| Two sessions planned from the start for a big test plan or new fixtures | Project D, 2026-12: testers cost more than builders in one round because of restarts. |
| Cold Opus check of a design draft before the owner sees it | Project D, 2026-12: a cold check of a draft overturned the PM's own pick before the owner saw it. |
| A monitor or loop reports once | Project D, 2026-12: three PM wake-ups from one loop. |
| Test output to a file; secrets files read by exact key | Project D, 2026-12: one decision cost about 125,000 tokens of test output; a credential was printed by a search with context lines. |
| Check each noticed item against the acceptance lines | Project D, 2026-12: a noticed item was a Blocker, one more builder round. |
| An "as today" test cites file and line | Project D, 2026-12: a test claim true for one role only, caught by the red run. |
| Quote the main branch's commit id at first minutes | Project D, 2026-12: a PM acted on a state 13 commits stale. |
| Empty worktree folders are a loose end, not a reason to stop a session | Project D, 2026-12: 13 empty folders left. |

## Close-out of project E (December 2026)

| Rule | What taught it |
|---|---|
| A checker reads every result report before the owner | Project E, 2026-12: eight reports read this way needed 39 corrections, nearly all readings that said more than the numbers. |
| Count the deciding cases before starting | Project E, 2026-12: a recount gave no answer because 7 cases were there and 10 were needed. Building, sorting and counting had cost 3.4 million cost units. |
| A percent limit worked out in counts | Project E, 2026-12: a first draft's result word could have been given while most of the answers were wrong, because other cases outnumbered the real ones by 38 to 1. The check of the draft caught it. |
| Every number, name and cause copied from its source | Project E, 2026-12: 10 of 42 lessons were this one slip, several of them already said to the owner. |
| Time a person on ten items | Project E, 2026-12: 20 to 40 minutes were announced for a task that took the owner under 8. |
