import { Navigate } from 'react-router-dom'
import { getRole, isAuthenticated } from '../utils/authStorage'

export default function DefaultRedirect() {
  if (!isAuthenticated()) return <Navigate to="/login" replace />
  return <Navigate to={getRole() === 'student' ? '/dashboard' : '/attendance'} replace />
}
