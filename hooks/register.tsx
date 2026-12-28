import { atom, read, update } from 'claude-code'
import type { Color, EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Snapshot } from '../types'

const MINUTE = 60_000
const TICK = 15_000

// The desktop stands a cell on the row of buttons under the message box. This many
// rows up is level with the message box itself, measured from a screenshot.
const LIFT = 2.05

// Every message re-reads the whole chat, so a bigger chat uses the limit faster.
const SOON = { tokens: 100_000, percent: 50 }
const NOW = { tokens: 200_000, percent: 75 }

type Level = 'fine' | 'soon' | 'now'

const DETAIL: Record<Level, string> = {
  fine: 'Plenty of room',
  soon: 'Start one soon',
  now: 'Start one now',
}

const snapshot = atom({ plugin: 'usage-panel', key: 'snapshot' } as const, null, {
  shape: 'snapshot-1',
})
const tick = atom({ plugin: 'usage-panel', key: 'tick' } as const, 0)

function levelOf(chat: Snapshot['chat']): Level {
  if (chat === null) return 'fine'
  if (chat.tokens >= NOW.tokens || chat.percent >= NOW.percent) return 'now'
  if (chat.tokens >= SOON.tokens || chat.percent >= SOON.percent) return 'soon'
  return 'fine'
}

// How far the chat is towards the point where a new one is due, as a percent. It
// goes past 100 when overdue, and rounds down, so 100 or more always means now.
function chatFill(chat: Snapshot['chat']): number {
  if (chat === null) return 0
  return Math.floor(
    Math.max((chat.tokens * 100) / NOW.tokens, (chat.percent * 100) / NOW.percent),
  )
}

function timeLeft(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE))
  const hours = Math.floor(minutes / 60)
  return hours === 0 ? `${minutes}m` : `${hours}h ${minutes % 60}m`
}

type Figures = Pick<SessionUsage, 'context' | 'rateLimits'>

