import { expect, test } from 'claude-code/testing'

import {
  fixFinalWord,
  fixLastWord,
  guess,
  inserted,
  isUndo,
  mergeRewrite,
  shiftCursor,
  undo,
  wordEnd,
} from './fix'
import type { Lookup } from './fix'
import { TERMS, UNSURE } from './terms'
import { WORDS } from './words'

// A small stand-in for the dictionary, the most common word first.
const DICT = [
  'the',
  'next',
  'sense',
  'lens',
  'dictionary',
  'corrected',
  'their',
  'sync',
  'amber',
  'again',
  'against',
  'total',
  'totally',
  'discuss',
  'discusses',
  'song',
  'strong',
  'cover',
  'covers',
  'only',
  'works',
]
const rankOf = (word: string) => {
  const at = DICT.indexOf(word)

  return at === -1 ? undefined : at
}
const guessing: Lookup = (word, isPlain) =>
  WORDS.get(word) ?? (isPlain ? guess(word, rankOf, 100) : undefined)

const lookup = (word: string) => WORDS.get(word)
const typed = (text: string) => fixLastWord(text, text.length, lookup)

test('a finished word on the list is swapped', async () => {
  expect(typed('teh ')?.text).toBe('the ')
  expect(typed('fix teh ')?.text).toBe('fix the ')
  expect(typed('fix teh\n')?.text).toBe('fix the\n')
})

test('punctuation around the word is kept', async () => {
  expect(typed('fix teh. ')?.text).toBe('fix the. ')
  expect(typed('(teh) ')?.text).toBe('(the) ')
  expect(typed('"recieve", ')?.text).toBe('"receive", ')
})

test('a capital first letter is kept', async () => {
  expect(typed('Teh ')?.text).toBe('The ')
  expect(typed('so i ')?.text).toBe('so I ')
  expect(typed('i dont ')?.text).toBe("i don't ")
  expect(typed('Dont ')?.text).toBe("Don't ")
})

test('the cursor moves with the change in length', async () => {
  const fix = typed('a sesseion ')

  expect(fix?.text).toBe('a session ')
  expect(fix?.cursor).toBe(10)
  expect(fix?.from).toBe('sesseion')
  expect(fix?.to).toBe('session')
  expect(typed('alot ')?.cursor).toBe(6)
})

test('a word finished in the middle of the draft keeps what follows', async () => {
  expect(fixLastWord('teh cat', 4, lookup)?.text).toBe('the cat')
})

test('what is not on the list is never touched', async () => {
  expect(typed('damai ')).toBe(undefined)
  expect(typed('the ')).toBe(undefined)
  expect(typed('constructor ')).toBe(undefined)
  expect(typed('toString ')).toBe(undefined)
})

test('names of files, paths, code and commands are left alone', async () => {
  expect(typed('open recieve.py ')).toBe(undefined)
  expect(typed('C:\\git\\teh ')).toBe(undefined)
  expect(typed('see http://x/teh ')).toBe(undefined)
  expect(typed('teh_value ')).toBe(undefined)
  expect(typed('teh2 ')).toBe(undefined)
  expect(typed('well-teh ')).toBe(undefined)
  expect(typed('run `teh ')).toBe(undefined)
  expect(typed('/autocorrect add teh ')).toBe(undefined)
  expect(typed('TEH ')).toBe(undefined)
})

test('it acts once, when the word ends, and not on a later space or a move', async () => {
  expect(typed('teh  ')).toBe(undefined)
  expect(typed('teh')).toBe(undefined)
  expect(fixLastWord('teh ', 3, lookup)).toBe(undefined)
  expect(fixLastWord('', 0, lookup)).toBe(undefined)
})

test('what an edit added is read from the two drafts', async () => {
  expect(inserted('teh', 'teh ')?.text).toBe(' ')
  expect(inserted('teh', 'teh ')?.end).toBe(4)
  expect(inserted('', 'teh ')?.text).toBe('teh ')
  expect(inserted('teh cat', 'teh  cat')?.end).toBe(5)
  expect(inserted('a b', 'a teh b')?.text).toBe('teh ')
  expect(inserted('teh ', 'teh')).toBe(undefined)
  expect(inserted('teh', 'teh')).toBe(undefined)
  expect(inserted('cat', 'dogs')).toBe(undefined)
})

