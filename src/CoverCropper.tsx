import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Button, Classes, Dialog, DialogBody, DialogFooter, Slider, Spinner } from '@blueprintjs/core'

type View = { zoom: number, x: number, y: number }

type Spec = { key: 'wide' | 'square', label: string, hint: string, ratio: number, width: number, outWidth: number }

const specs: Spec[] = [
  { key: 'wide', label: 'Events list', hint: 'Wide card on the events page.', ratio: 5 / 2, width: 400, outWidth: 1500 },
  { key: 'square', label: 'Link card', hint: 'Square next to links in posts.', ratio: 1, width: 240, outWidth: 800 },
]

type Size = { width: number, height: number }

function limits(natural: Size, frame: Size, zoom: number) {
  const base = Math.max(frame.width / natural.width, frame.height / natural.height)
  const scale = base * zoom
  return { scale, minX: frame.width - natural.width * scale, minY: frame.height - natural.height * scale }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function initial(natural: Size, frame: Size): View {
  const { scale } = limits(natural, frame, 1)
  return { zoom: 1, x: (frame.width - natural.width * scale) / 2, y: (frame.height - natural.height * scale) / 2 }
}

function CropFrame({ spec, url, natural, view, onView }: {
  spec: Spec
  url: string
  natural: Size
  view: View
  onView: (view: View) => void
}) {
  const frame = { width: spec.width, height: spec.width / spec.ratio }
  const { scale, minX, minY } = limits(natural, frame, view.zoom)
  const drag = useRef<{ x: number, y: number, view: View } | null>(null)

  function down(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, view }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start) return
    onView({
      zoom: view.zoom,
      x: clamp(start.view.x + event.clientX - start.x, minX, 0),
      y: clamp(start.view.y + event.clientY - start.y, minY, 0),
    })
  }

  function setZoom(zoom: number) {
    const next = limits(natural, frame, zoom)
    const cx = (frame.width / 2 - view.x) / scale
    const cy = (frame.height / 2 - view.y) / scale
    onView({
      zoom,
      x: clamp(frame.width / 2 - cx * next.scale, next.minX, 0),
      y: clamp(frame.height / 2 - cy * next.scale, next.minY, 0),
    })
  }

  return <div className="admin-cropper-block">
    <div className="admin-cropper-title"><strong>{spec.label}</strong> <span className={Classes.TEXT_MUTED}>{spec.hint}</span></div>
    <div className="admin-cropper-frame" style={{ width: frame.width, height: frame.height }}
      onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
      <img src={url} alt="" draggable={false}
        style={{ width: natural.width * scale, height: natural.height * scale, transform: `translate(${view.x}px, ${view.y}px)` }} />
    </div>
    <div className="admin-cropper-zoom">
      <Slider min={1} max={4} stepSize={0.01} labelRenderer={false} value={view.zoom} onChange={setZoom} />
    </div>
  </div>
}

async function render(image: HTMLImageElement, natural: Size, spec: Spec, view: View, name: string) {
  const frame = { width: spec.width, height: spec.width / spec.ratio }
  const { scale } = limits(natural, frame, view.zoom)
  const canvas = document.createElement('canvas')
  canvas.width = spec.outWidth
  canvas.height = Math.round(spec.outWidth / spec.ratio)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not crop the image.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, -view.x / scale, -view.y / scale, frame.width / scale, frame.height / scale, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.9))
  if (!blob) throw new Error('Could not crop the image.')
  return new File([blob], name, { type: 'image/webp' })
}

export default function CoverCropper({ file, url, onCancel, onApply }: {
  file: File
  url: string
  onCancel: () => void
  onApply: (wide: File, square: File) => Promise<void>
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [views, setViews] = useState<Record<Spec['key'], View> | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = new Image()
    element.onload = () => {
      const natural = { width: element.naturalWidth, height: element.naturalHeight }
      setViews({
        wide: initial(natural, { width: specs[0].width, height: specs[0].width / specs[0].ratio }),
        square: initial(natural, { width: specs[1].width, height: specs[1].width / specs[1].ratio }),
      })
      setImage(element)
    }
    element.onerror = () => setError('This file could not be read as an image.')
    element.src = url
  }, [url])

  async function apply() {
    if (!image || !views) return
    setBusy(true)
    setError('')
    try {
      const natural = { width: image.naturalWidth, height: image.naturalHeight }
      const base = file.name.replace(/\.[^.]+$/, '') || 'cover'
      const wide = await render(image, natural, specs[0], views.wide, base + '-wide.webp')
      const square = await render(image, natural, specs[1], views.square, base + '-square.webp')
      await onApply(wide, square)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not crop the image.')
      setBusy(false)
    }
  }

  const natural = image ? { width: image.naturalWidth, height: image.naturalHeight } : null

  return <Dialog isOpen title="Crop the cover image" onClose={busy ? undefined : onCancel} className="admin-cropper">
    <DialogBody>
      {!image || !natural || !views
        ? (error ? <p role="alert">{error}</p> : <Spinner size={32} />)
        : <>
          <p className={Classes.TEXT_MUTED}>Drag each preview to position the image and use the slider to zoom. Each crop is saved separately.</p>
          <div className="admin-cropper-grid">
            {specs.map(spec => <CropFrame key={spec.key} spec={spec} url={url} natural={natural} view={views[spec.key]}
              onView={view => setViews(current => current && { ...current, [spec.key]: view })} />)}
          </div>
          {error && <p role="alert" className="admin-cropper-error">{error}</p>}
        </>}
    </DialogBody>
    <DialogFooter actions={<>
      <Button text="Cancel" onClick={onCancel} disabled={busy} />
      <Button intent="primary" text="Use this crop" onClick={() => void apply()} loading={busy} disabled={!image} />
    </>} />
  </Dialog>
}
