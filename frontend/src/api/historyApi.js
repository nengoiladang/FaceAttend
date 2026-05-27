import api from './axios'

export const getAttendanceHistory = async ({
  classId,
  sessionId,
} = {}) => {
  const response = await api.get('/attendance/history', {
    params: {
      classId,
      sessionId,
    },
  })

  return response.data
}