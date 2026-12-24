import { useState } from 'react'
import { splitHtmlRemarks } from '@/lib/format'

/**
 * HTML remarks with preview/expand ("Weiterlesen …") mechanic (spec 3.6.3 / 7.5).
 * Splits on '<div>' blocks; more than 3 parts → show first two + toggle.
 */
export function HtmlRemarks({ html, className }: { html: string; className?: string }) {
  const { parts, needsPreview } = splitHtmlRemarks(html)
  const [expanded, setExpanded] = useState(false)

  if (!needsPreview) {
    return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />
  }

  if (expanded) {
    return (
      <div className={className}>
        <div dangerouslySetInnerHTML={{ __html: html }} />
        <button
          className="mt-1 text-xs text-primary hover:underline"
          onClick={() => setExpanded(false)}
        >
          Weniger anzeigen
        </button>
      </div>
    )
  }

  // preview: first two blocks re-joined (keep original opening)
  const preview = parts.slice(0, 2).join('<div>')
  return (
    <div className={className}>
      <div dangerouslySetInnerHTML={{ __html: preview }} />
      <button
        className="mt-1 text-xs text-primary hover:underline"
        onClick={() => setExpanded(true)}
      >
        Weiterlesen …
      </button>
    </div>
  )
}
