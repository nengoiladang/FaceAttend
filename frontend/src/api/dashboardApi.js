import api from './axios'

export const getDashboardStats = async ({ classId } = {}) => {
  const response = await api.get('/dashboard/stats', {
    params: {
      classId,
    },
  })
  return response.data
}