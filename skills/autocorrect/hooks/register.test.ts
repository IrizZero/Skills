import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

// The hooks wired together: typing, the pause, the model's reply, the box.
// Each hook set here stands for the engine beneath the mod.

const USAGE = {
  input_tokens: 10,
  output_tokens: 5,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
}

const PAUSE = 3000
const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const ROW = {
  plugin: 'autocorrect',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 4,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

type World = { draft: string; asked: string[]; fills: string[]; release: () => void }

/**
 * How the model meets one call, in the order the calls come: `answer` at once
 * (the default), `error` (an API error), `empty` (a reply with no text), or
 * `hold` (it answers only when the test calls `release`). `timeout` is the
 * call's own time limit running out: `aborted`, though the mod's signal was
 * never aborted. `throw`: the call throws once it has started.
 */
type Outcome = 'answer' | 'error' | 'empty' | 'timeout' | 'hold' | 'throw'

/** `model: null` is a reply that names no model. */
type Box = { canFill?: boolean; canRead?: boolean; outcomes?: Outcome[]; model?: string | null }

/**
 * The engine beneath the mod: a box, a dictionary file, and a model that
 * answers `reply` (a fixed text, or one made from what it was sent).
 */
const world = (
  on: On,
  reply: string | ((prompt: string) => string),
  { canFill = true, canRead = true, outcomes = [], model = 'haiku' }: Box = {},
): World => {
  const waiting: (() => void)[] = []
  const state: World = {
    draft: '',
    asked: [],
    fills: [],
    release: () => {
      for (const go of waiting.splice(0)) {
        go()
      }
    },
  }

  on('command.register', () => ({ value: { command: 'autocorrect' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.read', () => ({ value: 'the\nwe\ngo\nwind\nagain\nagainst\nnext\nnow\n' }))
  on('prompt.edit', (_, e) => ({
    text: e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end),
    cursor: e.start + e.inputText.length,
  }))
  on('prompt.read', () => ({
    value: canRead ? { text: state.draft, cursor: state.draft.length } : { text: '', cursor: 0 },
  }))
  on('model.complete', async (_, e) => {
    const outcome = outcomes[state.asked.length] ?? 'answer'

    state.asked.push(e.prompt)

    if (outcome === 'error') {
      return {
        value: { isAnswered: false, reason: 'api-error', status: 500, error: 'server_error', usage: USAGE },
      } as const
    }

    if (outcome === 'empty') {
      return { value: { isAnswered: false, reason: 'empty-reply', usage: USAGE } } as const
    }

    if (outcome === 'timeout') {
      return { value: { isAnswered: false, reason: 'aborted', usage: USAGE } } as const
    }

    if (outcome === 'throw') {
      throw new Error('model call failed')
    }

    if (outcome === 'hold') {
      await new Promise<void>(go => waiting.push(go))
    }

    return {
      value: {
        isAnswered: true,
        text: typeof reply === 'string' ? reply : reply(e.prompt),
        usage: USAGE,
        ...(model === null ? {} : { model }),
      },
    } as const
  })
  on('prompt.fill', (_, e) => {
    if (!canFill) {
      return { isFilled: false, refusal: 'no_composer' }
    }

    state.draft = e.text
    state.fills.push(e.text)

    return { isFilled: true }
  })

  return state
}

/** A person typing `added` at the end of the draft, as one edit. */
const typist = ($: Engine, state: World) => async (added: string) => {
  // The kit's typings leave `prompt.edit` off the engine's calls; it is there.
  const prompt = $.prompt as unknown as {
    edit: (e: Record<string, unknown>) => Promise<{ text: string }>
  }
  const box = await prompt.edit({
    origin: { kind: 'composer' },
    text: state.draft,
    cursor: state.draft.length,
    start: state.draft.length,
    end: state.draft.length,
    inputText: added,
  })

  state.draft = box.text
}

/** One edit as the person makes it: the draft before, and the splice. */
const edit = async ($: Engine, state: World, start: number, end: number, inputText: string) => {
  const prompt = $.prompt as unknown as {
    edit: (e: Record<string, unknown>) => Promise<{ text: string }>
  }
  const box = await prompt.edit({
    origin: { kind: 'composer' },
    text: state.draft,
    cursor: state.draft.length,
    start,
    end,
    inputText,
  })

  state.draft = box.text
}

/** The caret moved to the start of the draft: the text is the same. */
const caretHome = ($: Engine, state: World) => edit($, state, 0, 0, '')

/** Backspace at the end of the draft. */
const backspace = ($: Engine, state: World) =>
  edit($, state, state.draft.length - 1, state.draft.length, '')

/** The person runs `/autocorrect <args>`; resolves the text it shows. */
const command = async ($: Engine, args: string): Promise<string> => {
  const run = $.command.run as unknown as (e: Record<string, unknown>) => Promise<{ text?: string }>
  const shown = await run({
    command: 'autocorrect',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

  return shown.text ?? ''
}

/**
 * The store the sessions share, in memory: `write` stands for another
 * session saving a value after this one has loaded.
 */
const sharedStore = (on: On, entries: Record<string, unknown> = {}) => {
  const values = new Map<string, unknown>(Object.entries(entries))
  const waiting: (() => void)[] = []
  let isHeld = false

  on('store.get', async (_, e) => {
    if (isHeld) {
      await new Promise<void>(go => waiting.push(go))
    }

    return { value: values.get(e.key) }
  })
  on('store.set', (_, e) => {
    values.set(e.key, e.value)

    return { value: undefined }
  })

  return {
    write: (key: string, value: unknown) => values.set(key, value),
    /** Reads wait from now until `release`. */
    hold: () => {
      isHeld = true
    },
    release: () => {
      isHeld = false

      for (const go of waiting.splice(0)) {
        go()
      }
    },
  }
}

/** The model hands the draft back as it was sent: nothing to fix. */
const same = (prompt: string) => prompt

test('after a pause the model reads the draft and its fixes are written to the box', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind')
  const type = typist($, state)

  await $.session.start(START)

  // "agains" has two words one slip away (again, against), so while the
  // model pass is on the dictionary leaves it.
  await type('we go agains')
  await type(' ')
  expect(state.draft).toBe('we go agains ')
  await type('the wind')
  await clock.advance(PAUSE - 1000)
  expect(state.asked.length).toBe(0)

  // A key before the pause is over puts the model off.
  await type('s')
  await clock.advance(PAUSE - 1000)
  expect(state.asked.length).toBe(0)

  await clock.advance(1500)
  expect(state.asked.length).toBe(1)
  expect(state.asked[0]?.includes('we go agains the winds')).toBe(true)
  // Both words the reply changed are one slip from what was typed: taken.
  expect(state.draft).toBe('we go against the wind')
  expect(state.fills.length).toBe(1)

  // The same draft is not sent twice.
  await clock.advance(PAUSE * 3)
  expect(state.asked.length).toBe(1)
})

test('the row shows the pause as a bar that runs down, and is full again at a key', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind')
  const type = typist($, state)
  // A terminal draws the bar as a line of text, which a test can read.
  const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })
  const full = async (cells: number) =>
    (await ui.find({ type: 'Text', text: new RegExp(`^━{${cells}}$`) })) !== undefined

  await $.session.start(START)
  // Nothing typed yet: the bar is on the row, full and at rest.
  expect(await full(12)).toBe(true)
  await clock.advance(PAUSE)
  expect(await full(12)).toBe(true)

  await type('we go agains the wind')
  expect(await full(12)).toBe(true)

  // A third of the pause gone, a third of the bar gone.
  await clock.advance(PAUSE / 3)
  expect(await full(8)).toBe(true)

  // A key puts the pass off: the bar is full again.
  await type('s')
  expect(await full(12)).toBe(true)

  // The pause over: the draft is sent, and the bar rests full again.
  await clock.advance(PAUSE + 100)
  expect(state.asked.length).toBe(1)
  expect(await full(12)).toBe(true)
  await clock.advance(PAUSE)
  expect(await full(12)).toBe(true)
  await ui.unmount()
})

test('the desktop app draws the bar as a picture, and it stays on the row', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  world(on, 'unused')

  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  expect((await ui.find({ type: 'Svg' })) === undefined).toBe(false)
  expect((await ui.find({ type: 'Text', text: /━|─/ })) === undefined).toBe(true)
  await ui.unmount()
})

test('the short button shows the state by its look, and a press turns the mod off and on', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  world(on, 'unused')

  const ui = await $.ui.mount(ROW)
  // The label is "AC" in both states: the quiet button in both, dim while off.
  const says = async (state: 'on' | 'off') => {
    const button = await ui.find({ type: 'Button', key: 'toggle', text: /^AC$/ })

    return state === 'on'
      ? button?.props.variant === 'secondary' && button.props.dimColor !== true
      : button?.props.variant === 'secondary' && button.props.dimColor === true
  }
  // The row keeps its shape in every state: the picture, one button, and the
  // note slot (a lone space while there is nothing to say).
  const isWhole = async () =>
    (await ui.find({ type: 'Svg' })) !== undefined &&
    (await ui.findAll({ type: 'Button' })).length === 1 &&
    (await ui.find({ type: 'Text', text: /^ $/ })) !== undefined

  await $.session.start(START)
  expect(await says('on')).toBe(true)
  expect(await isWhole()).toBe(true)
  await ui.press({ key: 'toggle' })
  expect(await says('off')).toBe(true)
  expect(await isWhole()).toBe(true)
  await ui.press({ key: 'toggle' })
  expect(await says('on')).toBe(true)
  expect(await isWhole()).toBe(true)
  await ui.unmount()
})

