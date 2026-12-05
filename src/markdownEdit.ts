export type Selection = { text: string; start: number; end: number }

const lineStart = (text: string, index: number) => text.lastIndexOf('\n', index - 1) + 1

const lineEnd = (text: string, index: number) => {
  const found = text.indexOf('\n', index)
  return found === -1 ? text.length : found
}

export function wrapSelection(value: Selection, before: string, after: string, placeholder: string): Selection {
  const { text, start, end } = value
  const selected = text.slice(start, end)
  const wrapped = text.slice(start - before.length, start) === before && text.slice(end, end + after.length) === after
  if (wrapped) {
    return {
      text: text.slice(0, start - before.length) + selected + text.slice(end + after.length),
      start: start - before.length,
      end: end - before.length,
    }
  }
  const inner = selected || placeholder
  const next = text.slice(0, start) + before + inner + after + text.slice(end)
  return { text: next, start: start + before.length, end: start + before.length + inner.length }
}

export function prefixLines(value: Selection, prefix: (index: number) => string, matcher: RegExp): Selection {
  const { text, start, end } = value
  const from = lineStart(text, start)
  const to = lineEnd(text, end)
  const lines = text.slice(from, to).split('\n')
  const allPrefixed = lines.every(line => matcher.test(line))
  const next = lines.map((line, index) => allPrefixed ? line.replace(matcher, '') : prefix(index) + line.replace(matcher, ''))
  const joined = next.join('\n')
  return { text: text.slice(0, from) + joined + text.slice(to), start: from, end: from + joined.length }
}

export function toggleHeading(value: Selection): Selection {
  const { text, start, end } = value
  const from = lineStart(text, start)
  const to = lineEnd(text, start)
  const line = text.slice(from, to)
  const match = /^(#{1,3}) /.exec(line)
  const next = !match ? '### ' + line : match[1].length === 3 ? line.slice(4) : '#'.repeat(match[1].length + 1) + line.slice(match[1].length)
  return { text: text.slice(0, from) + next + text.slice(to), start: Math.min(start, from + next.length), end: Math.min(Math.max(end, from), from + next.length) }
}

export function insertLink(value: Selection): Selection {
  const { text, start, end } = value
  const selected = text.slice(start, end)
  if (/^https?:\/\//.test(selected)) {
    const next = text.slice(0, start) + '[text](' + selected + ')' + text.slice(end)
    return { text: next, start: start + 1, end: start + 5 }
  }
  const label = selected || 'text'
  const next = text.slice(0, start) + '[' + label + '](url)' + text.slice(end)
  const urlStart = start + label.length + 3
  return { text: next, start: urlStart, end: urlStart + 3 }
}

export const bulletPattern = /^(\s*)([-*+]|\d+\.)( \[[ xX]\])? /

export function continueList(value: Selection): Selection | null {
  const { text, start, end } = value
  if (start !== end) return null
  const from = lineStart(text, start)
  const line = text.slice(from, start)
  const match = bulletPattern.exec(line)
  if (!match) return null
  if (line.length === match[0].length) {
    return { text: text.slice(0, from) + text.slice(start), start: from, end: from }
  }
  const marker = /\d+\./.test(match[2]) ? `${parseInt(match[2], 10) + 1}.` : match[2]
  const task = match[3] ? ' [ ]' : ''
  const insert = `\n${match[1]}${marker}${task} `
  const next = text.slice(0, start) + insert + text.slice(end)
  return { text: next, start: start + insert.length, end: start + insert.length }
}

export function indentList(value: Selection, outdent: boolean): Selection | null {
  const { text, start, end } = value
  const from = lineStart(text, start)
  const to = lineEnd(text, end)
  const lines = text.slice(from, to).split('\n')
  if (!lines.every(line => bulletPattern.test(line))) return null
  const next = lines.map(line => outdent ? line.replace(/^ {1,2}/, '') : '  ' + line)
  const joined = next.join('\n')
  const delta = joined.length - (to - from)
  return { text: text.slice(0, from) + joined + text.slice(to), start: Math.max(from, start + (outdent ? Math.max(delta, -2) : 2)), end: end + delta }
}

export function insertAt(value: Selection, insert: string): Selection {
  const { text, start, end } = value
  return { text: text.slice(0, start) + insert + text.slice(end), start: start + insert.length, end: start + insert.length }
}

export function replaceFirst(text: string, search: string, replacement: string) {
  const index = text.indexOf(search)
  return index === -1 ? text : text.slice(0, index) + replacement + text.slice(index + search.length)
}

export function escapeAlt(name: string) {
  return name.replace(/\.[^.]+$/, '').replace(/[[\]()\\]/g, '').slice(0, 80) || 'image'
}
