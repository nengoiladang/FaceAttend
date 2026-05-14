/*import api from './axios'

export const getUsers = async () => {
  const response = await api.get('/users')
  return response.data
}

export const createUser = async (userData) => {
  const response = await api.post('/users', userData)
  return response.data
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
*/





let users = [
  {
    id: '1',
    fullName: 'Admin User',
    email: 'admin@gmail.com',
    role: 'admin',
    status: 'active',
    createdAt: '2026-05-14 08:00:00',
  },
  {
    id: '2',
    fullName: 'Teacher User',
    email: 'teacher@gmail.com',
    role: 'teacher',
    status: 'active',
    createdAt: '2026-05-14 08:10:00',
  },
  {
    id: '3',
    fullName: 'Student User',
    email: 'student@gmail.com',
    role: 'student',
    status: 'active',
    createdAt: '2026-05-14 08:20:00',
  },
]

export const getUsers = async () => {
  await new Promise((resolve) => setTimeout(resolve, 300))
  return {
    users,
  }
}

export const createUser = async (userData) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  const newUser = {
    id: String(Date.now()),
    fullName: userData.fullName,
    email: userData.email,
    role: userData.role,
    status: 'active',
    createdAt: new Date().toLocaleString('vi-VN'),
  }

  users = [newUser, ...users]

  return {
    success: true,
    user: newUser,
  }
}

export const updateUserRole = async (userId, role) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  users = users.map((user) =>
    user.id === userId
      ? {
        ...user,
        role,
      }
      : user
  )

  return {
    success: true,
  }
}

export const updateUserStatus = async (userId, status) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  users = users.map((user) =>
    user.id === userId
      ? {
        ...user,
        status,
      }
      : user
  )

  return {
    success: true,
  }
}

export const deleteUser = async (userId) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  users = users.filter((user) => user.id !== userId)

  return {
    success: true,
  }
} 