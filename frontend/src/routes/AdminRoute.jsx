import { Navigate } from 'react-router-dom'
import { getRole, isAuthenticated } from '../utils/authStorage'

function AdminRoute({ children }) {
  if (!isAuthenticated()) {
    return <Navigate to='/login' replace />
  }

  const role = getRole()

  if (role !== 'admin') {
    return <Navigate to='/attendance' replace />
  }

  return children
}

export default AdminRoute