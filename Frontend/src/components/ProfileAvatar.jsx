import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')
const PROFILE_URL = `${BACKEND_URL}/api/auth`
const BACKEND_ASSET_URL = import.meta.env.PROD ? '/backend' : BACKEND_URL

export default function ProfileAvatar({ user, role }) {
  const [photoUrl, setPhotoUrl] = useState(user?.profilePhotoUrl || '')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isPhotoViewerOpen, setIsPhotoViewerOpen] = useState(false)
  const photoInput = useRef(null)
  const photoViewButton = useRef(null)
  const photoViewerCloseButton = useRef(null)

  useEffect(() => {
    if (!isPhotoViewerOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    photoViewerCloseButton.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsPhotoViewerOpen(false)
        photoViewButton.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isPhotoViewerOpen])

  useEffect(() => {
    let isMounted = true
    const token = localStorage.getItem('jwt_token')

    axios.get(`${PROFILE_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) setPhotoUrl(response.data.user?.profilePhotoUrl || '')
    }).catch((error) => {
      if (isMounted) {
        setErrorMessage(error.response?.data?.message || 'Could not load your profile photo.')
      }
    })

    return () => { isMounted = false }
  }, [])

  async function handlePhotoChange(event) {
    const photo = event.target.files?.[0]
    if (!photo) return

    setErrorMessage('')
    setIsSaving(true)

    try {
      const formData = new FormData()
      formData.append('photo', photo)
      const token = localStorage.getItem('jwt_token')
      const response = await axios.post(`${PROFILE_URL}/profile-photo`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setPhotoUrl(response.data.profilePhotoUrl)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Could not update your profile photo.')
    } finally {
      setIsSaving(false)
      event.target.value = ''
    }
  }

  async function handleRemovePhoto() {
    setErrorMessage('')
    setIsSaving(true)

    try {
      const token = localStorage.getItem('jwt_token')
      await axios.delete(`${PROFILE_URL}/profile-photo`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setPhotoUrl('')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Could not remove your profile photo.')
    } finally {
      setIsSaving(false)
    }
  }

  const photoSrc = photoUrl ? `${BACKEND_ASSET_URL}${photoUrl}` : ''
  const initial = user?.name?.trim()?.[0]?.toUpperCase() || role[0].toUpperCase()

  return (
    <div className={`role-profile${role === 'admin' ? ' role-profile-admin' : ''}`}>
      <div className="role-account">
        <div className="role-account-avatar-wrap">
          {photoSrc
            ? <img className="role-account-avatar-photo" src={photoSrc} alt={`${user?.name || 'User'} profile`} />
            : <span className="role-account-avatar">{initial}</span>}
          <button
            className="role-account-photo-button"
            type="button"
            onClick={() => photoInput.current?.click()}
            disabled={isSaving}
            aria-label={photoUrl ? 'Change profile photo' : 'Add profile photo'}
            title={photoUrl ? 'Change profile photo' : 'Add profile photo'}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 6.5h3l1.2-2h5.6l1.2 2h3v9H3z" />
              <circle cx="10" cy="11" r="2.7" />
            </svg>
          </button>
          <input
            ref={photoInput}
            className="role-account-photo-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoChange}
            aria-label="Choose a profile photo"
          />
        </div>
        <div className="role-account-details">
          <strong>{user?.name || `${role[0].toUpperCase()}${role.slice(1)} account`}</strong>
          <small>{isSaving ? 'Updating account…' : `${role} account`}</small>
          {photoUrl && (
            <>
              <button
                ref={photoViewButton}
                className="role-account-view-photo"
                type="button"
                onClick={() => setIsPhotoViewerOpen(true)}
              >
                View photo
              </button>
              <button className="role-account-remove-photo" type="button" onClick={handleRemovePhoto} disabled={isSaving}>
                Remove photo
              </button>
            </>
          )}
          <Link
            className="role-account-edit-profile"
            to="/profile"
          >
            My Profile
          </Link>
        </div>
      </div>
      {errorMessage && <p className="role-profile-error" role="alert">{errorMessage}</p>}
      {isPhotoViewerOpen && photoSrc && (
        <div
          className="profile-photo-viewer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsPhotoViewerOpen(false)
              photoViewButton.current?.focus()
            }
          }}
        >
          <section
            className="profile-photo-viewer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-photo-viewer-title"
          >
            <header className="profile-photo-viewer-header">
              <h2 id="profile-photo-viewer-title">Profile photo</h2>
              <button
                ref={photoViewerCloseButton}
                className="profile-photo-viewer-close"
                type="button"
                aria-label="Close profile photo"
                onClick={() => {
                  setIsPhotoViewerOpen(false)
                  photoViewButton.current?.focus()
                }}
              >
                ×
              </button>
            </header>
            <img className="profile-photo-viewer-image" src={photoSrc} alt={`${user?.name || 'User'} profile`} />
          </section>
        </div>
      )}
    </div>
  )
}
