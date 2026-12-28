import { atom, read, update } from 'claude-code'
import type { ElementTable, EngineInterface, RenderNode } from 'claude-code'

import type { FileStatus, ReviewFile } from '../../types'
import type { TabInfo, TabRequest } from '../tab'
import { AMBER, MUTED, RED } from '../widgets'

// The MDV tab's review loop, served by rdk (reviewdesk) instead of mdv: each
// reply saved as a file, other markdown copied in beside it, inline comments
// counted, sent to Claude and stripped. reviewdesk still writes markdown
// comments inline, in markdown-explorer's format.

const MARK = '[markdown-explorer-comment]'
// A comment is a whole line the server writes; the marker quoted inside prose is text.
const COMMENT_LINE = /^\s*<!-- \[markdown-explorer-comment\]/
const isComment = (line: string) => COMMENT_LINE.test(line)
// Both servers skip dot folders, so the originals stay out of their explorer.
const ORIG = '.orig'
const REPLY = /^(\d{3,})-(\d{4})\.md$/
const cmd = 'rdk'
const INSTALL = 'npm install -g reviewdesk'
const REPO = 'https://github.com/luytbq/reviewdesk'
// Closes every reply file: a comment on it, or anywhere below it, is a remark on
// the whole reply and goes to Claude without a quote.
const GENERAL = 'Nhận xét chung (bôi đen dòng này để comment)'
const FOOTER = `\n\n---\n\n${GENERAL}\n`
// Names of reply files a compaction took out of the main conversation.
const COMPACTED = 'compacted.json'
// The browser tab's name for this session: { title, isFallback }.
const TITLE = 'title.json'
const TITLE_MAX = 20
// Other markdown files under review: copies in files/, originals in .orig/files/,
// and the manifest that alone says which source each copy follows.
const FILES = 'files'
const MANIFEST = 'files.json'
const MARKDOWN = /\.(md|markdown)$/i
// What a Write or Edit adds by itself: any markdown in the task store, or one
// named like a working document.
const AUTO_DIR = '/projects/onepay/tasks/'
const AUTO_NAME = /(plan|notes?|spec|dev-analysis|proposal|todo)[^/]*$/i
const EDIT_TOOLS = ['Write', 'Edit', 'MultiEdit']
const STATUS_LABEL: Record<FileStatus, string> = { synced: 'đồng bộ', diverged: 'lệch bản gốc', missing: 'mất bản gốc' }
// The status file the Claude plugin reads: in .orig, so the server's explorer
// and watcher never see it.
const STATUS = 'status.json'
const PLUGIN_LINE = 'reviewdesk-plugin: '
const LINE_MAX = 64 * 1024
const REQUESTS_KEPT = 20

const pendingAtom = atom({ plugin: 'dock', key: 'rdkPending' } as const, 0)
const urlAtom = atom({ plugin: 'dock', key: 'rdkUrl' } as const, null as string | null)
const errorAtom = atom({ plugin: 'dock', key: 'rdkError' } as const, null as string | null)
const titleAtom = atom({ plugin: 'dock', key: 'rdkTitle' } as const, null as string | null)
const titleOkAtom = atom({ plugin: 'dock', key: 'rdkTitleOk' } as const, false)
const filesAtom = atom({ plugin: 'dock', key: 'rdkFiles' } as const, [] as ReviewFile[])
// rdk's access token, one for the whole session so a restart on the same port
// keeps the tabs already open signed in
const tokenAtom = atom({ plugin: 'dock', key: 'rdkToken' } as const, null as string | null)
// why rdk refused the Claude plugin, which then runs without it
const pluginErrorAtom = atom({ plugin: 'dock', key: 'rdkPluginError' } as const, null as string | null)

// module scope: a reload restarts the server and finds the last reply again from disk
let dir = ''
let lastAnswer = ''
let child: { return?: (value?: undefined) => unknown } | null = null
let isRestarting = false
let isTicking = false
// rdk answers --plugin-api with apiVersion 1
let isPluginOk = false
let isPluginRefused = false
// Each spawn of the server gets the next number; a request read from an older one is dropped.
let generation = 0
// Requests from the web page, and the CLI's send button, one at a time.
let queue: Promise<unknown> = Promise.resolve()
let statusWrite: Promise<unknown> = Promise.resolve()

/**
 * The main loop as the web page sees it. A reload of the mod loses the turn
 * in progress: the engine raises session.state busy again but not turn.start,
 * so the turn is known to run but has no id to stop it by.
 */
const live = {
  isRunning: false,
  turnId: null as string | null,
  startedAt: null as number | null,
  isWaiting: false,
  isDone: false,
  isProcessing: false,
  hasHeardState: false,
}
type RequestResult = { id: string; type: string; result: 'accepted' | 'rejected' | 'dropped'; reason?: string }
let requests: RequestResult[] = []

export const RDK: TabInfo = { id: 'rdk', title: 'RDK' }

