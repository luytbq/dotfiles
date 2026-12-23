import { expect, mock, test } from 'claude-code/testing'
import type { MockClock, On, SessionRateLimit, SessionUsage } from 'claude-code'

const NOW = Date.parse('2026-10-04T06:00:00Z')
const MIN = 60_000
const HOUR = 60 * MIN

const PROPS = {
  hasSurvey: false,
  isCollapsed: false,
  isWorking: false,
  maxRows: 20,
  bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 20 },
  view: {},
}
const BAND = { plugin: 'dock', surface: 'terminal', component: 'AbovePrompt', props: PROPS } as const

const CATEGORIES = [
  { name: 'System prompt', tokens: 4_000, kind: 'used' },
  { name: 'System tools', tokens: 34_000, kind: 'used' },
  { name: 'MCP tools', tokens: 17_000, kind: 'used' },
  { name: 'Messages', tokens: 97_000, kind: 'used' },
  { name: 'Autocompact buffer', tokens: 33_000, kind: 'buffer' },
  { name: 'Free space', tokens: 815_000, kind: 'free' },
].map(c => ({ color: 'text', isDeferred: false, ...c }))

function usage(rateLimits: SessionRateLimit[], percent: number): SessionUsage {
  return {
    startedAt: NOW - HOUR,
    context: {
      window: 1_000_000,
      tokens: percent * 10_000,
      percent,
      breakdown: { categories: CATEGORIES, totalTokens: 152_000, maxTokens: 1_000_000, rawMaxTokens: 1_000_000, percentage: percent } as never,
    },
    rateLimits,
  }
}

const iso = (ms: number) => new Date(NOW + ms).toISOString()

// what the engine answers beneath the plugin
function world(on: On, rateLimits: SessionRateLimit[] = [], percent = 16, stored?: Record<string, unknown>, hasMdv = true, files: Record<string, string> = {}) {
  const now = { rateLimits, percent, sent: [] as string[], clock: undefined as unknown as MockClock }
  // mdv on PATH, serving until the test ends
  on('process.run', () => ({ value: { exitCode: hasMdv ? 0 : 1, stdout: hasMdv ? '/usr/bin/mdv\n' : '', stderr: '' } }) as never)
  on('process.spawn', async function* () {
    yield { stream: 'stdout', text: 'markdown-explorer serving /tmp/x\n  http://127.0.0.1:4321/\n' }
    await new Promise(() => undefined)
  } as never)
  on('session.id', () => ({ value: 'abcdef1234567890' }))
  // files: path to text, the session folder's reply files among them
  on('fs.write', (_, e) => {
    const w = e as { path: string; content: string }
    files[w.path] = w.content
    return { value: undefined } as never
  })
  on('fs.read', (_, e) => {
    const text = files[(e as { path: string }).path]
    if (text === undefined) throw new Error('ENOENT')
    return { value: text } as never
  })
  on('fs.list', () =>
    ({
      value: Object.keys(files)
        .filter(f => /^\/tmp\/mdv-chat\/[^/]+\/[^/.][^/]*$/.test(f))
        .map(f => ({ name: f.slice(f.lastIndexOf('/') + 1) })),
    }) as never)
  now.clock = mock.clock(on, { now: NOW })
  if (stored) {
    on('store.get', (_, e) => ({ value: stored[e.key] }))
    on('store.set', (_, e) => {
      stored[e.key] = e.value
      return { value: undefined }
    })
  } else mock.store(on)
  on('session.usage', () => ({ value: usage(now.rateLimits, now.percent) }))
  on('session.authorize', () => ({ value: null }))
  on('session.measure', () => ({ changed: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'dock' } }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }) as never)
  on('ui.status', () => ({ value: undefined }))
  // a Bash call of `boom` stands for a tool that reports an error
  on('tool.call', (_, e) => ((e as { command?: string }).command === 'boom' ? { result: {}, isError: true } : { result: {} }) as never)
  on('prompt.submit', (_, e) => {
    now.sent.push(e.text)
    return { text: e.text }
  })
  on('prompt.compose', () => ({ sections: [] }))
  on('turn.complete', () => ({ text: '' }))
  return now
}

