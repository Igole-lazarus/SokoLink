import { Navigate, Outlet } from 'react-router-dom'

export default function ProtectedRoute({ allowedRoles }) {
  const token = localStorage.getItem('jwt_token')
  let user = null

  try {
    user = JSON.parse(localStorage.getItem('user_data') || 'null')
  } catch (error) {
    console.error('Could not read the signed-in user:', error)
    localStorage.removeItem('user_data')
  }

  if (!token || !user?.role) {
    return <Navigate to="/login" replace />
  }

  const role = String(user.role).toLowerCase()
  if (!allowedRoles.map((allowedRole) => allowedRole.toLowerCase()).includes(role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return <Outlet />
}
