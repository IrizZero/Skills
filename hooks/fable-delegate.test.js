#!/usr/bin/env node
// Fixture runner for fable-delegate.js. Run: node ~/.claude/hooks/fable-delegate.test.js (exit 1 on failure).
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOOK = path.join(__dirname, 'fable-delegate.js');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'fable-delegate-test-'));
let seq = 0;

function run(input, stateDir, rawInput) {
  const r = spawnSync(process.execPath, [HOOK], {
    input: rawInput !== undefined ? rawInput : JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, FABLE_DELEGATE_STATE_DIR: stateDir },
  });
  return { code: r.status, out: (r.stdout || '').trim() };
}

function session() {
  const id = 's' + (++seq);
  const dir = path.join(TMP, 'state-' + id);
  const send = (event, extra, raw) => run({ session_id: id, hook_event_name: event, ...extra }, dir, raw);
  return { id, dir, send };
}

function transcript(entries, name) {
  const f = path.join(TMP, name || `t${++seq}.jsonl`);
  fs.writeFileSync(f, entries.map((e) => (typeof e === 'string' ? e : JSON.stringify(e))).join('\n') + '\n');
  return f;
}

const asst = (model, ts, side) => ({ type: 'assistant', isSidechain: !!side, timestamp: new Date(ts).toISOString(), message: { model } });
const FABLE = 'claude-fable-5-2';
const OPUS = 'claude-opus-5-5';
const now = Date.now();

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) pass++; else { fail++; console.log('FAIL: ' + name); }
}
const isReminder = (r) => r.code === 0 && r.out.includes('Fable session:') && JSON.parse(r.out).hookSpecificOutput.hookEventName === 'UserPromptSubmit';
const isNudge = (r) => r.code === 0 && r.out.includes('Fable delegates:') && JSON.parse(r.out).hookSpecificOutput.hookEventName === 'PostToolUse';
const silent = (r) => r.code === 0 && r.out === '';

