import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// The hook on AssistantMessage, mounted on the surfaces the owner uses.

const SURFACES = ['terminal', 'desktop'] as const

const mountOf = (surface: (typeof SURFACES)[number], text: string) => ({
  plugin: 'reply-callout',
  surface,
  component: 'AssistantMessage' as const,
  props: { text, isFirstOfReply: true },
})

// A stand-in for the engine beneath the mod: it records the text it was
// asked to draw and draws it as one Text, so a test can read it back.
const engine = (on: On) => {
  const asked: string[] = []
  on('ui.render', { component: 'AssistantMessage' }, ($, e) => {
    asked.push(e.props.text)
    const { Text } = $.ui.resolve(e)
    // A Text refuses control characters; the real engine draws them its own way.
    const shown = e.props.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    return <Text>{`engine: ${shown}`}</Text>
  })
  return asked
}

test('the engine own drawing of the rest sits inside the box tree', async $ => {
  // No stand-in: the kit's own bottom answers the node Claude Code draws.
  for (const surface of SURFACES) {
    const ui = await $.ui.mount(mountOf(surface, 'Careful: it drops the table.\n\nShall I go on?'))
    const tree = await ui.drawn()
    expect(tree.type).toBe('Box')
    // The engine's node, validated in place as the second child of the column.
    expect(JSON.stringify(tree)).toContain('"type":"engine"')
    expect(await ui.find({ type: 'Text', text: 'Careful:' })).toBeDefined()
    expect(await ui.find({ type: 'Markdown', text: 'it drops the table.' })).toBeDefined()
    await ui.unmount()
  }
})

test('Heads up draws a thin warning-coloured border, its label and its body', async ($, on) => {
  engine(on)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount(mountOf(surface, '**Heads up:** only you can approve this.'))
    const box = await ui.find({ type: 'Box' })
    expect(box?.props.borderStyle).toBe('single')
    expect(box?.props.borderColor).toBe('warning')
    const label = await ui.find({ type: 'Text', text: 'Heads up:' })
    expect(label?.props.color).toBe('warning')
    expect(label?.props.bold).toBe(true)
    const body = await ui.find({ type: 'Markdown' })
    expect(body?.props.text).toBe('only you can approve this.')
    expect(body?.props.color).toBeUndefined()
    await ui.unmount()
  }
})

test('Careful draws a heavy error-coloured border, its label and its body', async ($, on) => {
  engine(on)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount(mountOf(surface, 'Careful: this deletes 40 rows.'))
    const box = await ui.find({ type: 'Box' })
    expect(box?.props.borderStyle).toBe('bold')
    expect(box?.props.borderColor).toBe('error')
    expect((await ui.find({ type: 'Text', text: 'Careful:' }))?.props.color).toBe('error')
    expect((await ui.find({ type: 'Markdown' }))?.props.text).toBe('this deletes 40 rows.')
    await ui.unmount()
  }
})

test('the tint is drawn on the desktop app only', async ($, on) => {
  engine(on)
  const desk = await $.ui.mount(mountOf('desktop', 'Careful: x.'))
  expect((await desk.find({ type: 'Box' }))?.props.backgroundColor).toBe('rgba(239, 68, 68, 0.08)')
  await desk.unmount()
  const term = await $.ui.mount(mountOf('terminal', 'Careful: x.'))
  expect((await term.find({ type: 'Box' }))?.props.backgroundColor).toBeUndefined()
  await term.unmount()
})

test('the rest reaches the engine as the rewritten text, exactly once', async ($, on) => {
  const asked = engine(on)
  const rest = '## Next\n\n- a\n- b\n\n```js\nx = 1\n```'
  for (const surface of SURFACES) {
    asked.length = 0
    const ui = await $.ui.mount(mountOf(surface, `Heads up: read this first.\n\n${rest}`))
    expect(asked).toEqual([rest])
    expect(await ui.find({ type: 'Text', text: `engine: ${rest}` })).toBeDefined()
    await ui.unmount()
  }
})

test('the box and the rest sit in a column with a normal paragraph gap', async ($, on) => {
  engine(on)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount(mountOf(surface, 'Heads up: read this first.\n\nThe rest.'))
    const tree = await ui.drawn()
    expect(tree.type).toBe('Box')
    expect(tree.props.flexDirection).toBe('column')
    expect(tree.props.gap).toBe('md')
    await ui.unmount()
  }
})

test('with no rest the engine is not asked', async ($, on) => {
  const asked = engine(on)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount(mountOf(surface, 'Careful: one line only.\n\n'))
    expect(asked).toEqual([])
    expect(await ui.find({ type: 'Markdown', text: 'one line only.' })).toBeDefined()
    await ui.unmount()
  }
})

test('no match: the engine gets the original text and the mod draws nothing', async ($, on) => {
  const asked = engine(on)
  for (const text of ['All tests passed.', 'Done.\n\nHeads up: later', 'Heads up:']) {
    asked.length = 0
    const ui = await $.ui.mount(mountOf('desktop', text))
    expect(asked).toEqual([text])
    expect(await ui.find({ type: 'Markdown' })).toBeUndefined()
    await ui.unmount()
  }
})

test('isSummary and onScreen are carried to the engine untouched', async ($, on) => {
  const seen: unknown[] = []
  on('ui.render', { component: 'AssistantMessage' }, ($, e) => {
    seen.push({ isSummary: e.props.isSummary, onScreen: e.props.onScreen })
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const onScreen = { first: 0, last: 3, of: 4 }
  const ui = await $.ui.mount({
    ...mountOf('desktop', 'Heads up: a.\n\nb'),
    props: { text: 'Heads up: a.\n\nb', isFirstOfReply: false, isSummary: true, onScreen },
  })
  expect(seen).toEqual([{ isSummary: true, onScreen }])
  await ui.unmount()
})

test('a link in the body reaches the Markdown leaf unchanged', async ($, on) => {
  engine(on)
  const body = 'see [the runbook](https://example.com/run?a=1&b=2) and `C:\\git`.'
  for (const surface of SURFACES) {
    const ui = await $.ui.mount(mountOf(surface, `Heads up: ${body}`))
    expect((await ui.find({ type: 'Markdown' }))?.props.text).toBe(body)
    await ui.unmount()
  }
})

test('when the box is refused, the whole reply still shows and the engine ran once', async ($, on) => {
  // A bell character is refused in a Markdown text, so the box tree fails
  // after the engine has drawn the rest; the fallback puts the paragraph back.
  const asked = engine(on)
  for (const surface of SURFACES) {
    asked.length = 0
    const ui = await $.ui.mount(mountOf(surface, 'Careful: ring \u0007 bell.\n\nThe rest.'))
    expect(asked).toEqual(['The rest.'])
    expect((await ui.find({ type: 'Markdown' }))?.props.text).toBe('Careful: ring  bell.')
    expect(await ui.find({ type: 'Text', text: 'engine: The rest.' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Careful:' })).toBeUndefined()
    await ui.unmount()
  }
})

test('when the box is refused before the engine was asked, the engine draws it all', async ($, on) => {
  const asked = engine(on)
  const text = 'Careful: ring \u0007 bell.'
  for (const surface of SURFACES) {
    asked.length = 0
    const ui = await $.ui.mount(mountOf(surface, text))
    expect(asked).toEqual([text])
    expect(await ui.find({ type: 'Markdown' })).toBeUndefined()
    expect((await ui.drawn()).type).toBe('Text')
    await ui.unmount()
  }
})
