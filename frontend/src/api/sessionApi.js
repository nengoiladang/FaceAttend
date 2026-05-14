/*
import api from './axios'

export const getSessions = async () => {
  const response = await api.get('/sessions')
  return response.data
}

export const createSession = async (sessionData) => {
  const response = await api.post('/sessions', sessionData)
  return response.data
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
  return response.data
}
*/

let sessions = [
  {
    id: 'SESSION-001',
    sessionName: 'Week 1 Attendance',
    classId: 'AI-01',
    startTime: '2026-05-14T08:00',
    endTime: '2026-05-14T10:00',
    status: 'ACTIVE',
  },
  {
    id: 'SESSION-002',
    sessionName: 'Week 2 Attendance',
    classId: 'AI-01',
    startTime: '2026-05-21T08:00',
    endTime: '2026-05-21T10:00',
    status: 'DRAFT',
  },
]

export const getSessions = async () => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  return {
    sessions,
  }
}

export const createSession = async (sessionData) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  const newSession = {
    id: `SESSION-${Date.now()}`,
    sessionName: sessionData.sessionName,
    classId: sessionData.classId,
    startTime: sessionData.startTime,
    endTime: sessionData.endTime,
    status: 'DRAFT',
  }

  sessions = [newSession, ...sessions]

  return {
    success: true,
    session: newSession,
  }
}

export const startSession = async (sessionId) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  sessions = sessions.map((session) =>
    session.id === sessionId
      ? {
          ...session,
          status: 'ACTIVE',
        }
      : session
  )

  return {
    success: true,
  }
}

export const closeSession = async (sessionId) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  sessions = sessions.map((session) =>
    session.id === sessionId
      ? {
          ...session,
          status: 'CLOSED',
        }
      : session
  )

  return {
    success: true,
  }
}

export const deleteSession = async (sessionId) => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  sessions = sessions.filter((session) => session.id !== sessionId)

  return {
    success: true,
  }
}

export const getActiveSessions = async () => {
  await new Promise((resolve) => setTimeout(resolve, 300))

  return {
    sessions: sessions.filter(
      (session) => session.status === 'ACTIVE'
    ),
  }
}
