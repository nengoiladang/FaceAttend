import api from './axios'

export async function challenge(session) {
  return (await api.post('/attendance/challenge', session)).data
}

export async function recognizeFace(payload) {
  return (await api.post('/attendance/recognize', payload, { timeout: 20000 })).data
}

export async function jobResult(id) {
  return (await api.get('/attendance/jobs/' + id)).data
}

export async function sessionRecords(id) {
  return (await api.get('/sessions/' + id)).data.attendance
}

export function sessionSocket(id) {
  const url = new URL(api.defaults.baseURL)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/ws/' + encodeURIComponent(id)
  url.searchParams.set('token', localStorage.getItem('token'))
  return new WebSocket(url)
}
