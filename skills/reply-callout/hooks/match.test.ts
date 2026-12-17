import { expect, test } from 'claude-code/testing'

import { match } from './match'

// The matcher alone: which replies get a box, and how the text is split.

test('a plain "Heads up:" label matches', () => {
  expect(match('Heads up: only you can rotate the key.')).toEqual({
    kind: 'headsUp',
    head: 'Heads up: only you can rotate the key.',
    body: 'only you can rotate the key.',
    rest: '',
  })
})

test('a plain "Careful:" label matches', () => {
  expect(match('Careful: this deletes the branch.')?.kind).toBe('careful')
  expect(match('Careful: this deletes the branch.')?.body).toBe('this deletes the branch.')
})

test('bold labels match, the colon inside or outside the bold', () => {
  for (const text of [
    '**Heads up:** the run is yours.',
    '**Heads up**: the run is yours.',
    '__Heads up:__ the run is yours.',
    '__Heads up__: the run is yours.',
  ]) {
    expect(match(text)?.kind).toBe('headsUp')
    expect(match(text)?.body).toBe('the run is yours.')
  }
  expect(match('**Careful:** it drops the table.')?.kind).toBe('careful')
  expect(match('**Careful**: it drops the table.')?.body).toBe('it drops the table.')
})

test('unclosed or mixed bold is no match', () => {
  expect(match('**Heads up: the run is yours.')).toBeNull()
  expect(match('**Careful: it drops the table.')).toBeNull()
  expect(match('**Careful:__ it drops the table.')).toBeNull()
})

test('the label is case-sensitive and needs its colon', () => {
  expect(match('heads up: lower case')).toBeNull()
  expect(match('CAREFUL: shouting')).toBeNull()
  expect(match('Heads up the run is yours.')).toBeNull()
  expect(match('Carefully: an adverb')).toBeNull()
})

test('no label is no match', () => {
  expect(match('All 12 tests passed.')).toBeNull()
  expect(match('')).toBeNull()
})

test('a label later in the text is no match', () => {
  expect(match('Done.\n\nHeads up: the key expires.')).toBeNull()
  expect(match('The note says Careful: wet floor.')).toBeNull()
})

test('a label inside a code block is no match', () => {
  expect(match('```\nHeads up: in a fence\n```')).toBeNull()
  expect(match('~~~text\nCareful: in a fence\n~~~')).toBeNull()
})

test('a label indented four spaces, in a list or in a quote is no match', () => {
  expect(match('    Heads up: an indented code block')).toBeNull()
  expect(match('- Heads up: a list item')).toBeNull()
  expect(match('1. Careful: a numbered item')).toBeNull()
  expect(match('> Careful: a quote')).toBeNull()
})

test('leading blank lines are skipped', () => {
  const m = match('\n\n  \nHeads up: after blanks.\n\nMore.')
  expect(m?.body).toBe('after blanks.')
  expect(m?.rest).toBe('More.')
})

test('an empty body, the label only just streamed in, is no match', () => {
  expect(match('Heads up:')).toBeNull()
  expect(match('**Careful:** ')).toBeNull()
  expect(match('Heads up:\n\nThe rest.')).toBeNull()
})

test('the paragraph runs to the first blank line and may span lines', () => {
  const m = match('Careful: this force-pushes\nover main.\n\nShall I go on?')
  expect(m?.head).toBe('Careful: this force-pushes\nover main.')
  expect(m?.body).toBe('this force-pushes\nover main.')
  expect(m?.rest).toBe('Shall I go on?')
})

test('a fence right after the paragraph is never split', () => {
  const m = match('Heads up: run this yourself:\n```powershell\nGet-Date\n```\nThen tell me.')
  expect(m?.body).toBe('run this yourself:')
  expect(m?.rest).toBe('```powershell\nGet-Date\n```\nThen tell me.')
})

test('CRLF line endings split the same and the rest keeps them', () => {
  const m = match('\r\nHeads up: one\r\ntwo\r\n\r\nRest line 1\r\nRest line 2\r\n')
  expect(m?.head).toBe('Heads up: one\ntwo')
  expect(m?.body).toBe('one\ntwo')
  expect(m?.rest).toBe('Rest line 1\r\nRest line 2\r\n')
})

test('the rest is kept exactly, apart from its leading blank lines', () => {
  const rest = '## Next\n\n- a  \n- b\n\n```js\nx  =  1\n```\n\n\ttail  '
  expect(match(`Careful: it breaks the build.\n\n\n${rest}`)?.rest).toBe(rest)
})