export async function rdkTab($: EngineInterface, req: TabRequest): Promise<unknown> {
  switch (req.kind) {
    case 'sessionStart':
      return start($)
    case 'turnStart':
      if (req.e.agentId !== undefined) return
      Object.assign(live, { isRunning: true, turnId: req.e.turnId, startedAt: await $.clock.now(), isDone: false })
      return writeStatus($)
    case 'turnComplete': {
      if (req.e.agentId !== undefined) return
      const hasAnswer = req.e.answer.trim() !== ''
      if (hasAnswer) await saveReply($, req.e.answer)
      // A turn stopped by the person leaves nothing new to read.
      Object.assign(live, { isRunning: false, turnId: null, startedAt: null, isWaiting: false, isDone: hasAnswer && req.e.reason === 'answer' })
      await writeStatus($)
      return replaceFallbackTitle($)
    }
    case 'sessionState': {
      const isFirst = !live.hasHeardState
      live.hasHeardState = true
      live.isWaiting = req.e.status === 'waiting'
      // busy also covers background agents, so it starts a turn only when it is
      // the state raised again for a reload that came in the middle of one
      if (isFirst && req.e.status !== 'idle' && !live.isRunning) Object.assign(live, { isRunning: true, turnId: null, startedAt: null })
      if (req.e.status === 'idle' && live.turnId === null) live.isRunning = false
      return writeStatus($)
    }
    case 'promptSubmit':
      live.isDone = false
      return
    case 'toolResult': {
      if (!EDIT_TOOLS.includes(req.e.tool) || req.result.isError) return
      const path = (req.e as { file_path?: string }).file_path
      if (path && MARKDOWN.test(path) && (path.includes(AUTO_DIR) || AUTO_NAME.test(path))) await addFile($, path, 'auto')
      return
    }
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

// Finds the server on PATH and what it supports; false, with the tab in error, when it is missing.
async function probe($: EngineInterface): Promise<boolean> {
  const found = await $.process.run(['sh', '-c', `command -v ${cmd}`], { timeoutMs: 5000 }).catch(() => null)
  if (!found || found.exitCode !== 0) {
    await update($, errorAtom, () => `${cmd} is not on PATH`)
    return false
  }
  await update($, errorAtom, () => null)
  const help = await $.process.run([cmd, '--help'], { timeoutMs: 5000 }).catch(() => null)
  await update($, titleOkAtom, () => help?.stdout.includes('--title') ?? false)
  // a server older than plugins exits non-zero on the flag
  const api = await $.process.run([cmd, '--plugin-api'], { timeoutMs: 5000 }).catch(() => null)
  try {
    isPluginOk = api?.exitCode === 0 && (JSON.parse(api.stdout) as { apiVersions?: number[] }).apiVersions?.includes(1) === true
  } catch {
    isPluginOk = false
  }
  isPluginRefused = false
  await update($, pluginErrorAtom, () => null)
  return true
}

async function start($: EngineInterface) {
  if (!(await probe($))) return
  const root = await sessionDir($)
  await $.fs.write(`${root}/${ORIG}/.keep`, '')
  await update($, titleAtom, () => null)
  const saved = await readTitle($)
  const title = saved?.title ?? (await defaultTitle($)).title
  if (!saved) await writeTitle($, await defaultTitle($))
  await update($, titleAtom, () => title)
  startServer($, root)
  await $.tool.register({
    name: 'rdk_add_file',
    description:
      "Add a markdown file you wrote (plan, notes, proposal) to the user's review in rdk (reviewdesk), so they can comment on it. Files in the task store or named plan/notes/spec are added by themselves.",
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: 'Path of the .md file' } },
      required: ['path'],
      additionalProperties: false,
    },
  })
  const tracked = views(await readManifest($))
  await update($, filesAtom, () => tracked)
  startTicking($)
}

function startTicking($: EngineInterface) {
  if (isTicking) return
  isTicking = true
  $.clock.every(2000, () => void tick($))
}

// After the server itself was updated: probe it again and restart it on the same port,
// so the session serves the new version without a restart of Claude Code.
async function reload($: EngineInterface): Promise<string> {
  const wasRunning = (await read($, urlAtom)) !== null
  if (!(await probe($))) {
    if (wasRunning) {
      isRestarting = true
      await Promise.resolve(child?.return?.(undefined)).catch(() => undefined)
      isRestarting = false
      await update($, urlAtom, () => null)
    }
    return `${cmd} is not on PATH`
  }
  if (wasRunning) await restartServer($)
  else await start($)
  const version = await $.process.run([cmd, '--version'], { timeoutMs: 5000 }).catch(() => null)
  return `${cmd} reloaded${version?.stdout.trim() ? ` (${version.stdout.trim()})` : ''}`
}

async function tick($: EngineInterface) {
  await syncFiles($)
  await refreshPending($)
  // also the heartbeat: the plugin calls the dock gone after 10 seconds without one
  await writeStatus($)
}

