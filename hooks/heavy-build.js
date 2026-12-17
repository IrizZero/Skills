#!/usr/bin/env node
// Heavy build reminder (rule "Build size" in ~/.claude/CLAUDE.md). Wired in ~/.claude/settings.json for
// UserPromptSubmit and PreToolUse (file edits, Skill and Agent). It only adds context; it never blocks.
//
// UserPromptSubmit, on a message from the owner (wake-up notes are skipped):
//   own session:   WARN_AT once, LIMIT and above every time.   PM session: PM_LIMIT and above every time.
//   child session (started by another session): LIMIT and above every time.
// PreToolUse, on a code edit:
//   all sessions:  the limit message, once per turn, when the limit is passed inside the turn.
//   own session:   the first code edit after each owner message (START); once at FILES_AT changed code files (TEN).
// PreToolUse on Agent, own session on a Fable model: the first hand-off to a subagent that can write, after each owner
//   message (HAND). A subagent's own edits are not seen, so this is the only sign of a build that is handed off.
// PreToolUse on Skill pm-style, or a typed /pm-style, marks the session as a PM session.
//
// Calls carrying agent_id come from a subagent and are ignored. Edits made by shell commands are not seen.
// Token count: the last main-thread assistant entry of the transcript. On an advisor turn the top-level usage adds
// several passes together, so the last `iterations` entry of type "message" is used. After a compaction the count
// is unknown until the next reply, and the hook stays silent.
// State: <STATE_DIR>/<session_id>.jsonl, append-only so parallel edits cannot overwrite each other.
// Fail-open: any error prints nothing to stdout and exits 0.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const WARN_AT = 250000;
const LIMIT = 350000;
const PM_LIMIT = 500000;
const FILES_AT = 10;

const STATE_DIR = process.env.HEAVY_BUILD_STATE_DIR || path.join(os.homedir(), '.claude', 'state', 'heavy-build');
const MAX_AGE_MS = 30 * 24 * 3600 * 1000;
const FIRST_TAIL = 512 * 1024;
const HEAD_BYTES = 1024 * 1024;

const CODE = /\.(cs|cshtml|razor|csproj|props|targets|sql|js|mjs|cjs|jsx|ts|tsx|css|scss|html?|py|ipynb|ps1|psm1|sh|bat|cmd|kt|kts|java|gradle|dart|go|rs|c|cc|cpp|h|hpp|vue|svelte)$/i;
const NOT_COUNTED = /\/docs\/|\/memory\/|\/scratchpad\/|\/appdata\/local\/temp\/|^\/tmp\//i;
const EDIT_TOOL = /^(Edit|Write|MultiEdit|NotebookEdit|mcp__serena__(replace|insert|rename|safe_delete)\w*)$/;
// Subagent types that can write files; the others only read, search or review. No type means general-purpose.
const WRITER = /^(general-purpose|claude|fork)?$/;
const CHILD = /^(Background|Task) \(from the session that started this one\)/;
const WAKE_UP = /^<(task-notification|side-sessions-event|ci-monitor-event|cross-session-message|agent-message|teammate-message|tools-used-before-summary)\b|^\[SYSTEM NOTIFICATION/;

const k = (n) => (Math.round(n / 1000) * 1000).toLocaleString('en-US');
const MSG = {
  warn: (t) => `Context is at about ${k(t)} tokens (limit ${k(LIMIT)}). Finish the part you are on and start no new part in this session. Tell the owner this in one line.`,
  over: (t) => `Context is at about ${k(t)} tokens, past the ${k(LIMIT)} limit. First commit the finished work (explicit paths, no push unless asked). ` +
    'Then give the owner a hand-over prompt in chat, in one fenced block, naming anything unfinished. Put new work in that prompt; do not start it here.',
  overEdit: (t, l) => `Context is at about ${k(t)} tokens, past the ${k(l)} limit. Bring this edit to a safe stop, then commit and hand over. Start no new part.`,
  pm: (t) => `Context is at about ${k(t)} tokens, past the PM limit of ${k(PM_LIMIT)}. Follow section 6 of pm-style: start no new stage, let the open stage reach its gate, ` +
    'have the clerk update the state page, then write the hand-over prompt.',
  child: (t) => `Context is at about ${k(t)} tokens. Unless your brief sets another limit, commit, report where you are, and stop.`,
  start: 'You are starting to change code. If this starts a new build and you have not told the owner its size, stop and do it now (rule "Build size" in ~/.claude/CLAUDE.md). ' +
    'If it is heavy, suggest PM style and wait for a yes or no. If it is a small fix or already sized, carry on and say nothing about this reminder.',
  hand: 'You are handing work to a subagent. If it starts a new build and you have not told the owner its size, do it now (rule "Build size" in ~/.claude/CLAUDE.md). ' +
    'If it is heavy, stop that subagent, suggest PM style and wait for a yes or no. ' +
    'If it is search, reading, a test run, a small fix or already sized, carry on and say nothing about this reminder.',
  ten: (n) => `This session has itself changed ${n} code files: this is a heavy build. Stop at a safe point, tell the owner, and suggest PM style for the rest. Wait for a yes or no. ` +
    'If the owner already said no to PM style for this build, carry on.',
};

function out(event, parts) {
  const text = parts.filter(Boolean).join('\n\n');
  if (text) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: text } }));
}