test('a word end is found even when the next letter came with the space', async () => {
  const fast = inserted('fix teh', 'fix teh t')

  expect(fast?.text).toBe(' t')
  expect(fast === undefined ? undefined : wordEnd(fast)).toBe(8)
  expect(fixLastWord('fix teh t', 8, lookup)?.text).toBe('fix the t')
  expect(fixLastWord('fix teh t', 8, lookup)?.cursor).toBe(8)
  expect(wordEnd({ text: ' ', start: 3 })).toBe(4)
  expect(wordEnd({ text: 'teh ', start: 0 })).toBe(4)
  expect(wordEnd({ text: 'h', start: 2 })).toBe(undefined)
  expect(wordEnd({ text: 'teh cat adn ', start: 0 })).toBe(undefined)
})

test('the dictionary guesses the common word one slip away', async () => {
  expect(guess('neext', rankOf, 100)).toBe('next')
  expect(guess('dictinary', rankOf, 100)).toBe('dictionary')
  expect(guess('corected', rankOf, 100)).toBe('corrected')
  expect(guess('thier', rankOf, 100)).toBe('their')
})

test('a four-letter word is guessed, but only into a very common word', async () => {
  const rare = (word: string) => (word === 'only' ? 6000 : undefined)

  expect(guess('onlu', rankOf, 100)).toBe('only')
  expect(guess('wrks', rankOf, 100)).toBe('works')
  expect(guess('teh', rankOf, 100)).toBe(undefined)
  expect(guess('onlu', rare, 20000)).toBe(undefined)
  expect(guess('onlyy', rare, 20000)).toBe('only')
})

test('a guess keeps the first letter, needs four letters, and leaves known and far words', async () => {
  expect(guess('lense', rankOf, 100)).toBe('lens')
  expect(guess('async', rankOf, 100)).toBe(undefined)
  expect(guess('ditn', rankOf, 100)).toBe(undefined)
  expect(guess('dictionary', rankOf, 100)).toBe(undefined)
  expect(guess('deffenetly', rankOf, 100)).toBe(undefined)
  expect(guess('neext', rankOf, 1)).toBe(undefined)
})

test('a left-out letter is guessed before a more common word with a letter too many', async () => {
  expect(guess('agains', rankOf, 100)).toBe('against')
  expect(guess('totaly', rankOf, 100)).toBe('totally')
  expect(guess('stong', rankOf, 100)).toBe('strong')
  // A letter typed twice counts as the likeliest kind too.
  expect(guess('discusss', rankOf, 100)).toBe('discuss')
  // A wrong letter comes before an extra one, and the limit holds per kind.
  expect(guess('coverd', rankOf, 100)).toBe('covers')
  expect(guess('agains', rankOf, 10)).toBe('again')
})

test('when a model reads the draft afterwards, the dictionary guesses only what is sure', async () => {
  expect(guess('neext', rankOf, 100, true)).toBe('next')
  // Two words are one slip away: left for the model, which reads the sentence.
  expect(guess('agains', rankOf, 100, true)).toBe(undefined)
  expect(guess('onlu', rankOf, 100, true)).toBe(undefined)
  expect(guess('agains', rankOf, 100)).toBe('against')
  expect(UNSURE.has('whater')).toBe(true)
  expect(TERMS.has('whater')).toBe(false)
})

const none = (_word: string) => false

test("a model's reply gives only its spelling fixes, and where they are", async () => {
  const merged = mergeRewrite('we go agains teh wind ', 'we go against the wind', none)

  expect(merged?.text).toBe('we go against the wind ')
  expect(merged?.changes.length).toBe(2)
  expect(merged?.changes[0]?.from).toBe('agains')
  expect(merged?.changes[0]?.to).toBe('against')
  expect(merged?.changes[0]?.at).toBe(6)
  expect(merged?.changes[0]?.start).toBe(6)
  expect(merged?.changes[1]?.at).toBe(13)
  expect(merged?.changes[1]?.start).toBe(14)
  expect(shiftCursor(22, merged?.changes ?? [])).toBe(23)
  expect(shiftCursor(8, merged?.changes ?? [])).toBe(8)
  expect(shiftCursor(13, merged?.changes ?? [])).toBe(14)
})

