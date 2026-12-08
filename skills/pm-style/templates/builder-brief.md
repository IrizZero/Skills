# Builder's brief

Fill this in and send it as the session's first message.
Keep it short: the spec carries the design.
Must-do items go here, never in a later message. A message waits until the session's turn ends.

```text
You are the builder for stage <n> of <project>.

Spec: <path>, sections <a to b>. The spec is the one channel. Re-read it before your checks and before your report.
Folder and branch: <worktree folder>, <branch>. You are the only writer here.

Build: <the stage, in one or two lines>.
Done means: <the acceptance lines of this stage, or where they are in the spec>.
Expect trouble at: <the one place>.

Rules:
- Before writing code, list any acceptance line you cannot meet as written.
- If the spec is wrong, say so with numbers. Do not work around it.
- If a hard requirement fails: stop, tune nothing, report the cause.
- Stop and report at the end of the stage. Do not start the next one.
- Stop at about <350,000> tokens of context with a note of where you are. Count tokens, not the panel's percent. One number only. Read it with `get_usage` before each long run and write it in your report. Below it, finish what the brief and any review fixes ask.
- A monitor or background loop reports once: at its end or on the first surprise. Do not end a turn per step.
- Send test and build output to a file; read back only result lines and failures.
- Read a settings file that may hold secrets by exact key only, never with context lines.
- <For a screen: use the page as a person would and list the defects you find.>
- Commits: <the owner's commit rules in full: explicit paths, no push, the rule on commit messages>.
- <The project's own working rules, or where they are.>

Report: write it to <path on the branch> with these sections: what was built, differences from the spec, what I could not check, noticed, open questions and decisions for the PM (options and your pick), what the next session needs.
End your turn with at most 3 lines: done or blocked, the report path, whether a decision is needed.
```

Before sending:

- The stage's decisions are in the spec and committed.
- The token number is yours to set (section 6 of the skill).
- Take a line out only with a reason. Each one was paid for (`references/why.md`).
