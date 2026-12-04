import { Link } from 'react-router-dom'

const reasons = [
  {
    icon: '⌕',
    iconClass: 'feature-icon-green',
    title: 'Scattered product discovery',
    description: 'Browse products from local businesses in one place instead of searching stall by stall.'
  },
  {
    icon: '↗',
    iconClass: 'feature-icon-yellow',
    title: 'Small sellers are hard to find',
    description: 'SokoLink gives local businesses a place to show their products to more nearby customers.'
  },
  {
    icon: '✳',
    iconClass: 'feature-icon-peach',
    title: 'Questions delay decisions',
    description: 'Buyers and sellers can connect directly to ask questions and clarify details before a sale.'
  },
  {
    icon: '✓',
    iconClass: 'feature-icon-green',
    title: 'It’s hard to know what to expect',
    description: 'Direct conversations help both sides set clear expectations before they agree to a deal.'
  },
  {
    icon: '↗',
    iconClass: 'feature-icon-yellow',
    title: 'Local sellers need more reach',
    description: 'Online product discovery helps sellers connect with customers beyond their immediate storefront.'
  },
  {
    icon: '✳',
    iconClass: 'feature-icon-peach',
    title: 'Local trade feels disconnected',
    description: 'Bring buyers and sellers in the community together to discover products and build relationships.'
  }
]

function PageLogo() {
  return (
    <Link className="why-page-logo" to="/" aria-label="SokoLink home">
      <svg width="38" height="38" viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <rect x="34" y="13" width="53" height="53" rx="18" stroke="#FF6B00" strokeWidth="11" />
        <rect x="13" y="34" width="53" height="53" rx="18" stroke="#1A1A1A" strokeWidth="11" />
        <path d="M87 31V48C87 57.9411 78.9411 66 69 66H52" stroke="#FF6B00" strokeWidth="11" strokeLinecap="round" />
      </svg>
      <span>Soko<span>Link</span></span>
    </Link>
  )
}

export default function WhySokoLink() {
  return (
    <main className="landing-page why-sokolink-page">
      <header className="site-header">
        <div className="header-inner">
          <PageLogo />
          <nav className="main-nav" aria-label="Main navigation">
            <Link to="/">Home</Link>
            <Link to="/#how-it-works">How it works</Link>
          </nav>
          <div className="header-actions">
            <Link className="text-button" to="/login">Log in</Link>
            <Link className="button button-small" to="/register">Create account</Link>
          </div>
        </div>
      </header>

      <section className="why-page-content">
        <div className="why-page-intro">
          <span className="section-kicker">Why SokoLink</span>
          <h1>Local commerce shouldn’t be difficult.</h1>
          <p>
            Buyers can struggle to find nearby products, while small sellers can struggle to reach customers.
            SokoLink brings local discovery and direct connections together in one marketplace.
          </p>
        </div>

        <div className="feature-grid why-page-grid">
          {reasons.map((reason, index) => (
            <article className="feature-card" key={reason.title}>
              <span className="feature-number">{String(index + 1).padStart(2, '0')}</span>
              <span className={`feature-icon ${reason.iconClass}`} aria-hidden="true">{reason.icon}</span>
              <h2>{reason.title}</h2>
              <p>{reason.description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <PageLogo />
        <span>© {new Date().getFullYear()} SokoLink. Better business, together.</span>
        <Link to="/">Back to home ↑</Link>
      </footer>
    </main>
  )
}