test('with the model pass off the bar is crossed out, not hidden', async ($, on) => {
  mock.clock(on)
  mock.store(on, { isAiOn: false })
  world(on, 'unused')

  const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

  await $.session.start(START)
  expect((await ui.find({ type: 'Text', text: /^─{12}$/ })) === undefined).toBe(false)
  await ui.unmount()
})

test('a dictionary word the model changes by more than one slip stays as typed', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  // "wind" is in the dictionary file; "window" is two slips away. Without the
  // dictionary reaching the reply check, two slips would be taken.
  const state = world(on, 'we go against the window')
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect(state.draft).toBe('we go against the wind')
})

test('a reply that rewrites the draft changes nothing, and the row says so', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'Sure! Here is the corrected draft: we go against the wind')
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect(state.fills.length).toBe(0)
  expect(state.draft).toBe('we go agains the wind')

  const ui = await $.ui.mount(ROW)

  expect((await ui.find({ type: 'Text', text: /AI reply refused/ })) === undefined).toBe(false)
  expect((await ui.findAll({ type: 'Button' })).length).toBe(1)
  await ui.unmount()
})

test('the Undo button puts the draft back, and that word is then left alone', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  // The model always corrects "agains", in whatever draft it is sent.
  const state = world(on, prompt => prompt.replace('agains ', 'against '))
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.draft).toBe('we go against the wind')

  const ui = await $.ui.mount(ROW)

  expect((await ui.find({ type: 'Text', text: /AI fixed agains → against/ })) === undefined).toBe(false)
  expect((await ui.findAll({ type: 'Button' })).length).toBe(2)
  await ui.press({ key: 'undo-ai' })
  expect(state.draft).toBe('we go agains the wind')
  expect((await ui.findAll({ type: 'Button' })).length).toBe(1)
  await ui.unmount()

  // The draft as undone is not sent again.
  await clock.advance(PAUSE * 2)
  expect(state.asked.length).toBe(1)

  // The person types on: the model corrects the word again, and it stays.
  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)
  expect(state.draft).toBe('we go agains the wind now')
})

