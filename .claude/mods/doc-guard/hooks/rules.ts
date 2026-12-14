export type Hit = { key: string; line: string }
export type Violation = { message: string; line: string }

type Rule = {
  message: string
  applies: (path: string) => boolean
  find: (text: string) => Hit[]
}

const isMarkdown = (path: string) => /\.md$/i.test(path)
const isDevAnalysis = (path: string) => /dev-analysis\.md$/i.test(path)
const isJava = (path: string) => /\.java$/i.test(path)

// Từ ghép thật với "kiểm"; mọi chữ khác đứng sau "kiểm" là viết tắt của "kiểm tra"
const KIEM_OK = new Set([
  'tra', 'soát', 'định', 'thử', 'toán', 'kê', 'duyệt', 'chứng', 'nghiệm',
  'điểm', 'lâm', 'sát', 'dịch', 'phiếu', 'hóa', 'hoá', 'tu',
])
const KIEM = /(?<!\p{L})kiểm(?=[ \t]+(\p{L}+))/giu

function lineAt(text: string, index: number): string {
  const start = text.lastIndexOf('\n', index - 1) + 1
  const end = text.indexOf('\n', index)
  return text.slice(start, end === -1 ? undefined : end).trim().slice(0, 160)
}

function matchLines(re: RegExp): (text: string) => Hit[] {
  return text =>
    [...text.matchAll(re)].map(m => ({ key: m[0], line: lineAt(text, m.index ?? 0) }))
}

function kiemShortcuts(text: string): Hit[] {
  return [...text.matchAll(KIEM)]
    .filter(m => !KIEM_OK.has((m[1] ?? '').toLowerCase()))
    .map(m => ({ key: `kiểm ${(m[1] ?? '').toLowerCase()}`, line: lineAt(text, m.index ?? 0) }))
}

// "khách" đứng một mình là viết tắt của "khách hàng"; các từ ghép thật thì giữ
const KHACH_NEXT_OK = new Set(['hàng', 'sạn', 'quan', 'thể', 'mời', 'du', 'vãng', 'khứa', 'lạ', 'quen'])
const KHACH_PREV_OK = new Set(['hành', 'quý', 'tiếp', 'đãi', 'chủ', 'hiếu', 'thực', 'du', 'chính', 'kiếm'])
const KHACH = /(?<!\p{L})khách(?!\p{L})/giu
const WORD_AFTER = /^[ \t]+(\p{L}+)/u
const WORD_BEFORE = /(\p{L}+)[ \t]+$/u

function khachShortcuts(text: string): Hit[] {
  return [...text.matchAll(KHACH)]
    .filter(m => {
      const at = m.index ?? 0
      const next = (text.slice(at + m[0].length).match(WORD_AFTER)?.[1] ?? '').toLowerCase()
      const prev = (text.slice(Math.max(0, at - 20), at).match(WORD_BEFORE)?.[1] ?? '').toLowerCase()
      return !KHACH_NEXT_OK.has(next) && !KHACH_PREV_OK.has(prev)
    })
    .map(m => ({ key: 'khách', line: lineAt(text, m.index ?? 0) }))
}

const PASSES_ERROR_ON =
  /\b(log|logger|LOG|LOGGER)\b|\.(error|warn|warning|severe|info|debug)\(|\bthrow\b|printStackTrace|\bfail\(|\.fail\(|\breject\(/

function silentCatches(text: string): Hit[] {
  const hits: Hit[] = []
  for (const m of text.matchAll(/catch\s*\(([^)]*)\)\s*\{/g)) {
    const open = (m.index ?? 0) + m[0].length
    let depth = 1
    let i = open
    while (i < text.length && depth > 0) {
      if (text[i] === '{') depth++
      else if (text[i] === '}') depth--
      i++
    }
    const body = text.slice(open, i - 1)
    const name = (m[1] ?? '').trim().split(/\s+/).pop() ?? ''
    const usesError = name !== '' && new RegExp(`\\b${name}\\b`).test(body)
    if (usesError || PASSES_ERROR_ON.test(body)) continue
    hits.push({
      key: `${m[0]}${body.replace(/\s+/g, ' ')}`,
      line: lineAt(text, m.index ?? 0),
    })
  }
  return hits
}

const RULES: Rule[] = [
  { message: 'viết "kiểm tra", không viết "kiểm X"', applies: isMarkdown, find: kiemShortcuts },
  { message: 'viết "khách hàng", không viết "khách"', applies: isMarkdown, find: khachShortcuts },
  { message: 'không dùng em dash, dùng "-"', applies: isMarkdown, find: matchLines(/—/g) },
  { message: 'không dùng "→", dùng "-->"', applies: isMarkdown, find: matchLines(/→/g) },
  {
    message: 'không tự thêm in đậm vào dev-analysis, quyền đó là của người dùng',
    applies: isDevAnalysis,
    find: matchLines(/\*\*[^*\n]+\*\*/g),
  },
  {
    message: 'catch phải log hoặc chuyển lỗi đi, không nuốt lỗi im lặng',
    applies: isJava,
    find: silentCatches,
  },
]

/**
 * Vi phạm mà `after` có thêm so với `before`. So theo số lần xuất hiện của
 * từng đoạn vi phạm, nên vi phạm sẵn có trong file không chặn một lần sửa
 * chỗ khác, kể cả khi dòng chứa nó bị sửa.
 */
export function check(path: string, before: string, after: string): Violation[] {
  const out: Violation[] = []
  const pre = before.normalize('NFC')
  const post = after.normalize('NFC')
  for (const rule of RULES) {
    if (!rule.applies(path)) continue
    const seen = new Map<string, number>()
    for (const hit of rule.find(pre)) seen.set(hit.key, (seen.get(hit.key) ?? 0) + 1)
    for (const hit of rule.find(post)) {
      const left = seen.get(hit.key) ?? 0
      if (left > 0) seen.set(hit.key, left - 1)
      else out.push({ message: rule.message, line: hit.line })
    }
  }
  return out
}

export function report(path: string, found: Violation[]): string {
  const lines = found.slice(0, 15).map(v => `- ${v.message}: ${v.line}`)
  if (found.length > 15) lines.push(`- ... và ${found.length - 15} chỗ khác`)
  return [
    `doc-guard: ${path} vi phạm quy tắc viết, sửa rồi ghi lại.`,
    ...lines,
    'Người dùng tắt tạm bằng /doc-guard off.',
  ].join('\n')
}
