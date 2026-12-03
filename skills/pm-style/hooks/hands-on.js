#!/usr/bin/env node
// pm-style: remind the PM when it starts hands-on work itself.
// Registered by the skill's frontmatter for the rest of the session that loaded it.
// It only adds context. It never blocks, and any error ends silently with exit 0.
'use strict';

const HANDS_ON = /(^|[\s;&|(])(python(\d(\.\d+)?)?|py|pytest|dotnet\s+(test|run|build|publish)|ffmpeg|ffprobe|npm|npx|pnpm|yarn|flutter|gradlew?|cargo|go\s+(test|run|build)|node\s+\S+\.(js|mjs|cjs))(\.exe)?(\s|$)/i;
// A script file run as a command (at the start of a command, or after -File, bash or sh):
// the usual way a test or build run starts. Reading a script file does not match.
const SCRIPT_RUN = /((^|[;&|(])\s*(&\s*|\.\s+)?|(-File|\bbash|\bsh)\s+)["']?[^\s"';&|]+\.(ps1|sh|bat|cmd)["']?(\s|$)/i;
// The skill's own cost scripts are the PM's job at the end of a round.
const OWN_SCRIPTS = /pm-style[\\/]+scripts/i;
// Opening a page is where a browser check starts. Later clicks are not matched, so one check reminds once.
const BROWSER_OPEN = /^mcp__(Claude_Browser|claude-in-chrome)__(navigate|preview_start)$/;

const SHELL_TEXT =
  'pm-style reminder: this looks like hands-on work (a script, a build or a test run). ' +
  'The PM decides and does not do. If this is the one command that checks the number a decision rests on, carry on. ' +
  'If it is a test run, a probe or an exploration, stop after this call and hand it to a tester, a scout or a builder.';
const BROWSER_TEXT =
  'pm-style reminder: opening a page is hands-on work. The PM decides and does not do. ' +
  'If this is to look at the one or two decisive pictures of a gate, carry on. ' +
  'If it is a click-through or a check of a page, stop after this call and hand it to a tester.';

function remind(text) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: text },
  }));
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(raw || '{}');
    // Inside a subagent (clerk, scout, reader) hands-on work is the point.
    if (input.agent_id) return;
    if (BROWSER_OPEN.test(input.tool_name || '')) { remind(BROWSER_TEXT); return; }
    const cmd = (input.tool_input && input.tool_input.command) || '';
    if (!cmd || OWN_SCRIPTS.test(cmd)) return;
    if (!HANDS_ON.test(cmd) && !SCRIPT_RUN.test(cmd)) return;
    remind(SHELL_TEXT);
  } catch (_) {
    // never get in the way
  }
});
