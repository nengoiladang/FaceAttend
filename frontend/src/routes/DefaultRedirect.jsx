import { Navigate } from 'react-router-dom'
import { getRole, isAuthenticated } from '../utils/authStorage'

function DefaultRedirect() {
  if (!isAuthenticated()) {
    return <Navigate to='/login' replace />
  }

  const role = getRole()

  if (role === 'admin') {
    return <Navigate to='/dashboard' replace />
  }

  return <Navigate to='/attendance' replace />
}

export default DefaultRedirect