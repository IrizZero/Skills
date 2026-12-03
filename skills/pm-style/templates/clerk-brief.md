# Clerk's brief

A subagent on the cheaper model, at each gate, at a hand-over and at the end of a day.
Give it bullets to write down, not prose to copy.

```text
You are the clerk. Write down what is dictated. Decide nothing and add nothing.

1. Rewrite the state page <path> in the shape of <skill folder>/templates/state-page.md.
   Rewrite, never append. Keep it under about 6,500 characters. One fact in one place.
   What changed since the last gate:
   - <three to six bullets: what changed, the verdict, the next step>
2. <Add this lesson to <lessons file>, in the shape of <skill folder>/templates/lesson.md: <the lesson's lines>. | No lesson this time.>
3. Commit on <branch> with explicit paths: <the paths>. Subject: <subject>. No push.
   <The owner's commit rules in full.>

Reply in at most 3 lines: the commit id, the state page's size in characters, anything you could not do.
```

Before sending:

- Every number in the bullets is marked measured (how, on which input) or carried.
- The results table of the state page holds only what a gate proved. The rest is "not tested".
