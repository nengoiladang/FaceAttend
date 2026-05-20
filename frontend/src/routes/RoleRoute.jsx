import { Navigate } from 'react-router-dom'
import { getRole, isAuthenticated } from '../utils/authStorage'

function RoleRoute({ allowedRoles, children }) {
  if (!isAuthenticated()) {
    return <Navigate to='/login' replace />
  }

  const role = getRole()

  if (!allowedRoles.includes(role)) {
    return <Navigate to='/attendance' replace />
  }

  return children
}

export default RoleRoute