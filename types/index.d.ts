export type Snapshot = {
  /** When this was read, in clock milliseconds. */
  at: number
  /** The 5-hour window, or null before Claude has reported it. */
  limit: { percent: number; resetsAt: number | null } | null
  /** Size of this chat, or null before its first reply. */
  chat: { tokens: number; percent: number } | null
}

declare module 'claude-code' {
  interface PluginState {
    'usage-panel': {
      snapshot: Shaped<Snapshot | null>
      /** The time at the last tick, which moves the countdown on. */
      tick: number
    }
  }
}
