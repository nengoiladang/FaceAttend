/*import api from './axios'

export const login = async ({ email, password }) => {
  const response = await api.post('/auth/login', {
    email,
    password,
  })

  return response.data
}

export const getCurrentUser = async () => {
  const response = await api.get('/auth/me')
  return response.data
}

export const logout = async () => {
  const response = await api.post('/auth/logout')
  return response.data
}
*/


export const login = async ({ email, password }) => {
  await new Promise((resolve) => setTimeout(resolve, 500))

  if (password !== '123456') {
    throw new Error('Invalid credentials')
  }

  let role = 'student'

  if (email.includes('admin')) {
    role = 'admin'
  } else if (email.includes('teacher')) {
    role = 'teacher'
  }

  return {
    success: true,
    token: 'mock_jwt_token',
    user: {
      id: '1',
      fullName: role === 'admin'
        ? 'Admin User'
        : role === 'teacher'
          ? 'Teacher User'
          : 'Student User',
      email,
      role,
    },
  }
}

export const getCurrentUser = async () => {
  return {
    id: '1',
    fullName: 'Mock User',
    email: 'mock@gmail.com',
    role: localStorage.getItem('role') || 'student',
  }
}

export const logout = async () => {
  return {
    success: true,
  }
}
