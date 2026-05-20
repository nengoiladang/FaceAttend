import api from './axios'

export const getAttendanceHistory = async ({
  classId,
  date,
} = {}) => {
  const response = await api.get('/attendance/history', {
    params: {
      classId,
      date,
    },
  })

  return response.data
}