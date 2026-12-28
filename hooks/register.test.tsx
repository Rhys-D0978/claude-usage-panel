import { expect, mock, test } from 'claude-code/testing'

const NOW = Date.parse('2026-12-28T12:00:00Z')
const PROPS = { floatRows: 20, floatColumns: 200, isWorking: false, view: {} }

type Reading = { used?: number; resetsAt?: string; tokens?: number; percent?: number }

for (const [name, reading, maxColumns, usage, advice] of [
  ['small chat', { used: 42, resetsAt: '2026-12-28T14:10:00Z', tokens: 30_000, percent: 15 }, 60, ['5-hour limit', '42%', '2h 10m left'], ['New chat?', '20%', 'Plenty of room']],
  ['medium chat', { used: 80, resetsAt: '2026-12-28T12:45:00Z', tokens: 120_000, percent: 12 }, 60, ['5-hour limit', '80%', '45m left'], ['New chat?', '60%', 'Start one soon']],
  ['big chat', { used: 95, tokens: 288_000, percent: 29 }, 60, ['5-hour limit', '95%'], ['New chat?', '144%', 'Start one now']],
  ['limit has reset', { used: 95, resetsAt: '2026-12-28T11:00:00Z', tokens: 1_000, percent: 1 }, 60, ['5-hour limit', 'Reset', 'After a reply'], ['New chat?', '1%']],
  ['no reading yet', {}, 60, ['5-hour limit', '—', 'No reading yet'], ['New chat?', '—']],
  ['usual window', { used: 22, resetsAt: '2026-12-28T16:15:00Z', tokens: 288_000, percent: 29 }, 37, ['5-hour limit', '22%', '4h 15m left'], ['New chat?', '144%', 'Start one now']],
  ['less space', { used: 22, resetsAt: '2026-12-28T16:15:00Z', tokens: 30_000, percent: 15 }, 32, ['5-hour', '22%', '4h 15m left'], ['New chat?', '20%']],
  ['no room for the detail', { used: 75, tokens: 30_000, percent: 15 }, 28, ['5-hour limit', '75%'], ['New chat?', '20%']],
  ['some space', { used: 42, tokens: 30_000, percent: 15 }, 20, ['5h', '42%'], ['Chat', '20%']],
  ['tight space', { used: 42, resetsAt: '2026-12-28T14:10:00Z', tokens: 30_000, percent: 15 }, 10, ['5-hour', '42%'], ['New chat', '20%']],
] as [string, Reading, number, string[], string[]][]) {
  test(name, async ($, on) => {
    mock.clock(on, { now: NOW })
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('ui.toast', () => ({ value: undefined }))
    on('session.usage', () => ({
      value: {
        rateLimits:
          reading.used === undefined
            ? []
            : [{ kind: 'five_hour', percentUsed: reading.used, resetsAt: reading.resetsAt }],
        context: { window: 1_000_000, tokens: reading.tokens, percent: reading.percent },
      },
    }) as never)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

    for (const surface of ['desktop', 'terminal'] as const) {
      const ui = await $.ui.mount({
        plugin: 'usage-panel',
        component: 'BesidePrompt',
        surface,
        props: { ...PROPS, maxColumns },
      })
      for (const text of [...usage, ...advice]) {
        const found = await ui.findAll({ type: 'Text' })
        expect(found.map(one => one.text)).toContain(text)
      }
      const left = await ui.find({ key: 'left' })
      if (surface === 'terminal') expect(left).toBeUndefined()
      else expect(left?.props.left).toBe(-(200 - 2 * maxColumns + (maxColumns >= 28 ? maxColumns - 2 : maxColumns === 20 ? 12 : 8)))
      // A bubble on the desktop, wherever it leaves room for the words.
      for (const key of ['usage', 'advice']) {
        const box = await ui.find({ key })
        const hasBubble = surface === 'desktop' && maxColumns > 12
        expect(box?.props.borderStyle).toBe(hasBubble ? 'round' : undefined)
        expect(box?.props.backgroundColor).toBe(hasBubble ? 'composerSidebarBackground' : undefined)
        expect(box?.props.paddingY).toBe(hasBubble ? 0.35 : undefined)
      }
      if (surface === 'desktop') expect(left?.props.bottom).toBe(2.05)
      // Round ends on the desktop's bars. The terminal would draw a frame instead.
      for (const key of ['usage-fill', 'advice-fill']) {
        const fill = await ui.find({ key })
        if (fill === undefined) continue
        expect(fill?.props.borderStyle).toBe(surface === 'desktop' ? 'round' : undefined)
        expect(fill?.props.backgroundColor).toBe('claude')
        expect(fill?.props.paddingX).toBe(surface === 'desktop' ? 0 : undefined)
      }
      await ui.unmount()
    }
  })
}

