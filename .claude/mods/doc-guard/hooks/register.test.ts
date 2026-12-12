import { expect, test } from 'claude-code/testing'

const FILE = '/home/u/docs/x.md'

test('an Edit adding "kiểm X" is denied, a clean Edit runs, /doc-guard off lets it through', async ($, on) => {
  on('fs.read', () => ({ value: 'Dòng một.\nDòng hai.' }))
  on('command.register', () => ({ value: { command: 'doc-guard' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const bad = await $.tool.call({ tool: 'Edit', file_path: FILE, old_string: 'Dòng hai.', new_string: 'Rồi kiểm log.' })
  expect(String(bad.deny)).toContain('kiểm tra')

  const ok = await $.tool.call({ tool: 'Edit', file_path: FILE, old_string: 'Dòng hai.', new_string: 'Rồi kiểm tra log.' })
  expect(ok.deny).toBeUndefined()

  await $.command.run({
    command: 'doc-guard',
    args: 'off',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 120 },
  })
  const off = await $.tool.call({ tool: 'Edit', file_path: FILE, old_string: 'Dòng hai.', new_string: 'Rồi kiểm log.' })
  expect(off.deny).toBeUndefined()
})
