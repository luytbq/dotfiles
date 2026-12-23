import { atom, read, update } from 'claude-code'
import type { ElementTable, EngineInterface, RenderNode } from 'claude-code'

import type { TabInfo, TabRequest } from '../tab'
import { MUTED, RED } from '../widgets'

const MARK = '[markdown-explorer-comment]'
// mdv skips dot folders, so the originals stay out of its explorer.
const ORIG = '.orig'
const REPLY = /^(\d{3,})-(\d{4})\.md$/
const REPO = 'https://github.com/luytbq/markdown-explorer'
// Closes every reply file: a comment on it, or anywhere below it, is a remark on
// the whole reply and goes to Claude without a quote.
const GENERAL = 'Nhận xét chung (bôi đen dòng này để comment)'
const FOOTER = `\n\n---\n\n${GENERAL}\n`
// Names of reply files a compaction took out of the main conversation.
const COMPACTED = 'compacted.json'

const pendingAtom = atom({ plugin: 'dock', key: 'mdvPending' } as const, 0)
const urlAtom = atom({ plugin: 'dock', key: 'mdvUrl' } as const, null as string | null)
const errorAtom = atom({ plugin: 'dock', key: 'mdvError' } as const, null as string | null)

// module scope: a reload restarts mdv and finds the last reply again from disk
let dir = ''
let lastAnswer = ''

export const MDV: TabInfo = { id: 'mdv', title: 'MDV' }

export async function mdvTab($: EngineInterface, req: TabRequest): Promise<unknown> {
  switch (req.kind) {
    case 'sessionStart':
      return start($)
    case 'turnComplete':
      if (req.e.agentId === undefined && req.e.answer.trim() !== '') await saveReply($, req.e.answer)
      return
    case 'sessionCompact':
      return markCompacted($, req.result.messages.map(m => m.text))
    case 'summary': {
      if (await read($, errorAtom)) return 'off'
      const pending = await read($, pendingAtom)
      return pending > 0 ? `${pending} cmt` : ''
    }
    case 'attention':
      if (await read($, errorAtom)) return 'alert'
      return (await read($, pendingAtom)) > 0 ? 'warn' : 'none'
    case 'render':
      return render($, req.ui)
    default:
      return undefined
  }
}

async function start($: EngineInterface) {
  const found = await $.process.run(['sh', '-c', 'command -v mdv'], { timeoutMs: 5000 }).catch(() => null)
  if (!found || found.exitCode !== 0) {
    await update($, errorAtom, () => 'mdv is not on PATH')
    return
  }
  await update($, errorAtom, () => null)
  const root = await sessionDir($)
  await $.fs.write(`${root}/${ORIG}/.keep`, '')
  startServer($, root)
  $.clock.every(2000, () => void refreshPending($))
}

async function sessionDir($: EngineInterface) {
  if (!dir) dir = `/tmp/mdv-chat/${(await $.session.id()).slice(0, 8)}`
  return dir
}

async function replyFiles($: EngineInterface) {
  const entries = await $.fs.list(await sessionDir($)).catch(() => [])
  return entries
    .map(f => f.name)
    .filter(n => REPLY.test(n))
    .sort()
}

// mdv picks its own port; the URL is read from what it prints. The spawn loop
// is the child's life, so mdv stops with the session or a reload of the mod.
function startServer($: EngineInterface, root: string) {
  void (async () => {
    let out = ''
    let isFound = false
    try {
      for await (const { text } of $.process.spawn({ argv: ['mdv', root, '--no-open'] })) {
        if (isFound) continue
        out += text
        const m = /http:\/\/127\.0\.0\.1:\d+\//.exec(out)
        if (m) {
          isFound = true
          await update($, urlAtom, () => m[0])
        }
      }
    } catch (err) {
      out += String(err)
    }
    await update($, urlAtom, () => null)
    await update($, errorAtom, () => `mdv stopped: ${out.trim().slice(-200) || 'no output'}`)
  })()
}

