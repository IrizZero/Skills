#!/usr/bin/env node
// Fable delegation reminder. Wired in ~/.claude/settings.json for SessionStart, PostModelSwitch,
// UserPromptSubmit and PostToolUse. Silent unless the MAIN session runs on a Fable model.
// State: one small file per session, <STATE_DIR>/<session_id>.json = { model, modelAt, count, nudged }.
//   SessionStart:     remember input.model (when present); prune state files older than 7 days.
//   PostModelSwitch:  remember to_model.
//   UserPromptSubmit: resolve the model (state vs the transcript tail, newer wins), reset the turn
//                     counter, and print REMINDER when the model is Fable.
//   PostToolUse:      count direct tool calls from the state file only (never the transcript);
//                     print NUDGE once per turn when the count reaches THRESHOLD.
// Calls carrying agent_id come from a subagent and are ignored.
// Transcript entries used: {type:"assistant", isSidechain:false, timestamp, message:{model}}.
// Fail-open: any error prints nothing to stdout and exits 0.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const STATE_DIR = process.env.FABLE_DELEGATE_STATE_DIR || path.join(os.homedir(), '.claude', 'state', 'fable-delegate');
const THRESHOLD = 6;
const TAIL_BYTES = 512 * 1024;
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;
const FABLE = /fable/i;

const REMINDER = "Fable session: follow the 'Fable delegates' rule in ~/.claude/CLAUDE.md. " +
  'Keep for yourself: discussion, problem solving, design, decisions, subagent briefs, checking results, the final answer. ' +
  'Hand to a cheaper subagent (Agent tool with model sonnet; opus for risky code; never subagent_type fork, a fork inherits Fable): ' +
  'reading across files, code and web search, writing code from a settled design, mechanical edits, test runs, log reading. ' +
  'Exception: a lookup with a known target and about 3 tool calls or fewer you do yourself. ' +
  "Under PM style the skill's role table wins.";

const NUDGE = `Fable delegates: you have made ${THRESHOLD} direct read, search, edit or web calls this turn. ` +
  'If more mechanical work remains, hand the rest to a Sonnet subagent now (Opus for risky code) and keep only the checking and the decisions.';

function out(event, text) {
  if (!text) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: text } }));
}

function stateFile(sessionId) {
  const safe = String(sessionId || '').replace(/[^A-Za-z0-9_-]/g, '');
  return safe ? path.join(STATE_DIR, safe + '.json') : null;
}

function readState(file) {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    return s && typeof s === 'object' ? s : null;
  } catch {
    return null;
  }
}

function writeState(file, s) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(s));
}

function prune() {
  try {
    const cutoff = Date.now() - MAX_AGE_MS;
    for (const n of fs.readdirSync(STATE_DIR)) {
      if (!n.endsWith('.json')) continue;
      const p = path.join(STATE_DIR, n);
      try {
        if (fs.statSync(p).mtimeMs < cutoff) fs.rmSync(p, { force: true });
      } catch { /* best effort */ }
    }
  } catch { /* best effort */ }
}

// Last main-thread assistant entry with a real model id, read from the tail of the transcript only.
function transcriptModel(file) {
  if (!file) return null;
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    if (!size) return null;
    const len = Math.min(size, TAIL_BYTES);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    let lines = buf.toString('utf8').split('\n');
    if (size > len) lines = lines.slice(1); // first line is a partial one
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i].trim();
      if (!l || l.indexOf('"assistant"') < 0) continue;
      let o;
      try { o = JSON.parse(l); } catch { continue; }
      if (!o || o.type !== 'assistant' || o.isSidechain) continue;
      const m = o.message && o.message.model;
      if (typeof m !== 'string' || !m || m.startsWith('<')) continue;
      const t = Date.parse(o.timestamp);
      return { model: m, at: isNaN(t) ? 0 : t };
    }
    return null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* ignore */ }
  }
}

function onSessionStart(input, file) {
  prune();
  if (file && typeof input.model === 'string' && input.model) {
    writeState(file, { model: input.model, modelAt: Date.now(), count: 0, nudged: false });
  }
}

function onModelSwitch(input, file) {
  if (file && typeof input.to_model === 'string' && input.to_model) {
    writeState(file, { model: input.to_model, modelAt: Date.now(), count: 0, nudged: false });
  }
}

function onPrompt(input, file) {
  if (input.agent_id) return;
  const st = file ? readState(file) : null;
  const a = st && typeof st.model === 'string' && st.model ? { model: st.model, at: Number(st.modelAt) || 0 } : null;
  const b = transcriptModel(input.transcript_path);
  let pick = a || b;
  if (a && b && b.at > a.at) pick = b;
  if (!pick) return;
  if (file) writeState(file, { model: pick.model, modelAt: pick.at || Date.now(), count: 0, nudged: false });
  if (FABLE.test(pick.model)) out('UserPromptSubmit', REMINDER);
}

function onToolUse(input, file) {
  if (input.agent_id || !file) return;
  const st = readState(file);
  if (!st || typeof st.model !== 'string' || !FABLE.test(st.model)) return;
  st.count = (Number(st.count) || 0) + 1;
  let say = false;
  if (st.count >= THRESHOLD && !st.nudged) {
    st.nudged = true;
    say = true;
  }
  writeState(file, st);
  if (say) out('PostToolUse', NUDGE);
}

function main(input) {
  const file = stateFile(input.session_id);
  switch (input.hook_event_name) {
    case 'SessionStart': return onSessionStart(input, file);
    case 'PostModelSwitch': return onModelSwitch(input, file);
    case 'UserPromptSubmit': return onPrompt(input, file);
    case 'PostToolUse': return onToolUse(input, file);
    default:
  }
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    main(JSON.parse(raw || '{}') || {});
  } catch (e) {
    process.stderr.write(`fable-delegate.js internal error, ignored: ${e && e.message}\n`);
  }
  process.exit(0);
});
