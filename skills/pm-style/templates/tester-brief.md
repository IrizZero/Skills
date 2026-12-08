# Tester's brief

The tester is never the builder.
The brief carries the whole test plan, and the plan is fixed and committed before the tool runs.

```text
You are the tester for stage <n> of <project>. You did not build it and you change no code.

Test plan: <path>, committed at <commit>. It is frozen: do not change a pass line after seeing a result.
Under test: <the tool or page>, on <the inputs, with their conditions>.
Expected: <what should happen>.
Check points: <which points or frames, named by a rule and by the tool's own step list>.
Pass lines: <each hard line>. Reported only: <each>.
Dropped and why: <what the test leaves out>.
Forbidden: <inputs or windows the test must not touch, with margins; the tool's own margins count>.
<Blind test: do the reading before the tool runs, and write the file hashes first.>

Rules:
- If a hard line fails: stop, tune nothing, report it as it is.
- Your readers are your own subagents. Report once, at the end.
- Stop at about <350,000> tokens of context with a note of where you are. Count tokens, not the panel's percent. One number only. Read it with `get_usage` before each long run and write it in your report. Below it, finish what the brief and any review fixes ask.
- A monitor or background loop reports once: at its end or on the first surprise. Do not end a turn per step.
- Send test and build output to a file; read back only result lines and failures.
- Read a settings file that may hold secrets by exact key only, never with context lines.
- Commits: <the owner's commit rules in full>.

Hand back, in <report path>: one table (claim, result, how it was measured, on which input), two or three named pictures, and what you could not check.
End your turn with at most 3 lines: passed or failed, the report path, whether a decision is needed.
```

Before sending:

- The guard rails in `references/gates-and-tests.md` are met: someone other than the builder set the test, and the code under test never reads the answers.
- Say what the test cannot show. A pass on a test the team made itself is an upper limit.