/**
 * Beside the transcript, in a folder only this user can write. A folder under
 * /tmp can be created first by another user on the machine, who could then
 * swap the files in it, the .orig originals that decide which comments are the
 * user's among them. /tmp is the fallback for a session that keeps no transcript.
 */
async function sessionDir($: EngineInterface) {
  if (dir) return dir
  const { transcriptPath } = await $.session.info().catch(() => ({ transcriptPath: '' }))
  dir = transcriptPath
    ? `${transcriptPath.replace(/\.jsonl$/, '')}/${cmd}-chat`
    : `/tmp/${cmd}-chat/${(await $.session.id()).slice(0, 8)}`
  return dir
}

async function accessToken($: EngineInterface): Promise<string> {
  const known = await read($, tokenAtom)
  if (known) return known
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  const token = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  await update($, tokenAtom, () => token)
  return token
}

/** A link into the running server; the token in it is what lets the browser in. */
async function pageUrl($: EngineInterface, rel?: string): Promise<string | null> {
  const base = await read($, urlAtom)
  if (!base) return null
  const path = rel ? `path=${encodeURIComponent(rel)}&` : ''
  return `${base}?${path}token=${await accessToken($)}`
}

async function replyFiles($: EngineInterface) {
  const entries = await $.fs.list(await sessionDir($)).catch(() => [])
  return entries
    .map(f => f.name)
    .filter(n => REPLY.test(n))
    .sort()
}

// The server picks its own port; the URL is read from what it prints. The spawn loop
// is the child's life, so the server stops with the session or a reload of the mod.
// A restart passes the old port, so an open tab only needs a reload.
//
// stdout is read line by line for the Claude plugin's requests. A piece may end
// mid-line or hold several lines, and stderr arrives in pieces of its own, so
// only stdout goes into the line buffer. A request is queued, never awaited
// here: the loop must keep draining the server's output while one is handled.
function startServer($: EngineInterface, root: string, port?: string) {
  void (async () => {
    let diag = ''
    let isFound = false
    const gen = ++generation
    const withPlugin = isPluginOk && !isPluginRefused
    try {
      const title = await read($, titleAtom)
      const argv = [cmd, root, '--no-open']
      if (title && (await read($, titleOkAtom))) argv.push('--title', title)
      if (port) argv.push('--port', port)
      if (withPlugin) {
        await writeStatus($)
        // The Claude plugin ships with reviewdesk and is enabled once by the user
        // (rdk plugin enable claude); rdk refuses to start when it cannot load it.
        argv.push('--require-plugin', 'claude', '--plugin-opt', `claude.status=${statusPath(root)}`)
      }
      const stream = $.process.spawn({ argv, env: { REVIEWDESK_TOKEN: await accessToken($) } })
      child = stream as unknown as { return?: (value?: undefined) => unknown }
      let buffer = ''
      let isSkipping = false
      for await (const { stream: pipe, text } of stream) {
        diag = (diag + text).slice(-4000)
        if (pipe !== 'stdout') continue
        buffer += text
        let nl: number
        while ((nl = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, nl).replace(/\r$/, '')
          buffer = buffer.slice(nl + 1)
          if (isSkipping) {
            isSkipping = false
            continue
          }
          if (line.length > LINE_MAX) continue
          if (!isFound) {
            const m = /http:\/\/127\.0\.0\.1:\d+\//.exec(line)
            if (m) {
              isFound = true
              await update($, urlAtom, () => m[0])
            }
          }
          if (line.startsWith(PLUGIN_LINE)) onPluginLine($, line.slice(PLUGIN_LINE.length), gen)
        }
        // a line longer than any request is dropped whole, up to its newline
        if (buffer.length > LINE_MAX) {
          buffer = ''
          isSkipping = true
        }
      }
    } catch (err) {
      diag += String(err)
    }
    if (isRestarting) return
    await update($, urlAtom, () => null)
    const refused = withPlugin && !isFound ? /^plugin claude: (.+)$/m.exec(diag) : null
    if (refused) {
      // the server itself is fine without the plugin: the web page loses its buttons, not the server
      isPluginRefused = true
      await update($, pluginErrorAtom, () => refused[1]!.slice(0, 200))
      return startServer($, root, port)
    }
    if (port && !isFound) return startServer($, root)
    await update($, errorAtom, () => `${cmd} stopped: ${diag.trim().slice(-200) || 'no output'}`)
  })().catch(() => undefined) // the module unloading ends the loop with no state left to write
}

const statusPath = (root: string) => `${root}/${ORIG}/${STATUS}`

type PluginRequest = { plugin?: unknown; type?: unknown; data?: { id?: unknown; text?: unknown; path?: unknown } }

function onPluginLine($: EngineInterface, json: string, gen: number) {
  let msg: PluginRequest
  try {
    msg = JSON.parse(json) as PluginRequest
  } catch {
    return
  }
  if (msg.plugin !== 'claude' || typeof msg.type !== 'string' || typeof msg.data?.id !== 'string') return
  if (msg.type === 'files-changed') {
    if (gen === generation) void recount($)
    return
  }
  const request = { type: msg.type, id: msg.data.id, text: msg.data.text, path: msg.data.path }
  queue =queue.then(() => (gen === generation ? handleRequest($, request) : undefined)).catch(() => undefined)
}