test('a box that takes no write from a timer gets the fixes at the next key', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind', { canFill: false })
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect(state.draft).toBe('we go agains the wind')

  await type(' ')
  expect(state.draft).toBe('we go against the wind ')
})

test('a box that cannot be read is never written from a timer', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind', { canRead: false })
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect(state.fills.length).toBe(0)
  expect(state.draft).toBe('we go agains the wind')

  await type('s')
  expect(state.draft).toBe('we go against the winds')
})

test('with the model pass off, no draft is sent and the dictionary guesses more', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on, { isAiOn: false })

  const state = world(on, 'unused')
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains')
  await type(' ')
  expect(state.draft).toBe('we go against ')
  await clock.advance(PAUSE * 3)
  expect(state.asked.length).toBe(0)
})

test('after an instant fix the row names the word it changed', async ($, on) => {
  mock.clock(on)
  mock.store(on, { isAiOn: false })

  const state = world(on, 'unused')
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains')
  await type(' ')
  expect(state.draft).toBe('we go against ')

  const ui = await $.ui.mount(ROW)

  expect((await ui.find({ type: 'Text', text: /Fixed agains → against/ })) === undefined).toBe(false)
  await ui.unmount()
})

test('the AC button pressed during the pause sends nothing when the pause is over', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind')
  const type = typist($, state)
  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(1000)
  await ui.press({ key: 'toggle' })
  await clock.advance(PAUSE * 2)
  expect(state.asked.length).toBe(0)
  expect(state.draft).toBe('we go agains the wind')
  await ui.unmount()
})