{ const s = session(); s.send('SessionStart', { model: FABLE });
  check('start fable -> reminder', isReminder(s.send('UserPromptSubmit', {}))); }
{ const s = session(); s.send('SessionStart', { model: OPUS });
  check('start opus -> silent', silent(s.send('UserPromptSubmit', {}))); }
{ const s = session(); s.send('SessionStart', {});
  check('start without model, no transcript -> silent', silent(s.send('UserPromptSubmit', {}))); }
{ const s = session(); s.send('SessionStart', { model: OPUS }); s.send('PostModelSwitch', { from_model: OPUS, to_model: FABLE });
  check('switch opus->fable -> reminder', isReminder(s.send('UserPromptSubmit', {}))); }
{ const s = session(); s.send('SessionStart', { model: FABLE }); s.send('PostModelSwitch', { from_model: FABLE, to_model: OPUS });
  check('switch fable->opus -> silent', silent(s.send('UserPromptSubmit', {}))); }
{ const s = session(); const t = transcript([asst(OPUS, now - 5000), asst(FABLE, now - 1000)]);
  check('transcript fable -> reminder', isReminder(s.send('UserPromptSubmit', { transcript_path: t }))); }
{ const s = session(); const t = transcript([asst(FABLE, now - 5000), asst(OPUS, now - 1000)]);
  check('transcript opus -> silent', silent(s.send('UserPromptSubmit', { transcript_path: t }))); }
{ const s = session(); const t = transcript([asst(OPUS, now - 5000), asst(FABLE, now - 1000, true)]);
  check('later sidechain fable ignored -> silent', silent(s.send('UserPromptSubmit', { transcript_path: t }))); }
{ const s = session(); const t = transcript([asst(FABLE, now - 5000), asst('<synthetic>', now - 1000), 'not json at all']);
  check('synthetic skipped -> reminder', isReminder(s.send('UserPromptSubmit', { transcript_path: t }))); }
{ const s = session();
  check('missing transcript, no state -> silent', silent(s.send('UserPromptSubmit', { transcript_path: path.join(TMP, 'nope.jsonl') })));
  const e = transcript([]); fs.writeFileSync(e, '');
  check('empty transcript, no state -> silent', silent(s.send('UserPromptSubmit', { transcript_path: e }))); }
{ const s = session(); s.send('SessionStart', { model: OPUS }); // state at ~now
  const t = transcript([asst(FABLE, now + 60000)]);
  check('newer transcript fable beats older state opus -> reminder', isReminder(s.send('UserPromptSubmit', { transcript_path: t }))); }
{ const s = session(); s.send('SessionStart', { model: FABLE });
  const t = transcript([asst(OPUS, now + 60000)]);
  check('newer transcript opus beats older state fable -> silent', silent(s.send('UserPromptSubmit', { transcript_path: t }))); }
{ const s = session(); s.send('SessionStart', { model: FABLE });
  const t = transcript([asst(OPUS, now - 3600000)]);
  check('older transcript opus loses to newer state fable -> reminder', isReminder(s.send('UserPromptSubmit', { transcript_path: t }))); }
{ const s = session(); s.send('SessionStart', { model: FABLE }); s.send('UserPromptSubmit', {});
  const r = [1, 2, 3, 4, 5].map(() => s.send('PostToolUse', {}));
  check('calls 1-5 silent', r.every(silent));
  check('call 6 nudges', isNudge(s.send('PostToolUse', {})));
  check('call 7 silent', silent(s.send('PostToolUse', {})));
  check('new prompt reminds again', isReminder(s.send('UserPromptSubmit', {})));
  const r2 = [1, 2, 3, 4, 5].map(() => s.send('PostToolUse', {}));
  check('after reset 1-5 silent', r2.every(silent));
  check('after reset 6 nudges', isNudge(s.send('PostToolUse', {}))); }
{ const s = session(); s.send('SessionStart', { model: FABLE }); s.send('UserPromptSubmit', {});
  for (let i = 0; i < 10; i++) s.send('PostToolUse', { agent_id: 'a1' });
  const r = [1, 2, 3, 4, 5].map(() => s.send('PostToolUse', {}));
  check('agent_id calls not counted', r.every(silent) && isNudge(s.send('PostToolUse', {})));
  check('agent_id prompt does nothing', silent(s.send('UserPromptSubmit', { agent_id: 'a1' }))); }
{ const s = session(); s.send('SessionStart', { model: OPUS }); s.send('UserPromptSubmit', {});
  const r = Array.from({ length: 10 }, () => s.send('PostToolUse', {}));
  check('non-fable never nudges', r.every(silent)); }
{ const s = session();
  check('PostToolUse without state silent', silent(s.send('PostToolUse', {}))); }
{ const s = session();
  check('garbage stdin exit 0 empty', silent(s.send('UserPromptSubmit', {}, '{{{ not json')));
  check('empty stdin exit 0 empty', silent(s.send('UserPromptSubmit', {}, ''))); }
{ const s = session();
  const filler = JSON.stringify(asst(OPUS, now - 9000)) + '\n';
  const big = transcript([]);
  const fd = fs.openSync(big, 'w');
  for (let n = 0; n < 12000; n++) fs.writeSync(fd, filler); // about 1.5 MB, over the window
  fs.writeSync(fd, JSON.stringify(asst(FABLE, now - 1000)) + '\n');
  fs.closeSync(fd);
  check('fixture larger than tail window', fs.statSync(big).size > 512 * 1024);
  check('large file tail -> reminder', isReminder(s.send('UserPromptSubmit', { transcript_path: big }))); }
{ const s = session(); fs.mkdirSync(s.dir, { recursive: true });
  const old = path.join(s.dir, 'old.json'); fs.writeFileSync(old, '{}');
  const past = new Date(Date.now() - 8 * 24 * 3600 * 1000); fs.utimesSync(old, past, past);
  s.send('SessionStart', { model: OPUS });
  check('SessionStart prunes old state', !fs.existsSync(old)); }

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
