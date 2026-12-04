import { useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowIcon, Brand } from './Brand.jsx'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

export default function AuthForm({ mode }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setIsSubmitting(true)

    try {
      if (isRegister) {
        await axios.post(`${API_URL}/api/auth/register`, {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        })
        setSuccess('Your account is ready. Log in to continue.')
        setForm({ name: '', email: '', password: '' })
      } else {
        const { data } = await axios.post(`${API_URL}/api/auth/login`, {
          email: form.email.trim(),
          password: form.password,
        })
        localStorage.setItem('sokolink_token', data.token)
        localStorage.setItem('sokolink_staff_name', data.staff.name)
        const destination = data.staff.role?.trim().toLowerCase() === 'admin' ? '/admin' : '/'
        navigate(destination, { replace: true })
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'We could not complete your request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <aside className="auth-aside">
        <Brand light />
        <div className="auth-aside-copy">
          <span className="section-kicker">Better business, together</span>
          <h2>{isRegister ? 'Your next chapter starts here.' : 'Good to have you back.'}</h2>
          <p>{isRegister ? 'Join a community that makes it easier to find your people and grow your business.' : 'Pick up where you left off and keep building meaningful connections.'}</p>
        </div>
        <div className="aside-decoration" aria-hidden="true"><span>✳</span><span>↗</span><span>◎</span></div>
        <span className="aside-footer">SokoLink — built for the way business works.</span>
      </aside>
      <section className="auth-main">
        <div className="auth-mobile-brand"><Brand /></div>
        <div className="auth-card">
          <Link className="back-home" to="/">← <span>Back to home</span></Link>
          <span className="section-kicker">{isRegister ? 'Join the community' : 'Welcome back'}</span>
          <h1>{isRegister ? 'Create your account' : 'Log in to SokoLink'}</h1>
          <p className="auth-subtitle">{isRegister ? 'A few details and you’re on your way.' : 'Enter your details to access your account.'}</p>

          {error && <div className="form-message form-error" role="alert">{error}</div>}
          {success && <div className="form-message form-success" role="status">{success}</div>}

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <label className="form-field">
                <span>Full name</span>
                <input autoComplete="name" name="name" onChange={updateField} placeholder="e.g. Amina Mwangi" required value={form.name} />
              </label>
            )}
            <label className="form-field">
              <span>Email address</span>
              <input autoComplete="email" name="email" onChange={updateField} placeholder="you@example.com" required type="email" value={form.email} />
            </label>
            <label className="form-field">
              <span>Password</span>
              <input autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 8 : undefined} name="password" onChange={updateField} placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'} required type="password" value={form.password} />
            </label>
            <button className="button auth-submit" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'} {!isSubmitting && <ArrowIcon />}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to SokoLink?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link>
          </p>
          <div className="auth-note"><span>✳</span> A community built on good connections.</div>
        </div>
      </section>
    </main>
  )
}
