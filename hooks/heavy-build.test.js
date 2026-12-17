#!/usr/bin/env node
// Fixture runner for heavy-build.js. Run: node ~/.claude/hooks/heavy-build.test.js (exit 1 on failure).
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOOK = path.join(__dirname, 'heavy-build.js');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-build-test-'));
let seq = 0;
let pass = 0;
let fail = 0;

function check(name, cond) {
  if (cond) pass++; else { fail++; console.log('FAIL: ' + name); }
}

// A fake session: a transcript on disk and calls to the real hook process.
function session(firstPrompt = 'hello') {
  const id = 's' + (++seq);
  const dir = path.join(TMP, 'state');
  const file = path.join(TMP, id + '.jsonl');
  const write = (o) => fs.appendFileSync(file, (typeof o === 'string' ? o : JSON.stringify(o)) + '\n');
  fs.writeFileSync(file, '');
  if (firstPrompt) write({ type: 'user', isSidechain: false, message: { content: firstPrompt } });
  const send = (extra, raw) => {
    const r = spawnSync(process.execPath, [HOOK], {
      input: raw !== undefined ? raw : JSON.stringify({ session_id: id, transcript_path: file, cwd: 'C:/git/X', ...extra }),
      encoding: 'utf8', env: { ...process.env, HEAVY_BUILD_STATE_DIR: dir },
    });
    const o = (r.stdout || '').trim();
    const h = o ? JSON.parse(o).hookSpecificOutput : null;
    return { code: r.status, text: h ? h.additionalContext : '', event: h ? h.hookEventName : '' };
  };
  const usage = (n) => ({ input_tokens: 2, cache_read_input_tokens: n - 102, cache_creation_input_tokens: 50, output_tokens: 50 });
  return {
    id, file, write, send,
    tokens: (n, extra) => write({ type: 'assistant', isSidechain: false, message: { model: 'claude-opus-5-5', usage: usage(n), content: [] }, ...extra }),
    usage,
    prompt: (p = 'next', extra) => send({ hook_event_name: 'UserPromptSubmit', prompt: p, ...extra }),
    edit: (f, extra) => send({ hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: f }, ...extra }),
    tool: (tool_name, tool_input, extra) => send({ hook_event_name: 'PreToolUse', tool_name, tool_input, ...extra }),
  };
}

const silent = (r) => r.code === 0 && r.text === '';
const is = (r, s, ev) => r.code === 0 && r.text.includes(s) && (!ev || r.event === ev);
const WARN = 'start no new part in this session';
const OVER = 'give the owner a hand-over prompt';
const START = 'You are starting to change code';
const TEN = 'this is a heavy build';
const HAND = 'You are handing work to a subagent';
const PM = 'section 6 of pm-style';
const CHILD = 'Unless your brief sets another limit';
const CHILD_PROMPT = '<system-reminder>\nLinked sessions now\n</system-reminder>\n\nBackground (from the session that started this one):\nYou are the builder.';
const fill = (s, n, from = 0) => { let r; for (let i = from; i < from + n; i++) r = s.edit(`C:/git/X/src/f${i}.cs`); return r; };

// --- tokens on a message ---
{ const s = session(); s.tokens(249000); check('249k -> silent', silent(s.prompt()));
  s.tokens(251000); check('251k -> warn', is(s.prompt(), WARN, 'UserPromptSubmit'));
  s.tokens(300000); check('300k second time -> silent', silent(s.prompt()));
  s.tokens(351000); check('351k -> over', is(s.prompt(), OVER) && is(s.prompt(), '351,000'));
  check('351k again -> over every time', is(s.prompt(), OVER)); }
{ const s = session(); s.tokens(400000); check('wake-up note -> silent', silent(s.prompt('<task-notification>\n<task-id>x</task-id>')));
  for (const p of ['<side-sessions-event>x', '<cross-session-message from="local_1">x', '[SYSTEM NOTIFICATION - NOT USER INPUT]\nx',
    '<tools-used-before-summary>X</tools-used-before-summary>\n[SYSTEM NOTIFICATION', '<system-reminder id="1">\nx\n</system-reminder id="1">']) check('not the owner: ' + p.slice(0, 30), silent(s.prompt(p)));
  check('pasted text is an owner message', is(s.prompt('<pasted_content id="1">\nx\n</pasted_content>'), OVER)); }
{ const s = session(); const u = s.usage(200000);
  const sum = { ...s.usage(410000), iterations: [{ type: 'message', ...s.usage(199000) }, { type: 'advisor_message', ...s.usage(210000) }, { type: 'message', ...u }] };
  s.write({ type: 'assistant', message: { model: 'm', usage: sum, content: [] } });
  check('advisor turn is not double counted', silent(s.prompt())); }
{ const s = session(); s.tokens(260000); s.prompt(); s.tokens(960000); s.write({ type: 'system', subtype: 'compact_boundary', compactMetadata: { postTokens: 67390 } });
  check('right after a compaction -> silent', silent(s.prompt()));
  s.tokens(170000); check('170k after compaction -> silent', silent(s.prompt()));
  s.tokens(255000); check('warn is armed again after a compaction', is(s.prompt(), WARN)); }
{ const s = session(); s.tokens(360000); s.write({ type: 'user', message: { content: [{ type: 'tool_result', content: 'x'.repeat(3e6) }] } });
  check('a 3 MB last line does not hide the count', is(s.prompt(), OVER)); }
{ const s = session(); s.tokens(100000); s.tokens(900000, { isSidechain: true }); check('sidechain usage ignored', silent(s.prompt()));
  s.write({ type: 'assistant', message: { model: '<synthetic>', usage: s.usage(900000), content: [] } }); check('synthetic entry ignored', silent(s.prompt()));
  s.write({ type: 'user', message: { content: '{"subtype":"compact_boundary","usage":1}' } }); s.tokens(360000);
  s.write({ type: 'user', message: { content: 'the text compact_boundary in a message' } }); check('the word compact_boundary in text is not a compaction', is(s.prompt(), OVER)); }