// ---- transcript ----

function textOf(o) {
  const c = o && o.message && o.message.content;
  if (typeof c === 'string') return c;
  return Array.isArray(c) ? c.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n') : '';
}

const stripNotes = (s) => String(s || '').replace(/<system-reminder\b[^>]*>[\s\S]*?<\/system-reminder\b[^>]*>/g, '').trim();

function parse(line) {
  try { return JSON.parse(line); } catch { return null; }
}

function usageSize(u) {
  const passes = Array.isArray(u.iterations) ? u.iterations.filter((i) => i && i.type === 'message') : [];
  const x = passes.length ? passes[passes.length - 1] : u;
  return (x.input_tokens || 0) + (x.cache_read_input_tokens || 0) + (x.cache_creation_input_tokens || 0) + (x.output_tokens || 0);
}

// The last reply: { n: context size in tokens, model }, or null when it is unknown. Reads from the end, in larger steps until an answer is found:
// one transcript line can be 2 MB (an image).
function lastReply(file) {
  if (!file) return null;
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    for (let want = FIRST_TAIL; ; want *= 4) {
      const len = Math.min(size, want);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len);
      const lines = buf.toString('utf8').split('\n');
      if (len < size) lines.shift(); // a partial line
      for (let i = lines.length - 1; i >= 0; i--) {
        const l = lines[i];
        if (!l.includes('"usage"') && !l.includes('compact_boundary')) continue;
        const o = parse(l);
        if (!o || o.isSidechain) continue;
        if (o.type === 'system' && o.subtype === 'compact_boundary') return null;
        if (o.type !== 'assistant' || !o.message || !o.message.usage || String(o.message.model).startsWith('<')) continue;
        const n = usageSize(o.message.usage);
        if (n > 0) return { n, model: String(o.message.model || '') };
      }
      if (len >= size) return null;
    }
  } catch {
    return null;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* ignore */ }
  }
}

const contextTokens = (file) => { const r = lastReply(file); return r ? r.n : null; };

// true or false when the first prompt is on record, null when it is not there yet.
function startedByAnotherSession(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(Math.min(fs.fstatSync(fd).size, HEAD_BYTES));
    fs.readSync(fd, buf, 0, buf.length, 0);
    for (const l of buf.toString('utf8').split('\n')) {
      if (!l.includes('"user"')) continue;
      const o = parse(l);
      if (!o || o.type !== 'user' || o.isMeta || o.isSidechain) continue;
      const t = stripNotes(textOf(o));
      if (t) return CHILD.test(t);
    }
    return null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* ignore */ }
  }
}

// ---- state ----

function stateFile(sessionId) {
  const safe = String(sessionId || '').replace(/[^A-Za-z0-9_-]/g, '');
  return safe ? path.join(STATE_DIR, safe + '.jsonl') : null;
}

function add(file, ...events) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.appendFileSync(file, events.map((e) => JSON.stringify(e) + '\n').join(''));
}

function readState(file) {
  const s = { child: null, pm: false, warned: false, ten: false, start: false, over: false, hand: false, files: new Set() };
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    const e = l && parse(l);
    if (!e) continue;
    if (e.e === 'child') s.child = e.v;
    else if (e.e === 'pm') s.pm = true;
    else if (e.e === 'file') s.files.add(e.p);
    else if (e.e === 'turn') { s.start = false; s.over = false; s.hand = false; } else if (e.e === 'rearm') s.warned = false;
    else if (e.e === 'said') s[e.k] = true;
  }
  return s;
}

function prune() {
  try {
    for (const n of fs.readdirSync(STATE_DIR)) {
      const p = path.join(STATE_DIR, n);
      try {
        if (n.endsWith('.jsonl') && Date.now() - fs.statSync(p).mtimeMs > MAX_AGE_MS) fs.rmSync(p, { force: true });
      } catch { /* best effort */ }
    }
  } catch { /* best effort */ }
}

// First time a session is seen: read its transcript once, for a session that was already open or is resumed or forked.
function firstSight(file, input) {
  prune();
  const events = [{ e: 'seen' }];
  const files = new Set();
  let pm = false;
  try {
    for (const l of fs.readFileSync(input.transcript_path, 'utf8').split('\n')) {
      if (!l.includes('"tool_use"') && !l.includes('/pm-style')) continue;
      const o = parse(l);
      if (!o || o.isSidechain) continue;
      if (o.type === 'user' && !o.isMeta && typedPm(textOf(o))) pm = true;
      if (o.type !== 'assistant' || !o.message || !Array.isArray(o.message.content)) continue;
      for (const c of o.message.content) {
        if (!c || c.type !== 'tool_use') continue;
        if (loadsPm(c.name, c.input)) pm = true;
        const ed = codeEdit(c.name, c.input, o.cwd);
        if (ed && ed.path) files.add(ed.path);
      }
    }
  } catch { /* a new session has no transcript yet */ }
  if (pm) events.push({ e: 'pm' });
  for (const p of files) events.push({ e: 'file', p });
  add(file, ...events);
}

