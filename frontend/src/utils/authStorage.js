export const saveAuthData = ({ token, user }) => {
  localStorage.setItem('token', token)
  localStorage.setItem('user', JSON.stringify(user))
  localStorage.setItem('role', user.role)
}

export const getToken = () => {
  return localStorage.getItem('token')
}

export const getRole = () => {
  return localStorage.getItem('role')
}

export const getUser = () => {
  const user = localStorage.getItem('user')

  if (!user) return null

  try {
    return JSON.parse(user)
  } catch {
    return null
  }
}

export const clearAuthData = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  localStorage.removeItem('role')
}

export const isAuthenticated = () => {
  return Boolean(getToken())
}