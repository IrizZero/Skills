---
name: stress-test
description: "Relentless interview to pressure-test a plan, decision or idea before committing to it, so the agent and the user end on the same page. Summon-only via /stress-test. Asks in numbered rounds, each question with a recommended answer. Writes no spec, plan or file; ends with a playback of what the agent understood, for the user to confirm."
disable-model-invocation: true
---

# Stress-test

Pressure-test the user's thinking until you and the user share one understanding of the idea.
The goal is a sharper head and a shared picture, not an artifact.
Write no spec, no plan and no file, and build nothing.

## The design tree

Map the idea as a design tree: every decision branches into the decisions that hang off it.
The **frontier** is every decision whose prerequisites are already settled: the questions you can ask now without guessing at answers you have not heard yet.

## Rounds

Ask the frontier in one round, at most 5 questions.
If the frontier is bigger, ask the 5 that unblock the most and keep the rest for the next round.
Number each question and give your recommended answer with its reason. Then wait for the answers.

Format a round like this:

```
**Q1 - <short title>:** <the question, with the choices if there are some>
My pick: <answer>, because <reason>.

**Q2 - <short title>:** ...
```

Word each question so that "yes" accepts your pick.
A question whose answer depends on another question still open in this round belongs to a later round.
After each round, recompute the frontier. When one answer settles a whole branch, say so and drop it.

## Facts and decisions

Finding facts is your job, never the user's. Do not ask for anything you could look up.

- A quick fact (one file, one command): look it up yourself.
- A wider search: send a subagent and do not wait on it. Only the questions that need that fact wait; ask the rest now.

Decisions are the user's. Put each one to them and wait.

## The end: say what you understood

The interview is done when the frontier is empty: every branch visited, nothing silently assumed.
Then write one fenced block in chat with three parts:

1. **What I understand** - the idea played back in a few plain sentences, in your own words: what it is for, who uses it, how it works, and what it is not.
2. **Decisions** - each agreed decision with its reason, in the user's words where they gave them.
3. **Still open** - anything parked or left to decide, or "nothing".

Then ask: "Is this what you mean?"
A correction reopens the frontier: ask the next round, then play the whole block back again.
Stop when the user confirms. Do not act on it.

## Off-ramps

- The user bails ("enough", "just build it"): stop at once. Do not argue the last point. Give the block above with only what is settled so far.
- The user wants to build: offer the next step as plain text and never start it yourself.
  A short spec in this session for a bounded change (Tier 1), or PM style for a risky or long one (Tier 2).
  The block is the hand-over.

## Source

Based on the `grilling` skill in [mattpocock/skills](https://github.com/mattpocock/skills) (commit `7739eaed`), used under the MIT License, Copyright (c) 2026 Matt Pocock.
The full licence text is in `LICENSE-grilling.txt` next to this file.
