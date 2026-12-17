import type { Register } from 'claude-code'

import { match } from './match'
import type { Callout, CalloutKind } from './match'

// Draws a coloured box around the first paragraph of a reply block that
// starts with "Heads up:" or "Careful:" (match.ts says exactly when). Only
// the label and the border carry the colour; the words draw in the normal
// text colour, through a Markdown leaf, so links, bold and inline code work
// as in any reply. The rest of the block is handed to the engine and drawn
// as normal, beneath the box.
//
// Every AssistantMessage block is asked, not only the first of a reply: a
// closing message after tool calls is a later block and gets its box too.
//
// Anything that can fail is built before `next` is called, so a failure
// before then falls back to `next(e)` with the whole text. A failure after
// it (the tree refused) lands in `.catch`, which draws the first paragraph
// as plain markdown above what `next` already answered, so no words are
// lost and the engine is never asked twice.

const STYLE: Record<CalloutKind, { label: string; color: string; border: string; tint: string }> = {
  // Thin border: 1px on the desktop app, one line on the terminal.
  headsUp: { label: 'Heads up:', color: 'warning', border: 'single', tint: 'rgba(245, 158, 11, 0.08)' },
  // Heavier border: 2px on the desktop app, heavy lines on the terminal.
  careful: { label: 'Careful:', color: 'error', border: 'bold', tint: 'rgba(239, 68, 68, 0.08)' },
}

export const register: Register = on => {
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const callout: Callout | null = match(e.props.text)
    if (callout === null) return next(e)

    const { Box, Text, Markdown } = $.ui.resolve(e)
    const style = STYLE[callout.kind]

    // Only the desktop app is known to draw a raw rgba() colour; the terminal
    // has no alpha, and the other surfaces are unproven, so they get no tint.
    const tint = e.surface === 'desktop' ? { backgroundColor: style.tint } : {}
    const pad = e.surface === 'terminal' ? { paddingX: 1 } : {}

    const box = (
      <Box
        flexDirection="row"
        gap={1}
        borderStyle={style.border}
        borderColor={style.color}
        {...tint}
        {...pad}
      >
        <Text bold color={style.color}>
          {style.label}
        </Text>
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Markdown text={callout.body} />
        </Box>
      </Box>
    )

    if (callout.rest === '') return box

    const rest = await next({ ...e, props: { ...e.props, text: callout.rest } })

    return (
      <Box flexDirection="column" gap="md">
        {box}
        {rest}
      </Box>
    )
  }).catch(async ($, e, next) => {
    // Nothing asked of the engine yet: let it draw the whole block.
    if (!next.called) return next(e)

    // The engine already drew the rest (replayed here, not run again): put
    // the first paragraph back above it, as plain markdown.
    const rest = await next(e)
    const callout = match(e.props.text)
    if (callout === null) return rest
    const { Box, Markdown } = $.ui.resolve(e)
    // A Markdown text takes tab and newline as its only control characters.
    const head = callout.head.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')

    return (
      <Box flexDirection="column" gap="md">
        <Markdown text={head} />
        {rest}
      </Box>
    )
  })
}
