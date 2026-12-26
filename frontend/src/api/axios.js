import axios from 'axios'

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    'http://localhost:8000',
  timeout: 10000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')

  if (token && token !== 'mock_jwt_token') {
    config.headers.Authorization = `Bearer ${token}`
  } else if (token === 'mock_jwt_token') {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    localStorage.removeItem('role')
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      localStorage.removeItem('role')
      if (window.location.pathname !== '/login') window.location.replace('/login')
    }

    return Promise.reject(error)
  }
)

export async function allPages(path, params = {}) {
  const rows = []
  for (let page = 1; ; page++) {
    const { data } = await api.get(path, { params: { ...params, page, limit: 100 } })
    rows.push(...data.data)
    if (!data.data.length || rows.length >= data.total) return rows
  }
}

export default api