// Finds a labelled warning at the start of a reply. Pure: no `$`, no state.
//
// A reply matches when its first paragraph (after any blank lines) starts
// with "Heads up:" or "Careful:", plain or bold (`**Heads up:**`,
// `**Heads up**:`, and the same with `__`), and has words after the label.
// The paragraph ends at the first blank line or at a line that opens a code
// fence, so a fence is never split. Anything else is no match: a label later
// in the text, in a code block, indented 4 or more spaces, in a list or in a
// quote, an unclosed bold, or a label with nothing after it yet (it has only
// just streamed in).

export type CalloutKind = 'headsUp' | 'careful'

export type Callout = {
  kind: CalloutKind
  /** The first paragraph as written, label included, lines joined by \n. */
  head: string
  /** The first paragraph without its label, lines joined by \n. */
  body: string
  /** Everything after the paragraph, unchanged apart from leading blank lines. */
  rest: string
}

// Up to 3 spaces, then the label plain, or bold with the colon inside or
// outside the bold. `\2` closes the bold with the same marks that opened it.
const LABEL =
  /^ {0,3}(?:(Heads up|Careful):|(\*\*|__)(Heads up|Careful)(?::\2|\2:))/

const FENCE = /^ {0,3}(?:```|~~~)/

const isBlank = (line: string) => line.trim() === ''

type Line = { text: string; start: number; end: number }

// The text's lines with where each starts and where the next one starts, so
// the rest can be cut from the original text with its own line endings.
const linesOf = (text: string): Line[] => {
  const lines: Line[] = []
  let start = 0
  while (start <= text.length) {
    const nl = text.indexOf('\n', start)
    const stop = nl === -1 ? text.length : nl
    const raw = text.slice(start, stop)
    lines.push({
      text: raw.endsWith('\r') ? raw.slice(0, -1) : raw,
      start,
      end: nl === -1 ? text.length : nl + 1,
    })
    if (nl === -1) break
    start = nl + 1
  }
  return lines
}

export const match = (text: string): Callout | null => {
  const lines = linesOf(text)
  let i = 0
  while (i < lines.length && isBlank(lines[i]!.text)) i++
  const first = lines[i]
  if (first === undefined) return null

  const label = LABEL.exec(first.text)
  if (label === null) return null
  const kind: CalloutKind = (label[1] ?? label[3]) === 'Careful' ? 'careful' : 'headsUp'

  const paragraph = [first.text]
  let j = i + 1
  while (j < lines.length && !isBlank(lines[j]!.text) && !FENCE.test(lines[j]!.text)) {
    paragraph.push(lines[j]!.text)
    j++
  }

  const body = [first.text.slice(label[0].length), ...paragraph.slice(1)].join('\n').trim()
  if (body === '') return null

  while (j < lines.length && isBlank(lines[j]!.text)) j++
  const rest = j < lines.length ? text.slice(lines[j]!.start) : ''

  return { kind, head: paragraph.join('\n').trimEnd(), body, rest }
}
