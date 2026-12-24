import { useState } from 'react'
import { splitHtmlRemarks, hoistInfoRight } from '@/lib/format'
import { cn } from '@/lib/utils'

/**
 * HTML remarks with preview/expand ("Weiterlesen …") mechanic (spec 3.6.3 / 7.5).
 * Splits on '<div>' blocks; more than 3 parts → show first two + toggle.
 *
 * The backend delivers remarks in its infoLeft (text) / infoRight (image)
 * convention AND ships a project stylesheet (`ressource/style/kundenportal`,
 * loaded by ProjectProvider like production does) that lays them out. The
 * additive patch injected next to it (project.tsx) improves on production:
 * stacked below 830px; above, the image floats right and the text runs full
 * width, wrapping around it. This component only contains the floats and
 * keeps injected headings readable (preflight flattens h1/h2).
 */
export function HtmlRemarks({ html, className }: { html: string; className?: string }) {
  const [expanded, setExpanded] = useState(false)
  // image block must precede the text in the DOM, or the float can't rise
  const { html: ordered, hoisted } = hoistInfoRight(html)
  const { parts, needsPreview } = splitHtmlRemarks(ordered)
  const wrap = cn(
    // contain the stylesheet's floats so following content is not affected
    'flow-root',
    // if hoisted, restore the mobile reading order (text first, then image) —
    // the desktop float only applies from the backend's 830px breakpoint
    hoisted &&
      'max-[829.98px]:flex max-[829.98px]:flex-col max-[829.98px]:[&_#infoLeft]:order-1 max-[829.98px]:[&_#infoRight]:order-2',
    // image safety: never overflow, never distort
    '[&_img]:max-w-full [&_img]:h-auto',
    // injected headings read as titles
    '[&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold',
    className
  )

  if (!needsPreview) {
    return <div className={wrap} dangerouslySetInnerHTML={{ __html: ordered }} />
  }

  if (expanded) {
    return (
      <div className={wrap}>
        <div dangerouslySetInnerHTML={{ __html: ordered }} />
        <button
          className="mt-1 text-xs text-primary hover:underline"
          onClick={() => setExpanded(false)}
        >
          Weniger anzeigen
        </button>
      </div>
    )
  }

  // preview: first blocks re-joined (keep original opening). When hoisted,
  // the image block comes first in the DOM — include it plus the first text
  // block, so the preview never degrades to a lone image.
  const preview = parts.slice(0, hoisted ? 3 : 2).join('<div>')
  return (
    <div className={wrap}>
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