// ---- what a call or a message is ----

const loadsPm = (tool, ti) => tool === 'Skill' && !!ti && ti.skill === 'pm-style';
const typedPm = (text) => {
  const t = stripNotes(text);
  return /^\/pm-style\b/.test(t) || /^(<command-message>[^<]*<\/command-message>\s*)?<command-name>\/pm-style<\/command-name>/.test(t);
};

// null when the call does not change code; path is null when the files are not named (a Serena search and replace).
function codeEdit(tool, ti, cwd) {
  if (!EDIT_TOOL.test(tool || '') || !ti || ti.dry_run === true) return null;
  const raw = ti.file_path || ti.notebook_path || ti.relative_path || '';
  if (tool === 'mcp__serena__replace_in_files' && !path.extname(String(raw))) return { path: null };
  const p = path.resolve(String(cwd || '.'), String(raw)).replace(/\\/g, '/').toLowerCase();
  return CODE.test(p) && !NOT_COUNTED.test(p) ? { path: p } : null;
}

// ---- events ----

function load(input) {
  const file = stateFile(input.session_id);
  if (!file) return null;
  if (!fs.existsSync(file)) firstSight(file, input);
  const st = readState(file);
  if (st.child === null) {
    const v = startedByAnotherSession(input.transcript_path);
    if (v !== null) { st.child = v; add(file, { e: 'child', v }); }
  }
  return { file, st };
}

function onPrompt(input) {
  const prompt = stripNotes(input.prompt);
  if (WAKE_UP.test(prompt) || (input.prompt && !prompt)) return; // not typed by the owner
  const s = load(input);
  if (!s) return;
  const { file, st } = s;
  const events = [{ e: 'turn' }];
  if (st.child === null && CHILD.test(prompt)) { st.child = true; events.push({ e: 'child', v: true }); }
  if (!st.pm && typedPm(prompt)) { st.pm = true; events.push({ e: 'pm' }); }
  const t = contextTokens(input.transcript_path);
  let msg = '';
  if (t !== null) {
    if (t < WARN_AT && st.warned) events.push({ e: 'rearm' });
    if (t >= (st.pm ? PM_LIMIT : LIMIT)) {
      msg = st.pm ? MSG.pm(t) : st.child ? MSG.child(t) : MSG.over(t);
      events.push({ e: 'said', k: 'over' });
    } else if (t >= WARN_AT && !st.warned && !st.pm && !st.child) {
      msg = MSG.warn(t);
      events.push({ e: 'said', k: 'warned' });
    }
  }
  add(file, ...events);
  out('UserPromptSubmit', [msg]);
}

function onTool(input) {
  const isPm = loadsPm(input.tool_name, input.tool_input);
  const edit = codeEdit(input.tool_name, input.tool_input, input.cwd);
  const hand = input.tool_name === 'Agent' && WRITER.test((input.tool_input && input.tool_input.subagent_type) || '');
  if (!isPm && !edit && !hand) return;
  const s = load(input);
  if (!s) return;
  const { file, st } = s;
  if (isPm) { if (!st.pm) add(file, { e: 'pm' }); return; }

  const own = !st.pm && !st.child;
  if (hand) {
    const r = own && !st.hand ? lastReply(input.transcript_path) : null;
    if (!r || !/fable/i.test(r.model)) return;
    add(file, { e: 'said', k: 'hand' });
    out('PreToolUse', [MSG.hand]);
    return;
  }
  const events = [];
  const parts = [];
  if (!st.over) {
    const t = contextTokens(input.transcript_path);
    const limit = st.pm ? PM_LIMIT : LIMIT;
    if (t !== null && t >= limit) {
      parts.push(st.pm ? MSG.pm(t) : st.child ? MSG.child(t) : MSG.overEdit(t, limit));
      events.push({ e: 'said', k: 'over' });
    }
  }
  if (own && !st.ten && st.files.size >= FILES_AT) {
    parts.push(MSG.ten(st.files.size));
    events.push({ e: 'said', k: 'ten' });
  }
  if (own && !st.start) {
    if (!parts.length) parts.push(MSG.start);
    events.push({ e: 'said', k: 'start' });
  }
  if (edit.path && !st.files.has(edit.path)) events.push({ e: 'file', p: edit.path });
  if (events.length) add(file, ...events);
  out('PreToolUse', parts);
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(raw || '{}') || {};
    if (!input.agent_id) {
      if (input.hook_event_name === 'UserPromptSubmit') onPrompt(input);
      else if (input.hook_event_name === 'PreToolUse') onTool(input);
    }
  } catch (e) {
    process.stderr.write(`heavy-build.js internal error, ignored: ${e && e.message}\n`);
  }
  process.exit(0);
});
