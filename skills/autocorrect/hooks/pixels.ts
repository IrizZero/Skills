import type { BarView } from '../types'

/**
 * The pause bar as pixel art (the owner's pick of 2026-12-03, "Polished
 * original"): a glass tube of orange juice that runs out of a spout while the
 * pause runs down, and a spark-star at the end that flares while the model
 * reads the draft. Pure: a view in, an SVG document out.
 */

/** How many steps the pause is cut into: the tube loses one at each. */
export const CELLS = 12

const WIDTH = 70
const HEIGHT = 12
// Each drawn pixel is this many CSS pixels wide and tall.
const SCALE = 2

export const BAR_WIDTH = WIDTH * SCALE
export const BAR_HEIGHT = HEIGHT * SCALE

// Solid colours, mixed in advance: a picture on the row cannot read the app's
// theme, and a see-through colour turns muddy on a dark row. Each pairs a dark
// edge (reads on a light row) with a light face (reads on a dark row).
const GLASS = '#4f5966'
const GLASS_FLOOR = '#7d8a96'
const GLASS_LIGHT = '#c9d6df'
const GLINT = '#f4faff'
const JUICE_TOP = '#ffc85e'
const JUICE = '#ff9a1f'
const JUICE_DEEP = '#de6a0a'
const JUICE_GLINT = '#ffe6b3'
const STAR = '#e3a02a'
const STAR_CORE = '#f6cf6a'
const STAR_HOT = '#ffb61c'
const STAR_HOT_CORE = '#ffe27a'
const STAR_AWAKE = '#ffd43c'
const STAR_WHITE = '#fff9de'
const FLARE = '#ff6f1a'
const OFF = '#959ca5'
const OFF_EDGE = '#646c76'
const OFF_LIGHT = '#bcc2c9'

// How far the juice runs inside the tube, and where the star sits.
const TUBE = 48
const STAR_AT = [58, 1] as const
const TWIN_AT = [66, 0] as const
const TWIN_ALT = [56, 8] as const

const SPARK9 = [
  '....a....',
  '....a....',
  '...aba...',
  '..abbba..',
  'aabbwbbaa',
  '..abbba..',
  '...aba...',
  '....a....',
  '....a....',
]
const SPARK7 = ['...a...', '..aba..', '.abbba.', 'abbwbba', '.abbba.', '..aba..', '...a...']
const SPARK3 = ['.a.', 'aba', '.a.']
const LETTERS: Record<string, readonly string[]> = {
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
}

type Palette = Record<string, string | undefined>

