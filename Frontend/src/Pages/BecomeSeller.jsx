import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { SokoLinkLogo } from '../components/Brand.jsx'
import { MARKETS } from '../constants/markets.js'
import './BecomeSeller.css'

const API_URL = `${(import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')}/api/auth`
const emptyApplication = { shopName: '', block: '', zone: '', kakumaPart: '', market: '' }

function getProfileView(user) {
  const savedApplication = user?.sellerApplication
  const application = {
    shopName: savedApplication?.shopName || '',
    block: savedApplication?.block || '',
    zone: savedApplication?.zone || '',
    kakumaPart: savedApplication?.kakumaPart || '',
    market: savedApplication?.market || ''
  }

  if (savedApplication?.status === 'approved') return { phase: 'approved', application }
  if (user?.role !== 'buyer') {
    return { phase: 'account-role', role: user?.role, application }
  }
  if (savedApplication?.status === 'pending') return { phase: 'pending', application }
  return { phase: 'application', application }
}

export default function BecomeSeller() {
  const [phase, setPhase] = useState(() => localStorage.getItem('jwt_token') ? 'loading-profile' : 'account')
  const [mode, setMode] = useState('register')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [otp, setOtp] = useState('')
  const [application, setApplication] = useState(emptyApplication)
  const [accountRole, setAccountRole] = useState('')
  const [hasExistingAccount, setHasExistingAccount] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('jwt_token')
    if (!token) return undefined

    let isMounted = true
    axios.get(`${API_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (!isMounted) return
      const currentUser = response.data.user
      localStorage.setItem('user_data', JSON.stringify(currentUser))
      const profile = getProfileView(currentUser)
      setApplication(profile.application)
      setAccountRole(profile.role || '')
      setPhase(profile.phase)
    }).catch((error) => {
      if (!isMounted) return
      setErrorMessage(error.response?.data?.message || 'Could not load your account. Please try again.')
      setPhase('profile-error')
    })

    return () => { isMounted = false }
  }, [])

  function updateAuthField(event) {
    setAuthForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function updateApplicationField(event) {
    setApplication((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleAccountSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setInfoMessage('')
    setIsSubmitting(true)

    try {
      const path = mode === 'register' ? '/register' : '/login'
      const payload = {
        email: authForm.email.trim(),
        password: authForm.password,
        role: 'buyer'
      }
      if (mode === 'register') payload.name = authForm.name.trim()

      const response = await axios.post(`${API_URL}${path}`, payload, { withCredentials: true })
      setAuthForm((current) => ({ ...current, email: current.email.trim() }))
      setInfoMessage(response.data.message || 'A verification code has been sent to your email.')
      setPhase('verification')
    } catch (error) {
      const message = error.response?.data?.message || ''
      if (error.response?.status === 400 && /already exists/i.test(message)) {
        setMode('login')
        setHasExistingAccount(true)
        setAuthForm((current) => ({ ...current, email: current.email.trim() }))
        setInfoMessage('An account already exists for this email. Sign in as a buyer to continue your seller application.')
      } else {
        setErrorMessage(message || 'Could not continue. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleOtpSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      const response = await axios.post(`${API_URL}/verify-otp`, {
        email: authForm.email,
        otp
      }, { withCredentials: true })

      localStorage.setItem('jwt_token', response.data.token)
      localStorage.setItem('user_data', JSON.stringify(response.data.user))
      try {
        const profileResponse = await axios.get(`${API_URL}/me`, {
          headers: { Authorization: `Bearer ${response.data.token}` }
        })
        const profile = getProfileView(profileResponse.data.user)
        setApplication(profile.application)
        setAccountRole(profile.role || '')
        setPhase(profile.phase)
      } catch (error) {
        setErrorMessage(error.response?.data?.message || 'Your email is verified, but your account could not be loaded. Please retry.')
        setPhase('profile-error')
      }
    } catch (error) {
      setErrorMessage(error.response?.data?.message || error.response?.data?.error || 'Could not verify your account. Please check the code and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleApplicationSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setInfoMessage('')
    setIsSubmitting(true)

    try {
      const token = localStorage.getItem('jwt_token')
      const response = await axios.post(`${API_URL}/seller-application`, application, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setInfoMessage(response.data.message || 'Your application has been submitted for review.')
      setPhase('pending')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Could not submit your seller application.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function switchAccountMode(nextMode) {
    setMode(nextMode)
    setErrorMessage('')
    setInfoMessage('')
  }

  return (
    <main className="seller-onboarding-page">
      <header className="seller-onboarding-header">
        <SokoLinkLogo />
      </header>

      <div className="seller-onboarding-layout">
        <section className="seller-onboarding-intro">
          <span className="seller-onboarding-kicker">Grow with SokoLink</span>
          <h1>Bring your shop closer to your community.</h1>
          <p>
            Create an account or sign in, share your shop details and Kakuma location,
            and our team will review your application.
          </p>
          <ol className="seller-onboarding-steps">
            <li><span>01</span><div><strong>Create your account</strong><small>Verify your email address to continue.</small></div></li>
            <li><span>02</span><div><strong>Tell us about your shop</strong><small>Share your shop name, block, zone, and part of Kakuma.</small></div></li>
            <li><span>03</span><div><strong>Wait for review</strong><small>We’ll review your application before seller access is enabled.</small></div></li>
          </ol>
        </section>

        <section className="seller-onboarding-card" aria-live="polite">
          <span className="seller-onboarding-kicker">Seller application</span>
          <h2>
            {phase === 'account' && (mode === 'register' ? 'Create your account' : 'Sign in to continue')}
            {phase === 'verification' && 'Verify your email'}
            {phase === 'loading-profile' && 'Loading your account'}
            {phase === 'application' && 'Your shop details'}
            {phase === 'pending' && 'Application submitted'}
            {phase === 'approved' && 'Application approved'}
            {phase === 'account-role' && 'You already have a seller account'}
            {phase === 'profile-error' && 'Account could not be loaded'}
          </h2>

          {errorMessage && <p className="seller-form-message seller-form-error" role="alert">{errorMessage}</p>}
          {infoMessage && <p className="seller-form-message seller-form-success" role="status">{infoMessage}</p>}

          {phase === 'account' && (
            <>
              {hasExistingAccount
                ? <p className="seller-form-help">Sign in with your existing buyer account to continue.</p>
                : (
                  <div className="seller-mode-switch" aria-label="Choose account option">
                    <button className={mode === 'register' ? 'selected' : ''} type="button" onClick={() => switchAccountMode('register')}>Create account</button>
                    <button className={mode === 'login' ? 'selected' : ''} type="button" onClick={() => switchAccountMode('login')}>Sign in</button>
                  </div>
                )}
              <form className="seller-onboarding-form" onSubmit={handleAccountSubmit}>
                {mode === 'register' && (
                  <label>
                    <span>Full name</span>
                    <input autoComplete="name" name="name" value={authForm.name} onChange={updateAuthField} maxLength={80} required />
                  </label>
                )}
                <label>
                  <span>Email address</span>
                  <input autoComplete="email" name="email" type="email" value={authForm.email} onChange={updateAuthField} required />
                </label>
                <label>
                  <span>Password</span>
                  <input autoComplete={mode === 'register' ? 'new-password' : 'current-password'} name="password" type="password" value={authForm.password} onChange={updateAuthField} minLength={mode === 'register' ? 6 : undefined} required />
                </label>
                <button className="seller-form-submit" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Please wait…' : mode === 'register' ? 'Create account and continue' : 'Sign in and continue'}
                </button>
              </form>
            </>
          )}

          {phase === 'verification' && (
            <form className="seller-onboarding-form" onSubmit={handleOtpSubmit}>
              <p className="seller-form-help">Enter the 6-digit code sent to <strong>{authForm.email}</strong>.</p>
              <label>
                <span>Verification code</span>
                <input inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))} maxLength={6} required />
              </label>
              <button className="seller-form-submit" type="submit" disabled={isSubmitting || otp.length !== 6}>
                {isSubmitting ? 'Verifying…' : 'Verify and continue'}
              </button>
            </form>
          )}

          {phase === 'loading-profile' && <p className="seller-form-help">Checking your account…</p>}

          {phase === 'application' && (
            <form className="seller-onboarding-form" onSubmit={handleApplicationSubmit}>
              <p className="seller-form-help">Where can customers find your shop in Kakuma?</p>
              <label>
                <span>Shop name</span>
                <input name="shopName" value={application.shopName} onChange={updateApplicationField} maxLength={100} required />
              </label>
              <label>
                <span>Block</span>
                <input name="block" value={application.block} onChange={updateApplicationField} maxLength={100} required />
              </label>
              <label>
                <span>Zone</span>
                <input name="zone" value={application.zone} onChange={updateApplicationField} maxLength={100} required />
              </label>
              <label>
                <span>Which part of Kakuma?</span>
                <input name="kakumaPart" value={application.kakumaPart} onChange={updateApplicationField} maxLength={100} placeholder="For example, Kakuma 1" required />
              </label>
              <label>
                <span>Market</span>
                <select name="market" value={application.market} onChange={updateApplicationField} required>
                  <option value="" disabled>Select a market</option>
                  {MARKETS.map((market) => <option key={market} value={market}>{market}</option>)}
                </select>
              </label>
              <button className="seller-form-submit" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting…' : 'Submit seller application'}
              </button>
            </form>
          )}

          {phase === 'pending' && (
            <div className="seller-application-result">
              <p>Your application for <strong>{application.shopName}</strong> is awaiting review. Your account remains a buyer account until it is approved.</p>
              <p className="seller-form-help">{application.market} · {application.kakumaPart}, Block {application.block}, Zone {application.zone}</p>
              <Link to="/buyer/dashboard">Continue to buyer dashboard</Link>
            </div>
          )}

          {phase === 'approved' && (
            <div className="seller-application-result">
              <p>Your seller application has been approved.</p>
              <Link to="/seller/dashboard">Open seller dashboard</Link>
            </div>
          )}

          {phase === 'account-role' && (
            <div className="seller-application-result">
              <p>{accountRole === 'admin' ? 'This account has admin access.' : 'This account already has seller access.'}</p>
              {accountRole === 'seller' && <Link to="/seller/dashboard">Open seller dashboard</Link>}
            </div>
          )}

          {phase === 'profile-error' && (
            <div className="seller-application-result">
              <button className="seller-form-submit" type="button" onClick={() => window.location.reload()}>Retry</button>
              <button className="seller-text-button" type="button" onClick={() => {
                localStorage.removeItem('jwt_token')
                localStorage.removeItem('user_data')
                setErrorMessage('')
                setPhase('account')
              }}>Use another account</button>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