const COMPOSE = {
  model: 'claude-opus-5-5',
  promptModel: 'claude-opus-5-5',
  surfaces: ['terminal'],
  tools: [],
  outputStyle: null,
  traits: [],
  sections: [],
} as const

const START = { cwd: '/', surface: 'terminal', isInteractive: true } as const

test('the tab bar shows both tabs with their summaries', async ($, on) => {
  world(on, [
    { kind: 'five_hour', percentUsed: 42, resetsAt: iso(HOUR + 3 * MIN) },
    { kind: 'seven_day', percentUsed: 18, resetsAt: iso(4 * 24 * HOUR + 2 * HOUR) },
  ])
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'dock-tab-usage' })).toBeDefined()
  expect(await ui.find({ key: 'dock-tab-limit' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: ' 42·18·16% ' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: ' L- T- ' })).toBeDefined()
  // all well on both tabs: no attention icon at all
  expect(await ui.find({ type: 'Text', text: /[✔▲✖]/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'resets in 1h 3m' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'resets in 4d 2h' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Messages 105k' })).toBeDefined()
  // Messages is the reply's input total less Tools (34k + 17k) and Other (4k)
  expect(await ui.find({ type: 'Text', text: 'Tools 51k' })).toBeDefined()
  await ui.unmount()
})

test('pressing a tab switches the content, and the arrows cycle', async ($, on) => {
  world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'dock-tab-limit' })
  expect(await ui.find({ type: 'Text', text: 'Lines' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Context' })).toBeUndefined()
  await ui.press({ key: 'dock-next' })
  expect(await ui.find({ key: 'dock-mdv-open' })).toBeDefined()
  await ui.press({ key: 'dock-next' })
  expect(await ui.find({ type: 'Text', text: 'Context' })).toBeDefined()
  await ui.press({ key: 'dock-prev' })
  await ui.press({ key: 'dock-prev' })
  expect(await ui.find({ type: 'Text', text: 'Lines' })).toBeDefined()
  await ui.unmount()
})

test('Usage needs attention from 75% of a limit, and alerts from 80% of the context', async ($, on) => {
  const usageNow = world(on, [{ kind: 'five_hour', percentUsed: 80, resetsAt: iso(HOUR) }], 30)
  await $.session.start(START)
  let ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: '▲ ' })).toBeDefined()
  await ui.unmount()

  usageNow.rateLimits = [{ kind: 'five_hour', percentUsed: 10, resetsAt: iso(HOUR) }]
  usageNow.percent = 85
  await $.session.measure({ context: { window: 1_000_000, tokens: 850_000, percent: 85 }, rateLimits: [], changed: [] } as never)
  ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: '✖ ' })).toBeDefined()
  await ui.unmount()
})

test('the stepper turns a limit on, the switch turns it off, and the tool budget denies past it', async ($, on) => {
  world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'dock-tab-limit' })
  await ui.press({ key: 'tools-dec' })
  await ui.press({ key: 'tools-dec' })
  expect(await ui.find({ type: 'Text', text: ' L- T1 ' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '▲ ' })).toBeDefined()

  await $.prompt.submit({ text: 'go' } as never)
  const first = await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect((first as { deny?: string }).deny).toBeUndefined()
  const second = await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect((second as { deny?: string }).deny).toMatch(/tool budget of 1/)

  const composed = await $.prompt.compose(COMPOSE)
  expect(composed.sections.some(s => s.id === 'dock:limits')).toBe(true)

  await $.turn.complete({ answer: 'done' } as never)
  expect(await ui.find({ type: 'Text', text: '✖ ' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'last turn · 1 lines · 1 tools' })).toBeDefined()

  await ui.press({ key: 'tools-toggle' })
  expect(await ui.find({ type: 'Text', text: ' L- T- ' })).toBeDefined()
  const off = await $.prompt.compose(COMPOSE)
  expect(off.sections.some(s => s.id === 'dock:limits')).toBe(false)
  await ui.unmount()
})