async function saveReply($: EngineInterface, answer: string) {
  if (await read($, errorAtom)) return
  const root = await sessionDir($)
  const last = (await replyFiles($)).at(-1)
  if (last && !lastAnswer) lastAnswer = stripFooter(await $.fs.read(`${root}/${ORIG}/${last}`).catch(() => ''))
  if (answer.trimEnd() === lastAnswer) return
  lastAnswer = answer.trimEnd()

  const seq = last ? Number.parseInt(REPLY.exec(last)?.[1] ?? '0', 10) + 1 : 1
  const now = new Date(await $.clock.now())
  const hhmm = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
  const name = `${String(seq).padStart(3, '0')}-${hhmm}.md`
  const body = `${lastAnswer}${FOOTER}`
  await $.fs.write(`${root}/${ORIG}/${name}`, body)
  await $.fs.write(`${root}/${name}`, body)
}

function stripFooter(src: string) {
  const at = src.lastIndexOf(FOOTER.trimEnd())
  return (at === -1 ? src : src.slice(0, at)).trimEnd()
}

async function readCompacted($: EngineInterface): Promise<string[]> {
  const raw = await $.fs.read(`${await sessionDir($)}/${ORIG}/${COMPACTED}`).catch(() => '[]')
  try {
    return JSON.parse(raw) as string[]
  } catch {
    return []
  }
}

// A reply whose text is in none of the messages the compaction kept now lives
// in Claude's context only as the summary.
async function markCompacted($: EngineInterface, kept: string[]) {
  const root = await sessionDir($)
  const marked = new Set(await readCompacted($))
  for (const name of await replyFiles($)) {
    if (marked.has(name)) continue
    const text = stripFooter(await $.fs.read(`${root}/${ORIG}/${name}`).catch(() => ''))
    if (text && !kept.some(k => k.includes(text))) marked.add(name)
  }
  await $.fs.write(`${root}/${ORIG}/${COMPACTED}`, JSON.stringify([...marked]))
}

function withoutComments(src: string) {
  return src.split('\n').filter(l => !l.includes(MARK))
}

// Lines removed and added between two versions, by longest common subsequence.
function lineDiff(a: string[], b: string[]) {
  const n = a.length
  const m = b.length
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i]![j] = a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!)
  const out: string[] = []
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      i++
      j++
    } else if (i < n && (j === m || lcs[i + 1]![j]! >= lcs[i]![j + 1]!)) {
      if (a[i]!.trim()) out.push(`- ${a[i]}`)
      i++
    } else {
      if (b[j]!.trim()) out.push(`+ ${b[j]}`)
      j++
    }
  }
  return out
}

function parseRemark(line: string) {
  const m = /:\s*([\s\S]*?)\s*-->\s*$/.exec(line.slice(line.indexOf(MARK)))
  return (m?.[1] ?? '').replace(/<br>/g, '\n   ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
}

function parseComment(line: string) {
  const m = /on "((?:[^"\\]|\\.)*)":\s*([\s\S]*?)\s*-->\s*$/.exec(line)
  if (!m) return line.trim()
  const quote = (m[1] ?? '').replace(/\\(.)/g, '$1')
  const remark = (m[2] ?? '')
    .replace(/<br>/g, '\n   ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
  return `"${quote}" --> ${remark}`
}

type Feedback = { name: string; general: string[]; comments: string[]; edits: string[]; clean: string; opening: string }

