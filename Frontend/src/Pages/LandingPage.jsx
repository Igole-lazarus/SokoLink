import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowIcon } from '../components/Brand.jsx'

// Inline SokoLink Custom Brand Logo Component utilizing the official SVGs
function SokoLinkLogo({ className = "sokolink-brand" }) {
  return (
    <Link to="/" className={className} aria-label="SokoLink home" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.65rem', textDecoration: 'none' }}>
      {/* SokoLink Interlocking Rounded-Square Link Mark SVG */}
      <svg width="38" height="38" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
        {/* Top-right orange rounded square */}
        <rect x="34" y="13" width="53" height="53" rx="18" stroke="#FF6B00" strokeWidth="11" />
        {/* Bottom-left dark charcoal rounded square */}
        <rect x="13" y="34" width="53" height="53" rx="18" stroke="#1A1A1A" strokeWidth="11" />
        {/* Right vertical segment of orange square re-drawn on top for true interlocking overlap */}
        <path d="M87 31V48C87 57.9411 78.9411 66 69 66H52" stroke="#FF6B00" strokeWidth="11" strokeLinecap="round" />
      </svg>

      {/* SokoLink Wordmark SVG */}
      <svg width="110" height="28" viewBox="0 0 420 110" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ height: '24px', width: 'auto' }}>
        <path d="M68.5 22C56.9 22 47.9 25.8 41.5 33.4C35.1 41 31.9 50.9 31.9 63.1C31.9 75.2 35.1 85.1 41.5 92.7C47.9 100.2 56.9 104 68.5 104C78.3 104 86.3 101.5 92.5 96.5C98.7 91.5 102.5 84.7 103.9 76.1H84.3C83.5 81.1 80.9 84.8 76.5 87.2C72.1 89.6 66.8 90.8 60.6 90.8C53.6 90.8 48.2 88.7 44.4 84.5C40.6 80.3 38.7 73.8 38.7 65.1V63.1C38.7 54.4 40.6 47.9 44.4 43.7C48.2 39.5 53.6 37.4 60.6 37.4C66.8 37.4 72.1 38.6 76.5 41C80.9 43.4 83.5 47.1 84.3 52.1H103.9C102.5 43.5 98.7 36.7 92.5 31.7C86.3 26.7 78.3 22 68.5 22ZM130.6 22C122.2 22 115.5 24.3 110.5 28.9C115.5 33.5 110.5 38.1 110.5 44.9C110.5 53.5 113.6 60.1 119.8 64.7C126 69.3 133.8 71.6 143.2 71.6C147.2 71.6 150.9 71.1 154.3 70.1V74.9C154.3 81.5 152.1 86.6 147.7 90.2C143.3 93.8 137.4 95.6 130 95.6C124.6 95.6 119.3 94.7 113.8 92.9C108.3 91.1 103.1 88.5 98.1 85.1V100.3C103.3 102.7 109.1 104.5 115.5 105.7C121.9 106.9 128.2 107.5 134.4 107.5C146.4 107.5 155.6 104.5 162 98.5C168.4 92.5 171.6 83.8 171.6 72.4V39.2H156.4V46.6H155.4C152.8 41.6 148.8 37.6 143.4 34.6C138 31.6 132.3 30.1 126.4 30.1C130.6 30.1 133.5 27.6 133.6 22H130.6ZM133.6 57.6C128.6 57.6 124.5 56.1 121.3 53.1C118.1 50.1 116.5 46.2 116.5 41.4C116.5 36.6 118.1 32.7 121.3 29.7C124.5 26.7 128.6 25.2 133.6 25.2C138.6 25.2 142.7 26.7 145.9 29.7C149.1 32.7 150.7 36.6 150.7 41.4C150.7 46.2 149.1 50.1 145.9 53.1C142.7 56.1 138.6 57.6 133.6 57.6ZM194.5 10.4H178.5V104H194.5V10.4ZM235.3 104V96.6H234.3C231.7 101.6 227.7 105.6 222.3 108.6C216.9 111.6 211.2 113.1 205.3 113.1C199.5 113.1 194.3 111.7 189.7 108.9C185.1 106.1 181.6 102.1 179.2 96.9C176.8 91.7 175.6 85.7 175.6 78.9V39.2H191.6V73.4C191.6 80.2 193.4 85.5 197 89.3C200.6 93.1 205.4 95 211.4 95C216.4 95 220.9 93.6 224.9 90.8C228.9 88 231.9 84.1 233.9 79.1V39.2H249.9V104H235.3ZM302.2 39.2H287.2V46.6H286.2C283.6 41.6 279.6 37.6 274.2 34.6C268.8 31.6 263.1 30.1 257.2 30.1C248.8 30.1 242.1 32.4 237.1 37C232.1 41.6 229.6 47.9 229.6 55.9V104H245.6V62.4C245.6 56.6 247.2 52.2 250.4 49.2C253.6 46.2 257.6 44.7 262.4 44.7C267.4 44.7 271.5 46.2 274.7 49.2C277.9 52.2 279.5 56.6 279.5 62.4V104H295.5V62.4C295.5 56.6 297.1 52.2 300.3 49.2C303.5 46.2 307.5 44.7 312.3 44.7C317.3 44.7 321.4 46.2 324.6 49.2C327.8 52.2 329.4 56.6 329.4 62.4V104H345.4V55.9C345.4 47.9 342.9 41.6 337.9 37C332.9 32.4 326.2 30.1 317.8 30.1C311.9 30.1 306.2 31.6 300.8 34.6C295.4 37.6 291.4 41.6 288.8 46.6H287.2V39.2H302.2ZM377.1 22C384.1 22 389.7 24.2 393.9 28.6C398.1 33 400.2 39.1 400.2 46.9V54.3H384.2V48.1C384.2 44.1 383.1 41.1 380.9 39.1C378.7 37.1 375.9 36.1 372.5 36.1C368.7 36.1 365.6 37.4 363.2 40C360.8 42.6 359.6 46.1 359.6 50.5C359.6 54.9 360.8 58.4 363.2 61C365.6 63.6 368.7 64.9 372.5 64.9H384.2C391.4 64.9 397.1 66.8 401.3 70.6C405.5 74.4 407.6 79.6 407.6 86.2C407.6 93.6 405 99.4 399.8 103.6C394.6 107.8 387.8 109.9 379.4 109.9C371.4 109.9 364.8 107.8 359.6 103.6C354.4 99.4 351.8 93.6 351.8 86.2V79.4H367.8V84.9C367.8 89.1 369 92.2 371.4 94.2C373.8 96.2 376.8 97.2 380.4 97.2C384.2 97.2 387.3 95.9 389.7 93.3C392.1 90.7 393.3 87.2 393.3 82.8C393.3 78.4 392.1 74.9 389.7 72.3C387.3 69.7 384.2 68.4 380.4 68.4H368.7C361.5 68.4 355.8 66.5 351.6 62.7C347.4 58.9 345.3 53.7 345.3 47.1C345.3 39.7 347.9 33.9 353.1 29.7C358.3 25.5 365.1 22 377.1 22Z" fill="#1A1A1A"/>
      </svg>
      <span className="sokolink-wordmark">Soko<span className="sokolink-wordmark-accent">Link</span></span>
    </Link>
  )
}