test('draws nothing of its own when there is no room', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount({
    plugin: 'usage-panel',
    component: 'BesidePrompt',
    surface: 'desktop',
    props: { ...PROPS, maxColumns: 8 },
  })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})

const figures = (percentUsed: number, tokens: number, resetsAt = '2026-12-28T12:00:30Z') => ({
  rateLimits: [{ kind: 'five_hour', percentUsed, resetsAt }],
  context: { window: 1_000_000, tokens, percent: 1 },
})
const WIDE = {
  plugin: 'usage-panel',
  component: 'BesidePrompt',
  surface: 'desktop',
  props: { ...PROPS, maxColumns: 60 },
} as const

test('drops the old percentage when the limit resets in an idle chat', async ($, on) => {
  const clock = mock.clock(on, { now: NOW })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: figures(10, 1_000) }) as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(WIDE)
  const texts = async () => (await ui.findAll({ type: 'Text' })).map(one => one.text)
  expect(await texts()).toContain('10%')

  await clock.advance(45_000)
  expect(await texts()).toContain('Reset')
  expect(await texts()).not.toContain('10%')
  await ui.unmount()
})

test('a slow first read never replaces a newer measurement, and one toast shows', async ($, on) => {
  const clock = mock.clock(on, { now: NOW })
  const toasts: unknown[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('ui.toast', (_, e) => {
    toasts.push(e)
    return { value: undefined }
  })
  on('session.usage', async () => {
    await clock.sleep(5_000)
    return { value: figures(10, 1_000) } as never
  })
  const started = $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(1_000)
  const measure = { ...figures(85, 250_000), changed: ['context', 'rateLimits'] } as never
  await Promise.all([$.session.measure(measure), $.session.measure(measure)])
  await clock.advance(5_000)
  await started

  const ui = await $.ui.mount(WIDE)
  const drawn = await ui.findAll({ type: 'Text' })
  expect(drawn.map(one => one.text)).toContain('85%')
  expect(drawn.find(one => one.text === '5-hour limit')?.props.color).toBe('claude')
  // Both numbers stay the grey of the words beside them, however high they go.
  for (const value of ['85%', '125%']) {
    const number = drawn.find(one => one.text === value)
    expect(number?.props.dimColor).toBe(true)
    expect(number?.props.color).toBeUndefined()
  }
  const boxes = await ui.findAll({ type: 'Box' })
  expect(boxes.some(one => one.props.width === '100%' && one.props.backgroundColor === 'claude')).toBe(true)
  expect(toasts.length).toBe(1)
  await ui.unmount()
})

test('the countdown still runs when the first read fails', async ($, on) => {
  const clock = mock.clock(on, { now: NOW })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.usage', () => {
    throw new Error('no usage')
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true }).catch(() => {})
  await $.session.measure({
    ...figures(10, 1_000, '2026-12-28T12:10:00Z'),
    changed: ['rateLimits'],
  } as never)
  await clock.advance(5 * 60_000)
  const ui = await $.ui.mount(WIDE)
  const drawn = await ui.findAll({ type: 'Text' })
  expect(drawn.map(one => one.text)).toContain('5m left')
  await ui.unmount()
})
