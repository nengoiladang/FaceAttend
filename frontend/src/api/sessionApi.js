import api from './axios'

const normalizeSession = (session) => ({
  ...session,
  sessionName: session.sessionName || session.session_name,
  classId: session.classId || session.class_id,
  startTime: session.startTime || session.started_at || session.created_at,
  endTime: session.endTime || session.closed_at,
})

export const getSessions = async () => {
  const response = await api.get('/sessions')
  const data = response.data
  const sessions = data.data || data.sessions || data || []

  return {
    ...data,
    sessions: Array.isArray(sessions) ? sessions.map(normalizeSession) : [],
  }
}

export const createSession = async (sessionData) => {
  const payload = {
    sessionName: sessionData.sessionName,
    classId: sessionData.classId,
  }

  const response = await api.post('/sessions', payload)
  const session = response.data.session || response.data

  return {
    ...response.data,
    session: normalizeSession(session),
  }
}

export const startSession = async (sessionId) => {
  const response = await api.patch(`/sessions/${sessionId}/start`)
  return response.data
}

export const closeSession = async (sessionId) => {
  const response = await api.patch(`/sessions/${sessionId}/close`)
  return response.data
}

export const deleteSession = async (sessionId) => {
  const response = await api.delete(`/sessions/${sessionId}`)
  return response.data
}

export const getActiveSessions = async () => {
  const response = await api.get('/sessions/active')
  const data = response.data
  const sessions = Array.isArray(data) ? data : data.sessions || []

  return {
    sessions: sessions.map(normalizeSession),
  }
}