test('/dock hides the band and keeps what the plugins beneath draw', async ($, on) => {
  world(on)
  await $.session.start(START)
  const result = await $.command.run({ command: 'dock', args: '' } as never)
  expect((result as { text?: string }).text).toBe('Dock hidden.')
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'dock-tab-usage' })).toBeUndefined()
  await ui.unmount()
})

test('caps start off in a new session, their values kept', async ($, on) => {
  world(on, [], 16, { limits: { lines: { value: 5, isOn: true }, tools: { value: 2, isOn: true } } })
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: ' L- T- ' })).toBeDefined()
  await ui.press({ key: 'dock-tab-limit' })
  await ui.press({ key: 'lines-toggle' })
  expect(await ui.find({ type: 'Text', text: ' L5 T- ' })).toBeDefined()
  await ui.unmount()
})

const ROW = { plugin: 'dock', surface: 'terminal' } as const
const useRow = (props: Record<string, unknown>) =>
  ({ ...ROW, component: 'ToolUse', props: { tool_use_id: 't1', tool: 'Bash', input: { command: 'ls -la' }, isRunning: false, isErrored: false, isInterrupted: false, ...props } }) as never
const groupRow = (calls: Record<string, unknown>[], isExpanded = false) =>
  ({
    ...ROW,
    component: 'ToolGroup',
    props: { isActive: false, isExpanded, calls: calls.map(c => ({ input: {}, isRunning: false, isErrored: false, isInterrupted: false, ...c })) },
  }) as never

test('the Tools tab sits between Usage and Limit and starts in Full', async ($, on) => {
  world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'dock-next' })
  expect(await ui.find({ key: 'tools-mode-compact' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: ' off ' })).toBeDefined()
  await ui.press({ key: 'dock-next' })
  expect(await ui.find({ type: 'Text', text: 'Lines' })).toBeDefined()
  await ui.unmount()
})

test('Full keeps tool rows as the engine draws them', async ($, on) => {
  world(on)
  await $.session.start(START)
  const row = await $.ui.mount(useRow({}))
  expect(await row.find({ type: 'Text', text: /Bash/ })).toBeUndefined()
  await row.unmount()
})

test('Compact draws one dim line per call and a count line per group', async ($, on) => {
  world(on)
  await $.session.start(START)
  const band = await $.ui.mount(BAND)
  await band.press({ key: 'dock-tab-tools' })
  await band.press({ key: 'tools-mode-compact' })
  const row = await $.ui.mount(useRow({}))
  expect(await row.find({ type: 'Text', text: '· Bash(ls -la)' })).toBeDefined()
  await row.unmount()
  const group = await $.ui.mount(groupRow([{ tool: 'Read' }, { tool: 'Read' }, { tool: 'Grep' }]))
  expect(await group.find({ type: 'Text', text: '· 2 Read, 1 Grep' })).toBeDefined()
  await group.unmount()
  await band.unmount()
})

test('Hidden draws nothing but failed and running calls, and the mode is kept', async ($, on) => {
  const stored: Record<string, unknown> = {}
  world(on, [], 16, stored)
  await $.session.start(START)
  const band = await $.ui.mount(BAND)
  await band.press({ key: 'dock-tab-tools' })
  await band.press({ key: 'tools-mode-hidden' })
  expect(stored.toolsMode).toBe('hidden')
  expect(await band.find({ type: 'Text', text: '▲ ' })).toBeDefined()

  const plain = await $.ui.mount(useRow({}))
  expect(await plain.find({ type: 'Text', text: /Bash/ })).toBeUndefined()
  await plain.unmount()
  const failed = await $.ui.mount(useRow({ isErrored: true }))
  expect(await failed.find({ type: 'Text', text: '✖ Bash(ls -la) failed' })).toBeDefined()
  await failed.unmount()
  const running = await $.ui.mount(useRow({ isRunning: true }))
  expect(await running.find({ type: 'Text', text: '… running Bash(ls -la)' })).toBeDefined()
  await running.unmount()

  await band.press({ key: 'tools-errors-toggle' })
  const quiet = await $.ui.mount(useRow({ isErrored: true }))
  expect(await quiet.find({ type: 'Text', text: /failed/ })).toBeUndefined()
  await quiet.unmount()
  await band.unmount()
})

