import { atom, read, update } from 'claude-code'
import type { ElementTable, EngineInterface, RenderElement, RenderNode, ToolGroupCall } from 'claude-code'

import type { ToolsMode, ToolsStats } from '../../types'
import type { TabInfo, TabRequest } from '../tab'
import { ACCENT, CHIP, MUTED, RED, Switch, WHITE } from '../widgets'

const MODES: { id: ToolsMode; label: string }[] = [
  { id: 'full', label: 'Full' },
  { id: 'compact', label: 'Compact' },
  { id: 'hidden', label: 'Hidden' },
]

const EMPTY: ToolsStats = { byTool: {}, failedThisTurn: 0 }

const modeAtom = atom({ plugin: 'dock', key: 'toolsMode' } as const, 'full' as ToolsMode)
const errorsAtom = atom({ plugin: 'dock', key: 'toolsErrors' } as const, true)
const statsAtom = atom({ plugin: 'dock', key: 'toolsStats' } as const, EMPTY)

// Rows of these tools carry what the person reads or answered, not the work behind it
const ALWAYS_SHOWN = new Set(['AskUserQuestion', 'Agent', 'Task', 'ExitPlanMode'])

const total = (stats: ToolsStats) => Object.values(stats.byTool).reduce((sum, n) => sum + n, 0)

export const TOOLS: TabInfo = { id: 'tools', title: 'Tools' }

export async function toolsTab($: EngineInterface, req: TabRequest): Promise<unknown> {
  switch (req.kind) {
    case 'sessionStart': {
      const mode = (await $.store.get('toolsMode')) as ToolsMode | undefined
      if (mode !== undefined && MODES.some(m => m.id === mode)) await update($, modeAtom, () => mode)
      const errors = (await $.store.get('toolsErrors')) as boolean | undefined
      if (errors !== undefined) await update($, errorsAtom, () => errors)
      return
    }
    case 'promptSubmit':
      await update($, statsAtom, s => ({ ...s, failedThisTurn: 0 }))
      return
    case 'toolResult': {
      // a subagent's calls are not rows of the main transcript
      if (req.e.agentId !== undefined) return
      const failed = 'deny' in req.result || req.result.isError === true
      const tool = req.e.tool
      await update($, statsAtom, s => ({
        byTool: { ...s.byTool, [tool]: (s.byTool[tool] ?? 0) + 1 },
        failedThisTurn: s.failedThisTurn + (failed ? 1 : 0),
      }))
      return
    }
    case 'summary': {
      const mode = await read($, modeAtom)
      if (mode === 'full') return 'off'
      const stats = await read($, statsAtom)
      const failed = stats.failedThisTurn > 0 ? ` · ${stats.failedThisTurn} failed` : ''
      return `${mode === 'hidden' ? '✕' : '≡'} ${total(stats)}${failed}`
    }
    case 'attention': {
      const mode = await read($, modeAtom)
      if (mode === 'full') return 'none'
      if ((await read($, statsAtom)).failedThisTurn > 0) return 'alert'
      return mode === 'hidden' ? 'warn' : 'none'
    }
    case 'render':
      return render($, req.ui)
    default:
      return undefined
  }
}

async function setMode($: EngineInterface, mode: ToolsMode) {
  await update($, modeAtom, () => mode)
  await $.store.set('toolsMode', mode)
}

async function toggleErrors($: EngineInterface) {
  await update($, errorsAtom, on => !on)
  await $.store.set('toolsErrors', await read($, errorsAtom))
}

async function render($: EngineInterface, ui: ElementTable): Promise<RenderNode> {
  const { Box, Button, Text } = ui
  const mode = await read($, modeAtom)
  const errors = await read($, errorsAtom)
  const stats = await read($, statsAtom)

  const label = (text: string) => (
    <Box width={8} flexShrink={0}>
      <Text bold>{text}</Text>
    </Box>
  )

  const top = Object.entries(stats.byTool)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tool, n]) => `${n} ${tool}`)
  const count = total(stats)
  const calls = count === 0 ? 'none yet' : [`${count} calls`, ...top].join(' · ')

  return (
    <Box flexDirection="column">
      <Box flexDirection="row">
        {label('Mode')}
        {MODES.map((m, i) => {
          const isActive = m.id === mode
          return (
            <Box key={`tools-modebox-${m.id}`} flexDirection="row" flexShrink={0}>
              {i > 0 ? <Text color={MUTED}> │ </Text> : null}
              <Button key={`tools-mode-${m.id}`} plain onPress={() => setMode($, m.id)}>
                <Text
                  backgroundColor={isActive ? ACCENT : CHIP}
                  color={isActive ? WHITE : undefined}
                  bold={isActive}
                  dimColor={!isActive}
                  hover={{ color: isActive ? WHITE : ACCENT, dimColor: false }}
                >{` ${m.label} `}</Text>
              </Button>
            </Box>
          )
        })}
      </Box>
      <Box flexDirection="row">
        {label('Errors')}
        <Switch ui={ui} id="tools-errors" isOn={errors} onToggle={() => toggleErrors($)} />
        <Text color={MUTED}>{'   always show failed calls'}</Text>
      </Box>
      <Box flexDirection="row">
        {label('Calls')}
        <Text color={MUTED}>{calls}</Text>
      </Box>
    </Box>
  )
}

