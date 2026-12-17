# Setting up, the spec and the briefs

## When PM style fits

Use it when the work is larger than one session can hold, or splits into stages with a clear hand-over between them.
Do not use it for a change that a handful of tool calls settles: the fixed cost is a spec, a brief and a check at every gate.

## Before any build session starts

1. **Talk it through with the owner first.** Restate the goal, find what is really wanted, say what is and is not possible.
   Lead with one concrete guess the owner can correct, and the smallest version of the work. Create nothing in this step.
2. **Send a scout to the real inputs** before the design is fixed and before any debate with another model.
   Wait for the first real file. Ten minutes of looking has saved a whole round more than once.
3. **Fill the inputs table** in the state page: each input, its conditions (light, time, source, size), and which pair or set is the fair one to work on.
4. **Research goes to a cheaper subagent, with your own beliefs listed.** Ask it to verify or correct them, with a source and a confidence for each. Re-read yourself only the sources the decision hangs on.
   Look up how the field does a thing before proposing your own way from first principles.
5. **Show the end product before it is built.** For anything with a screen, a mockup.
6. **One proposal, ending with "what your OK covers":** the branch, the folder, the downloads, the process. One approval then covers them.
7. **An outside source (a map, an API, a data set) is opened once before a round is built on it.** List what it actually holds inside the tool's reach.

## Setting up

1. The PM creates the worktree itself, in the folder the owner has agreed for worktrees, on a new branch.
2. The PM writes the spec and commits it on the branch before the first build session starts. The spec is the hand-over to the builder.
3. Measure before asserting anything about a work session's environment: `get_usage` on the session shows what it loaded.
4. Record the owner's own words beside your reading of them, in two fields. The builder reports what the reading does not settle.

## What the spec holds

- a `**Scope:**` line in the owner's own words; it changes only when the owner changes the goal;
- what the work claims and what it does not;
- the facts about the inputs, each marked measured (how) or carried (from where);
- each decision with its reason;
- acceptance in two parts: hard requirements, and results that are only reported;
- settings in real units (metres, seconds), not in pixels or samples of one input;
- a stop rule: what a session does when a hard requirement fails;
- the stages, what each hands over, the files each will touch, and its mark: "independent" or "needs stage X" (rule 9 of the skill);
- the working rules the sessions must follow;
- what is outside scope, including future goals the owner mentioned, parked in the owner's words.

An acceptance line that says "equal" or "the same" names what the tool can actually keep equal. Read where the compared values come from before writing it.

A design change after the last stage is a new spec section first, then a session. Never brief from chat.

## The briefs

Start from `templates/builder-brief.md`, `templates/tester-brief.md` and `templates/clerk-brief.md`.
The lines a session must follow are in the templates. What follows is for the PM filling them in.

- A brief is short and points at the spec. It names the stage, what done looks like and where to stop.
- The spec is the one channel. A message is only a pointer and may arrive late.
- Name the one place where you expect trouble.
- The owner's commit rules go into every brief in full: explicit paths, no push, and the owner's rule on commit messages.
- The tester's brief carries the whole test plan. A big plan is split by decision into two briefs. Everything is fixed and committed before any run.
- Name check points by a rule and by the tool's own step list, not by a scratch script.
- The tester's readers are its own subagents. The PM is woken once per stage, not once per reader.

## Sizing

- Expect one fresh build session per stage when a stage is a few thousand lines.
- A stage that needs new test fixtures, or a test plan too big for one session, is planned as two sessions from the start (plan and fixtures, then tests; or pins, then the move). Each new session costs about 100,000 tokens before it reads anything, so one session that finishes costs less than two that restart.
- A stage that may grow gets two sessions planned from the start. Tell the owner up front that the second may need a one-word go, since the app may refuse to start a worktree session on a wake-up turn.
- Set a stop clock by counting back from what must still happen after the run: the page, the tests, the checks, plus one whole unit of work.
- Never write "before you do X" to a session that is already working. It will read it after X.
