import { expect, test } from 'claude-code/testing'

import type { BarView } from '../types'
import { CELLS, barAlt, juiceBar } from './pixels'

const JUICE = '#ff9a1f'
const OFF_EDGE = '#646c76'

/** How many pixels of one colour a drawing has. */
const area = (svg: string, color: string) =>
  [...svg.matchAll(/<rect x="\d+" y="\d+" width="(\d+)" height="1" fill="(#[0-9a-f]{6})"/g)]
    .filter(([, , fill]) => fill === color)
    .reduce((sum, [, width]) => sum + Number(width), 0)

const at = (mode: BarView['mode'], cells: number, tick = 0): BarView => ({ mode, cells, tick })

test('the juice runs out as the pause runs down', async () => {
  const levels = Array.from({ length: CELLS + 1 }, (_, left) => area(juiceBar(at('count', left)), JUICE))

  // Less juice at every step, and none in the tube at the end.
  for (let left = 1; left <= CELLS; left += 1) {
    expect((levels[left] ?? 0) > (levels[left - 1] ?? 0)).toBe(true)
  }

  expect(levels[0]).toBe(0)
})

test('each state draws its own picture', async () => {
  const idle = juiceBar(at('idle', CELLS))
  const off = juiceBar(at('off', CELLS))

  // At rest the tube is full, in solid colour, and nothing moves.
  expect(area(idle, JUICE) > 0).toBe(true)
  expect(idle === juiceBar(at('idle', CELLS, 5))).toBe(true)
  // Turned off: no juice colour at all, and the letters OFF in the tube.
  expect(area(off, JUICE)).toBe(0)
  expect(area(off, OFF_EDGE) > area(idle, OFF_EDGE)).toBe(true)
  expect(off === juiceBar(at('off', CELLS, 3))).toBe(true)
  // While the model reads, the picture moves from tick to tick.
  expect(juiceBar(at('check', 0, 0)) === juiceBar(at('check', 0, 1))).toBe(false)
  // While counting, the drop moves too.
  expect(juiceBar(at('count', 6, 0)) === juiceBar(at('count', 6, 1))).toBe(false)
})

test('every drawing is a small, whole SVG document in solid colours', async () => {
  for (const mode of ['idle', 'count', 'check', 'off'] as const) {
    for (let left = 0; left <= CELLS; left += 1) {
      for (let tick = 0; tick < 4; tick += 1) {
        const svg = juiceBar(at(mode, left, tick))

        expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="24"')).toBe(true)
        expect(svg.endsWith('</svg>')).toBe(true)
        expect(/NaN|undefined|opacity/.test(svg)).toBe(false)
        expect(svg.length < 12000).toBe(true)
      }
    }
  }

  expect(barAlt(at('count', 5))).toBe('AI check in 5 of 12 steps')
  expect(barAlt(at('off', 0))).toBe('AI check is off')
})