// Outside the request queue: a prompt being submitted holds the queue until the
// engine takes it, and the page's comment count must not wait behind it. Counts
// asked for during a count fold into one more after it.
let recounting: Promise<void> | null = null
let isRecountAgain = false
async function recount($: EngineInterface) {
  if (recounting) {
    isRecountAgain = true
    return
  }
  recounting = (async () => {
    do {
      isRecountAgain = false
      await refreshPending($)
      await writeStatus($)
    } while (isRecountAgain)
  })()
    .catch(() => undefined)
    .finally(() => {
      recounting = null
    })
}

function busyReason(): string | null {
  if (live.isWaiting) return 'Claude đang chờ bạn trong CLI'
  if (live.isRunning) return 'Claude đang chạy một lượt'
  if (live.isProcessing) return 'Đang gửi một yêu cầu khác'
  return null
}

async function handleRequest($: EngineInterface, req: { type: string; id: string; text?: unknown; path?: unknown }) {
  const answer = async (result: RequestResult['result'], reason?: string) => {
    requests = [...requests, { id: req.id.slice(0, 64), type: req.type, result, ...(reason ? { reason } : {}) }].slice(-REQUESTS_KEPT)
    await writeStatus($)
  }
  switch (req.type) {
    case 'seen':
      if (req.path === (await replyFiles($)).at(-1)) live.isDone = false
      return answer('accepted')
    case 'stop':
      if (!live.isRunning) return answer('rejected', 'Không có lượt nào đang chạy')
      if (!live.turnId) return answer('rejected', 'Lượt này bắt đầu trước khi dock nạp lại, dừng nó trong CLI')
      try {
        await $.turn.abort({ turnId: live.turnId })
      } catch (err) {
        return answer('rejected', String(err).slice(0, 200))
      }
      return answer('accepted')
    case 'prompt':
    case 'send-comments': {
      const busy = busyReason()
      if (busy) return answer('rejected', busy)
      live.isProcessing = true
      await writeStatus($)
      try {
        if (req.type === 'send-comments') {
          const built = await buildFeedback($)
          if (typeof built === 'string') return await answer('rejected', built)
          // what the page's prompt box held when the comments were sent, last
          const extra = typeof req.text === 'string' ? req.text.trim() : ''
          if (extra) built.text = `${built.text}\n\n${extra}`
          const sent = await submitFeedback($, built)
          return await answer(sent.drop ? 'dropped' : 'accepted', sent.drop)
        }
        const text = typeof req.text === 'string' ? req.text : ''
        if (text.trim() === '') return await answer('rejected', 'Prompt trống')
        // No wait: false, so a prompt that slipped past the lock waits for the
        // turn to end instead of entering it.
        const result = await $.prompt.submit({ text, asUser: true })
        if (result.drop !== undefined) return await answer('dropped', result.drop)
        live.isDone = false
        return await answer('accepted')
      } finally {
        live.isProcessing = false
        await writeStatus($)
      }
    }
    default:
      return answer('rejected', `Không biết yêu cầu ${req.type.slice(0, 32)}`)
  }
}

/**
 * The plugin's view of the session, rewritten every tick as a heartbeat and at
 * once on every change. Written to a temporary file and renamed over, since
 * $.fs.write is not atomic and the plugin reads it twice a second.
 */
async function writeStatus($: EngineInterface) {
  if (!isPluginOk || isPluginRefused) return
  statusWrite = statusWrite
    .then(async () => {
      const path = statusPath(await sessionDir($))
      const body = {
        updatedAt: await $.clock.now(),
        state: live.isWaiting ? 'waiting' : live.isRunning ? 'running' : live.isDone ? 'done' : 'idle',
        busy: live.isProcessing,
        canStop: live.isRunning && live.turnId !== null,
        turnStartedAt: live.startedAt,
        pendingComments: await read($, pendingAtom),
        lastReply: (await replyFiles($)).at(-1) ?? null,
        requests,
      }
      await $.fs.write(`${path}.tmp`, JSON.stringify(body))
      await $.fs.rename(`${path}.tmp`, path)
    })
    .catch(() => undefined)
  await statusWrite
}

async function restartServer($: EngineInterface) {
  const port = /:(\d+)\//.exec((await read($, urlAtom)) ?? '')?.[1]
  isRestarting = true
  await Promise.resolve(child?.return?.(undefined)).catch(() => undefined)
  isRestarting = false
  startServer($, await sessionDir($), port)
}

type Title = { title: string; isFallback: boolean }

async function readTitle($: EngineInterface): Promise<Title | null> {
  const raw = await $.fs.read(`${await sessionDir($)}/${ORIG}/${TITLE}`).catch(() => null)
  if (raw === null) return null
  try {
    return JSON.parse(raw) as Title
  } catch {
    return null
  }
}

