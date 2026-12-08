// The swap rule, with no engine in it, so it can be tested by itself.
//
// A word is swapped only when all of this holds:
// - it stands alone between spaces, with at most plain punctuation around it;
// - it is made of letters (and inner apostrophes) only, so a file name, a
//   path, a URL or anything with a digit, dot, slash or underscore is left;
// - it is not inside backticks, and the draft is not a slash command;
// - it is not written in capitals throughout;
// - the lookup knows it.

/**
 * Answers the correction for a word, given in lower case, or nothing.
 * `isPlain` says the word was typed in lower-case letters only: the one kind
 * of word a dictionary guess may change (never a capitalized one, which may
 * be a name, and never one with an apostrophe).
 */
export type Lookup = (word: string, isPlain: boolean) => string | undefined

export type Fix = {
  text: string
  cursor: number
  from: string
  to: string
  /** Where the corrected word now starts and ends in `text`. */
  start: number
  end: number
}

const LEAD = /^[(["']+/
const TAIL = /[.,;:!?)\]"']+$/
const WORD = /^[A-Za-z]+(?:'[A-Za-z]+)*$/
const SPACE = /\s/

const isCommand = (text: string) => /^\s*\//.test(text)

const isInCode = (text: string, index: number) =>
  (text.slice(0, index).split('`').length - 1) % 2 === 1

const splitToken = (token: string) => {
  const lead = LEAD.exec(token)?.[0] ?? ''
  const rest = token.slice(lead.length)
  const tail = TAIL.exec(rest)?.[0] ?? ''

  return { lead, core: rest.slice(0, rest.length - tail.length), tail }
}

const correct = (core: string, lookup: Lookup): string | undefined => {
  if (!WORD.test(core)) {
    return undefined
  }

  if (core.length > 1 && core === core.toUpperCase()) {
    return undefined
  }

  const to = lookup(core.toLowerCase(), /^[a-z]+$/.test(core))

  if (to === undefined || to === '') {
    return undefined
  }

  const first = core.charAt(0)
  const isCapital = first !== first.toLowerCase()
  const cased = isCapital ? to.charAt(0).toUpperCase() + to.slice(1) : to

  return cased === core ? undefined : cased
}

/**
 * Corrects the word the person has just finished: the one that ends right
 * before the space at `cursor - 1`. Answers nothing when there is no swap.
 */
export const fixLastWord = (text: string, cursor: number, lookup: Lookup): Fix | undefined => {
  if (cursor < 2 || cursor > text.length || isCommand(text)) {
    return undefined
  }

  const end = cursor - 1

  if (!SPACE.test(text.charAt(end)) || SPACE.test(text.charAt(end - 1))) {
    return undefined
  }

  let tokenStart = end

  while (tokenStart > 0 && !SPACE.test(text.charAt(tokenStart - 1))) {
    tokenStart -= 1
  }

  if (isInCode(text, tokenStart)) {
    return undefined
  }

  const { lead, core } = splitToken(text.slice(tokenStart, end))
  const to = correct(core, lookup)

  if (to === undefined) {
    return undefined
  }

  const start = tokenStart + lead.length

  return {
    text: text.slice(0, start) + to + text.slice(start + core.length),
    cursor: cursor + to.length - core.length,
    from: core,
    to,
    start,
    end: start + to.length,
  }
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'

/** The shortest word a dictionary guess may change. */
export const GUESS_MIN = 4

// A 4-letter word has many words one slip away, so its guess must be a very
// common word. Measured on real typing: with the general limit "zoho" became
// "zoo" and "nedd" became "ned"; under 5,000 they are left or become "need".
const SHORT_LENGTH = 4
const SHORT_LIMIT = 5000

// The kinds of slip, the likeliest first. A guess of a likelier kind wins
// over a more common word of a less likely kind.
const DROPPED = 0 // a letter left out, two letters swapped, a letter typed twice
const WRONG = 1 // one letter wrong
const EXTRA = 2 // one letter too many

/**
 * The dictionary's guess for a word it does not know: a word one slip away
 * (a letter missing, extra, wrong, or two swapped), or nothing.
 *
 * `rank` answers how common a word is (0 the most common) or nothing for a
 * word the dictionary does not hold. Only a word ranked under `limit` is
 * offered, so a typo is never turned into a rare word. The guess always
 * keeps the first letter: a slip is rarely there, and without this rule
 * "async" became "sync" and "lense" became "sense" on the real dictionary.
 *
 * Among the words one slip away, the kind of slip decides before how common
 * the word is. Picking the most common word alone turned "agains" into
 * "again", "totaly" into "total" and "modul" into "model": a person leaves a
 * letter out far more often than they add one. A letter typed twice
 * ("discusss") counts with the left-out kind, so it is not turned into a
 * longer word ("discusses").
 *
 * `isSureOnly` is for when a model reads the draft afterwards and can settle
 * the doubtful words by their sentence: the guess is then made only for a
 * word of five letters or more with exactly one common word one slip away.
 * Measured on 547 real typed messages, that rule made 116 different guesses
 * with one wrong, and left 162 words for the model.
 */
export const guess = (
  word: string,
  rank: (word: string) => number | undefined,
  limit: number,
  isSureOnly = false,
): string | undefined => {
  if (word.length < GUESS_MIN || rank(word) !== undefined) {
    return undefined
  }

  if (isSureOnly && word.length <= SHORT_LENGTH) {
    return undefined
  }

  const cap = word.length <= SHORT_LENGTH ? Math.min(limit, SHORT_LIMIT) : limit
  const best: (string | undefined)[] = [undefined, undefined, undefined]
  const bestRank = [cap, cap, cap]
  const found = new Set<string>()
  const first = word.charAt(0)

  const offer = (candidate: string, kind: number) => {
    if (candidate.charAt(0) !== first) {
      return
    }

    const at = rank(candidate)

    if (at !== undefined && at < cap) {
      found.add(candidate)
    }

    if (at !== undefined && at < (bestRank[kind] ?? cap)) {
      best[kind] = candidate
      bestRank[kind] = at
    }
  }

  for (let index = 0; index <= word.length; index += 1) {
    const head = word.slice(0, index)
    const tail = word.slice(index)

    if (tail !== '') {
      const letter = tail.charAt(0)
      const isTwice = letter === tail.charAt(1) || (index > 0 && letter === word.charAt(index - 1))

      offer(head + tail.slice(1), isTwice ? DROPPED : EXTRA)

      for (const other of LETTERS) {
        offer(head + other + tail.slice(1), WRONG)
      }
    }

    if (tail.length > 1) {
      offer(head + tail.charAt(1) + tail.charAt(0) + tail.slice(2), DROPPED)
    }

    for (const other of LETTERS) {
      offer(head + other + tail, DROPPED)
    }
  }

  if (isSureOnly && found.size !== 1) {
    return undefined
  }

  return best[DROPPED] ?? best[WRONG] ?? best[EXTRA]
}

/** One word a model's reply changed, and where. */
export type Change = {
  from: string
  to: string
  /** Where the word stood in the draft before the change. */
  at: number
  /** Where the corrected word starts in the draft after it. */
  start: number
}

/** How many single-letter slips (missing, extra, wrong, two swapped) part two words. */
const slips = (a: string, b: string): number => {
  let before: number[] = []
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)

  for (let i = 1; i <= a.length; i += 1) {
    const next = [i]

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1
      let least = Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + cost)

      if (
        i > 1 &&
        j > 1 &&
        a.charAt(i - 1) === b.charAt(j - 2) &&
        a.charAt(i - 2) === b.charAt(j - 1)
      ) {
        least = Math.min(least, (before[j - 2] ?? 0) + 1)
      }

      next.push(least)
    }

    before = row
    row = next
  }

  return row[b.length] ?? 0
}

/** The words of a text, each with where it starts. */
const wordsOf = (text: string): { text: string; index: number }[] => {
  const found: { text: string; index: number }[] = []

  for (const match of text.matchAll(/\S+/g)) {
    found.push({ text: match[0], index: match.index })
  }

  return found
}

const isCapitals = (core: string) => core.length > 1 && core === core.toUpperCase()

/**
 * Takes from a model's corrected copy of the draft only what is a spelling
 * fix, and answers the draft with those fixes made. Nothing when the reply is
 * not the same draft word for word (words added, removed or moved): such a
 * reply is refused whole.
 *
 * Only the words are compared. The draft's own spaces and line breaks are
 * kept whatever the reply did with them.
 *
 * A changed word is taken only when all of this holds; otherwise the word
 * stays as typed:
 * - both forms are plain words with the same punctuation around them;
 * - it is not inside backticks, not in capitals throughout, and `isKept`
 *   does not name it;
 * - the letters changed, not only their case;
 * - the new word is close to the old one (at most half the letters of the
 *   shorter of the two differ), so a spelling fix passes and a rewording or
 *   a completion does not;
 * - a word `isReal` names (one the dictionary holds) changes by one slip or
 *   an apostrophe only, so the meaning of a sentence is not turned round.
 *
 * Two more shapes count as spelling: one typed word the reply split in two
 * ("eachother", "alitle"), and two typed words on one line it joined
 * ("auto matic"), when the letters are the same or one slip apart.
 */
export const mergeRewrite = (
  before: string,
  reply: string,
  isKept: (word: string) => boolean,
  isReal: (word: string) => boolean = () => false,
): { text: string; changes: Change[] } | undefined => {
  if (isCommand(before)) {
    return undefined
  }

  const mine = wordsOf(before)
  const theirs = reply.split(/\s+/).filter(word => word !== '')

  if (mine.length === 0) {
    return undefined
  }

  const changes: Change[] = []
  let text = ''
  // How far `before` has been carried over into `text`.
  let copied = 0
  let i = 0
  let j = 0

  const take = (from: number, to: number, word: string) => {
    text += before.slice(copied, from)
    changes.push({ from: before.slice(from, to), to: word, at: from, start: text.length })
    text += word
    copied = to
  }

  while (i < mine.length || j < theirs.length) {
    const typed = mine[i]
    const other = theirs[j]

    if (typed === undefined || other === undefined) {
      // One side has words left over: the reply added or removed some.
      return undefined
    }

    if (typed.text === other) {
      i += 1
      j += 1

      continue
    }

    const old = splitToken(typed.text)
    const from = old.core.toLowerCase()
    const start = typed.index + old.lead.length
    const isOpen =
      WORD.test(old.core) && !isCapitals(old.core) && !isInCode(before, typed.index) && !isKept(from)
    const otherNext = theirs[j + 1]
    const typedNext = mine[i + 1]

    // A split or a join is tried before the plain one-for-one reading, and
    // wherever it fits: a draft may hold both, in any order.
    if (otherNext !== undefined) {
      const head = splitToken(other)
      const tail = splitToken(otherNext)
      const isSplit =
        head.lead === old.lead &&
        head.tail === '' &&
        tail.lead === '' &&
        tail.tail === old.tail &&
        WORD.test(head.core) &&
        WORD.test(tail.core) &&
        slips(from, (head.core + tail.core).toLowerCase()) <= 1

      if (isSplit) {
        if (isOpen) {
          take(start, start + old.core.length, `${head.core} ${tail.core}`)
        }

        i += 1
        j += 2

        continue
      }
    }

    if (typedNext !== undefined) {
      const next = splitToken(typedNext.text)
      const fresh = splitToken(other)
      const end = typedNext.index + next.lead.length + next.core.length
      const isJoin =
        old.tail === '' &&
        next.lead === '' &&
        fresh.lead === old.lead &&
        fresh.tail === next.tail &&
        WORD.test(next.core) &&
        WORD.test(fresh.core) &&
        /^[ \t]+$/.test(before.slice(typed.index + typed.text.length, typedNext.index)) &&
        slips(from + next.core.toLowerCase(), fresh.core.toLowerCase()) <= 1

      if (isJoin) {
        if (
          isOpen &&
          !isCapitals(next.core) &&
          !isKept(next.core.toLowerCase()) &&
          !isKept(before.slice(start, end).toLowerCase())
        ) {
          take(start, end, fresh.core)
        }

        i += 2
        j += 1

        continue
      }
    }

    const fresh = splitToken(other)
    const to = fresh.core.toLowerCase()
    const apart = slips(from, to)
    // A word that is a real word as typed is changed only by one slip
    // ("form" to "from", "see" to "sea") or by an apostrophe alone. A real
    // Haiku reply turned "can you" into "can't you", two slips from "can".
    const isNear = isReal(from)
      ? apart <= 1 || to.replace(/'/g, '') === from
      : // Half the shorter word: "deffenetly" may become "definitely", but
        // "auto" may not become "automatic", which is a completion.
        apart <= Math.max(2, Math.ceil(Math.min(from.length, to.length) / 2))
    const isFix =
      isOpen &&
      old.lead === fresh.lead &&
      old.tail === fresh.tail &&
      WORD.test(fresh.core) &&
      from !== to &&
      isNear

    if (isFix) {
      // A capital the person typed is kept, whatever the reply did with it.
      const first = old.core.charAt(0)

      take(
        start,
        start + old.core.length,
        first !== first.toLowerCase()
          ? fresh.core.charAt(0).toUpperCase() + fresh.core.slice(1)
          : fresh.core,
      )
    }

    i += 1
    j += 1
  }

  return { text: text + before.slice(copied), changes }
}

/** Where the caret stands after `changes`, given where it stood before them. */
export const shiftCursor = (cursor: number, changes: readonly Change[]): number => {
  let shifted = cursor

  for (const change of changes) {
    if (change.at + change.from.length <= cursor) {
      shifted += change.to.length - change.from.length
    }
  }

  return shifted
}

/**
 * Whether one edit took back a correction: it deleted what stood right after
 * the corrected word, which itself still stands untouched, and left the
 * caret directly after the word, as when a person backspaces to it to say
 * "that was not what I meant".
 *
 * The deletion may be longer than one character: an app may hand over two
 * fast Backspaces (the next letter, then the space) as one edit.
 */
export const isUndo = (
  before: string,
  after: string,
  cursor: number,
  fixed: { start: number; to: string },
): boolean => {
  const end = fixed.start + fixed.to.length
  const removed = before.length - after.length

  return (
    removed > 0 &&
    cursor === end &&
    before.slice(fixed.start, end) === fixed.to &&
    after.slice(0, end) === before.slice(0, end) &&
    after.slice(end) === before.slice(end + removed)
  )
}

/** The draft with a correction taken back, and where the caret then goes. */
export const undo = (
  text: string,
  fixed: { start: number; from: string; to: string },
): { text: string; cursor: number } => ({
  text: text.slice(0, fixed.start) + fixed.from + text.slice(fixed.start + fixed.to.length),
  cursor: fixed.start + fixed.from.length,
})

/**
 * What one edit added to the draft, found by comparing the draft before and
 * after it, and where that addition ends. Nothing when the edit removed or
 * replaced text.
 *
 * Read from the two drafts and not from the edit's own description, because
 * a surface may describe one typed key as a rewrite of the whole draft.
 */
export const inserted = (
  before: string,
  after: string,
): { text: string; start: number; end: number } | undefined => {
  if (after.length <= before.length) {
    return undefined
  }

  let prefix = 0

  while (prefix < before.length && before.charAt(prefix) === after.charAt(prefix)) {
    prefix += 1
  }

  let suffix = 0

  while (
    suffix < before.length - prefix &&
    before.charAt(before.length - 1 - suffix) === after.charAt(after.length - 1 - suffix)
  ) {
    suffix += 1
  }

  if (prefix + suffix !== before.length) {
    return undefined
  }

  return {
    text: after.slice(prefix, after.length - suffix),
    start: prefix,
    end: after.length - suffix,
  }
}

/**
 * Where a word ended inside what one edit added: the offset just past its one
 * space. Nothing when it holds no space, or more than one (a paste of several
 * words, which is left as pasted).
 *
 * The space need not be last: an app may hand over a fast space and the
 * letter typed after it as one edit.
 */
export const wordEnd = (added: { text: string; start: number }): number | undefined => {
  let at = -1

  for (let index = 0; index < added.text.length; index += 1) {
    if (SPACE.test(added.text.charAt(index))) {
      if (at !== -1) {
        return undefined
      }

      at = index
    }
  }

  return at === -1 ? undefined : added.start + at + 1
}

/**
 * Corrects the final word of a message that is being sent: the one word the
 * typing pass never sees, because Enter follows it and no space does.
 * Every earlier word is left as it stands, pasted text included.
 */
export const fixFinalWord = (text: string, lookup: Lookup): Fix | undefined => {
  if (text === '' || SPACE.test(text.charAt(text.length - 1))) {
    return undefined
  }

  const fix = fixLastWord(`${text} `, text.length + 1, lookup)

  return fix === undefined
    ? undefined
    : { ...fix, text: fix.text.slice(0, -1), cursor: fix.cursor - 1 }
}