// --- first code edit after a message ---
{ const s = session(); s.tokens(100000); s.prompt();
  check('first code edit -> start', is(s.edit('C:/git/X/a.cs'), START, 'PreToolUse'));
  check('second edit same turn -> silent', silent(s.edit('C:/git/X/b.cs')));
  s.prompt('<task-notification>done'); check('a wake-up note does not re-arm it', silent(s.edit('C:/git/X/c.cs')));
  s.prompt('prceed'); check('next owner message re-arms it', is(s.edit('C:/git/X/a.cs'), START)); }
{ const s = session(); s.prompt();
  for (const f of ['C:/git/X/README.md', 'C:/git/X/docs/tool.js', 'C:/Users/a/.claude/projects/p/memory/x.js',
    'C:\\Users\\a\\AppData\\Local\\Temp\\claude\\s\\1\\scratchpad\\p.js', 'C:/git/X/appsettings.json']) check('not code: ' + f, silent(s.edit(f)));
  check('docs did not use up the reminder', is(s.edit('C:\\git\\X\\a.cshtml'), START)); }
{ const s = session(); s.prompt();
  check('serena dry run -> silent', silent(s.tool('mcp__serena__replace_in_files', { relative_path: '', dry_run: true })));
  check('serena replace in files -> start', is(s.tool('mcp__serena__replace_in_files', { relative_path: '' }), START)); }
{ const s = session(); s.prompt(); check('serena symbol edit -> start', is(s.tool('mcp__serena__replace_symbol_body', { relative_path: 'src/a.cs' }), START)); }

// --- a Fable session hands work to a subagent ---
{ const FABLE = { message: { model: 'claude-fable-5-2', usage: { input_tokens: 100000 }, content: [] } };
  const agent = (s, type, extra) => s.tool('Agent', { prompt: 'x', ...(type ? { subagent_type: type } : {}) }, extra);
  const s = session(); s.tokens(0, FABLE); s.prompt();
  check('Fable: read-only agent -> silent', silent(agent(s, 'Explore')) && silent(agent(s, 'plan-reviewer')));
  check('Fable: writing agent -> hand', is(agent(s, 'general-purpose'), HAND, 'PreToolUse'));
  check('once per message', silent(agent(s, 'claude')));
  check('a code edit in the same turn still reminds', is(s.edit('C:/git/X/a.cs'), START));
  s.prompt('<task-notification>x'); check('a wake-up note does not re-arm it', silent(agent(s, 'claude')));
  s.prompt(); check('next message re-arms it, no type counts as writing', is(agent(s), HAND));
  s.prompt(); check('an agent started by a subagent -> silent', silent(agent(s, 'claude', { agent_id: 'a1' })));
  const o = session(); o.tokens(100000); o.prompt(); check('Opus session -> silent', silent(agent(o, 'claude')));
  const p = session(); p.tokens(0, FABLE); p.tool('Skill', { skill: 'pm-style' }); p.prompt(); check('PM on Fable -> silent', silent(agent(p, 'claude')));
  const c = session(CHILD_PROMPT); c.tokens(0, FABLE); c.prompt(); check('child on Fable -> silent', silent(agent(c, 'claude'))); }