async function writeTitle($: EngineInterface, t: Title) {
  await $.fs.write(`${await sessionDir($)}/${ORIG}/${TITLE}`, JSON.stringify(t))
}

// The words of the session's first prompt, cut at a word to TITLE_MAX
// characters; before any prompt, the session folder's name.
async function defaultTitle($: EngineInterface): Promise<Title> {
  const rows = await $.session.messages().catch(() => ({ deny: 'unread' }) as const)
  const first = 'deny' in rows ? undefined : rows.find(r => r.role === 'user' && r.text.trim() !== '' && !r.toolResults?.length)
  const words = (first?.text ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ')
  let title = ''
  for (const w of words) {
    if ((title + ' ' + w).trim().length > TITLE_MAX) break
    title = (title + ' ' + w).trim()
  }
  if (title === '' && words[0]) title = words[0].slice(0, TITLE_MAX)
  return title ? { title, isFallback: false } : { title: dir.slice(dir.lastIndexOf('/') + 1), isFallback: true }
}

async function setTitle($: EngineInterface, title: string) {
  const t = title.trim() ? { title: title.trim().slice(0, 60), isFallback: false } : await defaultTitle($)
  await writeTitle($, t)
  await update($, titleAtom, () => t.title)
  if (await read($, titleOkAtom)) await restartServer($)
}

// /rename with no argument lets the engine pick the name; it is read back from
// the last custom-title row the engine wrote to the transcript.
export async function rdkRenameTitle($: EngineInterface, args: string) {
  if (await read($, errorAtom)) return
  const title = args.trim() || (await transcriptTitle($))
  if (title && title !== (await read($, titleAtom))) await setTitle($, title)
}

async function transcriptTitle($: EngineInterface): Promise<string | null> {
  const { transcriptPath } = await $.session.info()
  if (!transcriptPath) return null
  const raw = await $.fs.read(transcriptPath).catch(() => null)
  if (raw === null) return null
  const lines = raw.split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"custom-title"')) continue
    try {
      const row = JSON.parse(lines[i]) as { type?: string; customTitle?: string }
      if (row.type === 'custom-title' && row.customTitle) return row.customTitle
    } catch {
      continue
    }
  }
  return null
}

async function replaceFallbackTitle($: EngineInterface) {
  if (!(await readTitle($))?.isFallback) return
  const t = await defaultTitle($)
  if (t.isFallback) return
  await writeTitle($, t)
  await update($, titleAtom, () => t.title)
  if (await read($, titleOkAtom)) await restartServer($)
}

type Tracked = ReviewFile & { by: 'auto' | 'ai' | 'user'; addedAt: number; mtimeMs: number; size: number }

async function readManifest($: EngineInterface): Promise<Tracked[]> {
  const raw = await $.fs.read(`${await sessionDir($)}/${ORIG}/${MANIFEST}`).catch(() => '[]')
  try {
    return JSON.parse(raw) as Tracked[]
  } catch {
    return []
  }
}

async function writeManifest($: EngineInterface, files: Tracked[]) {
  await $.fs.write(`${await sessionDir($)}/${ORIG}/${MANIFEST}`, JSON.stringify(files, null, 1))
  await update($, filesAtom, () => views(files))
}

const views = (files: Tracked[]): ReviewFile[] => files.map(({ name, source, status }) => ({ name, source, status }))

// A path or heading goes into the prompt as one line of a heading. A newline in
// it would start a line of its own, which Claude reads as the user's words.
const CONTROL = /[\u0000-\u001f\u007f\u2028\u2029]/
const oneLine = (text: string) => text.replace(new RegExp(CONTROL, 'g'), ' ')

async function addFile($: EngineInterface, path: string, by: Tracked['by']): Promise<string> {
  if (await read($, errorAtom)) return `${cmd} is not running`
  if (CONTROL.test(path.trim())) return 'A path with a control character or line break is refused'
  const st = await $.fs.stat(path.trim(), { resolve: true }).catch(() => null)
  if (!st || st.kind !== 'file') return `Not a file: ${path}`
  const source = st.realPath ?? path.trim()
  if (CONTROL.test(source)) return 'A path with a control character or line break is refused'
  if (!MARKDOWN.test(source)) return `Not markdown: ${source}`
  const root = await sessionDir($)
  if (source.startsWith(`${root}/`)) return 'Already a file of this review'
  const files = await readManifest($)
  const known = files.find(f => f.source === source)
  if (known) {
    // a Write or Edit on a tracked file: look at it on the next tick
    known.mtimeMs = 0
    await writeManifest($, files)
    return `Already under review: files/${known.name}`
  }

  const base = source.slice(source.lastIndexOf('/') + 1)
  const dot = base.lastIndexOf('.')
  let name = base
  for (let n = 2; files.some(f => f.name === name); n++) name = `${base.slice(0, dot)}-${n}${base.slice(dot)}`
  const body = `${(await $.fs.read(source)).trimEnd()}${FOOTER}`
  await $.fs.write(`${root}/${ORIG}/${FILES}/${name}`, body)
  await $.fs.write(`${root}/${FILES}/${name}`, body)
  files.push({ name, source, status: 'synced', by, addedAt: await $.clock.now(), mtimeMs: st.mtimeMs, size: st.size })
  await writeManifest($, files)
  const url = await pageUrl($, `${FILES}/${name}`)
  return `Added to review: files/${name}${url ? ` - ${url}` : ''}`
}