// ---- transcript rows ----

const MAX_DETAIL = 60

function detail(tool: string, input: unknown): string {
  const i = (input ?? {}) as Record<string, unknown>
  const pick = (k: string) => (typeof i[k] === 'string' ? (i[k] as string) : '')
  let text = ''
  if (tool === 'Bash') text = pick('description') || pick('command')
  else if (pick('file_path')) text = pick('file_path').split('/').pop() ?? ''
  else text = pick('pattern') || pick('path') || pick('url') || pick('query')
  text = text.replace(/\s+/g, ' ').trim()
  return text.length > MAX_DETAIL ? `${text.slice(0, MAX_DETAIL - 1)}…` : text
}

const call = (tool: string, input: unknown) => {
  const d = detail(tool, input)
  return d === '' ? tool : `${tool}(${d})`
}

type Row = { tool: string; input: unknown; isRunning: boolean; isErrored: boolean; isInterrupted: boolean }

/** what a transcript row becomes; undefined keeps the engine's own row */
export type RowPlan = { kind: 'keep' } | { kind: 'none' } | { kind: 'lines'; lines: { text: string; color?: string }[] }

async function settings($: EngineInterface) {
  return { mode: await read($, modeAtom), errors: await read($, errorsAtom) }
}

const failedLine = (r: Row) => ({ text: `✖ ${call(r.tool, r.input)} ${r.isInterrupted ? 'interrupted' : 'failed'}`, color: RED })
const runningLine = (r: Row) => ({ text: `… running ${call(r.tool, r.input)}`, color: MUTED })

export async function planUse($: EngineInterface, row: Row & { isExpanded?: boolean }): Promise<RowPlan> {
  const { mode, errors } = await settings($)
  if (mode === 'full' || row.isExpanded === true || ALWAYS_SHOWN.has(row.tool)) return { kind: 'keep' }
  if (errors && (row.isErrored || row.isInterrupted)) return { kind: 'lines', lines: [failedLine(row)] }
  if (row.isRunning) return { kind: 'lines', lines: [runningLine(row)] }
  if (mode === 'compact') return { kind: 'lines', lines: [{ text: `· ${call(row.tool, row.input)}`, color: MUTED }] }
  return { kind: 'none' }
}

export async function planResult($: EngineInterface, row: { tool: string; isExpanded?: boolean }): Promise<RowPlan> {
  const { mode } = await settings($)
  if (mode === 'full' || row.isExpanded === true || ALWAYS_SHOWN.has(row.tool)) return { kind: 'keep' }
  return { kind: 'none' }
}

function counts(calls: ReadonlyArray<ToolGroupCall>): string {
  const byTool = new Map<string, number>()
  for (const c of calls) byTool.set(c.tool, (byTool.get(c.tool) ?? 0) + 1)
  return [...byTool].map(([tool, n]) => `${n} ${tool}`).join(', ')
}

export async function planGroup(
  $: EngineInterface,
  group: { calls: ReadonlyArray<ToolGroupCall>; isExpanded: boolean },
): Promise<RowPlan> {
  const { mode, errors } = await settings($)
  if (mode === 'full' || group.isExpanded) return { kind: 'keep' }
  const lines: { text: string; color?: string }[] = []
  if (mode === 'compact') lines.push({ text: `· ${counts(group.calls)}`, color: MUTED })
  const running = group.calls.find(c => c.isRunning)
  if (mode === 'hidden' && running) lines.push(runningLine(running))
  if (errors) for (const c of group.calls) if (c.isErrored || c.isInterrupted) lines.push(failedLine(c))
  return lines.length === 0 ? { kind: 'none' } : { kind: 'lines', lines }
}

export function drawPlan(ui: ElementTable, plan: Exclude<RowPlan, { kind: 'keep' }>): RenderElement {
  const { Box, Text } = ui
  if (plan.kind === 'none') return <Box />
  return (
    <Box flexDirection="column">
      {plan.lines.map(l => (
        <Text color={l.color} wrap="truncate-end">{l.text}</Text>
      ))}
    </Box>
  )
}