// Keeps the newest reading: a slow older one never replaces it.
async function store($: EngineInterface, figures: Figures, at: number): Promise<void> {
  const window = figures.rateLimits.find(one => one.kind === 'five_hour')
  const resetsAt = Date.parse(window?.resetsAt ?? '')
  const { tokens, percent } = figures.context
  const after: Snapshot = {
    at,
    limit: window
      ? {
          percent: window.percentUsed,
          resetsAt: Number.isNaN(resetsAt) ? null : resetsAt,
        }
      : null,
    chat: tokens === undefined ? null : { tokens, percent: percent ?? 0 },
  }
  let becameNow = false
  await update($, snapshot, before => {
    const isStale = before !== null && before.at > at
    becameNow =
      !isStale && levelOf(after.chat) === 'now' && levelOf(before?.chat ?? null) !== 'now'
    return isStale ? before : after
  })

  if (becameNow) {
    $.ui.toast('This chat is getting big. Good time to start a new one.')
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    // Only moves the countdown: new figures arrive with session.measure.
    $.clock.every(TICK, async () => {
      const now = await $.clock.now()
      await update($, tick, () => now)
    })
    // Timed before the read, so a measurement made meanwhile counts as newer.
    const at = await $.clock.now()
    await store($, await $.session.usage(), at)

    return started
  })

  on('session.measure', async ($, e, next) => {
    await store($, e, await $.clock.now())

    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { maxColumns, floatColumns } = e.props
    // Fills the space beside the message box, less a margin at the window's edge.
    // Tight space gets a short form, and none at all leaves the site empty. A
    // spare column stays free: the left meter's place is a rounded sum.
    const isWide = maxColumns >= 28
    const width = isWide ? maxColumns - 2 : maxColumns > 12 ? 12 : 8
    if (maxColumns <= width) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const reading = await read($, snapshot)
    const time = Math.max(await read($, tick), reading?.at ?? 0)
    const limit = reading?.limit ?? null
    const chat = reading?.chat ?? null
    const isDesktop = e.surface === 'desktop'
    const hasBubble = isDesktop && width >= 12
    // The desktop pads a bordered box by most of a row unless told otherwise. This
    // padding, one line of text and the bar come to the message box's height.
    const bubble =
      hasBubble
        ? ({
            borderStyle: 'round',
            borderColor: 'promptBorder',
            backgroundColor: 'composerSidebarBackground',
            paddingX: 1,
            paddingY: 0.35,
          } as const)
        : {}
    // The desktop rounds only a box with a border, and pads it. These borders take
    // the colour around them, so what shows is a bar with round ends.
    const pill = (borderColor: Color) =>
      isDesktop ? ({ borderStyle: 'round', borderColor, paddingX: 0, paddingY: 0 } as const) : {}

    // Past the reset the old percentage is out of date, and the new one is not
    // known until Claude next replies.
    const hasReset = limit?.resetsAt != null && limit.resetsAt <= time
    const used = limit && !hasReset ? Math.round(limit.percent) : 0
    const left =
      limit?.resetsAt != null && !hasReset ? timeLeft(limit.resetsAt - time) : ''

    // Bars always orange and numbers always grey: only the words warn.
    const meter = (
      key: string,
      [long, short, tiny]: readonly [string, string, string],
      fill: number,
      value: string,
      detail: string,
    ) => {
      // One line holds it all, so what does not fit is shortened, then left out.
      // The 9 is the mark, the gaps, the bubble's sides and a spare column.
      const room = width - value.length - 9
      const hasDetail = isWide && short.length + detail.length <= room
      const fitsLong = long.length + (hasDetail ? detail.length : 0) <= room
      const label = isWide ? (fitsLong ? long : short) : width >= 12 ? tiny : short
      return (
        <Box key={key} flexDirection="column" width={width} {...bubble}>
          <Box justifyContent="space-between">
            <Box gap={1}>
              {isWide && <Text color="claude">✻</Text>}
              <Text color="claude" wrap="truncate">{label}</Text>
              {hasDetail && <Text dimColor wrap="truncate">{detail}</Text>}
            </Box>
            {width >= 12 && <Text bold dimColor>{value}</Text>}
          </Box>
          <Box
            width="100%"
            height={isDesktop && !hasBubble ? 0.3 : 1}
            backgroundColor={isDesktop ? 'promptBorder' : 'userMessageBackground'}
            {...pill('composerSidebarBackground')}
          >
            {fill > 0 && (
              <Box
                key={`${key}-fill`}
                width={`${Math.min(100, fill)}%`}
                // Room for the round ends. On a short bar it would overstate low use.
                minWidth={isDesktop && isWide ? 2 : undefined}
                height="100%"
                backgroundColor="claude"
                {...pill('claude')}
              />
            )}
          </Box>
          {width < 12 && (
            <Text bold dimColor wrap="truncate">{value}</Text>
          )}
        </Box>
      )
    }

    const usage = meter(
      'usage',
      ['5-hour limit', '5-hour', '5h'],
      used,
      hasReset ? 'Reset' : limit ? `${used}%` : '—',
      hasReset
        ? 'After a reply'
        : left
          ? `${left} left`
          : limit
            ? 'No reset time yet'
            : 'No reading yet',
    )
    const level = levelOf(chat)
    const advice = meter(
      'advice',
      ['New chat?', 'New chat', 'Chat'],
      chatFill(chat),
      chat ? `${chatFill(chat)}%` : '—',
      chat ? DETAIL[level] : 'After a reply',
    )

    // Only the desktop has free space on both sides of the message box.
    if (!isDesktop) {
      return (
        <Box flexDirection="column">
          {usage}
          {advice}
        </Box>
      )
    }

    // The cell starts at the message box's right edge. The box is centred, so it
    // is the chat's width less a gutter each side: step back over it, then over
    // the width of the meter itself.
    const boxColumns = floatColumns - 2 * maxColumns
    return (
      <Box width={width} paddingBottom={LIFT}>
        {advice}
        <Box key="left" position="absolute" bottom={LIFT} left={-(boxColumns + width)}>
          {usage}
        </Box>
      </Box>
    )
  })
}
