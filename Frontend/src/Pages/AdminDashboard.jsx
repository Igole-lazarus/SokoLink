import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { SokoLinkLogo } from '../components/Brand.jsx'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import MarketplaceAssistant from '../components/MarketplaceAssistant.jsx'
import './AdminDashboard.css'

const AUTH_URL = `${(import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')}/api/auth`

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [profileUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user_data') || 'null')
    } catch (error) {
      console.error('Could not read the signed-in admin:', error)
      return null
    }
  })
  const [applications, setApplications] = useState([])
  const [applicationsError, setApplicationsError] = useState('')
  const [approvingId, setApprovingId] = useState('')
  const [deletingUserId, setDeletingUserId] = useState('')
  const [users, setUsers] = useState(null)
  const [usersError, setUsersError] = useState('')
  const [usersActionError, setUsersActionError] = useState('')
  const [usersActionNotice, setUsersActionNotice] = useState('')
  const [salesSummary, setSalesSummary] = useState(null)
  const [salesError, setSalesError] = useState('')
  const activeSellers = (users || []).filter((user) => user.role === 'seller' && user.isVerified)
  const metrics = [
    ...(salesSummary?.completedPayments > 0
      ? [
        {
          label: 'Gross sales',
          value: `KES ${Number(salesSummary.grossSales).toLocaleString()}`,
          description: 'From completed payments',
          icon: '↗',
          tone: 'violet'
        },
        {
          label: 'Completed payments',
          value: salesSummary.completedPayments.toLocaleString(),
          description: 'Confirmed M-Pesa transactions',
          icon: '✓',
          tone: 'coral'
        }
      ]
      : []),
    ...(users
      ? [{
        label: 'Active sellers',
        value: activeSellers.length.toLocaleString(),
        description: 'Verified seller accounts',
        icon: '◎',
        tone: 'blue'
      }]
      : [])
  ]

  function signOut() {
    localStorage.removeItem('jwt_token')
    localStorage.removeItem('user_data')
    navigate('/login', { replace: true })
  }

  useEffect(() => {
    let isMounted = true
    const token = localStorage.getItem('jwt_token')

    axios.get(`${AUTH_URL}/seller-applications`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) setApplications(response.data.applications || [])
    }).catch((error) => {
      if (isMounted) setApplicationsError(error.response?.data?.message || 'Could not load seller applications.')
    })

    axios.get(`${AUTH_URL}/users`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) setUsers(response.data.users || [])
    }).catch((error) => {
      if (isMounted) setUsersError(error.response?.data?.message || 'Could not load users.')
    })

    axios.get(`${AUTH_URL}/admin-metrics`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) setSalesSummary(response.data)
    }).catch((error) => {
      if (isMounted) setSalesError(error.response?.data?.message || 'Could not load sales metrics.')
    })

    return () => { isMounted = false }
  }, [])

  async function approveApplication(userId) {
    setApplicationsError('')
    setApprovingId(userId)
    try {
      const token = localStorage.getItem('jwt_token')
      const response = await axios.post(`${AUTH_URL}/seller-applications/${userId}/approve`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setApplications((current) => current.filter((application) => application._id !== userId))
      setUsers((currentUsers) => currentUsers?.map((user) => (
        user._id === userId ? { ...user, ...response.data.user } : user
      )))
    } catch (error) {
      setApplicationsError(error.response?.data?.message || 'Could not approve this seller application.')
    } finally {
      setApprovingId('')
    }
  }

  async function deleteUser(user) {
    const displayName = user.name || user.email
    const confirmed = window.confirm(
      `Permanently delete ${displayName} and all of their shop listings? This action cannot be undone.`
    )
    if (!confirmed) return

    setDeletingUserId(user._id)
    setUsersActionError('')
    setUsersActionNotice('')
    try {
      const token = localStorage.getItem('jwt_token')
      const response = await axios.delete(`${AUTH_URL}/users/${user._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setUsers((currentUsers) => currentUsers?.filter((currentUser) => currentUser._id !== user._id))
      setApplications((currentApplications) => currentApplications.filter((application) => application._id !== user._id))
      setUsersActionNotice(response.data.message || 'User and shop listings permanently deleted.')
    } catch (error) {
      setUsersActionError(error.response?.data?.message || 'Could not delete this user and their shop listings.')
    } finally {
      setDeletingUserId('')
    }
  }

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <div className="admin-brand"><SokoLinkLogo /></div>
        <div className="admin-workspace">
          <span className="workspace-avatar" aria-hidden="true">S</span>
          <span className="workspace-details"><b>SokoLink</b><small>Marketplace</small></span>
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
        </div>
        <nav className="admin-nav" aria-label="Admin dashboard navigation">
          <span className="nav-heading">DASHBOARD</span>
          <a className="admin-nav-link active" href="#overview">
            <span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 20 20"><rect x="3" y="3" width="5" height="5" rx="1" /><rect x="12" y="3" width="5" height="5" rx="1" /><rect x="3" y="12" width="5" height="5" rx="1" /><rect x="12" y="12" width="5" height="5" rx="1" /></svg></span>
            Overview
          </a>
          <Link className="admin-nav-link" to="/profile">
            <span className="nav-icon" aria-hidden="true">◎</span>
            My Profile
          </Link>
          <span className="nav-heading nav-heading-lower">STORE MANAGEMENT</span>
          <a className="admin-nav-link" href="#applications">
            <span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M3 8h14l-1.2-4H4.2L3 8Z" /><path d="M4 8v8h12V8M8 16v-5h4v5" /><path d="M3 8a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0" /></svg></span>
            Seller applications
          </a>
          {users?.length > 0 && (
            <a className="admin-nav-link" href="#users">
              <span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 20 20"><circle cx="7" cy="7" r="3" /><path d="M2.5 16a4.5 4.5 0 0 1 9 0M13 4.5a3 3 0 0 1 0 5.8M14 12a4 4 0 0 1 3.5 4" /></svg></span>
              Users
            </a>
          )}
        </nav>
        <div className="sidebar-bottom">
          <ProfileAvatar user={profileUser} role="admin" />
          <button className="sidebar-home-link admin-logout" type="button" onClick={signOut}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="m16 17 5-5-5-5M21 12H9" />
            </svg>
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <section className="admin-main" id="overview">
        <header className="admin-topbar">
          <div className="breadcrumb">Workspace <span>/</span> <b>Overview</b></div>
        </header>

        <div className="admin-content">
          <div className="page-heading">
            <div><p className="admin-kicker">SOKOLINK OVERVIEW</p><h1>Marketplace activity</h1><p className="page-subtitle">Current verified accounts and completed payments.</p></div>
          </div>

          {salesError && <p className="application-feedback application-feedback-error" role="alert">{salesError}</p>}
          {usersError && <p className="application-feedback application-feedback-error" role="alert">{usersError}</p>}
          {metrics.length > 0 && (
            <section className="metrics-grid" aria-label="Marketplace summary">
              {metrics.map((metric) => (
                <article className="metric-card" key={metric.label}>
                  <div className="metric-card-top"><span>{metric.label}</span><span className={`metric-icon ${metric.tone}`}>{metric.icon}</span></div>
                  <div className="metric-value">{metric.value}</div>
                  <div className="metric-foot"><span>{metric.description}</span></div>
                </article>
              ))}
            </section>
          )}

          {activeSellers.length > 0 && (
            <section className="dashboard-panel sellers-panel" id="sellers">
              <div className="panel-heading"><div><h2>Active sellers</h2><p>Seller accounts currently on SokoLink</p></div></div>
              <div className="seller-list">
                {activeSellers.map((seller, index) => {
                  const displayName = seller.sellerApplication?.shopName || seller.name || 'Seller shop'
                  const initials = displayName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
                  const location = seller.sellerApplication
                  const locationText = location
                    ? `${location.market ? `${location.market} · ` : ''}${location.kakumaPart}, Block ${location.block}, Zone ${location.zone}`
                    : seller.email

                  return (
                    <article className="seller-row seller-row-active" key={seller._id}>
                      <span className={`seller-avatar seller-${index % 3}`}>{initials}</span>
                      <span className="seller-info"><b>{displayName}</b><small>{locationText}</small></span>
                      <span className="active-seller-label">Active</span>
                    </article>
                  )
                })}
              </div>
            </section>
          )}
          <section className="dashboard-panel seller-applications-panel" id="applications">
            <div className="panel-heading">
              <div><h2>Seller applications</h2><p>Review buyer requests to open a shop</p></div>
              <span className="application-count">{applications.length}</span>
            </div>
            {applicationsError
              ? <p className="application-feedback application-feedback-error" role="alert">{applicationsError}</p>
              : applications.length === 0
                ? <p className="application-empty">No seller applications are waiting for review.</p>
                : (
                  <div className="applications-list">
                    {applications.map((application) => (
                      <article className="application-row" key={application._id}>
                        <div className="application-details">
                          <h3>{application.sellerApplication.shopName}</h3>
                          <p>{application.name} · {application.email}</p>
                          <p>{application.sellerApplication.market && `${application.sellerApplication.market} · `}{application.sellerApplication.kakumaPart}, Block {application.sellerApplication.block}, Zone {application.sellerApplication.zone}</p>
                        </div>
                        <button
                          className="application-approve"
                          type="button"
                          onClick={() => approveApplication(application._id)}
                          disabled={approvingId === application._id}
                        >
                          {approvingId === application._id ? 'Approving…' : 'Approve seller'}
                        </button>
                      </article>
                    ))}
                  </div>
                )}
          </section>
          {users?.length > 0 && (
            <section className="dashboard-panel admin-users-panel" id="users">
              <div className="panel-heading">
                <div><h2>All users</h2><p>Delete violating accounts and permanently remove their shop listings.</p></div>
                <span className="application-count">{users.length}</span>
              </div>
              {usersActionError && <p className="application-feedback application-feedback-error" role="alert">{usersActionError}</p>}
              {usersActionNotice && <p className="application-feedback" role="status">{usersActionNotice}</p>}
              <div className="orders-table-wrap">
                <table className="orders-table users-table">
                  <thead>
                    <tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>EMAIL STATUS</th><th>JOINED</th><th>ACTION</th></tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user._id}>
                        <td className="order-id">{user.name || 'New User'}</td>
                        <td>{user.email}</td>
                        <td className="user-role">{user.role}</td>
                        <td>{user.isVerified ? 'Verified' : 'Unverified'}</td>
                        <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                        <td>
                          {user.role !== 'admin' && (
                            <button
                              className="user-delete-button"
                              type="button"
                              onClick={() => deleteUser(user)}
                              disabled={deletingUserId === user._id}
                              aria-label={`Permanently delete ${user.name || user.email} and their shop listings`}
                            >
                              {deletingUserId === user._id ? 'Deleting…' : 'Delete user'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <MarketplaceAssistant audience="admin" />
        </div>
      </section>
    </main>
  )
}
