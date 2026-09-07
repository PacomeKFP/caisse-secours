import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

interface SettingSectionProps {
  icon: ReactNode
  tint: string
  color: string
  title: string
  hint: string
  expanded: boolean
  onToggle: () => void
  children: ReactNode
}

export default function SettingSection({ icon, tint, color, title, hint, expanded, onToggle, children }: SettingSectionProps) {
  return (
    <div className="card accordion" style={{ cursor: 'default' }}>
      <button
        type="button"
        className="accordion-head"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="accordion-title">
          <span className="soft-check" style={{ background: tint, color }} aria-hidden>{icon}</span>
          {title}
        </span>
        <ChevronDown size={20} aria-hidden className={`accordion-chevron${expanded ? ' open' : ''}`} />
      </button>
      {expanded && (
        <div className="accordion-body">
          <p className="helper">{hint}</p>
          {children}
        </div>
      )}
    </div>
  )
}