test('ctrl+o and AskUserQuestion rows stay in full while hidden', async ($, on) => {
  world(on, [], 16, { toolsMode: 'hidden' })
  await $.session.start(START)
  const expanded = await $.ui.mount(groupRow([{ tool: 'Read', isErrored: true }], true))
  expect(await expanded.find({ type: 'Text', text: /failed/ })).toBeUndefined()
  await expanded.unmount()
  const ask = await $.ui.mount(useRow({ tool: 'AskUserQuestion', isErrored: true }))
  expect(await ask.find({ type: 'Text', text: /failed/ })).toBeUndefined()
  await ask.unmount()
})

test('the summary counts main-transcript calls and alerts on a failed one', async ($, on) => {
  world(on, [], 16, { toolsMode: 'compact' })
  await $.session.start(START)
  await $.prompt.submit({ text: 'go' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' } as never)
  const band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Text', text: ' ≡ 1 ' })).toBeDefined()
  await $.tool.call({ tool: 'Bash', command: 'boom' } as never)
  expect(await band.find({ type: 'Text', text: ' ≡ 2 · 1 failed ' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: '✖ ' })).toBeDefined()
  await band.unmount()
})

test('the MDV tab turns red and links the install when mdv is not on PATH', async ($, on) => {
  world(on, [], 16, undefined, false)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'dock-tab-mdv' })
  expect(await ui.find({ type: 'Text', text: 'mdv is not on PATH' })).toBeDefined()
  expect(await ui.find({ type: 'Link' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '✖ ' })).toBeDefined()
  expect(await ui.find({ key: 'dock-mdv-open' })).toBeUndefined()
  await ui.unmount()
})

test('MDV sends the latest reply comments without a heading and a general remark without a quote', async ($, on) => {
  const files: Record<string, string> = {
    '/tmp/mdv-chat/abcdef12/001-1600.md': 'Cũ\n',
    '/tmp/mdv-chat/abcdef12/.orig/001-1600.md': 'Cũ\n',
    '/tmp/mdv-chat/abcdef12/002-1610.md':
      'Phương án A dùng tool X\n<!-- [markdown-explorer-comment] on "tool X": đổi sang tool Y -->\n\n---\n\nNhận xét chung (bôi đen dòng này để comment)\n<!-- [markdown-explorer-comment] on "Nhận xét chung": ổn -->\n',
    '/tmp/mdv-chat/abcdef12/.orig/002-1610.md': 'Phương án A dùng tool X\n\n---\n\nNhận xét chung (bôi đen dòng này để comment)\n',
  }
  const { sent, clock } = world(on, [], 16, undefined, true, files)
  await $.session.start(START)
  await clock.advance(2500)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'dock-tab-mdv' })
  await ui.press({ key: 'dock-mdv-send' })
  await clock.advance(10)
  const text = sent.at(-1) ?? ''
  expect(text).toContain('1. "tool X" --> đổi sang tool Y')
  expect(text).toContain('Nhận xét chung: ổn')
  expect(text).not.toContain('Về câu trả lời')
  expect(text).not.toContain('sửa thẳng')
  expect(files['/tmp/mdv-chat/abcdef12/002-1610.md']).not.toContain('markdown-explorer-comment')
  await ui.unmount()
})