async function collect($: EngineInterface): Promise<Feedback[]> {
  const root = await sessionDir($)
  const found: Feedback[] = []
  for (const name of await replyFiles($)) {
    const src = await $.fs.read(`${root}/${name}`).catch(() => null)
    if (src === null) continue
    const orig = await $.fs.read(`${root}/${ORIG}/${name}`).catch(() => null)
    const lines = src.split('\n')
    const footerAt = lines.findIndex(l => l.trim() === GENERAL)
    const general: string[] = []
    const comments: string[] = []
    lines.forEach((l, k) => {
      if (!l.includes(MARK)) return
      if (footerAt !== -1 && k > footerAt) general.push(parseRemark(l))
      else comments.push(parseComment(l))
    })
    const kept = withoutComments(src)
    const edits = orig === null ? [] : lineDiff(withoutComments(orig), kept)
    if (general.length === 0 && comments.length === 0 && edits.length === 0) continue
    const first = (orig ?? src).split('\n').find(l => l.trim() !== '') ?? ''
    const opening = first.replace(/[#*`>_]/g, '').trim().slice(0, 50)
    found.push({ name, general, comments, edits, clean: kept.join('\n'), opening })
  }
  return found
}

async function refreshPending($: EngineInterface) {
  const count = (await collect($)).reduce((n, f) => n + f.general.length + f.comments.length + (f.edits.length ? 1 : 0), 0)
  if (count !== (await read($, pendingAtom))) await update($, pendingAtom, () => count)
}

// Sends the comments of every reply as one prompt, then strips them from the
// files and moves each original forward, so nothing is sent twice.
async function sendFeedback($: EngineInterface) {
  const error = await read($, errorAtom)
  if (error) return `${error}. Install: npm install -g markdown-explorer (${REPO})`
  const root = await sessionDir($)
  const found = await collect($)
  if (found.length === 0) return 'No comments or edits found. Save in mdv first.'

  const compacted = new Set(await readCompacted($))
  const latest = (await replyFiles($)).at(-1)
  // Claude reads an unheaded group as about the reply it just wrote.
  const isLatestOnly = found.length === 1 && found[0]!.name === latest && !compacted.has(latest)
  const hasEdits = found.some(f => f.edits.length > 0)

  const parts = [
    'Comment của tôi trên các câu trả lời của bạn. Mỗi dòng "quote" --> comment: quote trích từ câu trả lời của bạn, đã bỏ định dạng, đoạn dài rút thành đầu … cuối; comment là việc cần làm hoặc câu hỏi về đoạn đó.' +
      (hasEdits ? ' Dòng - và + là chỗ tôi sửa thẳng.' : ''),
  ]
  for (const f of found) {
    const lines: string[] = []
    if (!isLatestOnly) lines.push(`Về câu trả lời mở đầu "${f.opening}":`)
    if (compacted.has(f.name)) lines.push(`Câu trả lời này đã bị nén khỏi context, đọc ${root}/${f.name}`)
    f.general.forEach(g => lines.push(`Nhận xét chung: ${g}`))
    f.comments.forEach((c, k) => lines.push(`${k + 1}. ${c}`))
    if (f.edits.length) lines.push(`Tôi sửa trực tiếp:\n${f.edits.join('\n')}`)
    parts.push(lines.join('\n'))
  }

  for (const f of found) {
    await $.fs.write(`${root}/${f.name}`, f.clean)
    await $.fs.write(`${root}/${ORIG}/${f.name}`, f.clean)
  }
  await update($, pendingAtom, () => 0)

  // A press hook holds the turn: submitting inside it would wait on itself, so
  // the prompt goes out from a timer once the hook has returned.
  const text = parts.join('\n\n')
  $.clock.after(0, () => void $.prompt.submit({ text, asUser: true }))
  const total = found.reduce((n, f) => n + f.general.length + f.comments.length, 0)
  return `Sent ${total} comment(s) from ${found.length} reply file(s).`
}

async function openLatest($: EngineInterface) {
  const base = await read($, urlAtom)
  if (!base) return
  const last = (await replyFiles($)).at(-1)
  const url = last ? `${base}?path=${encodeURIComponent(last)}` : base
  await $.process.run(['xdg-open', url], { timeoutMs: 10_000 }).catch(() => undefined)
}

async function render($: EngineInterface, ui: ElementTable): Promise<RenderNode> {
  const { Box, Button, Link, Text } = ui
  const error = await read($, errorAtom)
  if (error) {
    return (
      <Box flexDirection="column">
        <Text color={RED}>{error}</Text>
        <Text>
          Install: npm install -g markdown-explorer · <Link href={REPO}>{REPO}</Link>
        </Text>
        <Text color={MUTED}>then start a new session</Text>
      </Box>
    )
  }

  const url = await read($, urlAtom)
  const pending = await read($, pendingAtom)
  const files = (await replyFiles($)).length
  return (
    <Box flexDirection="column">
      <Box flexDirection="row" columnGap={2}>
        <Button key="dock-mdv-open" label="Mở mdv" onPress={() => openLatest($)} />
        {pending > 0 ? (
          <Button key="dock-mdv-send" label={`Gửi ${pending} comment`} onPress={async () => $.ui.toast(await sendFeedback($))} />
        ) : null}
      </Box>
      <Text color={MUTED}>
        {url ?? 'mdv starting…'} · {files} replies · {dir}
      </Text>
    </Box>
  )
}