test('turning the mod off while the model reads leaves the box as typed', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind', { outcomes: ['hold'] })
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)

  await command($, 'off')
  state.release()
  await clock.advance(1000)
  expect(state.fills.length).toBe(0)
  expect(state.draft).toBe('we go agains the wind')
})

test('when another session turns the model pass off, the next pause sends nothing and the bar is crossed out', async ($, on) => {
  const clock = mock.clock(on)

  const store = sharedStore(on)
  const state = world(on, 'we go against the wind')
  const type = typist($, state)
  const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })

  await $.session.start(START)
  store.write('isAiOn', false)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(0)
  expect((await ui.find({ type: 'Text', text: /^─{12}$/ })) === undefined).toBe(false)

  // Later keys send nothing either.
  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(0)
  await ui.unmount()
})

test('a failed call marks the draft as read, and the next call waits out a cool-down', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  // The first call is answered (nothing to fix), the second fails.
  const state = world(on, same, { outcomes: ['answer', 'error'] })
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)

  // An edit that leaves the text as it is sends nothing.
  await caretHome($, state)
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)

  // During the cool-down a changed draft is not sent.
  await type(' go')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)
  await backspace($, state)
  await backspace($, state)
  await backspace($, state)
  expect(state.draft).toBe('we go agains the wind now')

  // After it, the draft that failed is not sent again, even after edits
  // that bring it back.
  await clock.advance(30000)
  await type('s')
  await backspace($, state)
  expect(state.draft).toBe('we go agains the wind now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)

  // Nor is the draft read before the failure, edited back to.
  await backspace($, state)
  await backspace($, state)
  await backspace($, state)
  await backspace($, state)
  expect(state.draft).toBe('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)

  // A changed draft is sent.
  await type(' go')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)
})

test('two failed calls in a row double the cool-down', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, same, { outcomes: ['error', 'error'] })
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)

  // First cool-down: 30 seconds.
  await clock.advance(31000)
  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)

  // Second cool-down: 60 seconds, so 35 seconds on it still holds.
  await clock.advance(31000)
  await type(' go')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(2)

  await clock.advance(30000)
  await type(' we')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)
})

test('a move of the caret neither restarts the pause nor cuts a call short', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind', { outcomes: ['hold'] })
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(2000)
  await caretHome($, state)
  await clock.advance(1100)
  expect(state.asked.length).toBe(1)

  await caretHome($, state)
  state.release()
  await clock.advance(500)
  expect(state.fills.length).toBe(1)
  expect(state.draft).toBe('we go against the wind')
})

test('the hourly cap pauses the model pass until it is turned on again', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on, { aiHourlyCap: 3 })
  // The engine beneath takes a sent message.
  on('prompt.submit', (_, e) => ({ text: e.text }))

  const state = world(on, same)
  const type = typist($, state)
  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  await type(' now')
  await clock.advance(PAUSE + 500)
  await type(' go')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)

  // The fourth is not sent, and the row says why.
  await type(' we')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)
  expect((await ui.find({ type: 'Text', text: /AI paused: hourly cap/ })) === undefined).toBe(false)

  // Later keys send nothing, and the note stays, through a send too.
  await type(' again')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)
  expect((await ui.find({ type: 'Text', text: /AI paused: hourly cap/ })) === undefined).toBe(false)

  const submit = $.prompt.submit as unknown as (e: Record<string, unknown>) => Promise<unknown>

  await submit({ text: state.draft, origin: { kind: 'composer' }, wait: false })
  state.draft = ''
  expect((await ui.find({ type: 'Text', text: /AI paused: hourly cap/ })) === undefined).toBe(false)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)

  await command($, 'ai on')
  expect((await ui.find({ type: 'Text', text: /AI paused/ })) === undefined).toBe(true)
  await type(' next')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(4)
  await ui.unmount()
})

test('calls older than an hour no longer count towards the cap', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on, { aiHourlyCap: 3 })

  const state = world(on, same)
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  await type(' now')
  await clock.advance(PAUSE + 500)
  await type(' go')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)

  await clock.advance(60 * 60 * 1000)
  await type(' we')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(4)
})

