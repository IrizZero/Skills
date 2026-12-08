/** The last thing the mod did to a word; `isUndone` when the person took it back. */
export type LastFix = { from: string; to: string; isUndone?: boolean }

/**
 * What the row says about the model's pass, and whether Undo is offered.
 * `kind` picks the wording and the colour, `pairs` are the words it changed;
 * `text` is the same in plain words, for the log. A note an older version
 * stored has no `kind`: the row then shows its `text`. `paused` says why the
 * model pass stopped itself in this session; the row shows its `text`.
 */
export type AiNote = {
  text: string
  canUndo: boolean
  kind?: 'checking' | 'fixed' | 'held' | 'refused' | 'failed' | 'undone' | 'paused'
  pairs?: { from: string; to: string }[]
}

/**
 * What the pause bar shows: resting, running down (`cells` left of the pause),
 * the model reading, or the model pass turned off. `tick` moves the animation.
 */
export type BarMode = 'idle' | 'count' | 'check' | 'off'
export type BarView = { mode: BarMode; cells: number; tick: number }

declare module 'claude-code' {
  interface PluginState {
    autocorrect: {
      isOn: boolean
      last: LastFix | null
      ai: AiNote | null
      bar: BarView
    }
  }
}
