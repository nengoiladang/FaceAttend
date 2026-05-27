import api from './axios'

const normalizeUser = (user) => ({
  ...user,
  fullName: user.fullName || user.full_name,
  createdAt: user.createdAt || user.created_at,
  status: user.status || 'active',
})

export const getUsers = async () => {
  const response = await api.get('/users')
  const data = response.data
  const users = Array.isArray(data) ? data : data.users || data.data || []
  return { users: users.map(normalizeUser) }
}

export const createUser = async (userData) => {
  const response = await api.post('/users', {
    fullName: userData.fullName,
    email: userData.email,
    password: userData.password,
    role: userData.role,
    status: userData.status || 'active',
  })

  return {
    success: true,
    user: normalizeUser(response.data.user),
  }
}

export const updateUserRole = async (userId, role) => {
  const response = await api.patch(`/users/${userId}/role`, {
    role,
  })

  return response.data
}

export const updateUserStatus = async (userId, status) => {
  const response = await api.patch(`/users/${userId}/status`, {
    status,
  })

  return response.data
}

export const deleteUser = async (userId) => {
  const response = await api.delete(`/users/${userId}`)
  return response.data
}