test('a reply from a model that is not haiku is not used, and the model pass pauses', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind', { model: 'opus' })
  const type = typist($, state)
  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect(state.fills.length).toBe(0)
  expect(state.draft).toBe('we go agains the wind')
  expect((await ui.find({ type: 'Text', text: /AI paused: wrong model/ })) === undefined).toBe(false)

  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  await ui.unmount()
})

test('the list counts answered, failed and cut-short calls, the model and the cap', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, same, { outcomes: ['answer', 'error', 'hold'] })
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  await type(' now')
  await clock.advance(PAUSE + 500)
  await clock.advance(31000)
  await type(' go')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(3)

  // A key cuts the held call short.
  await type('s')
  state.release()
  await clock.settle()

  const shown = await command($, 'list')

  expect(shown.includes('3 started, 1 answered, 1 failed, 1 cut short')).toBe(true)
  expect(shown.includes('Last answered by: haiku')).toBe(true)
  expect(shown.includes('Hourly cap: 3 of 300 used in the last hour')).toBe(true)
})

test('a call that runs out of time counts as failed, not as cut short by a key', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, same, { outcomes: ['timeout'] })
  const type = typist($, state)
  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect((await ui.find({ type: 'Text', text: /AI check failed/ })) === undefined).toBe(false)
  await ui.unmount()

  // The cool-down holds the next draft back.
  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)

  const shown = await command($, 'list')

  expect(shown.includes('1 started, 0 answered, 1 failed, 0 cut short')).toBe(true)
})

test('a key during the first read of a pass cuts that pass short before it asks', async ($, on) => {
  const clock = mock.clock(on)
  const store = sharedStore(on)
  const state = world(on, same)
  const type = typist($, state)

  await $.session.start(START)
  await type('we go agains the wind')

  // The pause runs out while the store is slow to answer the pass's first read.
  store.hold()
  await clock.advance(PAUSE + 100)
  expect(state.asked.length).toBe(0)

  // A key comes during that read: the old pass sends nothing.
  await type(' now')
  store.release()
  await clock.settle()
  expect(state.asked.length).toBe(0)

  // The key's own pass asks once, about the draft as it now stands.
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect(state.asked[0]?.includes('we go agains the wind now')).toBe(true)
})

test('a reply that names no model is not used, and the model pass pauses', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, 'we go against the wind', { model: null })
  const type = typist($, state)
  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect(state.fills.length).toBe(0)
  expect((await ui.find({ type: 'Text', text: /AI paused: wrong model/ })) === undefined).toBe(false)

  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  await ui.unmount()
})

test('a call that throws once started counts as failed: the row says so, the draft is not sent again, and a cool-down starts', async ($, on) => {
  const clock = mock.clock(on)

  mock.store(on)

  const state = world(on, same, { outcomes: ['throw'] })
  const type = typist($, state)
  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  expect((await ui.find({ type: 'Text', text: /AI check failed/ })) === undefined).toBe(false)
  await ui.unmount()

  // The cool-down holds a changed draft back.
  await type(' now')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)

  // After it, the draft that threw is not sent again.
  await clock.advance(30000)
  await backspace($, state)
  await backspace($, state)
  await backspace($, state)
  await backspace($, state)
  expect(state.draft).toBe('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)

  const shown = await command($, 'list')

  expect(shown.includes('1 started, 0 answered, 1 failed, 0 cut short')).toBe(true)
})

test('when another session turns the model pass off, the row says so until it is turned on here', async ($, on) => {
  const clock = mock.clock(on)
  const store = sharedStore(on)
  const state = world(on, same)
  const type = typist($, state)
  const ui = await $.ui.mount(ROW)

  await $.session.start(START)
  store.write('isAiOn', false)
  await type('we go agains the wind')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(0)
  expect((await ui.find({ type: 'Text', text: /AI off: set in another session/ })) === undefined).toBe(false)

  // The note stays through later keys.
  await type(' now')
  expect((await ui.find({ type: 'Text', text: /AI off: set in another session/ })) === undefined).toBe(false)

  await command($, 'ai on')
  expect((await ui.find({ type: 'Text', text: /AI off/ })) === undefined).toBe(true)
  await type(' go')
  await clock.advance(PAUSE + 500)
  expect(state.asked.length).toBe(1)
  await ui.unmount()
})