/** A grid of pixels, later ones drawn over earlier ones. */
const canvas = () => {
  const grid: (string | undefined)[] = new Array(WIDTH * HEIGHT).fill(undefined)

  const px = (x: number, y: number, color: string | undefined) => {
    if (color !== undefined && x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) {
      grid[y * WIDTH + x] = color
    }
  }

  const across = (from: number, to: number, y: number, color: string | undefined) => {
    for (let x = from; x <= to; x += 1) {
      px(x, y, color)
    }
  }

  const down = (x: number, from: number, to: number, color: string | undefined) => {
    for (let y = from; y <= to; y += 1) {
      px(x, y, color)
    }
  }

  const fill = (left: number, top: number, right: number, bottom: number, color: string | undefined) => {
    for (let y = top; y <= bottom; y += 1) {
      across(left, right, y, color)
    }
  }

  const sprite = (rows: readonly string[], colors: Palette, left: number, top: number) => {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        px(left + x, top + y, colors[row[x] ?? ''])
      }
    })
  }

  /** The grid as an SVG document: one rect per run of like pixels. */
  const svg = () => {
    let rects = ''

    for (let y = 0; y < HEIGHT; y += 1) {
      let x = 0

      while (x < WIDTH) {
        const color = grid[y * WIDTH + x]

        if (color === undefined) {
          x += 1
          continue
        }

        let end = x + 1

        while (end < WIDTH && grid[y * WIDTH + end] === color) {
          end += 1
        }

        rects += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${color}"/>`
        x = end
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${BAR_WIDTH}" height="${BAR_HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" shape-rendering="crispEdges">${rects}</svg>`
  }

  return { px, across, down, fill, sprite, svg }
}

type Canvas = ReturnType<typeof canvas>

/**
 * The spark: a four-point star with a small twin, the shape people read as
 * "AI". Gold at rest, hot as the pause ends, flaring while the model reads,
 * a hollow grey rim when off.
 */
const spark = (c: Canvas, view: BarView) => {
  const [left, top] = STAR_AT

  if (view.mode === 'off') {
    c.sprite(SPARK9, { a: OFF_EDGE }, left, top)

    return
  }

  if (view.mode !== 'check') {
    const isHot = view.mode === 'count' && view.cells <= 2
    const colors = isHot
      ? { a: STAR_HOT, b: STAR_HOT_CORE, w: STAR_WHITE }
      : { a: STAR, b: STAR_CORE, w: STAR_CORE }

    c.sprite(SPARK9, colors, left, top)
    c.sprite(SPARK3, colors, TWIN_AT[0], TWIN_AT[1])

    return
  }

  const frame = view.tick % 4
  const hot = { a: STAR_HOT, b: STAR_HOT_CORE, w: STAR_WHITE }
  const flare = (reach: number) => {
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      c.px(left + 4 + dx * reach, top + 4 + dy * reach, FLARE)
    }
  }

  if (frame === 2) {
    c.sprite(SPARK7, hot, left + 1, top + 1)
  } else {
    c.sprite(SPARK9, hot, left, top)
  }

  if (frame === 1) {
    flare(2)
  }

  if (frame === 3) {
    flare(3)
  }

  const twin = frame % 2 === 0 ? TWIN_AT : TWIN_ALT

  c.sprite(SPARK3, { a: frame === 2 ? FLARE : STAR_AWAKE, b: STAR_WHITE }, twin[0], twin[1])
}

/** The bar for one view, as an SVG document. */
export const juiceBar = (shown: BarView): string => {
  // At rest and turned off nothing moves, whatever the tick.
  const isStill = shown.mode === 'idle' || shown.mode === 'off'
  const view: BarView = {
    mode: shown.mode,
    cells: isStill ? CELLS : shown.mode === 'check' ? 0 : Math.max(0, Math.min(CELLS, Math.round(shown.cells))),
    tick: isStill ? 0 : Math.max(0, Math.floor(shown.tick)),
  }
  const c = canvas()
  const isOff = view.mode === 'off'
  const edge = isOff ? OFF_EDGE : GLASS
  // Empty glass is see-through; off is filled solid grey, so it never looks
  // like a tube that is empty but ready.
  const tint = isOff ? OFF : undefined
  const light = isOff ? OFF_LIGHT : GLASS_LIGHT

  // The glass: a rounded left end, a spout low on the right.
  c.across(2, 49, 1, edge)
  c.across(2, 54, 9, edge)
  c.down(1, 2, 8, edge)
  c.down(50, 2, 5, edge)
  c.across(51, 54, 6, edge)
  c.fill(2, 2, 49, 8, tint)
  c.fill(50, 6, 53, 8, tint)
  c.px(50, 6, edge)
  // It catches the light along its top and its left end.
  c.across(3, 49, 2, light)
  c.down(2, 2, 5, light)
  // A thick floor gives the tube some weight.
  c.across(2, 49, 8, isOff ? OFF_EDGE : GLASS_FLOOR)
  c.across(51, 53, 7, light)

  // The juice stays against the spout, so the empty part grows from the left.
  const filled = view.mode === 'idle' ? TUBE : view.mode === 'count' ? view.cells * 4 : 0
  const front = 50 - filled

  for (let x = front; x <= 49; x += 1) {
    for (let y = 3; y <= 8; y += 1) {
      const isFront = filled < TUBE && x === front
      const isNearFront = filled < TUBE && x === front + 1

      // Its front edge leans toward the spout, and laps.
      if (isFront && (y === 3 || (y === 4 && view.tick % 2 === 1))) {
        continue
      }

      if (isNearFront && y === 3 && view.tick % 2 === 0) {
        continue
      }

      c.px(x, y, isFront && y < 7 ? JUICE_TOP : y === 3 ? JUICE_TOP : y >= 7 ? JUICE_DEEP : JUICE)
    }
  }

  if (filled > 0) {
    c.across(50, 53, 7, JUICE)
    c.across(50, 53, 8, JUICE_DEEP)
    c.px(50, 6, edge)
  }

  // A glint runs along the glass, over juice and air alike.
  for (const x of [5, 6, 7, 8, 9, 10, 13, 14]) {
    c.px(x, 4, isOff ? OFF_LIGHT : x >= front ? JUICE_GLINT : GLINT)
  }

  if (isOff) {
    // Said in letters, so off never rests on colour alone.
    ;['O', 'F', 'F'].forEach((letter, index) => {
      c.sprite(LETTERS[letter] ?? [], { X: OFF_EDGE }, 20 + index * 4, 3)
    })
  }

  if (view.mode === 'count' && view.cells > 0) {
    const phase = view.tick % 3

    // A fat drop swells at the lip, falls, and splashes.
    c.across(54, 55, 7, JUICE_TOP)
    c.across(54, 55, 8, JUICE)

    if (phase === 0) {
      c.px(55, 9, JUICE)
    } else if (phase === 1) {
      c.across(54, 55, 10, JUICE_TOP)
      c.across(54, 55, 11, JUICE)
    } else {
      c.px(53, 11, JUICE)
      c.px(56, 11, JUICE)
      c.px(52, 10, JUICE_TOP)
      c.px(57, 10, JUICE_TOP)
    }
  }

  if (view.mode === 'check') {
    // What was in the tube travels on to the star.
    for (let streak = 0; streak < 3; streak += 1) {
      const x = 3 + ((view.tick * 8 + streak * 16) % 44)

      c.across(x, x + 3, 5, JUICE_TOP)
      c.across(x + 1, x + 4, 6, JUICE)
    }
  }

  spark(c, view)

  return c.svg()
}

/** What the bar says to a reader that cannot see it. */
export const barAlt = (view: BarView): string => {
  if (view.mode === 'off') {
    return 'AI check is off'
  }

  if (view.mode === 'check') {
    return 'AI is checking the draft'
  }

  return view.mode === 'count' ? `AI check in ${view.cells} of ${CELLS} steps` : 'AI check is idle'
}
