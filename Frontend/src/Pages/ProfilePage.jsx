import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { MARKETS } from '../constants/markets.js'
import './ProfilePage.css'

const PROFILE_URL = `${(import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')}/api/auth`
const dashboardPaths = {
  admin: '/admin/dashboard',
  seller: '/seller/dashboard',
  buyer: '/buyer/dashboard'
}

export default function ProfilePage() {
  const navigate = useNavigate()
  const [signedInUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user_data') || 'null')
    } catch (error) {
      console.error('Could not read the signed-in user:', error)
      return null
    }
  })
  const [profile, setProfile] = useState(signedInUser)
  const [name, setName] = useState(signedInUser?.name || '')
  const [email, setEmail] = useState(signedInUser?.pendingEmail || signedInUser?.email || '')
  const [market, setMarket] = useState(signedInUser?.sellerApplication?.market || '')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const dashboardPath = dashboardPaths[signedInUser?.role] || '/login'

  useEffect(() => {
    let isMounted = true
    const token = localStorage.getItem('jwt_token')

    axios.get(`${PROFILE_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) {
        const currentProfile = response.data.user
        setProfile(currentProfile)
        setName(currentProfile.name || '')
        setEmail(currentProfile.pendingEmail || currentProfile.email || '')
        setMarket(currentProfile.sellerApplication?.market || '')
      }
    }).catch((error) => {
      if (isMounted) {
        setErrorMessage(error.response?.data?.message || 'Could not load your profile.')
      }
    }).finally(() => {
      if (isMounted) setIsLoading(false)
    })

    return () => { isMounted = false }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setIsSaving(true)

    try {
      const token = localStorage.getItem('jwt_token')
      const profileChanges = {
        name: name.trim(),
        email: email.trim()
      }
      if (profile?.role === 'seller' && profile.sellerApplication?.status === 'approved') {
        profileChanges.market = market
      }

      const response = await axios.patch(`${PROFILE_URL}/profile`, profileChanges, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const updatedUser = response.data.user
      setProfile(updatedUser)
      setName(updatedUser.name)
      setEmail(updatedUser.pendingEmail || updatedUser.email)
      setMarket(updatedUser.sellerApplication?.market || '')

      let storageError = false
      try {
        const savedUser = JSON.parse(localStorage.getItem('user_data') || '{}')
        localStorage.setItem('user_data', JSON.stringify({ ...savedUser, ...updatedUser }))
      } catch (error) {
        storageError = true
        console.error('Could not refresh the saved profile:', error)
      }

      if (response.data.requiresEmailVerification) {
        navigate('/otp-verification', {
          state: { email: updatedUser.pendingEmail, purpose: 'email-change' }
        })
      } else {
        setSuccessMessage(storageError
          ? 'Your profile was saved, but the local account details could not be refreshed.'
          : response.data.message || 'Profile updated.')
      }
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Could not update your profile.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="profile-settings-page">
      <div className="profile-settings-shell">
        <header className="profile-settings-header">
          <Link className="profile-settings-back" to={dashboardPath}>← Back to dashboard</Link>
          <span>{profile?.role || signedInUser?.role || 'Account'} settings</span>
        </header>

        <section className="profile-settings-card">
          <span className="profile-settings-kicker">Account settings</span>
          <h1>My Profile</h1>
          <p className="profile-settings-description">Update the name and email address associated with your SokoLink account.</p>

          {isLoading
            ? <p className="profile-settings-loading">Loading your profile…</p>
            : (
              <form className="profile-settings-form" onSubmit={handleSubmit}>
                <label>
                  <span>Name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    required
                  />
                </label>
                <label>
                  <span>Email address</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </label>
                {profile?.role === 'seller' && profile.sellerApplication?.status === 'approved' && (
                  <label>
                    <span>Shop market</span>
                    <select value={market} onChange={(event) => setMarket(event.target.value)} required>
                      <option value="" disabled>Select a market</option>
                      {MARKETS.map((shopMarket) => (
                        <option key={shopMarket} value={shopMarket}>{shopMarket}</option>
                      ))}
                    </select>
                  </label>
                )}
                <p className="profile-settings-note">Changing your email requires verification with a code.</p>
                {profile?.pendingEmail && (
                  <p className="profile-settings-pending" role="status">
                    Verification is pending for {profile.pendingEmail}.
                  </p>
                )}
                {errorMessage && <p className="profile-settings-error" role="alert">{errorMessage}</p>}
                {successMessage && <p className="profile-settings-success" role="status">{successMessage}</p>}
                <div className="profile-settings-actions">
                  <Link to={dashboardPath}>Cancel</Link>
                  <button type="submit" disabled={isSaving}>
                    {isSaving ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            )}
        </section>
      </div>
    </main>
  )
}