test("a model's fix keeps punctuation, line breaks and a typed capital, and may be several slips away", async () => {
  expect(mergeRewrite('is it posible?', 'is it possible?', none)?.text).toBe('is it possible?')
  expect(mergeRewrite('teh\ncat', 'the\ncat', none)?.text).toBe('the\ncat')
  expect(mergeRewrite('Teh cat', 'the cat', none)?.text).toBe('The cat')
  expect(mergeRewrite('deffenetly yes', 'definitely yes', none)?.text).toBe('definitely yes')
  expect(mergeRewrite('whater we can', 'whether we can', none)?.text).toBe('whether we can')
})

test('a reply that is not the same draft word for word is refused whole', async () => {
  expect(mergeRewrite('fix teh bug', 'please fix the bug', none)).toBe(undefined)
  expect(mergeRewrite('fix teh bug', 'fix the', none)).toBe(undefined)
  expect(mergeRewrite('fix teh bug', 'fix the big bug', none)).toBe(undefined)
  expect(mergeRewrite('fix teh bug', '', none)).toBe(undefined)
  expect(mergeRewrite('auto\nmatic', 'automatic', none)).toBe(undefined)
  expect(mergeRewrite('/autocorrect add teh', '/autocorrect add the', none)).toBe(undefined)
  expect(mergeRewrite('   ', '', none)).toBe(undefined)
})

test("a reply's spacing is ignored, and a word it split or joined is taken", async () => {
  // The draft's own spaces and line breaks stay, whatever the reply's were.
  expect(mergeRewrite('a  teh\n\nb ', '  a the b', none)?.text).toBe('a  the\n\nb ')

  // One typed word that is two, with or without a slip in it.
  expect(mergeRewrite('we know eachother well', 'we know each other well', none)?.text).toBe(
    'we know each other well',
  )
  expect(mergeRewrite('wait alitle, ok', 'wait a little, ok', none)?.text).toBe('wait a little, ok')
  expect(mergeRewrite('incase teh fix', 'in case the fix', none)?.text).toBe('in case the fix')
  expect(
    mergeRewrite('we know eachother well', 'we know each other well', word => word === 'eachother')
      ?.text,
  ).toBe('we know eachother well')

  // Two typed words that are one.
  const joined = mergeRewrite('make it auto matic now', 'make it automatic now', none)

  expect(joined?.text).toBe('make it automatic now')
  expect(joined?.changes[0]?.from).toBe('auto matic')
  expect(joined?.changes[0]?.at).toBe(8)
  expect(shiftCursor(22, joined?.changes ?? [])).toBe(21)

  // A completion is not a spelling fix.
  expect(mergeRewrite('an auto fix', 'an automatic fix', none)?.text).toBe('an auto fix')

  // Splits and joins in one draft, in any order (a real Haiku reply).
  expect(
    mergeRewrite(
      'it is nolonger some thing we do with out the sdk, looklike we wait',
      'it is no longer something we do without the sdk, looks like we wait',
      none,
    )?.text,
  ).toBe('it is no longer something we do without the sdk, looks like we wait')
})

test('a word that is a real word as typed changes by one slip or an apostrophe only', async () => {
  const real = (word: string) => ['can', 'see', 'form', 'their', 'cant'].includes(word)

  // A real Haiku reply turned "can you" into "can't you": refused, the rest taken.
  expect(mergeRewrite('can you see teh form', "can't you sea the from", none, real)?.text).toBe(
    'can you sea the from',
  )
  expect(mergeRewrite('their it is', 'there it is', none, real)?.text).toBe('their it is')
  // The dictionary is lower case; a capital first letter must not slip past it.
  expect(mergeRewrite('Can you see teh form', "Can't you see the form", none, real)?.text).toBe(
    'Can you see the form',
  )
  expect(mergeRewrite('i cant see', "i can't see", none, real)?.text).toBe("i can't see")
})

