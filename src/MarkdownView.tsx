import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const linkSchemes = new Set(['http:', 'https:', 'mailto:'])

function safeUrl(url: string, allowed: (parsed: URL) => boolean) {
  if (url.startsWith('/') && !url.startsWith('//')) return url
  try {
    const parsed = new URL(url)
    return allowed(parsed) ? url : ''
  } catch {
    return ''
  }
}

export default function MarkdownView({ source, resolveImage }: { source: string; resolveImage?: (url: string) => string }) {
  if (!source.trim()) return <p className="bp6-text-muted">Nothing to preview.</p>
  return <div className="admin-markdown">
    <Markdown
      remarkPlugins={[remarkGfm]}
      skipHtml
      urlTransform={(url, key) => key === 'src'
        ? safeUrl(url, parsed => parsed.protocol === 'https:')
        : safeUrl(url, parsed => linkSchemes.has(parsed.protocol))}
      components={{
        a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
        img: ({ src, alt }) => <img src={resolveImage && src ? resolveImage(src) : src} alt={alt ?? ''} loading="lazy" />,
      }}
    >{source}</Markdown>
  </div>
}