async function removeFile($: EngineInterface, name: string) {
  const root = await sessionDir($)
  await $.fs.remove(`${root}/${FILES}/${name}`).catch(() => undefined)
  await $.fs.remove(`${root}/${ORIG}/${FILES}/${name}`).catch(() => undefined)
  await writeManifest($, (await readManifest($)).filter(f => f.name !== name))
}

// Each changed source takes exactly one road: a copy with nothing unsent is
// replaced, a copy with comments or edits waits (diverged), a source gone is
// marked missing. The copy is written only at the version just read, so a save
// in the browser between the read and the write wins and the next tick decides again.
async function syncFiles($: EngineInterface) {
  const root = await sessionDir($)
  const files = await readManifest($)
  let isChanged = false
  for (const f of files) {
    const st = await $.fs.stat(f.source).catch(() => null)
    if (!st || st.kind !== 'file') {
      if (f.status !== 'missing') {
        f.status = 'missing'
        isChanged = true
      }
      continue
    }
    if (st.mtimeMs === f.mtimeMs && st.size === f.size && f.status === 'synced') continue
    const copyPath = `${root}/${FILES}/${f.name}`
    const origPath = `${root}/${ORIG}/${FILES}/${f.name}`
    const source = (await $.fs.read(f.source)).trimEnd()
    const orig = await $.fs.read(origPath).catch(() => '')
    if (stripFooter(orig) === source) {
      Object.assign(f, { status: 'synced', mtimeMs: st.mtimeMs, size: st.size })
      isChanged = true
      continue
    }
    const copyStat = await $.fs.stat(copyPath).catch(() => null)
    const copy = await $.fs.read(copyPath).catch(() => null)
    if (copy !== null && copy !== orig) {
      if (f.status !== 'diverged') {
        f.status = 'diverged'
        isChanged = true
      }
      continue
    }
    const body = `${source}${FOOTER}`
    const written =
      copyStat?.version === undefined
        ? (await $.fs.write(copyPath, body), true)
        : (await $.fs.write(copyPath, body, { ifVersion: copyStat.version })).isSet
    if (!written) continue
    await $.fs.write(origPath, body)
    Object.assign(f, { status: 'synced', mtimeMs: st.mtimeMs, size: st.size })
    isChanged = true
  }
  if (isChanged) await writeManifest($, files)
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
  return src.split('\n').filter(l => !isComment(l))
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

type Feedback = {
  name: string
  /** the tracked file's source; absent for a reply */
  source?: string
  isMissing?: boolean
  general: string[]
  comments: string[]
  edits: string[]
  clean: string
  opening: string
  /** the file as it was read, to tell whether it changed before the comments are stripped */
  src: string
}

async function feedbackOf($: EngineInterface, name: string, path: string, origPath: string): Promise<Feedback | null> {
  const src = await $.fs.read(path).catch(() => null)
  if (src === null) return null
  const orig = await $.fs.read(origPath).catch(() => null)
  const lines = src.split('\n')
  const footerAt = lines.findIndex(l => l.trim() === GENERAL)
  const general: string[] = []
  const comments: string[] = []
  // A comment line already in the original came with the file, not from the
  // user: a tracked source or a reply quoting one can carry it. Sending it would
  // put someone else's words in the user's mouth, so only lines past the
  // original's count go. Without an original nothing tells the two apart, and
  // nothing goes. Lines are compared trimmed: a save in the browser rewrites every line
  // ending to the file's dominant one and may reindent, and a planted line that
  // gained a \r must still be known as planted.
  const inOrig = new Map<string, number>()
  for (const l of orig?.split('\n') ?? []) if (isComment(l)) inOrig.set(l.trim(), (inOrig.get(l.trim()) ?? 0) + 1)
  lines.forEach((l, k) => {
    if (!isComment(l) || orig === null) return
    const left = inOrig.get(l.trim()) ?? 0
    if (left > 0) return void inOrig.set(l.trim(), left - 1)
    if (footerAt !== -1 && k > footerAt) general.push(parseRemark(l))
    else comments.push(parseComment(l))
  })
  const kept = withoutComments(src)
  const bare = (ls: string[]) => ls.map(l => l.replace(/\r$/, ''))
  const edits = orig === null ? [] : lineDiff(bare(withoutComments(orig)), bare(kept))
  if (general.length === 0 && comments.length === 0 && edits.length === 0) return null
  const first = (orig ?? src).split('\n').find(l => l.trim() !== '') ?? ''
  const opening = oneLine(first.replace(/[#*`>_]/g, '')).trim().slice(0, 50)
  return { name, general, comments, edits, clean: kept.join('\n'), opening, src }
}

async function collect($: EngineInterface): Promise<Feedback[]> {
  const root = await sessionDir($)
  const found: Feedback[] = []
  for (const name of await replyFiles($)) {
    const f = await feedbackOf($, name, `${root}/${name}`, `${root}/${ORIG}/${name}`)
    if (f) found.push(f)
  }
  for (const t of await readManifest($)) {
    const f = await feedbackOf($, t.name, `${root}/${FILES}/${t.name}`, `${root}/${ORIG}/${FILES}/${t.name}`)
    if (f) found.push({ ...f, source: t.source, isMissing: t.status === 'missing' })
  }
  return found
}

async function refreshPending($: EngineInterface) {
  const count = (await collect($)).reduce((n, f) => n + f.general.length + f.comments.length + (f.edits.length ? 1 : 0), 0)
  if (count !== (await read($, pendingAtom))) await update($, pendingAtom, () => count)
}

type Built = { text: string; found: Feedback[]; total: number }

// Every reply's and file's comments as one prompt, or why there is none.
async function buildFeedback($: EngineInterface): Promise<Built | string> {
  const error = await read($, errorAtom)
  if (error) return `${error}. Install: ${INSTALL} (${REPO})`
  const root = await sessionDir($)
  const found = await collect($)
  if (found.length === 0) return `No comments or edits found. Save in ${cmd} first.`

  const compacted = new Set(await readCompacted($))
  const latest = (await replyFiles($)).at(-1)
  // Claude reads an unheaded group as about the reply it just wrote.
  const isLatestOnly = found.length === 1 && !found[0]!.source && found[0]!.name === latest && !compacted.has(latest)
  const hasEdits = found.some(f => f.edits.length > 0)
  const hasFiles = found.some(f => f.source)

  const parts = [
    (hasFiles
      ? 'Comment của tôi trên các câu trả lời và file của bạn. Mỗi dòng "quote" --> comment: quote trích từ câu trả lời hoặc file ở tiêu đề nhóm, '
      : 'Comment của tôi trên các câu trả lời của bạn. Mỗi dòng "quote" --> comment: quote trích từ câu trả lời của bạn, ') +
      'đã bỏ định dạng, đoạn dài rút thành đầu … cuối; comment là việc cần làm hoặc câu hỏi về đoạn đó.' +
      (hasEdits ? ' Dòng - và + là chỗ tôi sửa thẳng.' : ''),
  ]
  for (const f of found) {
    const lines: string[] = []
    if (f.source) {
      lines.push(`Về file ${oneLine(f.source)}:`)
      if (f.isMissing) lines.push('File gốc không còn ở đường dẫn này.')
    } else if (!isLatestOnly) lines.push(`Về câu trả lời mở đầu "${f.opening}":`)
    if (!f.source && compacted.has(f.name)) lines.push(`Câu trả lời này đã bị nén khỏi context, đọc ${root}/${f.name}`)
    f.comments.forEach((c, k) => lines.push(`${k + 1}. ${c}`))
    if (f.edits.length) lines.push(`Tôi sửa trực tiếp:\n${f.edits.join('\n')}`)
    f.general.forEach(g => lines.push(`Nhận xét chung: ${g}`))
    parts.push(lines.join('\n'))
  }
  const total = found.reduce((n, f) => n + f.general.length + f.comments.length, 0)
  return { text: parts.join('\n\n'), found, total }
}

// Submits the prompt, and only once it entered strips the comments from the
// files and moves each original forward, so nothing is sent twice and nothing
// is lost to a prompt that was dropped. A file saved again since the prompt was
// built keeps its comments: they go out with the next send.
async function submitFeedback($: EngineInterface, built: Built): Promise<{ drop?: string }> {
  const result = await $.prompt.submit({ text: built.text, asUser: true })
  if (result.drop !== undefined) return { drop: result.drop }
  const root = await sessionDir($)
  const tracked = await readManifest($)
  for (const f of built.found) {
    const sub = f.source ? `${FILES}/` : ''
    if ((await $.fs.read(`${root}/${sub}${f.name}`).catch(() => null)) !== f.src) continue
    await $.fs.write(`${root}/${sub}${f.name}`, f.clean)
    await $.fs.write(`${root}/${ORIG}/${sub}${f.name}`, f.clean)
    // the copy is brought back to its source on the next tick, which drops
    // edits made in the browser once Claude has them
    const t = f.source ? tracked.find(x => x.name === f.name) : undefined
    if (t) t.mtimeMs = 0
  }
  if (built.found.some(f => f.source)) await writeManifest($, tracked)
  live.isDone = false
  await refreshPending($)
  return {}
}

// The CLI's send button. A press hook holds the turn, and submitting inside it
// would wait on itself, so the prompt goes out from the queue once the hook has
// returned; the queue is the one web requests use.
async function sendFeedback($: EngineInterface) {
  if (live.isProcessing) return `Đang gửi một yêu cầu từ trang ${cmd}, thử lại sau.`
  const built = await buildFeedback($)
  if (typeof built === 'string') return built
  $.clock.after(0, () => {
    queue = queue
      .then(async () => {
        live.isProcessing = true
        await writeStatus($)
        try {
          const sent = await submitFeedback($, built)
          if (sent.drop !== undefined) await $.ui.toast(`Claude Code không nhận comment: ${sent.drop}`)
        } finally {
          live.isProcessing = false
          await writeStatus($)
        }
      })
      .catch(() => undefined)
  })
  return `Sent ${built.total} comment(s) from ${built.found.length} file(s).`
}

// macOS opens a URL with open, Linux with xdg-open. The URL goes in as $1, so
// the shell never parses it.
const OPEN_URL = 'case "$(uname)" in Darwin) open "$1" ;; *) xdg-open "$1" ;; esac'

async function openInBrowser($: EngineInterface, rel: string | undefined) {
  const url = await pageUrl($, rel)
  if (!url) return
  await $.process.run(['sh', '-c', OPEN_URL, 'sh', url], { timeoutMs: 10_000 }).catch(() => undefined)
}

async function render($: EngineInterface, ui: ElementTable): Promise<RenderNode> {
  const { Box, Button, Input, Link, Text } = ui
  const error = await read($, errorAtom)
  if (error) {
    return (
      <Box flexDirection="column">
        <Text color={RED}>{error}</Text>
        <Text>
          Install: {INSTALL} · <Link href={REPO}>{REPO}</Link>
        </Text>
        <Box flexDirection="row" columnGap={1}>
          <Text color={MUTED}>then</Text>
          <Button key={`dock-${cmd}-reload`} label={`Reload ${cmd}`} onPress={async () => $.ui.toast(await reload($))} />
        </Box>
      </Box>
    )
  }

  const url = await pageUrl($)
  const pending = await read($, pendingAtom)
  const files = (await replyFiles($)).length
  const title = (await read($, titleAtom)) ?? ''
  const isTitleOk = await read($, titleOkAtom)
  const tracked = await read($, filesAtom)
  const pluginError = await read($, pluginErrorAtom)
  return (
    <Box flexDirection="column">
      {isTitleOk ? (
        <Box width={48}>
          <Input key={`dock-${cmd}-title`} label="Title: " value={title} submitLabel="đổi" onSubmit={v => setTitle($, v)} />
        </Box>
      ) : (
        <Text color={MUTED}>rdk này chưa có --title</Text>
      )}
      <Box flexDirection="row" columnGap={2}>
        <Button key={`dock-${cmd}-open`} label={`Mở ${cmd}`} onPress={async () => openInBrowser($, (await replyFiles($)).at(-1))} />
        <Button key={`dock-${cmd}-reload`} label={`Reload ${cmd}`} onPress={async () => $.ui.toast(await reload($))} />
        {pending > 0 ? (
          <Button key={`dock-${cmd}-send`} label={`Gửi ${pending} comment`} onPress={async () => $.ui.toast(await sendFeedback($))} />
        ) : null}
      </Box>
      <Box width={60}>
        <Input
          key={`dock-${cmd}-add`}
          label="Thêm file: "
          placeholder="đường dẫn file .md"
          value=""
          submitLabel="thêm"
          onSubmit={async v => v.trim() && $.ui.toast(await addFile($, v, 'user'))}
        />
      </Box>
      {tracked.slice(0, 5).map((f, i) => (
        <Box key={`dock-${cmd}-file-${i}`} flexDirection="row" columnGap={1}>
          <Text color={f.status === 'synced' ? undefined : AMBER}>
            {f.name} · {STATUS_LABEL[f.status]}
          </Text>
          <Button key={`dock-${cmd}-fopen-${i}`} label="Mở" onPress={() => openInBrowser($, `${FILES}/${f.name}`)} />
          <Button key={`dock-${cmd}-frm-${i}`} label="Bỏ" onPress={() => removeFile($, f.name)} />
        </Box>
      ))}
      {tracked.length > 5 ? <Text color={MUTED}>+{tracked.length - 5} file nữa trong thư mục files/</Text> : null}
      {pluginError ? (
        <Text color={AMBER}>Điều khiển từ web tắt, rdk không nạp được plugin Claude: {pluginError}</Text>
      ) : isPluginOk ? null : (
        <Text color={MUTED}>rdk này chưa có plugin, cần bản reviewdesk mới để điều khiển phiên từ web</Text>
      )}
      <Text color={MUTED}>
        {url ?? `${cmd} starting…`} · {files} replies · {dir}
      </Text>
    </Box>
  )
}

/** mcp__dock__rdk_add_file: the dock's tool.run hook for it lands here. */
export async function rdkAddFile($: EngineInterface, path: string): Promise<string> {
  return addFile($, path, 'ai')
}