export default function LandingPage({ onOpenChat }) {
  const [staffName, setStaffName] = useState(() => localStorage.getItem('sokolink_staff_name'))

  function signOut() {
    localStorage.removeItem('sokolink_token')
    localStorage.removeItem('sokolink_staff_name')
    setStaffName(null)
  }

  return (
    <main id="top" className="landing-page">
      <header className="site-header">
        <div className="header-inner">
          <SokoLinkLogo />
          <nav className="main-nav" aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <Link to="/why-sokolink">Why SokoLink</Link>
          </nav>
          <div className="header-actions">
            {staffName ? (
              <>
                <span className="welcome-label">Hi, {staffName}</span>
                <button className="text-button" type="button" onClick={signOut}>Sign out</button>
              </>
            ) : (
              <>
                <Link className="text-button" to="/login">Log in</Link>
                <Link className="button button-small" to="/register">Create account</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="landing-hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> A marketplace that moves with you</div>
          <h1>Good business<br />starts <span>together.</span></h1>
          <p className="hero-description">
            Meet the people behind the products. SokoLink brings buyers and sellers closer, helping local businesses show up, connect faster, and grow with confidence.
          </p>
          <div className="hero-actions">
            <Link className="button" to="/register">Get started <ArrowIcon /></Link>
            <a className="learn-link" href="#how-it-works">See how it works <span aria-hidden="true">↓</span></a>
            <button className="learn-link chat-hero-link" type="button" onClick={onOpenChat}>
              Chat with us <span aria-hidden="true">↗</span>
            </button>
          </div>
          <div className="hero-proof">
            <div className="proof-pill"><strong>12k+</strong> trusted sellers</div>
            <div className="proof-pill"><strong>4.9/5</strong> buyer rating</div>
          </div>
          <div className="hero-note">
            <span className="avatar-stack" aria-hidden="true"><i>A</i><i>M</i><i>K</i></span>
            <span>Connecting local businesses, one link at a time</span>
          </div>
        </div>

        <div className="market-visual" aria-label="Illustration of connected local markets">
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />
          <div className="visual-sun" />

          <div className="dashboard-panel">
            <div className="panel-row">
              <span className="panel-tag">Marketplace</span>
              <span className="live-indicator">Live now</span>
            </div>
            <div className="sales-chart" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="mini-cards">
              <div className="mini-card">
                <span>Orders</span>
                <strong>240</strong>
              </div>
              <div className="mini-card">
                <span>Revenue</span>
                <strong>$8.4k</strong>
              </div>
              <div className="mini-card">
                <span>Reach</span>
                <strong>92%</strong>
              </div>
            </div>
          </div>

          <div className="floating-card card-one">
            <span className="floating-card-icon">↗</span>
            <div>
              <strong>+38%</strong>
              <small>This month</small>
            </div>
          </div>

          <div className="floating-card card-two">
            <span className="floating-card-icon">✓</span>
            <div>
              <strong>Trusted</strong>
              <small>Local sellers</small>
            </div>
          </div>
        </div>
      </section>

      <section className="trust-strip" aria-label="SokoLink values">
        <span>Built for real businesses</span>
        <div><i className="trust-icon">◎</i> People first</div>
        <div><i className="trust-icon">⌁</i> Simple connections</div>
        <div><i className="trust-icon">✳</i> Local growth</div>
      </section>

      <section className="features-section" id="how-it-works">
        <div className="section-intro">
          <span className="section-kicker">How it works</span>
          <h2>Start with a simple connection.</h2>
          <p>Find local products, connect with the people behind them, and make business happen in a few simple steps.</p>
        </div>
        <div className="feature-grid">
          <article className="feature-card">
            <span className="feature-number">01</span>
            <span className="feature-icon feature-icon-green">⌕</span>
            <h3>Discover</h3>
            <p>Browse products from local businesses and find options that fit what you need.</p>
          </article>
          <article className="feature-card">
            <span className="feature-number">02</span>
            <span className="feature-icon feature-icon-yellow">↗</span>
            <h3>Connect</h3>
            <p>Talk directly with buyers or sellers to ask questions and clarify details.</p>
          </article>
          <article className="feature-card">
            <span className="feature-number">03</span>
            <span className="feature-icon feature-icon-peach">✳</span>
            <h3>Grow together</h3>
            <p>Build local business relationships and make connections that support growth.</p>
          </article>
        </div>
      </section>

      <section className="market-overview" aria-label="SokoLink growth highlights">
        <div className="overview-card">
          <div className="overview-header">
            <span>Marketplace overview</span>
            <span>Weekly growth</span>
          </div>
          <div className="overview-list">
            <div className="overview-item">
              <div className="overview-item-badge">◎</div>
              <div>
                <strong>Fresh inventory</strong>
                <span>New listings added today</span>
              </div>
              <div className="overview-value">+126</div>
            </div>
            <div className="overview-item">
              <div className="overview-item-badge">✦</div>
              <div>
                <strong>Customer finds</strong>
                <span>Matches from local demand</span>
              </div>
              <div className="overview-value">+84%</div>
            </div>
            <div className="overview-item">
              <div className="overview-item-badge">↗</div>
              <div>
                <strong>Business engagement</strong>
                <span>Seller conversations this week</span>
              </div>
              <div className="overview-value">+32%</div>
            </div>
          </div>
        </div>

        <div className="overview-card accent-card">
          <div className="overview-header">
            <span>Momentum</span>
            <span>Now</span>
          </div>
          <strong>+24%</strong>
          <p>More people are buying and selling locally with smarter discovery, faster trust signals, and stronger community support.</p>
        </div>
      </section>

      <footer className="site-footer">
        <SokoLinkLogo />
        <span>© {new Date().getFullYear()} SokoLink. Better business, together.</span>
        <a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Back to top ↑</a>
      </footer>
    </main>
  )
}