test('a changed word that is not a spelling fix stays as typed', async () => {
  const same = (before: string, reply: string, isKept = none) => {
    const merged = mergeRewrite(before, reply, isKept)

    expect(merged?.text).toBe(before)
    expect(merged?.changes.length).toBe(0)
  }

  // A rewording, a change of case, of punctuation, of an acronym.
  same('a big house', 'a large house')
  same('ask claude now', 'ask Claude now')
  same('fix teh.', 'fix the')
  same('ask NASA now', 'ask NASAL now')
  // Code, a file name, and a word the person keeps.
  same('run `a teh b` now', 'run `a the b` now')
  same('open recieve.py now', 'open receive.py now')
  same('ask amier now', 'ask amber now', word => word === 'amier')
  // The other fixes of the same reply are still taken.
  expect(mergeRewrite('a big teh', 'a large the', none)?.text).toBe('a big the')
})

test('a guess changes only a word typed in lower-case letters', async () => {
  expect(fixLastWord('a neext ', 8, guessing)?.text).toBe('a next ')
  expect(fixLastWord('Neext ', 6, guessing)).toBe(undefined)
  expect(fixLastWord('NEEXT ', 6, guessing)).toBe(undefined)
  expect(fixLastWord('Teh ', 4, guessing)?.text).toBe('The ')
})

test('backspace to right after a corrected word takes the correction back', async () => {
  const fixed = { start: 2, from: 'neext', to: 'next' }

  expect(isUndo('a next ', 'a next', 6, fixed)).toBe(true)
  expect(undo('a next', fixed).text).toBe('a neext')
  expect(undo('a next', fixed).cursor).toBe(7)
  expect(isUndo('a next d', 'a next ', 7, fixed)).toBe(false)
  expect(isUndo('a next d', 'a next', 6, fixed)).toBe(true)
  expect(isUndo('a next dog', 'a next', 6, fixed)).toBe(true)
  expect(isUndo('a next ', 'a nex ', 5, fixed)).toBe(false)
  expect(isUndo('a next', 'a next ', 7, fixed)).toBe(false)
  expect(isUndo('a text ', 'a text', 6, fixed)).toBe(false)
})

test('the words to leave alone are held in lower case', async () => {
  let bad = 0

  for (const word of TERMS) {
    if (word !== word.toLowerCase() || /\s/.test(word)) {
      bad += 1
    }
  }

  expect(bad).toBe(0)
  expect(TERMS.has('worktree')).toBe(true)
  expect(TERMS.has('tidak')).toBe(true)
})

test('on send, only the final word is corrected', async () => {
  expect(fixFinalWord('fix teh', lookup)?.text).toBe('fix the')
  expect(fixFinalWord('is it posible?', lookup)?.text).toBe('is it possible?')
  expect(fixFinalWord('teh cat adn teh', lookup)?.text).toBe('teh cat adn the')
})

test('on send, everything else is left as it stands', async () => {
  expect(fixFinalWord('teh cat', lookup)).toBe(undefined)
  expect(fixFinalWord('teh ', lookup)).toBe(undefined)
  expect(fixFinalWord('', lookup)).toBe(undefined)
  expect(fixFinalWord('/autocorrect add teh', lookup)).toBe(undefined)
  expect(fixFinalWord('for i in range(3):\n    print(i)', lookup)).toBe(undefined)
  expect(fixFinalWord('```\nint i', lookup)).toBe(undefined)
  expect(fixFinalWord('see recieve.py', lookup)).toBe(undefined)
})

test('the list holds no pair that changes nothing and no key in capitals', async () => {
  let bad = 0

  for (const [from, to] of WORDS) {
    if (from === to || from !== from.toLowerCase() || to === '' || from.includes(' ')) {
      bad += 1
    }
  }

  expect(bad).toBe(0)
  expect(WORDS.size > 300).toBe(true)
})
