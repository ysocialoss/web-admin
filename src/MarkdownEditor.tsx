import { Suspense, lazy, useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, DragEvent, KeyboardEvent } from 'react'
import { Button, ButtonGroup, Callout, Classes, FormGroup, Tab, Tabs } from '@blueprintjs/core'
import {
  continueList,
  escapeAlt,
  indentList,
  insertAt,
  insertLink,
  prefixLines,
  replaceFirst,
  toggleHeading,
  wrapSelection,
} from './markdownEdit'
import type { Selection } from './markdownEdit'

const MarkdownView = lazy(() => import('./MarkdownView'))

const maxImageBytes = 8 * 1024 * 1024
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

export default function MarkdownEditor({ id, label, value, onChange, maxLength, rows = 8, helperText, disabled, onUploadImage, resolveImage }: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  maxLength: number
  rows?: number
  helperText?: string
  disabled?: boolean
  onUploadImage?: (file: File) => Promise<string>
  resolveImage?: (url: string) => string
}) {
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [error, setError] = useState('')
  const [uploads, setUploads] = useState(0)
  const area = useRef<HTMLTextAreaElement>(null)
  const latest = useRef(value)
  const pending = useRef<{ start: number; end: number } | null>(null)
  useLayoutEffect(() => {
    latest.current = value
  })

  useLayoutEffect(() => {
    const target = pending.current
    if (!target || !area.current) return
    pending.current = null
    area.current.setSelectionRange(target.start, target.end)
  })

  function current(): Selection {
    const element = area.current
    return { text: latest.current, start: element?.selectionStart ?? latest.current.length, end: element?.selectionEnd ?? latest.current.length }
  }

  function apply(next: Selection) {
    if (next.text.length > maxLength) return
    pending.current = { start: next.start, end: next.end }
    latest.current = next.text
    onChange(next.text)
    area.current?.focus()
  }

  const bold = () => apply(wrapSelection(current(), '**', '**', 'bold text'))
  const italic = () => apply(wrapSelection(current(), '_', '_', 'italic text'))
  const code = () => apply(wrapSelection(current(), '`', '`', 'code'))
  const link = () => apply(insertLink(current()))
  const heading = () => apply(toggleHeading(current()))
  const quote = () => apply(prefixLines(current(), () => '> ', /^> ?/))
  const bullets = () => apply(prefixLines(current(), () => '- ', /^[-*+] (\[[ xX]\] )?/))
  const numbers = () => apply(prefixLines(current(), index => `${index + 1}. `, /^\d+\. /))
  const tasks = () => apply(prefixLines(current(), () => '- [ ] ', /^- \[[ xX]\] /))

  async function upload(files: File[]) {
    if (!onUploadImage) return
    setError('')
    for (const file of files) {
      if (!imageTypes.has(file.type)) { setError('Only JPEG, PNG, and WebP images can be added.'); continue }
      if (file.size > maxImageBytes) { setError('Choose an image no larger than 8 MB.'); continue }
      const alt = escapeAlt(file.name)
      const placeholder = `![Uploading ${alt}...]()`
      apply(insertAt(current(), placeholder))
      setUploads(count => count + 1)
      try {
        const url = await onUploadImage(file)
        onChange(replaceFirst(latest.current, placeholder, `![${alt}](${url})`))
      } catch (cause) {
        onChange(replaceFirst(latest.current, placeholder, ''))
        setError(cause instanceof Error ? cause.message : 'Could not upload the image.')
      } finally {
        setUploads(count => count - 1)
      }
    }
  }

  function imagesIn(list: DataTransfer | null) {
    return Array.from(list?.files ?? []).filter(file => file.type.startsWith('image/'))
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = imagesIn(event.clipboardData)
    if (!files.length || !onUploadImage) return
    event.preventDefault()
    void upload(files)
  }

  function onDrop(event: DragEvent<HTMLTextAreaElement>) {
    const files = imagesIn(event.dataTransfer)
    if (!files.length || !onUploadImage) return
    event.preventDefault()
    void upload(files)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const modifier = event.ctrlKey || event.metaKey
    if (modifier && !event.shiftKey && !event.altKey) {
      const key = event.key.toLowerCase()
      if (key === 'b') { event.preventDefault(); bold(); return }
      if (key === 'i') { event.preventDefault(); italic(); return }
      if (key === 'k') { event.preventDefault(); link(); return }
    }
    if (event.key === 'Enter' && !event.shiftKey && !modifier && !event.altKey) {
      const next = continueList(current())
      if (next) { event.preventDefault(); apply(next) }
      return
    }
    if (event.key === 'Tab' && !modifier && !event.altKey) {
      const next = indentList(current(), event.shiftKey)
      if (next) { event.preventDefault(); apply(next) }
    }
  }

  return <FormGroup label={label} labelFor={id} helperText={helperText}>
    <Tabs id={`${id}-tabs`} selectedTabId={tab} onChange={next => setTab(next as 'write' | 'preview')} renderActiveTabPanelOnly
      className="admin-markdown-editor">
      <Tab id="write" title="Write" panel={<>
        {!disabled && <ButtonGroup variant="minimal" className="admin-markdown-toolbar" aria-label={`${label} formatting`}>
          <Button icon="header" aria-label="Heading" title="Heading" onClick={heading} />
          <Button icon="bold" aria-label="Bold" title="Bold (Ctrl+B)" onClick={bold} />
          <Button icon="italic" aria-label="Italic" title="Italic (Ctrl+I)" onClick={italic} />
          <Button icon="citation" aria-label="Quote" title="Quote" onClick={quote} />
          <Button icon="code" aria-label="Code" title="Code" onClick={code} />
          <Button icon="link" aria-label="Link" title="Link (Ctrl+K)" onClick={link} />
          <Button icon="list" aria-label="Bulleted list" title="Bulleted list" onClick={bullets} />
          <Button icon="numbered-list" aria-label="Numbered list" title="Numbered list" onClick={numbers} />
          <Button icon="tick" aria-label="Task list" title="Task list" onClick={tasks} />
        </ButtonGroup>}
        <textarea id={id} ref={area} className={`${Classes.INPUT} ${Classes.FILL} admin-markdown-input`} rows={rows}
          value={value} disabled={disabled} maxLength={maxLength}
          onChange={event => onChange(event.currentTarget.value)}
          onKeyDown={onKeyDown} onPaste={onPaste} onDrop={onDrop}
          onDragOver={event => { if (onUploadImage) event.preventDefault() }} />
      </>} />
      <Tab id="preview" title="Preview" panel={<div className="admin-markdown-preview">
        <Suspense fallback={<p className={Classes.TEXT_MUTED}>Loading preview...</p>}>
          <MarkdownView source={value} resolveImage={resolveImage} />
        </Suspense>
      </div>} />
    </Tabs>
    <div className={`${Classes.TEXT_MUTED} admin-markdown-footer`}>
      <span>Markdown is supported.{onUploadImage ? ' Paste or drop an image to upload it.' : ''}{uploads > 0 ? ' Uploading...' : ''}</span>
      <span>{value.length}/{maxLength}</span>
    </div>
    {error && <Callout intent="danger" role="alert">{error}</Callout>}
  </FormGroup>
}
