import { atom, read, update } from 'claude-code'
import type { EngineInterface, PromptComposeSection, Register } from 'claude-code'

import type { TabInfo, TabReplyOf, TabRequest } from './tab'
import { LIMIT, limitTab } from './tabs/limit'
import { RDK, rdkAddFile, rdkClearDiff, rdkRenameTitle, rdkResolveComment, rdkShowDiff, rdkTab } from './tabs/rdk'
import { TOOLS, drawPlan, planGroup, planResult, planUse, toolsTab } from './tabs/tools'
import { USAGE, usageTab } from './tabs/usage'
import { Rule, TabBar } from './widgets'

// A new tab is a module under ./tabs: its TabInfo goes in TABS (the order drawn)
// and its handler in a case of dispatch.
const TABS: TabInfo[] = [USAGE, TOOLS, LIMIT, RDK]

async function dispatch($: EngineInterface, id: string, req: TabRequest): Promise<unknown> {
  switch (id) {
    case USAGE.id:
      return usageTab($, req)
    case TOOLS.id:
      return toolsTab($, req)
    case LIMIT.id:
      return limitTab($, req)
    case RDK.id:
      return rdkTab($, req)
    default:
      return undefined
  }
}

async function ask<R extends TabRequest>($: EngineInterface, id: string, req: R): Promise<TabReplyOf<R['kind']>> {
  return (await dispatch($, id, req)) as TabReplyOf<R['kind']>
}

const isOn = atom({ plugin: 'dock', key: 'isOn' } as const, true)
const activeTab = atom({ plugin: 'dock', key: 'activeTab' } as const, TABS[0]!.id)

const tabOf = (id: string): TabInfo => TABS.find(t => t.id === id) ?? TABS[0]!

async function select($: EngineInterface, id: string): Promise<void> {
  await update($, activeTab, () => id)
  await $.store.set('activeTab', id)
}

async function step($: EngineInterface, delta: number): Promise<void> {
  const index = TABS.indexOf(tabOf(await read($, activeTab)))
  await select($, TABS[(index + delta + TABS.length) % TABS.length]!.id)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'dock', description: 'Show or hide the dock above the prompt' })
    const result = await next(e)
    const savedOn = (await $.store.get('isOn')) as boolean | undefined
    if (savedOn !== undefined) await update($, isOn, () => savedOn)
    // a tab saved by an older build may be gone: the first tab then
    const savedTab = (await $.store.get('activeTab')) as string | undefined
    if (savedTab !== undefined) await update($, activeTab, () => tabOf(savedTab).id)
    for (const tab of TABS) await ask($, tab.id, { kind: 'sessionStart' })
    return result
  })

  on('session.measure', async ($, e, next) => {
    const result = await next(e)
    for (const tab of TABS) await ask($, tab.id, { kind: 'sessionMeasure' })
    return result
  })

  on('prompt.submit', async ($, e, next) => {
    for (const tab of TABS) await ask($, tab.id, { kind: 'promptSubmit' })
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    for (const tab of TABS) {
      const deny = await ask($, tab.id, { kind: 'toolCall', e })
      if (deny !== undefined) return { deny }
    }
    const result = await next(e)
    for (const tab of TABS) await ask($, tab.id, { kind: 'toolResult', e, result })
    return result
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const added: PromptComposeSection[] = []
    for (const tab of TABS) {
      const section = await ask($, tab.id, { kind: 'promptCompose' })
      if (section) added.push(section)
    }
    return added.length === 0 ? composed : { sections: [...composed.sections, ...added] }
  })

  on('turn.start', async ($, e, next) => {
    const result = await next(e)
    for (const tab of TABS) await ask($, tab.id, { kind: 'turnStart', e })
    return result
  })

  on('session.state', async ($, e, next) => {
    const result = await next(e)
    for (const tab of TABS) await ask($, tab.id, { kind: 'sessionState', e })
    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    for (const tab of TABS) await ask($, tab.id, { kind: 'turnComplete', e })
    return result
  })

  on('command.run', { command: 'dock' }, async $ => {
    const now = !(await read($, isOn))
    await update($, isOn, () => now)
    await $.store.set('isOn', now)
    return { text: now ? 'Dock shown.' : 'Dock hidden.' }
  })

  on('command.run', { command: 'rename' }, async ($, e, next) => {
    const result = await next(e)
    await rdkRenameTitle($, e.args).catch(() => undefined)
    return result
  })

  on('tool.run', { tool: 'mcp__dock__reviewdesk_resolve_comment' }, async ($, e) => {
    const text = await rdkResolveComment($, e as { id?: unknown; outcome?: unknown; note?: unknown }).catch(
      (err: unknown) => `reviewdesk_resolve_comment failed: ${String(err)}`,
    )
    return { result: text, content: [{ type: 'text', text }] }
  })

  on('tool.run', { tool: 'mcp__dock__rdk_add_file' }, async ($, e) => {
    const text = await rdkAddFile($, String((e as { path?: unknown }).path ?? '')).catch((err: unknown) => `rdk_add_file failed: ${String(err)}`)
    return { result: text, content: [{ type: 'text', text }] }
  })

  on('tool.run', { tool: 'mcp__dock__rdk_show_diff' }, async ($, e) => {
    const text = await rdkShowDiff($, e as Parameters<typeof rdkShowDiff>[1]).catch((err: unknown) => `rdk_show_diff failed: ${String(err)}`)
    return { result: text, content: [{ type: 'text', text }] }
  })

  on('tool.run', { tool: 'mcp__dock__rdk_clear_diff' }, async ($, e) => {
    const text = await rdkClearDiff($, e as Parameters<typeof rdkClearDiff>[1]).catch((err: unknown) => `rdk_clear_diff failed: ${String(err)}`)
    return { result: text, content: [{ type: 'text', text }] }
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    // a precompute installs nothing, and a subagent's compaction leaves the main conversation as it was
    if (e.trigger === 'precompute' || e.agentId !== undefined || result.messages === undefined) return result
    for (const tab of TABS) await ask($, tab.id, { kind: 'sessionCompact', result })
    return result
  })

  // Transcript rows: the Tools tab decides whether each keeps the engine's drawing,
  // shrinks to a line, or draws nothing. They follow the tab while the dock is hidden.
  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    const plan = await planGroup($, e.props)
    return plan.kind === 'keep' ? next(e) : drawPlan($.ui.resolve(e), plan)
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const plan = await planUse($, e.props)
    return plan.kind === 'keep' ? next(e) : drawPlan($.ui.resolve(e), plan)
  })

  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    const plan = await planResult($, e.props)
    return plan.kind === 'keep' ? next(e) : drawPlan($.ui.resolve(e), plan)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || !(await read($, isOn))) return next(e)
    // the band is shared by every plugin: what the plugins beneath draw goes under this one
    const below = await next(e)
    const ui = $.ui.resolve(e)
    const { Box } = ui
    const width = Math.max(20, e.props.bodyColumns)
    const active = tabOf(await read($, activeTab))
    const labels = []
    for (const tab of TABS) {
      const summary = await ask($, tab.id, { kind: 'summary' })
      const attention = await ask($, tab.id, { kind: 'attention' })
      labels.push({ ...tab, summary, attention })
    }
    const content = await ask($, active.id, { kind: 'render', ui, width: width - 1 })

    return (
      <Box flexDirection="column">
        <TabBar ui={ui} tabs={labels} activeId={active.id} onSelect={id => select($, id)} onStep={delta => step($, delta)} />
        <Rule ui={ui} width={width} />
        <Box paddingLeft={1}>{content}</Box>
        {below}
      </Box>
    )
  })
}