// --- ten files ---
{ const s = session(); s.prompt(); check('10 files: nothing yet', silent(fill(s, 10)));
  const r = s.edit('C:/git/X/src/f10.cs'); check('next edit -> ten, once', is(r, TEN, 'PreToolUse') && is(r, 'changed 10 code files') && !r.text.includes(START));
  check('then silent', silent(s.edit('C:/git/X/src/f11.cs'))); s.prompt(); check('not again next turn', !is(s.edit('C:/git/X/src/f12.cs'), TEN)); }
{ const s = session(); s.prompt(); for (let i = 0; i < 15; i++) s.edit(i % 2 ? 'C:/git/X/a.cs' : 'C:\\git\\X\\A.CS'); check('same file many times counts once', silent(s.edit('C:/git/X/b.cs'))); }

// --- tokens inside a turn ---
{ const s = session(); s.tokens(300000); s.prompt(); s.edit('C:/git/X/a.cs'); s.tokens(355000);
  check('limit passed inside the turn -> on the edit', is(s.edit('C:/git/X/b.cs'), 'Bring this edit to a safe stop', 'PreToolUse'));
  check('once per turn', silent(s.edit('C:/git/X/c.cs')));
  check('then on the next message', is(s.prompt(), OVER)); check('and not twice in that turn', !is(s.edit('C:/git/X/d.cs'), 'safe stop')); }

// --- PM sessions ---
{ const s = session(); s.prompt(); check('loading pm-style -> silent', silent(s.tool('Skill', { skill: 'pm-style' })));
  s.tokens(400000); check('PM at 400k -> silent', silent(s.prompt()));
  check('PM: no start and no ten', silent(fill(s, 12)));
  s.tokens(501000); check('PM at 501k -> pm message', is(s.prompt(), PM)); check('every time', is(s.prompt(), PM)); }
{ const s = session(); s.prompt('/pm-style start'); check('typed /pm-style marks a PM', silent(s.edit('C:/git/X/a.cs'))); }
{ const s = session(); s.prompt(); s.tool('Skill', { skill: 'box-runbook' }); check('another skill does not', is(s.edit('C:/git/X/a.cs'), START)); }
{ const s = session(); s.write({ type: 'assistant', message: { model: 'm', content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'pm-style' } }] } }); s.tokens(400000);
  check('PM session that was already open', silent(s.prompt())); }
{ const s = session(); s.write({ type: 'user', message: { content: [{ type: 'tool_result', content: '"name":"Skill","input":{"skill":"pm-style"} <command-name>/pm-style</command-name>' }] } });
  s.tokens(400000); check('pm-style text in a tool result is not a load', is(s.prompt(), OVER)); }

// --- child sessions ---
{ const s = session(CHILD_PROMPT); s.tokens(260000); check('child at 260k -> silent', silent(s.prompt()));
  check('child: no start and no ten', silent(fill(s, 12)));
  s.tokens(360000); check('child at 360k on an edit', is(s.edit('C:/git/X/z.cs'), CHILD)); check('child at 360k on a message', is(s.prompt(), CHILD)); }
{ const s = session(''); s.prompt(CHILD_PROMPT); check('child known from its first prompt', silent(s.edit('C:/git/X/a.cs'))); }
{ const s = session('please explain "Background (from the session that started this one)"'); s.prompt(); check('quoting the marker is not a child', is(s.edit('C:/git/X/a.cs'), START)); }

// --- resumed session, subagents, failures ---
{ const s = session(); for (let i = 0; i < 10; i++) s.write({ type: 'assistant', cwd: 'C:/git/X', message: { model: 'm', content: [{ type: 'tool_use', name: 'Write', input: { file_path: `C:/git/X/src/f${i}.cs` } }] } });
  s.prompt(); check('files changed before the hook saw the session count', is(s.edit('C:/git/X/a.cs'), TEN)); }
{ const s = session(); s.tokens(400000); check('subagent prompt -> silent', silent(s.prompt('x', { agent_id: 'a1' }))); check('subagent edit -> silent', silent(s.edit('C:/git/X/a.cs', { agent_id: 'a1' })));
  check('subagent left no state', !fs.existsSync(path.join(TMP, 'state', s.id + '.jsonl'))); }
{ const s = session(); for (const bad of ['', 'not json', '[]', 'null', '{}']) check('bad input ' + JSON.stringify(bad) + ' -> silent', silent(s.send({}, bad)));
  check('missing transcript -> silent', silent(s.prompt('x', { transcript_path: 'C:/no/such.jsonl' })));
  s.write('{broken'); s.tokens(360000); s.write('{"usage" broken'); check('broken lines are skipped', is(s.prompt(), OVER)); }

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
