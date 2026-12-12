import type { EngineInterface, Register } from 'claude-code'

import { check, report } from './rules'

const OFF = { plugin: 'doc-guard', key: 'isOff' } as const

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'doc-guard',
      description: 'Bật/tắt doc-guard trong session này: /doc-guard on | off | status',
    })
    return next(e)
  })

  on('command.run', { command: 'doc-guard' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'off' || arg === 'on') {
      await $.state.set(OFF, arg === 'off')
      return { text: `doc-guard ${arg === 'off' ? 'tắt' : 'bật'} trong session này.` }
    }
    const { value: isOff = false } = await $.state.get(OFF)
    return { text: `doc-guard đang ${isOff ? 'tắt' : 'bật'}. Dùng /doc-guard on | off.` }
  })

  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    const { value: isOff = false } = await $.state.get(OFF)
    if (isOff) return next(e)
    const found = check(e.file_path, await readOrEmpty($, e.file_path), e.content)
    return found.length > 0 ? { deny: report(e.file_path, found) } : next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    const { value: isOff = false } = await $.state.get(OFF)
    if (isOff) return next(e)
    const before = await readOrEmpty($, e.file_path)
    // old_string không khớp thì để Edit tự báo lỗi
    if (!before.includes(e.old_string)) return next(e)
    const after = e.replace_all
      ? before.split(e.old_string).join(e.new_string)
      : before.replace(e.old_string, () => e.new_string)
    const found = check(e.file_path, before, after)
    return found.length > 0 ? { deny: report(e.file_path, found) } : next(e)
  }).catch(($, e, next) => next(e))
}

async function readOrEmpty($: EngineInterface, path: string): Promise<string> {
  try {
    return await $.fs.read(path)
  } catch {
    return ''
  }
}
