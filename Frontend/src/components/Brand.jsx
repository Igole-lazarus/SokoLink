import { Link } from 'react-router-dom'

export function Brand({ light = false }) {
  return (
    <Link className={`brand${light ? ' brand-light' : ''}`} to="/" aria-label="SokoLink home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M7 10.5h18M7 16h18M7 21.5h11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="m20 20 3 3 5-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span>Soko<span className="brand-accent">Link</span></span>
    </Link>
  )
}

export function SokoLinkLogo({ className = 'sokolink-brand' }) {
  return (
    <Link
      to="/"
      className={className}
      aria-label="SokoLink home"
      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.65rem', textDecoration: 'none' }}
    >
      <svg width="38" height="38" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
        <rect x="34" y="13" width="53" height="53" rx="18" stroke="#FF6B00" strokeWidth="11" />
        <rect x="13" y="34" width="53" height="53" rx="18" stroke="#1A1A1A" strokeWidth="11" />
        <path d="M87 31V48C87 57.9411 78.9411 66 69 66H52" stroke="#FF6B00" strokeWidth="11" strokeLinecap="round" />
      </svg>
      <span className="sokolink-wordmark">Soko<span className="sokolink-wordmark-accent">Link</span></span>
    </Link>
  )
}

export function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M4.5 10h11m-4.5-4.5 4.5 4.5-4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
